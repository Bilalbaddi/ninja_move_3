/**
 * orbs.ts — the green-orb / red-zone feedback layer of Joint Focus.
 *
 * WHAT IT IS: a picture of a decision the game engine has ALREADY made.
 *  - A green orb sits where the called body part should go. It BURSTS only on
 *    the engine's `repScored` event.
 *  - A red indicator lights only while the engine's own compensation/fault
 *    signal (`compensation` event) is active.
 * Nothing here scores, gates or times a rep, and nothing here is read back by
 * an engine. Orb and score cannot disagree because the orb has no opinion.
 *
 * THE RULES THIS FILE ENFORCES (each has a test in orbs.test.ts):
 *  - POSITION ONCE PER REP. A placement is computed the first frame after the
 *    cue that the anchoring joints are visible, from display-smoothed
 *    landmarks and the calibration scale, then FROZEN (Object.freeze). It is
 *    never recomputed per frame — that is what caused the sliding/drifting
 *    target bugs in the older repo.
 *  - SCALE TO THE PATIENT. Placement is written by the game's rules against an
 *    OrbScale (thigh / arm / shoulder / unit lengths from calibration), never
 *    in absolute screen fractions.
 *  - VISIBILITY. Each orb fades when an anchor joint is below the visibility
 *    threshold for > fadeAfterMs, and is not drawn at all once the newest good
 *    sample of an anchor is older than maxStaleMs (500 ms). A hidden joint's
 *    position is never guessed.
 *  - RENDER RATE. Alpha, pulse and burst progress are functions of the render
 *    clock passed to `render()`, not of pose updates, so a 8 fps pose signal
 *    still animates smoothly and never makes an orb jump.
 *  - ONE GREEN GROUP + ONE RED INDICATOR at a time. A stage change fades the
 *    old group out before the new one fades in.
 *  - FLASHING. A red indicator stays lit at least `redHoldMs` (350 ms), so it
 *    can toggle at most ~2.9 times a second.
 *  - REDUCED MOTION. No pulse, no expanding ring, no particles — the checkmark
 *    and word simply fade.
 *
 * Game-agnostic: which landmarks, where, and what words are all supplied by a
 * game's own `OrbRules` (see src/config/games/<game>.orbs.ts).
 */
import { emaAlpha } from '@/lib/game/smoothing';
import type { GameEventBus } from '@/lib/fun/event-bus';

export type OrbKind = 'target' | 'return' | 'reach' | 'pull';
export type OrbSoundKey = 'reach' | 'pull' | 'burst' | 'red';

/** All lengths are in canvas-HEIGHT fractions ("y units", the same unit the
 *  games' thighLen is stored in). x offsets must be divided by `aspect`. */
export interface OrbScale {
  /** The length that sizes an orb radius — shoulder width for a front-facing
   *  game, thigh length for a side-on one (shoulder width is ~0 side-on). */
  unit: number;
  thighLen: number;
  armLen: number;
  shoulderWidth: number;
}

export interface OrbPoint { x: number; y: number }

/** What a rules' `plan` can see. `lm(i)` returns a display-smoothed landmark
 *  that was visible in the NEWEST pose sample, or null — a hidden joint is
 *  never guessed. */
export interface OrbPlanContext {
  lm(index: number): OrbPoint | null;
  aspect: number;
  scale: OrbScale;
  side?: 'LEFT' | 'RIGHT';
  stage: string;
}

export interface OrbPlacement {
  id: string;
  kind: OrbKind;
  x: number;
  y: number;
  /** y units */
  radius: number;
  label: string;
}

export interface RedPlacement {
  shape: 'zone' | 'line';
  /** canvas fractions. For 'line' h is 0 and w is the line's length. */
  x: number; y: number; w: number; h: number;
  label: string;
  /** A 'line' is drawn all the time (blue when fine, red when lit). */
  alwaysVisible?: boolean;
}

export interface OrbPlan {
  orbs: OrbPlacement[];
  red?: RedPlacement;
  /** Landmark indices whose visibility gates this plan (the anchoring joints). */
  anchors: number[];
  /** Keep the orbs already on screen; only switch the stage/label. */
  keep?: boolean;
  keepLabel?: string;
}

export interface OrbRules {
  gameId: string;
  /** Landmark indices the smoother must track. */
  landmarks: number[];
  initialStage: string;
  /** Compute the placement for `stage`. Return null while the anchoring joints
   *  are not visible — it is retried on the next pose sample. */
  plan(stage: string, ctx: OrbPlanContext): OrbPlan | null;
  dimGreenWhileRed?: boolean;
  hideGreenWhileRed?: boolean;
  /** Which orb states have their own sound (a game that already plays a sound
   *  for the same moment leaves that flag off so nothing double-plays). */
  sounds?: Partial<Record<OrbSoundKey, boolean>>;
  visibilityThreshold?: number;
  /** Words on the burst / red word for each kind of compensation. */
  burstWord?: string;
  compensationLabels?: Record<string, string>;
}

