/**
 * world-runtime.ts — the one place a game layer plugs the painted world in.
 *
 * Subscribes to the game's event bus (only events the engine already emits),
 * drives the game-agnostic `SceneRenderer`, spawns the particle bursts, flies the
 * collectible to the tally, and paints everything on the fun canvas each frame.
 * It has no handle on any engine: events in, pixels out.
 *
 * Reduced motion keeps every acknowledgement but drops the motion: bursts become a
 * short in-place fade, the collectible does not fly, nothing drifts or shakes.
 */
import type { GameEventBus } from '../event-bus';
import type { ParticlePool, Particle } from '../particles';
import { pickCosmetics, type CosmeticPick } from '../cosmetic-scheduler';
import { drawSprite, makePose, type Pose } from './sprites';
import { SceneRenderer, hexToRgba, type SceneFrameInput } from './renderer';
import { QualityGovernor } from './quality';
import { FlashGuard } from './flash-guard';
import { BOTTOM_BAND_START, COLLECT_TARGET_PX, screenPointToCanvas } from './safe-rect';
import type { JointPoint, SceneDescription } from './types';

const FLYER_SLOTS = 4;
const FLIGHT_MS = 700;
const FINALE_FADE_MS = 800;
const MISS_CAPTION_GAP_MS = 2200;
const CAPTION_MS = 1500;

interface Flyer { live: boolean; x0: number; y0: number; x1: number; y1: number; at: number; count: number }

export type CaptionKind = 'miss' | 'decoy';

export interface WorldOptions {
  bus: GameEventBus;
  scene: SceneDescription;
  particles: ParticlePool;
  reducedMotion: () => boolean;
  /** false = `?scene=0`: particles and reactions still run, the painted backdrop does not. */
  sceneEnabled: boolean;
  /** The working joint, canvas-normalised (the fun canvas is CSS-mirrored, like the joint layer). */
  getJoint: () => JointPoint | null;
  onCaption?: (text: string | null, kind: CaptionKind) => void;
  /** A collectible landed on the tally — the tally should pop. */
  onCollectArrive?: (count: number) => void;
  /** Streak charge 0..1 for the HUD meter. */
  onIntensity?: (v: number) => void;
  /** Seed for the cosmetic surprises (logged by ?debug=1). Ignored when
   *  `cosmeticPicks` is given. */
  cosmeticSeed?: number;
  /** How many cosmetic surprises this round (spec: 2-3). */
  cosmeticCount?: number;
  /** Pre-computed cosmetic picks (id + ms since round start), for a caller
   *  with its own, more precise safe-window logic — e.g. one derived from
   *  the real cue schedule and scoped per act, rather than this runtime's
   *  generic act-span trim. When given, this REPLACES the `cosmeticSeed`-
   *  driven internal pick entirely; `cosmeticSeed` may still be passed for
   *  diagnostics elsewhere, but plays no part in scheduling. */
  cosmeticPicks?: CosmeticPick[];
  mirrored?: boolean;
  /** Run progress 0..1 on the GAME clock (never wall time), handed to `painter` each frame.
   *  Omitted = 0. Presentation only. */
  progress?: () => number;
  /** A game's own continuous paint (e.g. a light ramp and a live-signal vignette), called
   *  inside `frame()` — see `WorldPainter`. The frame signature does not change. */
  painter?: WorldPainter;
  /** false = no particle burst when a collectible is earned or lands (the game's painter draws
   *  its own single glint); the flight to the tally still plays. Default true. */
  collectBurst?: boolean;
}

/** What a `WorldPainter` receives each frame. Every value is presentation state. */
export interface WorldPaintFrame {
  nowMs: number;
  dtMs: number;
  /** `WorldOptions.progress()`, clamped 0..1. */
  progress: number;
  /** 0..1 — the special moment's eased blend. */
  finale: number;
  reduced: boolean;
  /** QualityGovernor level. */
  quality: number;
  /** false under `?scene=0`: paint no backdrop (reactions may still draw). */
  sceneOn: boolean;
  /** The renderer's clips (built on resize): atmosphere = bands, elements = safe cells. */
  bandClip: Path2D | null;
  safeClip: Path2D | null;
}

/**
 * A game-supplied painter. `under` runs before the shared scene (behind every element),
 * `over` after the scene, particles and collectible flights — still BEFORE whatever the caller
 * draws after `world.frame()` (the spotlight, range arc and orbs), so it can never cover them.
 * Events in, pixels out: a painter has no handle on any engine and nothing reads it back.
 */
export interface WorldPainter {
  under?(ctx: CanvasRenderingContext2D, w: number, h: number, f: WorldPaintFrame): void;
  over?(ctx: CanvasRenderingContext2D, w: number, h: number, f: WorldPaintFrame): void;
}