export interface OrbDraw {
  id: string; kind: OrbKind;
  x: number; y: number; radius: number;
  alpha: number; dim: boolean;
  label: string;
  /** 0..1 pulse phase (0 when reduced motion). */
  pulse: number;
  phaseLabel: string;
}
export interface BurstDraw { x: number; y: number; radius: number; t: number; word: string }
export interface RedDraw {
  shape: 'zone' | 'line';
  x: number; y: number; w: number; h: number;
  alpha: number;
  lit: boolean;
  label: string;
}
export interface OrbRender { greens: OrbDraw[]; bursts: BurstDraw[]; red: RedDraw | null }

export interface OrbControllerOptions {
  rules: OrbRules;
  scale: OrbScale;
  reducedMotion?: boolean;
  onSound?: (key: OrbSoundKey) => void;
  onBurst?: (x: number, y: number) => void;
}

/** One pose sample: landmarks and the time the CAMERA sample was taken. */
export interface OrbSample { lm: ReadonlyArray<{ x: number; y: number; visibility?: number }>; atMs: number }

export const ORB_TIMING = {
  fadeAfterMs: 300,
  fadeRampMs: 300,
  maxStaleMs: 500,
  fadeInMs: 160,
  leaveMs: 150,
  burstMs: 550,
  redHoldMs: 350,
  redFadeInMs: 80,
  redFadeOutMs: 150,
  redSoundMinGapMs: 1200,
  /** Orb centres are kept inside this box so an orb never sits under the top
   *  HUD band or off the edge of the screen. */
  safeMinX: 0.05, safeMaxX: 0.95, safeMinY: 0.16, safeMaxY: 0.94,
} as const;

const EMA_BASE = 0.5;
const MAX_BURSTS = 4;
const CUE_MEMORY = 6;

interface Group {
  cueId: string;
  side?: 'LEFT' | 'RIGHT';
  stage: string;
  /** Set when a new stage's plan is waiting for a visible frame. */
  pendingStage: string | null;
  placed: boolean;
  orbs: ReadonlyArray<Readonly<OrbPlacement>>;
  anchors: number[];
  phaseLabel: string;
  enterAt: number;
  leaveAt: number | null;
  /** The burst already fired for this group. */
  scored: boolean;
}

function clamp(v: number, lo: number, hi: number): number { return v < lo ? lo : v > hi ? hi : v; }

export class OrbController {
  readonly rules: OrbRules;
  private scale: OrbScale;
  private reducedMotion: boolean;
  private readonly onSound?: (key: OrbSoundKey) => void;
  private readonly onBurst?: (x: number, y: number) => void;
  private readonly threshold: number;

  // display-smoothed landmark store
  private readonly sx = new Float32Array(33);
  private readonly sy = new Float32Array(33);
  private readonly lastGoodAt = new Float64Array(33).fill(-Infinity);
  private readonly belowSince = new Float64Array(33).fill(NaN);
  private primed = new Uint8Array(33);
  private sampleAt = -Infinity;
  private aspect = 1;

  private current: Group | null = null;
  private leaving: Group[] = [];
  private red: Readonly<RedPlacement> | null = null;
  private redAnchors: number[] = [];
  private redWanted = false;
  private redKind = '';
  private redSignal = false;
  private redOffAt = -Infinity;
  private redLitSince = -Infinity;
  private lastRedSoundAt = -Infinity;
  private redPending = false;
  private bursts: { x: number; y: number; r: number; at: number }[] = [];
  private readonly cueMemory = new Map<string, { x: number; y: number; r: number }>();
  private nowMs = 0;
  /** A new group may not start fading in before the previous one has left — one green group on screen at a time. */
  private enterFloor = -Infinity;

  readonly stats = { cues: 0, bursts: 0, burstsDrawn: 0, misses: 0, redActivations: 0, placements: 0, stages: [] as string[] };

  constructor(opts: OrbControllerOptions) {
    this.rules = opts.rules;
    this.scale = opts.scale;
    this.reducedMotion = !!opts.reducedMotion;
    this.onSound = opts.onSound;
    this.onBurst = opts.onBurst;
    this.threshold = opts.rules.visibilityThreshold ?? 0.5;
  }

  setScale(scale: OrbScale): void { this.scale = scale; }
  setReducedMotion(v: boolean): void { this.reducedMotion = v; }

  // ── engine events (read-only pictures of decisions already made) ───────

  onCue(cueId: string, side?: 'LEFT' | 'RIGHT'): void {
    this.stats.cues++;
    this.retireCurrent();
    this.current = {
      cueId, side, stage: this.rules.initialStage, pendingStage: this.rules.initialStage, placed: false,
      orbs: [], anchors: [], phaseLabel: '', enterAt: 0, leaveAt: null, scored: false,
    };
    this.stats.stages.push(`${cueId}:${this.rules.initialStage}`);
    // A fresh rep re-plans its red indicator too — once, then frozen.
    this.redPending = true;
  }

  onStage(cueId: string, stage: string): void {
    const g = this.current;
    if (!g || g.cueId !== cueId || g.scored) return; // a stale rep's stage never touches the live one
    if (g.stage === stage && g.pendingStage === null) return;
    g.pendingStage = stage;
  }

  /** The engine credited a clean rep. ALWAYS counts one burst — even if the
   *  rep's orb was already replaced by the next cue (a trailing rep). */
  onRepScored(cueId: string): void {
    this.stats.bursts++;
    const g = this.current && this.current.cueId === cueId ? this.current : null;
    let pos: { x: number; y: number; r: number } | undefined;
    if (g && g.placed && g.orbs.length > 0) {
      const o = g.orbs[g.orbs.length - 1];
      pos = { x: o.x, y: o.y, r: o.radius };
    } else {
      pos = this.cueMemory.get(cueId);
    }
    if (g) {
      g.scored = true;
      g.pendingStage = null;
      this.current = null;
      g.leaveAt = this.nowMs;
      this.leaving.push(g);
      this.enterFloor = this.nowMs + ORB_TIMING.leaveMs;
    }
    if (pos) {
      this.stats.burstsDrawn++;
      this.bursts.push({ x: pos.x, y: pos.y, r: pos.r, at: this.nowMs });
      if (this.bursts.length > MAX_BURSTS) this.bursts.shift();
      this.onBurst?.(pos.x, pos.y);
    }
    if (this.rules.sounds?.burst) this.onSound?.('burst');
  }

  /** The engine faulted / abandoned the rep: no burst, the orb just leaves. */
  onRepMissed(cueId: string): void {
    this.stats.misses++;
    const g = this.current;
    if (g && g.cueId === cueId) this.retireCurrent();
  }

  /** The engine's own compensation signal changed. `kind` selects the word. */
  onCompensation(kind: string, active: boolean): void {
    if (active && !this.redSignal) {
      this.stats.redActivations++;
      if (this.rules.sounds?.red && this.nowMs - this.lastRedSoundAt >= ORB_TIMING.redSoundMinGapMs) {
        this.lastRedSoundAt = this.nowMs;
        this.onSound?.('red');
      }
    }
    if (active) { this.redKind = kind; this.redWanted = true; }
    this.redSignal = active;
    if (active) this.redOffAt = Math.max(this.redOffAt, this.nowMs + ORB_TIMING.redHoldMs);
  }

  /** Round restart / calibration: drop everything. */
  reset(): void {
    this.current = null; this.leaving = []; this.red = null; this.redAnchors = [];
    this.redSignal = false; this.redOffAt = -Infinity; this.redLitSince = -Infinity; this.redWanted = false;
    this.redPending = false;
    this.bursts = []; this.enterFloor = -Infinity; this.cueMemory.clear(); this.primed.fill(0);
    this.lastGoodAt.fill(-Infinity); this.belowSince.fill(NaN); this.sampleAt = -Infinity;
  }

  // ── per-frame ───────────────────────────────────────────────────────────