export interface WorldStats { frames: number; avgFrameMs: number; maxFrameMs: number; qualityLevel: number }

export interface WorldRuntime {
  /** Mark the round's start so cosmetic times are round-relative. */
  start(nowMs: number): void;
  /** Paint one frame. Call from the fun canvas rAF loop, BEFORE the spotlight and orbs. */
  frame(ctx: CanvasRenderingContext2D, w: number, h: number, nowMs: number): void;
  stats(): WorldStats;
  readonly renderer: SceneRenderer;
  readonly governor: QualityGovernor;
  dispose(): void;
}

export function createWorldRuntime(o: WorldOptions): WorldRuntime {
  const desc = o.scene;
  const mirrored = o.mirrored ?? true;
  const renderer = new SceneRenderer(desc, mirrored);
  const governor = new QualityGovernor();
  const flash = new FlashGuard();
  const pool = o.particles;
  const flyers: Flyer[] = Array.from({ length: FLYER_SLOTS }, () => ({ live: false, x0: 0, y0: 0, x1: 0, y1: 0, at: 0, count: 0 }));
  let flyerCursor = 0;
  const flyerPose: Pose = makePose();
  const target = screenPointToCanvas(COLLECT_TARGET_PX.x, COLLECT_TARGET_PX.y, mirrored);

  let lastNow = -1;
  let lastW = 0; let lastH = 0;
  let startedAt = -1;
  let intensity = 0; let intensityTarget = 0;
  let specialActive = false;
  let finaleLevel = 0;
  let cueBusyUntil = 0;
  let lastMissCaption = -1e9;
  let captionTimer: ReturnType<typeof setTimeout> | null = null;
  let picks: CosmeticPick[] = [];
  let pickCursor = 0;
  let frames = 0; let costSum = 0; let costMax = 0;
  let curCtx: CanvasRenderingContext2D | null = null;
  let curW = 0; let curH = 0; let curPalIdx = 0;
  const input: SceneFrameInput = {
    nowMs: 0, dtMs: 16, intensity: 0, finale: 0, reduced: false, quality: 3, sceneOn: o.sceneEnabled,
  };
  const collectBurst = o.collectBurst !== false;
  const paint: WorldPaintFrame = {
    nowMs: 0, dtMs: 16, progress: 0, finale: 0, reduced: false, quality: 3, sceneOn: o.sceneEnabled,
    bandClip: null, safeClip: null,
  };

  const reduced = (): boolean => o.reducedMotion();
  const anchor = (): JointPoint => ({
    x: 0.5, y: BOTTOM_BAND_START + (desc.goal?.yFrac ?? 0.5) * (1 - BOTTOM_BAND_START),
  });
  const workingPoint = (): JointPoint => o.getJoint() ?? anchor();
  const now = (): number => (lastNow >= 0 ? lastNow : 0);

  /** The visible acknowledgement of a clean rep: a burst — or, under reduced motion, a fade. */
  function burst(at: JointPoint, kind: 'burst' | 'collect', count: number, speed: number): void {
    if (reduced()) {
      // No motion: three soft discs that fade in place.
      for (let i = 0; i < 3; i++) {
        pool.spawn({ x: at.x + (i - 1) * 0.012, y: at.y, vx: 0, vy: 0, lifeMs: 650, kind });
      }
      return;
    }
    const n = Math.max(3, Math.round(count * governor.particleScale));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + i * 0.37;
      const sp = speed * (0.6 + 0.4 * ((i * 7) % 5) / 4);
      pool.spawn({ x: at.x, y: at.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.04, lifeMs: 520 + (i % 4) * 60, kind });
    }
  }

  function caption(text: string, kind: CaptionKind): void {
    if (!o.onCaption) return;
    o.onCaption(text, kind);
    if (captionTimer) clearTimeout(captionTimer);
    captionTimer = setTimeout(() => { o.onCaption?.(null, kind); }, CAPTION_MS);
  }

  const offs: Array<() => void> = [];
  const bus = o.bus;

  offs.push(bus.on('phaseChanged', (p) => {
    const act = Math.max(0, Math.min(desc.actStartsMs.length - 1, p.phaseIndex));
    // While a special moment runs the finale palette holds; the act underneath still advances.
    renderer.setTarget(specialActive ? desc.finale.paletteIndex : act, act, now());
  }));

  offs.push(bus.on('repScored', (p) => {
    const t = now();
    if (p.cueId.startsWith('decoy')) {
      // Holding still on a decoy is the right answer: a small burst, and the goal does not move.
      burst(workingPoint(), 'burst', 4, 0.16);
      return;
    }
    // The goal's highlight is a luminance change, so it asks the flash guard first; if refused,
    // only the motion and the burst play (at a 0.5 s cue cadence that keeps it under 3 a second).
    renderer.onClean(t, flash.tryFlash(t));
    const at = workingPoint();
    burst(at, 'burst', 10, 0.28);
    const a = anchor();
    renderer.addRipple(a.x, a.y, t);
  }));

  offs.push(bus.on('repMissed', () => {
    const t = now();
    renderer.onMiss(t);
    // Gentle: two slow amber drifts and a caption — never red, never a cross, never a buzzer.
    if (!reduced()) {
      const at = workingPoint();
      for (let i = 0; i < 2; i++) pool.spawn({ x: at.x + (i ? 0.02 : -0.02), y: at.y, vx: 0, vy: 0.05, lifeMs: 800, kind: 'ambient' });
    } else {
      const at = workingPoint();
      pool.spawn({ x: at.x, y: at.y, vx: 0, vy: 0, lifeMs: 700, kind: 'ambient' });
    }
    if (t - lastMissCaption > MISS_CAPTION_GAP_MS) {
      lastMissCaption = t;
      caption(desc.captions.miss, 'miss');
    }
  }));

  offs.push(bus.on('decoyIgnored', () => {
    renderer.onFoeSurprise();
    if (desc.captions.decoy) caption(desc.captions.decoy, 'decoy');
  }));

  offs.push(bus.on('collectibleEarned', (p) => {
    const t = now();
    const from = workingPoint();
    if (reduced()) {
      // No flight: the tally pops in place and a soft fade marks the spot.
      pool.spawn({ x: target.x, y: target.y, vx: 0, vy: 0, lifeMs: 700, kind: 'collect' });
      o.onCollectArrive?.(p.count);
      return;
    }
    const f = flyers[flyerCursor]; flyerCursor = (flyerCursor + 1) % FLYER_SLOTS;
    f.live = true; f.x0 = from.x; f.y0 = from.y; f.x1 = target.x; f.y1 = target.y; f.at = t; f.count = p.count;
    if (collectBurst) burst(from, 'collect', 8, 0.22);
  }));

  offs.push(bus.on('streakChanged', (p) => {
    intensityTarget = Math.max(0, Math.min(1, p.streak / Math.max(1, p.windowSize)));
  }));

  offs.push(bus.on('cue', (p) => {
    cueBusyUntil = now() + p.windowMs + 350;
    if (p.cueId.startsWith('decoy')) renderer.onFoeFeint(); // the foe lifts his stick and does not strike
  }));

  offs.push(bus.on('specialStart', () => {
    specialActive = true;
    renderer.setTarget(desc.finale.paletteIndex, renderer.targetAct, now());
    renderer.setCosmeticsHidden(true);
    if (desc.finale.goalPush) renderer.pushGoal(desc.finale.goalPush);
  }));

  offs.push(bus.on('specialEnd', () => {
    specialActive = false;
    renderer.setTarget(renderer.targetAct, renderer.targetAct, now());
    renderer.setCosmeticsHidden(false);
  }));

  offs.push(bus.on('gameEnd', () => { picks = []; }));

  if (o.cosmeticPicks) {
    picks = [...o.cosmeticPicks].sort((a, b) => a.atMs - b.atMs);
  } else if (o.cosmeticSeed !== undefined) {
    const starts = desc.actStartsMs;
    const windows = starts.map((s, i) => {
      const end = i + 1 < starts.length ? starts[i + 1] : s + 10000;
      const span = end - s;
      return { startMs: s + span * 0.15, endMs: end - span * 0.2 };
    });
    picks = pickCosmetics(o.cosmeticSeed, Object.keys(desc.cosmetics), windows, o.cosmeticCount ?? 3);
  }

  const drawParticle = (p: Readonly<Particle>): void => {
    const ctx = curCtx; if (!ctx) return;
    const style = desc.particles[p.kind === 'collect' ? 'collect' : p.kind === 'ambient' ? 'ambient' : 'burst'];
    const life = Math.max(0, p.life / p.maxLife);
    const pal = desc.palettes[curPalIdx] ?? desc.palettes[0];
    const r = Math.max(2, style.radius * curW) * (reduced() ? 1.4 : 0.6 + 0.6 * life);
    ctx.globalAlpha = life * 0.9;
    ctx.fillStyle = pal[style.color];
    ctx.beginPath();
    if (style.shape === 'petal') ctx.ellipse(p.x * curW, p.y * curH, r * 1.5, r * 0.8, p.x * 9, 0, Math.PI * 2);
    else ctx.arc(p.x * curW, p.y * curH, r, 0, Math.PI * 2);
    ctx.fill();
  };

  function drawFlyers(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
    const sp = desc.sprites[desc.collectible.spriteId];
    const pal = desc.palettes[curPalIdx] ?? desc.palettes[0];
    for (const f of flyers) {
      if (!f.live) continue;
      const k = (t - f.at) / FLIGHT_MS;
      if (k >= 1) {
        f.live = false;
        if (collectBurst) burst({ x: f.x1, y: f.y1 }, 'collect', 6, 0.12);
        o.onCollectArrive?.(f.count);
        continue;
      }
      const e = k * k * (3 - 2 * k);
      const cx = (f.x0 + f.x1) / 2; const cy = Math.min(f.y0, f.y1) - 0.12; // arc up and over
      const x = (1 - e) * (1 - e) * f.x0 + 2 * (1 - e) * e * cx + e * e * f.x1;
      const y = (1 - e) * (1 - e) * f.y0 + 2 * (1 - e) * e * cy + e * e * f.y1;
      if (sp) {
        ctx.globalAlpha = 0.35; ctx.fillStyle = pal.glow;
        ctx.beginPath(); ctx.arc(x * w, y * h, h * 0.03, 0, Math.PI * 2); ctx.fill();
        drawSprite(ctx, sp, x * w, y * h + h * 0.02, h * 0.05, pal, 1, flyerPose);
      }
    }
  }

  function scheduleCosmetics(t: number): void {
    if (pickCursor >= picks.length || startedAt < 0) return;
    const pick = picks[pickCursor];
    const elapsed = t - startedAt;
    if (elapsed < pick.atMs) return;
    if (elapsed - pick.atMs > 3500) { pickCursor++; return; } // never found a quiet moment — skip it
    if (specialActive || t < cueBusyUntil) return; // only between cue windows, never in the special moment
    renderer.startCosmetic(pick.cosmeticId, t);
    pickCursor++;
  }

  return {
    renderer,
    governor,
    start(nowMs) { startedAt = nowMs; pickCursor = 0; },
    frame(ctx, w, h, nowMs) {
      const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
      if (startedAt < 0) startedAt = nowMs;
      const dt = lastNow < 0 ? 16 : Math.max(1, Math.min(100, nowMs - lastNow));
      lastNow = nowMs;
      governor.update(dt);
      if (w !== lastW || h !== lastH) { renderer.resize(ctx, w, h); lastW = w; lastH = h; }

      const step = Math.min(1, dt / FINALE_FADE_MS);
      finaleLevel += ((specialActive ? 1 : 0) - finaleLevel) * step * 2;
      intensity += (intensityTarget - intensity) * Math.min(1, dt / 250);
      o.onIntensity?.(intensity);
      renderer.ambientLevel = finaleLevel * (reduced() ? 0.5 : 1);

      input.nowMs = nowMs; input.dtMs = dt; input.intensity = intensity; input.finale = finaleLevel;
      input.reduced = reduced(); input.quality = governor.level; input.sceneOn = o.sceneEnabled;
      scheduleCosmetics(nowMs);
      const painter = o.painter;
      if (painter) {
        const pr = o.progress ? o.progress() : 0;
        paint.nowMs = nowMs; paint.dtMs = dt; paint.progress = Number.isFinite(pr) ? Math.max(0, Math.min(1, pr)) : 0;
        paint.finale = finaleLevel; paint.reduced = input.reduced; paint.quality = input.quality; paint.sceneOn = o.sceneEnabled;
        paint.bandClip = renderer.bandClip; paint.safeClip = renderer.safeClip;
        if (painter.under) { ctx.save(); painter.under(ctx, w, h, paint); ctx.restore(); ctx.globalAlpha = 1; }
      }
      renderer.frame(ctx, input);

      // Particles — REAL frame delta, and reduced motion keeps them (as fades).
      pool.update(dt);
      curCtx = ctx; curW = w; curH = h; curPalIdx = renderer.targetPalette;
      pool.forEachActive(drawParticle);
      drawFlyers(ctx, w, h, nowMs);
      ctx.globalAlpha = 1;
      curCtx = null;
      if (painter?.over) { ctx.save(); painter.over(ctx, w, h, paint); ctx.restore(); ctx.globalAlpha = 1; }

      const cost = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
      frames++; costSum += cost; if (cost > costMax) costMax = cost;
    },
    stats() {
      return { frames, avgFrameMs: frames ? costSum / frames : 0, maxFrameMs: costMax, qualityLevel: governor.level };
    },
    dispose() {
      for (const off of offs) off();
      if (captionTimer) clearTimeout(captionTimer);
      pool.clear();
    },
  };
}

/** Exposed so a game layer can colour non-canvas UI (spotlight, arc, tally) from the same palette. */
export function accentOf(scene: SceneDescription, paletteIndex = 0): string {
  return scene.palettes[paletteIndex]?.accent ?? scene.spotlightColor;
}

export { hexToRgba };