  /** Feed the newest pose sample (or null when the camera has none) and place
   *  anything waiting for a visible frame. Cheap; call once per render frame. */
  ingest(nowMs: number, sample: OrbSample | null, aspect: number): void {
    this.nowMs = nowMs;
    this.aspect = aspect > 0 ? aspect : 1;
    if (sample && sample.atMs > this.sampleAt) {
      const dt = Number.isFinite(this.sampleAt) ? sample.atMs - this.sampleAt : 0;
      const a = emaAlpha(EMA_BASE, dt);
      for (const i of this.rules.landmarks) {
        const p = sample.lm[i];
        const vis = p?.visibility ?? 0;
        if (p && vis >= this.threshold) {
          if (!this.primed[i]) { this.sx[i] = p.x; this.sy[i] = p.y; this.primed[i] = 1; }
          else { this.sx[i] = a * p.x + (1 - a) * this.sx[i]; this.sy[i] = a * p.y + (1 - a) * this.sy[i]; }
          this.lastGoodAt[i] = sample.atMs;
          this.belowSince[i] = NaN;
        } else if (Number.isNaN(this.belowSince[i])) {
          this.belowSince[i] = sample.atMs;
        }
      }
      this.sampleAt = sample.atMs;
    }
    const g = this.current;
    if (g && g.pendingStage !== null) this.tryPlace(g);
    if (this.redPending || (this.redWanted && !this.red)) this.tryPlaceRed();
    if (this.redSignal) this.redOffAt = Math.max(this.redOffAt, nowMs + ORB_TIMING.redHoldMs);
    // reap finished leavers
    if (this.leaving.length > 0) {
      this.leaving = this.leaving.filter((l) => l.leaveAt !== null && nowMs - l.leaveAt < ORB_TIMING.leaveMs + 400);
    }
    if (this.bursts.length > 0 && nowMs - this.bursts[0].at > ORB_TIMING.burstMs) this.bursts.shift();
  }

  private ctxFor(g: { side?: 'LEFT' | 'RIGHT' }, stage: string): OrbPlanContext {
    const fresh = this.sampleAt;
    return {
      lm: (i: number) => (this.lastGoodAt[i] === fresh && this.primed[i] ? { x: this.sx[i], y: this.sy[i] } : null),
      aspect: this.aspect, scale: this.scale, side: g.side, stage,
    };
  }

  private freezeOrb(o: OrbPlacement): Readonly<OrbPlacement> {
    return Object.freeze({
      ...o,
      x: clamp(o.x, ORB_TIMING.safeMinX, ORB_TIMING.safeMaxX),
      y: clamp(o.y, ORB_TIMING.safeMinY, ORB_TIMING.safeMaxY),
    });
  }

  private tryPlace(g: Group): void {
    const stage = g.pendingStage!;
    const plan = this.rules.plan(stage, this.ctxFor(g, stage));
    if (!plan) return; // anchors hidden — try again next sample; never guess
    g.pendingStage = null;
    this.stats.stages.push(`${g.cueId}:${stage}`);
    if (plan.keep) {
      g.stage = stage;
      g.phaseLabel = plan.keepLabel ?? '';
      return;
    }
    if (g.placed && g.orbs.length > 0) {
      // Old stage's orbs leave first; the new ones enter after they are gone.
      const old: Group = { ...g, leaveAt: this.nowMs };
      this.leaving.push(old);
      g.enterAt = this.nowMs + ORB_TIMING.leaveMs;
    } else {
      g.enterAt = Math.max(this.nowMs, this.enterFloor);
    }
    g.orbs = plan.orbs.map((o) => this.freezeOrb(o));
    g.anchors = plan.anchors;
    g.placed = true;
    g.stage = stage;
    g.phaseLabel = '';
    this.stats.placements++;
    for (const o of g.orbs) this.cueMemory.set(g.cueId, { x: o.x, y: o.y, r: o.radius });
    if (this.cueMemory.size > CUE_MEMORY) {
      const first = this.cueMemory.keys().next().value as string | undefined;
      if (first !== undefined) this.cueMemory.delete(first);
    }
    if (stage === 'reach' && this.rules.sounds?.reach) this.onSound?.('reach');
    else if (stage === 'pull' && this.rules.sounds?.pull) this.onSound?.('pull');
  }

  private tryPlaceRed(): void {
    const stage = this.current?.stage ?? this.rules.initialStage;
    const ctx = this.ctxFor(this.current ?? {}, stage);
    const plan = this.rules.plan(this.rules.initialStage, ctx);
    if (!plan) return; // anchors hidden — retry on the next sample
    if (!plan.red) { this.redPending = false; return; }
    this.red = Object.freeze({ ...plan.red });
    this.redAnchors = plan.anchors;
    this.redPending = false;
  }

  private retireCurrent(): void {
    const g = this.current;
    if (!g) return;
    this.current = null;
    if (g.placed) {
      g.leaveAt = this.nowMs; g.pendingStage = null; this.leaving.push(g);
      this.enterFloor = this.nowMs + ORB_TIMING.leaveMs;
    }
  }

  // ── rendering (a pure function of the render clock) ────────────────────

  private anchorAlpha(anchors: number[], nowMs: number): number {
    let a = 1;
    for (const i of anchors) {
      if (nowMs - this.lastGoodAt[i] > ORB_TIMING.maxStaleMs) return 0; // never draw a position this old
      const since = this.belowSince[i];
      if (!Number.isNaN(since)) {
        const below = nowMs - since;
        const f = below <= ORB_TIMING.fadeAfterMs ? 1 : Math.max(0, 1 - (below - ORB_TIMING.fadeAfterMs) / ORB_TIMING.fadeRampMs);
        if (f < a) a = f;
      }
    }
    return a;
  }

  private redAlpha(nowMs: number): number {
    if (nowMs <= this.redOffAt) {
      if (!Number.isFinite(this.redLitSince) || this.redLitSince > this.redOffAt) this.redLitSince = nowMs;
      return clamp(0.25 + (nowMs - this.redLitSince) / ORB_TIMING.redFadeInMs, 0, 1);
    }
    this.redLitSince = -Infinity;
    return clamp(1 - (nowMs - this.redOffAt) / ORB_TIMING.redFadeOutMs, 0, 1);
  }

  /** Is the red indicator currently lit (for tests / diagnostics)? */
  isRedLit(nowMs: number): boolean { return nowMs <= this.redOffAt; }

  render(nowMs: number): OrbRender {
    const greens: OrbDraw[] = [];
    const redA = this.red && (this.redWanted || this.red.alwaysVisible) ? this.redAlpha(nowMs) : 0;
    const redLit = redA > 0 && nowMs <= this.redOffAt;
    const hide = !!this.rules.hideGreenWhileRed && redLit;
    const dim = !!this.rules.dimGreenWhileRed && redLit;

    const pushGroup = (g: Group, leaveFade: number) => {
      if (!g.placed || hide) return;
      const vis = this.anchorAlpha(g.anchors, nowMs);
      if (vis <= 0) return;
      if (nowMs < g.enterAt) return; // the previous stage's orbs are still leaving
      const enter = clamp(0.2 + (nowMs - g.enterAt) / ORB_TIMING.fadeInMs, 0, 1);
      const alpha = vis * enter * leaveFade * (dim ? 0.35 : 1);
      if (alpha <= 0.01) return;
      const pulse = this.reducedMotion ? 0 : (Math.sin(nowMs / 260) + 1) / 2;
      for (const o of g.orbs) {
        greens.push({ id: o.id, kind: o.kind, x: o.x, y: o.y, radius: o.radius, alpha, dim, label: o.label, pulse, phaseLabel: g.phaseLabel });
      }
    };
    for (const l of this.leaving) {
      const t = l.leaveAt === null ? 1 : (nowMs - l.leaveAt) / ORB_TIMING.leaveMs;
      if (t < 1) pushGroup({ ...l, enterAt: -Infinity }, 1 - clamp(t, 0, 1));
    }
    if (this.current) pushGroup(this.current, 1);

    const bursts: BurstDraw[] = [];
    for (const b of this.bursts) {
      const t = (nowMs - b.at) / ORB_TIMING.burstMs;
      if (t >= 0 && t < 1) bursts.push({ x: b.x, y: b.y, radius: b.r, t, word: this.rules.burstWord ?? 'Good' });
    }

    let red: RedDraw | null = null;
    if (this.red && (redA > 0 || this.red.alwaysVisible)) {
      const vis = this.anchorAlpha(this.redAnchors, nowMs);
      if (vis > 0 || this.red.alwaysVisible) {
        const label = this.rules.compensationLabels?.[this.redKind] ?? this.red.label;
        const alpha = this.red.alwaysVisible ? vis : redA * vis;
        red = { shape: this.red.shape, x: this.red.x, y: this.red.y, w: this.red.w, h: this.red.h, alpha, lit: redA > 0, label };
      }
    }
    return { greens, bursts, red };
  }
}

/** Subscribes an OrbController to the bus. The layer and the tests both go
 *  through this, so what a test asserts is exactly what ships. Returns an
 *  unsubscribe function. */
export function wireOrbs(bus: GameEventBus, c: OrbController): () => void {
  const offs = [
    bus.on('cue', (p) => c.onCue(p.cueId, p.calledSide)),
    bus.on('repStage', (p) => c.onStage(p.cueId, p.stage)),
    bus.on('repScored', (p) => c.onRepScored(p.cueId)),
    bus.on('repMissed', (p) => c.onRepMissed(p.cueId)),
    bus.on('compensation', (p) => c.onCompensation(p.kind, p.active)),
  ];
  return () => { for (const off of offs) off(); };
}

/** Mirrored-preview helper: the fun canvas is CSS scaleX(-1), so a raw
 *  landmark x of 0.3 shows at screen x 0.7. Used by the side tests. */
export function toScreenX(rawX: number, mirrored = true): number { return mirrored ? 1 - rawX : rawX; }
