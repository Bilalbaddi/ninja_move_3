/**
 * renderer.ts — the game-agnostic painted world.
 *
 * Reads a theme's `SceneDescription` (pure data) and draws it on the fun canvas
 * BEHIND the spotlight, orbs and particles, in the same coordinate transform.
 * Vector/canvas primitives only. Geometry (Path2Ds, gradients, the safe clip) is
 * built once per `resize()`; `frame()` allocates nothing.
 *
 * Presentation only: every input is a value some event already carried. Nothing
 * here can reach an engine, a score or a cue.
 *
 * Tiers (see safe-rect.ts): atmosphere (sky wash, soft lights, vignette) is clipped
 * to the bands; elements (ridges, crowd, props, the goal, ambient, cosmetics) are
 * clipped to the safe cells — bands and side strips minus every HUD region and the
 * centre cue region.
 */
import { createSeededRandom } from '../prng';
import { makePose, drawSprite, type Pose } from './sprites';
import { oscillate01 } from './flash-guard';
import {
  ATMOSPHERE_MAX_ALPHA, BACKDROP_MAX_ALPHA, BOTTOM_BAND_START, EDGE_STRIP, TOP_BAND_END,
  buildBandCells, buildSafeCells,
} from './safe-rect';
import type {
  ActPalette, BackdropLayer, Band, ColorKey, CosmeticDef, NRect, RidgeProfile, SceneDescription,
} from './types';

/** Cross-fade length at an act boundary. */
export const CROSSFADE_MS = 800;
const AMBIENT_MAX = 48;
const RIPPLE_SLOTS = 4;
const COSMETIC_SLOTS = 2;

interface Pass { pal: number; act: number; w: number }

interface RidgeGeo { path: Path2D; tileW: number }
interface CrowdGeo { rows: Path2D[] }
interface StripeGeo { path: Path2D; tileW: number }
interface LayerGeo {
  ridge?: RidgeGeo; crowd?: CrowdGeo; stripes?: StripeGeo;
  /** sky: one gradient per palette. lights: one per (palette, point). */
  sky?: CanvasGradient[]; glows?: CanvasGradient[][];
}

interface Ripple { x: number; y: number; at: number; live: boolean; big: boolean }
interface ActiveCosmetic { def: CosmeticDef; sprite: string; at: number; live: boolean }

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t: number): number => t * t * (3 - 2 * t);

/** `#rrggbb` → `rgba(r,g,b,a)`. Palettes must be 6-digit hex. */
export function hexToRgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function actVisible(acts: readonly number[] | undefined, act: number): boolean {
  return !acts || acts.indexOf(act) !== -1;
}

/** Height samples (u, h) with u,h in 0..1, periodic for tiling. */
function ridgePoints(profile: RidgeProfile, seed: number): number[] {
  const rnd = createSeededRandom(seed);
  const pts: number[] = [];
  const TAU = Math.PI * 2;
  const p1 = rnd(); const p2 = rnd();
  if (profile === 'dunes' || profile === 'rolling') {
    const amp = profile === 'dunes' ? 0.32 : 0.22;
    const cycles = profile === 'dunes' ? 2 : 3;
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const h = 0.55 + amp * Math.sin(TAU * (u * cycles + p1)) + 0.13 * Math.sin(TAU * (u * cycles * 2 + p2));
      pts.push(u, clamp01(h));
    }
  } else if (profile === 'jagged' || profile === 'gorge') {
    const n = 11;
    for (let i = 0; i < n; i++) {
      pts.push(i / n, 0.25 + 0.2 * rnd());
      pts.push((i + 0.5) / n, 0.65 + 0.35 * rnd());
    }
    pts.push(1, pts[1]);
  } else if (profile === 'crenellated') {
    const teeth = 22;
    for (let i = 0; i < teeth; i++) {
      const tower = i % 7 === 3;
      const hi = tower ? 1 : 0.68;
      pts.push(i / teeth, 0.42, i / teeth, hi, (i + 0.5) / teeth, hi, (i + 0.5) / teeth, 0.42);
    }
    pts.push(1, 0.42);
  } else if (profile === 'rows') {
    for (let i = 0; i <= 24; i++) pts.push(i / 24, i % 2 === 0 ? 0.7 : 0.5);
  } else {
    pts.push(0, 1, 1, 1);
  }
  return pts;
}

/** Resolves which pass palette owns a colour slot. */
function col(pal: ActPalette, k: ColorKey): string { return pal[k]; }

export interface SceneFrameInput {
  nowMs: number;
  dtMs: number;
  /** 0..1 — the streak's charge; drives crowd bob and glow. */
  intensity: number;
  /** 0..1 — finale blend (eased by the caller's timeline). */
  finale: number;
  reduced: boolean;
  /** QualityGovernor level: < 2 stops drift, bob and the ambient field. */
  quality: number;
  /** Whether the joint spotlight for the goal's "you" marker etc. should glow at this level. */
  sceneOn: boolean;
}

export class SceneRenderer {
  readonly desc: SceneDescription;
  private readonly mirrored: boolean;
  private w = 0;
  private h = 0;
  private safePath: Path2D | null = null;
  private bandPath: Path2D | null = null;
  /** Exposed for the safe-rect test: the cells the element clip is built from. */
  safeCells: NRect[] = [];
  private geo: LayerGeo[] = [];
  private vignette: CanvasGradient | null = null;
  private frostPath: Path2D | null = null;
  private frostInner: Path2D | null = null;

  // Act / palette timeline.
  private fromPal = 0; private fromAct = 0;
  private toPal = 0; private toAct = 0;
  private fadeStartMs = -1e9;
  private readonly passes: Pass[] = [{ pal: 0, act: 0, w: 1 }, { pal: 0, act: 0, w: 0 }];
  private passCount = 1;

  // Goal model.
  private v: number;
  private vShown: number;
  cleanCount = 0;
  missCount = 0;
  private readonly poseYou: Pose = makePose();
  private readonly poseFoe: Pose = makePose();
  private glint = 0; // goal-line highlight, 0..1, decays
  private roar = 0; // crowd roar on a clean rep, 0..1, decays
  private slipAt = -1e9;
  private lungeAt = -1e9;
  private surprise = 0;

  // Ambient field.
  private readonly ax = new Float32Array(AMBIENT_MAX);
  private readonly ay = new Float32Array(AMBIENT_MAX);
  private readonly avx = new Float32Array(AMBIENT_MAX);
  private readonly avy = new Float32Array(AMBIENT_MAX);
  private readonly aph = new Float32Array(AMBIENT_MAX);
  private readonly asz = new Float32Array(AMBIENT_MAX);
  private ambientSeeded = false;
  private readonly rnd: () => number;

  private readonly ripples: Ripple[] = Array.from({ length: RIPPLE_SLOTS }, () => ({ x: 0, y: 0, at: 0, live: false, big: false }));
  private rippleCursor = 0;
  private readonly cosmetics: ActiveCosmetic[] = Array.from({ length: COSMETIC_SLOTS }, () => ({
    def: null as unknown as CosmeticDef, sprite: '', at: 0, live: false,
  }));
  private cosmeticFade = 1;

  constructor(desc: SceneDescription, mirrored = true) {
    this.desc = desc;
    this.mirrored = mirrored;
    this.v = desc.goal?.start ?? 0;
    this.vShown = desc.goal?.start ?? 0;
    this.rnd = createSeededRandom(0x5eed);
  }

  // ── timeline ────────────────────────────────────────────────────────────
  /** Begin a cross-fade to (palette, act). No-op if that is already the target. */
  setTarget(palIdx: number, actIdx: number, nowMs: number): void {
    const p = Math.max(0, Math.min(this.desc.palettes.length - 1, palIdx));
    if (p === this.toPal && actIdx === this.toAct) return;
    this.fromPal = this.toPal; this.fromAct = this.toAct;
    this.toPal = p; this.toAct = actIdx;
    this.fadeStartMs = nowMs;
  }

  /** The band clip (atmosphere tier), built on `resize()` — for a game's own `painter` hook. */
  get bandClip(): Path2D | null { return this.bandPath; }
  /** The safe-cell clip (element tier), built on `resize()` — for a game's own `painter` hook. */
  get safeClip(): Path2D | null { return this.safePath; }

  get targetPalette(): number { return this.toPal; }
  get targetAct(): number { return this.toAct; }

  // ── goal model (presentation only) ──────────────────────────────────────
  /** Once true, the goal value no longer moves — see `freezeGoal()`. */
  private goalFrozen = false;

  /** `glint` = the flash guard allowed a luminance highlight on the goal; when refused only motion plays. */
  onClean(nowMs: number, glint = true): void {
    if (this.goalFrozen) return;
    const g = this.desc.goal;
    this.cleanCount++;
    if (g) this.v = clamp01(this.v + g.stepClean);
    this.poseYou.pulse = 1; this.poseFoe.strike = 1; this.poseYou.bob = 1;
    if (glint) this.glint = 1;
    this.roar = 1;
    this.slipAt = nowMs;
  }

  onMiss(nowMs: number): void {
    if (this.goalFrozen) return;
    const g = this.desc.goal;
    this.missCount++;
    if (g) this.v = clamp01(this.v + g.stepMiss);
    this.poseYou.sway = 1;
    this.lungeAt = nowMs; // a defender / rival reaches, gently — never a punishment
  }

  /** The feint: the foe lifts its arm and does not strike; then looks surprised at the steady answer. */
  onFoeSurprise(): void { this.surprise = 1; this.poseFoe.lunge = 1; }

  /** The feint: the foe lifts his stick on a decoy cue and does not strike. */
  onFoeFeint(): void { this.poseFoe.lunge = 1; }

  /** Push the goal during the finale (e.g. the fire races toward the champion). */
  pushGoal(delta: number): void { if (!this.goalFrozen && this.desc.goal) this.v = clamp01(this.v + delta); }

  /**
   * Stop the goal moving or drifting for good — a stake that never resolves
   * reads as unfinished. Called once, near the end of a run, so the last
   * frame of play says who took it: `vShown` keeps easing toward the
   * now-fixed `v` (so it visibly settles rather than snapping), but nothing
   * can move `v` again afterwards. Idempotent; presentation only, never
   * read by any scoring path.
   */
  freezeGoal(): void { this.goalFrozen = true; }

  get goalValue(): number { return this.v; }
  get goalShown(): number { return this.vShown; }

  addRipple(nx: number, ny: number, nowMs: number, big = false): void {
    const r = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % RIPPLE_SLOTS;
    r.x = nx; r.y = ny; r.at = nowMs; r.live = true; r.big = big;
  }

  startCosmetic(id: string, nowMs: number): boolean {
    const def = this.desc.cosmetics[id];
    if (!def) return false;
    for (const c of this.cosmetics) {
      if (!c.live) { c.def = def; c.sprite = def.sprite; c.at = nowMs; c.live = true; return true; }
    }
    return false;
  }

  get activeCosmeticCount(): number {
    let n = 0;
    for (const c of this.cosmetics) if (c.live) n++;
    return n;
  }

  /** Fade cosmetics out fast (the special moment begins). */
  setCosmeticsHidden(hidden: boolean): void { this.cosmeticFade = hidden ? 0 : 1; }

  // ── geometry ────────────────────────────────────────────────────────────
  resize(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    this.w = w; this.h = h;
    const toPath = (cells: readonly NRect[]): Path2D => {
      const p = new Path2D();
      for (const c of cells) p.rect(c.x * w, c.y * h, c.w * w, c.h * h);
      return p;
    };
    this.safeCells = buildSafeCells(this.mirrored);
    this.safePath = toPath(this.safeCells);
    this.bandPath = toPath(buildBandCells());
    const pals = this.desc.palettes;
    this.geo = this.desc.backdrop.map((layer): LayerGeo => this.buildLayer(ctx, layer, pals));
    const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.9)');
    this.vignette = vg;
    this.buildFrost();
    this.ambientSeeded = false;
  }

  private bandTop(b: Band): number { return b === 'top' ? 0 : b === 'bottom' ? BOTTOM_BAND_START * this.h : 0; }
  private bandH(b: Band): number {
    return b === 'top' ? TOP_BAND_END * this.h : b === 'bottom' ? (1 - BOTTOM_BAND_START) * this.h : this.h;
  }

  private buildLayer(ctx: CanvasRenderingContext2D, layer: BackdropLayer, pals: readonly ActPalette[]): LayerGeo {
    const { w } = this;
    const geo: LayerGeo = {};
    if (layer.kind === 'sky') {
      const y0 = this.bandTop(layer.band); const bh = this.bandH(layer.band);
      geo.sky = pals.map((p) => {
        const g = ctx.createLinearGradient(0, y0, 0, y0 + bh);
        if (layer.band === 'top') { g.addColorStop(0, p.skyTop); g.addColorStop(1, p.skyBottom); }
        else { g.addColorStop(0, p.skyBottom); g.addColorStop(1, p.ground); }
        return g;
      });
    } else if (layer.kind === 'lights') {
      geo.glows = pals.map((p) => layer.points.map((pt) => {
        const cx = pt.x * w; const cy = (this.bandTop(layer.band) + pt.y * this.bandH(layer.band)); const r = pt.r * w;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, hexToRgba(p[pt.color], 0.95));
        g.addColorStop(0.35, hexToRgba(p[pt.color], 0.35));
        g.addColorStop(1, hexToRgba(p[pt.color], 0));
        return g;
      }));
    } else if (layer.kind === 'ridge') {
      geo.ridge = this.buildRidge(layer);
    } else if (layer.kind === 'crowd') {
      geo.crowd = this.buildCrowd(layer);
    } else if (layer.kind === 'stripes') {
      geo.stripes = this.buildStripes(layer);
    }
    return geo;
  }

  private buildRidge(layer: Extract<BackdropLayer, { kind: 'ridge' }>): RidgeGeo {
    const { w, h } = this;
    const pts = ridgePoints(layer.profile, layer.seed);
    const path = new Path2D();
    if (layer.band === 'edge') {
      // Left wall: inner boundary depth = h * heightFrac * w, drawn top→bottom. The right wall is mirrored at draw time.
      const depth = layer.heightFrac * w;
      path.moveTo(0, 0);
      for (let i = 0; i < pts.length; i += 2) path.lineTo(pts[i + 1] * depth, pts[i] * h);
      path.lineTo(0, h);
      path.closePath();
      return { path, tileW: w };
    }
    const bandTop = this.bandTop(layer.band); const bh = this.bandH(layer.band);
    const base = bandTop + layer.baseFrac * bh;
    const amp = layer.heightFrac * h;
    path.moveTo(0, base);
    for (let i = 0; i < pts.length; i += 2) path.lineTo(pts[i] * w, base - pts[i + 1] * amp);
    path.lineTo(w, base);
    path.lineTo(w, this.h + 2);
    path.lineTo(0, this.h + 2);
    path.closePath();
    return { path, tileW: w };
  }

  private buildCrowd(layer: Extract<BackdropLayer, { kind: 'crowd' }>): CrowdGeo {
    const { w, h } = this;
    const rnd = createSeededRandom(layer.seed);
    const rows: Path2D[] = [];
    const bandTop = this.bandTop(layer.band); const bh = this.bandH(layer.band);
    const size = layer.heightFrac * h;
    for (let r = 0; r < layer.rows; r++) {
      const p = new Path2D();
      const rowScale = 1 - r * 0.14;
      const baseY = bandTop + layer.baseFrac * bh - r * size * 0.42;
      for (let i = 0; i < layer.count; i++) {
        const jitter = (rnd() - 0.5) * 0.4;
        const hh = size * rowScale * (0.85 + rnd() * 0.3);
        let cx: number; let cy: number;
        if (layer.band === 'edge') {
          // A column of spectators up the side strip (left; the right column is mirrored at draw time).
          cx = (0.02 + 0.09 * ((r + 0.5) / layer.rows)) * w;
          cy = h * (0.27 + 0.56 * ((i + 0.5 + jitter) / layer.count));
        } else {
          cx = ((i + 0.5 + jitter) / layer.count) * w;
          cy = baseY;
        }
        const bodyW = hh * 0.55;
        p.ellipse(cx, cy - hh * 0.62, hh * 0.19, hh * 0.19, 0, 0, Math.PI * 2);
        p.ellipse(cx, cy - hh * 0.22, bodyW * 0.5, hh * 0.27, 0, 0, Math.PI * 2);
      }
      rows.push(p);
    }
    return { rows };
  }

  private buildStripes(layer: Extract<BackdropLayer, { kind: 'stripes' }>): StripeGeo {
    const { w, h } = this;
    const rnd = createSeededRandom(layer.count * 7919);
    const path = new Path2D();
    const bandTop = this.bandTop(layer.band); const bh = this.bandH(layer.band);
    const y0 = bandTop + layer.baseFrac * bh;
    const span = layer.heightFrac * h;
    const thick = Math.max(2, h * 0.0035);
    for (let i = 0; i < layer.count; i++) {
      const y = y0 + (i / Math.max(1, layer.count - 1)) * span;
      const segs = 3 + Math.floor(rnd() * 3);
      for (let s = 0; s < segs; s++) {
        const len = w * (0.08 + rnd() * 0.16);
        const x = ((s + rnd() * 0.6) / segs) * w;
        path.rect(x, y, Math.min(len, w - x), thick);
      }
    }
    return { path, tileW: w };
  }

  private buildFrost(): void {
    const { w, h } = this;
    const rnd = createSeededRandom(0xf0057);
    const maxW = EDGE_STRIP * w;
    const outer = new Path2D(); const inner = new Path2D();
    outer.moveTo(0, 0); inner.moveTo(0, 0);
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const y = (i / n) * h;
      const spike = i % 2 === 0 ? 0.55 + rnd() * 0.45 : 0.25 + rnd() * 0.25;
      outer.lineTo(maxW * spike, y);
      inner.lineTo(maxW * spike * 0.55, y);
    }
    outer.lineTo(0, h); outer.closePath();
    inner.lineTo(0, h); inner.closePath();
    this.frostPath = outer; this.frostInner = inner;
  }

  // ── drawing ─────────────────────────────────────────────────────────────
  /** Draws the whole painted world for one frame. `ctx` is the fun canvas. */
  frame(ctx: CanvasRenderingContext2D, f: SceneFrameInput): void {
    if (!f.sceneOn || !this.safePath || !this.bandPath) return;
    const { nowMs, dtMs } = f;
    this.stepModel(f);

    // Which palette passes are live?
    const t = smooth(clamp01((nowMs - this.fadeStartMs) / CROSSFADE_MS));
    if (t >= 1) {
      this.passes[0].pal = this.toPal; this.passes[0].act = this.toAct; this.passes[0].w = 1;
      this.passCount = 1;
    } else {
      this.passes[0].pal = this.fromPal; this.passes[0].act = this.fromAct; this.passes[0].w = 1 - t;
      this.passes[1].pal = this.toPal; this.passes[1].act = this.toAct; this.passes[1].w = t;
      this.passCount = 2;
    }

    const drift = !f.reduced && f.quality >= 2;
    const seconds = nowMs / 1000;

    ctx.save();
    // 1. Atmosphere — bands only.
    ctx.clip(this.bandPath);
    if (this.atmosphereOn) {
    for (let pi = 0; pi < this.passCount; pi++) {
      const ps = this.passes[pi];
      for (let i = 0; i < this.desc.backdrop.length; i++) {
        const layer = this.desc.backdrop[i];
        if (!actVisible('acts' in layer ? layer.acts : undefined, ps.act)) continue;
        if (layer.kind === 'sky') this.drawSky(ctx, i, layer, ps);
        else if (layer.kind === 'lights') this.drawLights(ctx, i, layer, ps, nowMs, f);
      }
    }
    ctx.globalAlpha = ATMOSPHERE_MAX_ALPHA * 0.8;
    ctx.fillStyle = this.vignette as CanvasGradient;
    ctx.fillRect(0, 0, this.w, this.h);
    }
    ctx.restore();

    // 2. Elements — safe cells only.
    ctx.save();
    ctx.clip(this.safePath);
    for (let pi = 0; pi < this.passCount; pi++) {
      const ps = this.passes[pi];
      const pal = this.desc.palettes[ps.pal];
      for (let i = 0; i < this.desc.backdrop.length; i++) {
        const layer = this.desc.backdrop[i];
        if (!actVisible('acts' in layer ? layer.acts : undefined, ps.act)) continue;
        switch (layer.kind) {
          case 'ridge': this.drawRidge(ctx, i, layer, pal, ps.w, seconds, drift); break;
          case 'crowd': this.drawCrowd(ctx, i, layer, pal, ps.w, seconds, f); break;
          case 'stripes': this.drawStripes(ctx, i, layer, pal, ps.w, seconds, drift); break;
          case 'props': this.drawProps(ctx, layer, pal, ps.w, seconds, f); break;
          default: break;
        }
      }
      this.drawGoal(ctx, pal, ps.w, nowMs, f);
      this.drawAmbient(ctx, pal, ps.w, dtMs, f);
      this.drawCosmetics(ctx, pal, ps.w, nowMs, f);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Advance the goal's smoothing, pose decay and drift. Deterministic in dt. */
  private stepModel(f: SceneFrameInput): void {
    const dt = Math.max(0, Math.min(100, f.dtMs)) / 1000;
    const g = this.desc.goal;
    // soft catch-up both ways — frozen, the goal stops drifting but vShown
    // keeps easing toward it, so a just-frozen value visibly settles.
    if (!this.goalFrozen && g) {
      this.v = clamp01(this.v + (g.neutral - this.v) * Math.min(1, g.driftPerS * dt));
    }
    this.vShown += (this.v - this.vShown) * Math.min(1, dt * (f.reduced ? 12 : 5));
    const decay = Math.min(1, dt * 3.2);
    const p = this.poseYou; const q = this.poseFoe;
    p.pulse -= p.pulse * decay; p.sway -= p.sway * decay; p.bob -= p.bob * decay;
    q.strike -= q.strike * Math.min(1, dt * 5); q.lunge -= q.lunge * Math.min(1, dt * 1.6);
    this.glint -= this.glint * Math.min(1, dt * 2.5);
    this.roar -= this.roar * Math.min(1, dt * 2.2);
    this.surprise -= this.surprise * Math.min(1, dt * 1.8);
  }

  private drawSky(ctx: CanvasRenderingContext2D, i: number, layer: Extract<BackdropLayer, { kind: 'sky' }>, ps: Pass): void {
    const grads = this.geo[i].sky; if (!grads) return;
    const y0 = this.bandTop(layer.band); const bh = this.bandH(layer.band);
    ctx.globalAlpha = Math.min(layer.alpha, ATMOSPHERE_MAX_ALPHA) * ps.w;
    ctx.fillStyle = grads[ps.pal];
    ctx.fillRect(0, y0, this.w, bh);
  }

  private drawLights(
    ctx: CanvasRenderingContext2D, i: number, layer: Extract<BackdropLayer, { kind: 'lights' }>, ps: Pass,
    nowMs: number, f: SceneFrameInput,
  ): void {
    const gl = this.geo[i].glows; if (!gl) return;
    const grads = gl[ps.pal];
    const top = this.bandTop(layer.band); const bh = this.bandH(layer.band);
    for (let k = 0; k < layer.points.length; k++) {
      const pt = layer.points[k];
      const flick = layer.flickerHz && !f.reduced ? 0.8 + 0.2 * oscillate01(nowMs, layer.flickerHz, k * 1.7) : 1;
      ctx.globalAlpha = Math.min(layer.alpha, ATMOSPHERE_MAX_ALPHA) * ps.w * flick * (0.85 + 0.3 * f.intensity);
      ctx.fillStyle = grads[k];
      const r = pt.r * this.w;
      ctx.fillRect(pt.x * this.w - r, top + pt.y * bh - r, r * 2, r * 2);
    }
  }

  private drawRidge(
    ctx: CanvasRenderingContext2D, i: number, layer: Extract<BackdropLayer, { kind: 'ridge' }>, pal: ActPalette,
    wgt: number, seconds: number, drift: boolean,
  ): void {
    const g = this.geo[i].ridge; if (!g) return;
    ctx.globalAlpha = Math.min(layer.alpha, BACKDROP_MAX_ALPHA) * wgt;
    ctx.fillStyle = col(pal, layer.color);
    if (layer.band === 'edge') {
      ctx.fill(g.path);
      ctx.save();
      ctx.translate(this.w, 0); ctx.scale(-1, 1);
      ctx.fill(g.path);
      ctx.restore();
      return;
    }
    const off = drift && layer.parallax !== 0 ? (seconds * layer.parallax) % g.tileW : 0;
    ctx.save();
    ctx.translate(off, 0); ctx.fill(g.path);
    ctx.translate(off > 0 ? -g.tileW : g.tileW, 0); ctx.fill(g.path);
    ctx.restore();
  }

  private drawCrowd(
    ctx: CanvasRenderingContext2D, i: number, layer: Extract<BackdropLayer, { kind: 'crowd' }>, pal: ActPalette,
    wgt: number, seconds: number, f: SceneFrameInput,
  ): void {
    const g = this.geo[i].crowd; if (!g) return;
    ctx.fillStyle = col(pal, layer.color);
    ctx.globalAlpha = Math.min(layer.alpha, BACKDROP_MAX_ALPHA) * wgt;
    const amp = f.reduced || f.quality < 2 ? 0 : this.h * 0.004 * (0.4 + 1.6 * f.intensity + 2 * this.roar);
    for (let r = 0; r < g.rows.length; r++) {
      const bob = amp * Math.sin(seconds * (3.2 + r * 0.7) + r);
      ctx.save();
      ctx.translate(0, bob);
      ctx.fill(g.rows[r]);
      if (layer.band === 'edge') { ctx.translate(this.w, 0); ctx.scale(-1, 1); ctx.fill(g.rows[r]); }
      ctx.restore();
    }
  }

  private drawStripes(
    ctx: CanvasRenderingContext2D, i: number, layer: Extract<BackdropLayer, { kind: 'stripes' }>, pal: ActPalette,
    wgt: number, seconds: number, drift: boolean,
  ): void {
    const g = this.geo[i].stripes; if (!g) return;
    ctx.globalAlpha = Math.min(layer.alpha, BACKDROP_MAX_ALPHA) * wgt;
    ctx.fillStyle = col(pal, layer.color);
    const off = drift && layer.parallax !== 0 ? (seconds * layer.parallax) % g.tileW : 0;
    ctx.save();
    ctx.translate(off, 0); ctx.fill(g.path);
    ctx.translate(off > 0 ? -g.tileW : g.tileW, 0); ctx.fill(g.path);
    ctx.restore();
  }

  private drawProps(
    ctx: CanvasRenderingContext2D, layer: Extract<BackdropLayer, { kind: 'props' }>, pal: ActPalette,
    wgt: number, seconds: number, f: SceneFrameInput,
  ): void {
    const top = this.bandTop(layer.band); const bh = this.bandH(layer.band);
    for (let k = 0; k < layer.items.length; k++) {
      const it = layer.items[k];
      const sp = this.desc.sprites[it.sprite]; if (!sp) continue;
      const pose = this.poseYou;
      const sway = it.sway && !f.reduced ? 0.5 + 0.5 * Math.sin(seconds * 1.6 + k) : 0;
      const saved = pose.sway; pose.sway = sway;
      drawSprite(ctx, sp, it.x * this.w, top + it.y * bh, it.heightFrac * this.h, pal,
        Math.min(layer.alpha, BACKDROP_MAX_ALPHA) * wgt, pose);
      pose.sway = saved;
    }
  }

  // ── goal ────────────────────────────────────────────────────────────────
  private drawGoal(ctx: CanvasRenderingContext2D, pal: ActPalette, wgt: number, nowMs: number, f: SceneFrameInput): void {
    const g = this.desc.goal;
    if (!g) return;
    const { w, h } = this;
    const top = this.bandTop(g.band); const bh = this.bandH(g.band);
    const y = top + g.yFrac * bh;
    const sz = g.heightFrac * h;
    const sprites = this.desc.sprites;
    const you = g.you ? sprites[g.you] : undefined;
    const foe = g.foe ? sprites[g.foe] : undefined;
    const mid = g.mid ? sprites[g.mid] : undefined;
    const bob = f.reduced ? 0 : Math.sin(nowMs / 420) * 0.5 + 0.5;
    const vs = this.vShown;

    if (g.kind === 'tug') {
      const x0 = 0.2 * w; const x1 = 0.8 * w;
      const barH = Math.max(6, h * 0.012);
      ctx.globalAlpha = 0.5 * wgt; ctx.fillStyle = col(pal, 'ink');
      ctx.fillRect(x0, y - barH / 2, x1 - x0, barH);
      const fx = x0 + (x1 - x0) * vs;
      ctx.globalAlpha = 0.9 * wgt; ctx.fillStyle = col(pal, 'accent');
      ctx.fillRect(x0, y - barH / 2, fx - x0, barH);
      if (you) drawSprite(ctx, you, x0 - sz * 0.15, y + barH, sz * 0.75, pal, 0.9 * wgt, this.poseYou);
      if (foe) drawSprite(ctx, foe, x1 + sz * 0.1, y + barH * 1.5, sz * 1.15, pal, 0.95 * wgt, this.poseFoe, true);
      if (mid) {
        this.poseYou.bob = Math.max(this.poseYou.bob, bob * 0.3);
        drawSprite(ctx, mid, fx, y + barH * 0.5, sz * (0.9 + 0.25 * this.glint), pal, 0.95 * wgt, this.poseYou);
      }
    } else if (g.kind === 'lane-race') {
      const youX = w * (0.28 + 0.46 * vs);
      const rivalX = w * (0.28 + 0.46 * (1 - vs));
      const bobPx = f.reduced ? 0 : Math.sin(nowMs / 300) * h * 0.002;
      // wake lines
      ctx.globalAlpha = 0.35 * wgt; ctx.fillStyle = col(pal, 'light');
      ctx.fillRect(youX - sz * 1.1, y + h * 0.006, sz * 0.9, 2);
      ctx.fillRect(rivalX - sz * 1.0, y - sz * 0.6 + h * 0.006, sz * 0.8, 2);
      if (foe) drawSprite(ctx, foe, rivalX, y - sz * 0.6 + bobPx, sz * 0.8, pal, 0.85 * wgt, this.poseFoe);
      if (you) drawSprite(ctx, you, youX, y + bobPx, sz, pal, 0.95 * wgt, this.poseYou);
    } else if (g.kind === 'foe-line') {
      const n = Math.max(1, g.count);
      const cursor = this.cleanCount % n;
      const sinceSlip = nowMs - this.slipAt;
      const sinceLunge = nowMs - this.lungeAt;
      for (let i = 0; i < n; i++) {
        // In the finale the line closes in toward the middle.
        const spread = 0.68 * (1 - 0.3 * this.ambientLevel);
        const x = w * (0.5 - spread / 2 + (spread * (i + 0.5)) / n);
        const slipped = i < cursor;
        const active = i === cursor;
        const pose = this.poseFoe;
        let lunge = 0;
        if (active && sinceLunge < 700) lunge = 1 - sinceLunge / 700; // a miss: it reaches, gently
        const justSlipped = i === (cursor - 1 + n) % n && sinceSlip < 600 && this.cleanCount > 0;
        if (justSlipped) lunge = Math.sin((sinceSlip / 600) * Math.PI); // lunges, grabs air
        const saved = pose.lunge; pose.lunge = f.reduced ? lunge * 0.5 : lunge;
        const lean = slipped || justSlipped ? 0.55 : 1;
        if (foe) drawSprite(ctx, foe, x + (slipped ? sz * 0.12 : 0), y, sz * (active ? 1 : 0.92), pal, 0.85 * wgt * lean, pose, i % 2 === 1);
        pose.lunge = saved;
      }
      if (you) {
        const spreadY = 0.68 * (1 - 0.3 * this.ambientLevel);
        const rx = w * (0.5 - spreadY / 2 + (spreadY * (cursor + 0.5)) / n);
        const duck = f.reduced ? 0 : Math.max(0, 1 - sinceSlip / 500) * sz * 0.12;
        drawSprite(ctx, you, rx + (sinceSlip < 400 ? sz * 0.25 : 0), y + sz * 0.55 + duck, sz * 0.8, pal, 0.95 * wgt, this.poseYou);
      }
    } else if (g.kind === 'rows') {
      const rows = Math.max(1, g.count);
      const youRow = Math.min(rows - 1, Math.floor(vs * rows + 1e-6));
      const perRow = 5;
      for (let r = 0; r < rows; r++) {
        const rs = sz * (0.62 + 0.38 * (r / Math.max(1, rows - 1)));
        const ry = y - (rows - 1 - r) * sz * 0.34;
        const claps = f.reduced ? 0 : 0.5 + 0.5 * Math.sin(nowMs / (330 - 90 * f.intensity) + r);
        for (let i = 0; i < perRow; i++) {
          const x = w * (0.2 + (0.6 * (i + 0.5)) / perRow);
          const isYou = r === youRow && i === 2;
          const pose = this.poseFoe;
          const savedB = pose.bob; pose.bob = claps * (0.4 + f.intensity * 0.6);
          if (foe && !isYou) drawSprite(ctx, foe, x, ry, rs, pal, 0.8 * wgt, pose, i % 2 === 1);
          pose.bob = savedB;
          if (isYou && you) {
            ctx.globalAlpha = (0.35 + 0.3 * this.glint) * wgt; ctx.fillStyle = col(pal, 'glow');
            ctx.beginPath(); ctx.ellipse(x, ry + 2, rs * 0.55, rs * 0.12, 0, 0, Math.PI * 2); ctx.fill();
            drawSprite(ctx, you, x, ry, rs * 1.08, pal, 1 * wgt, this.poseYou);
          }
        }
      }
    } else {
      // creep: frost from the edges; every clean rep pushes it back.
      const fp = this.frostPath; const fi = this.frostInner;
      if (fp && fi && g.edgeFrost !== false) {
        const cover = clamp01(0.08 + vs * 0.92);
        ctx.save();
        for (let side = 0; side < 2; side++) {
          ctx.save();
          if (side === 1) { ctx.translate(w, 0); ctx.scale(-1, 1); }
          ctx.scale(cover, 1);
          ctx.globalAlpha = BACKDROP_MAX_ALPHA * wgt; ctx.fillStyle = col(pal, 'light');
          ctx.fill(fp);
          ctx.globalAlpha = 0.5 * wgt; ctx.fillStyle = col(pal, 'light');
          ctx.fill(fi);
          ctx.restore();
        }
      }
      if (you) {
        const warm = this.poseYou.pulse;
        ctx.globalAlpha = (0.2 + 0.5 * warm) * wgt; ctx.fillStyle = col(pal, 'glow');
        ctx.beginPath(); ctx.ellipse(w * 0.5, y - sz * 0.4, sz * (0.55 + 0.35 * warm), sz * (0.6 + 0.35 * warm), 0, 0, Math.PI * 2); ctx.fill();
        drawSprite(ctx, you, w * 0.5, y, sz, pal, 0.95 * wgt, this.poseYou);
      }
    }

    // goal-line ripples (drum strike, warmth pulse, ...)
    for (let r = 0; r < this.ripples.length; r++) {
      const rp = this.ripples[r]; if (!rp.live) continue;
      const age = (nowMs - rp.at) / 700;
      if (age >= 1) { rp.live = false; continue; }
      const rad = (f.reduced ? 0.03 : 0.02 + 0.07 * age) * w * (rp.big ? 1.4 : 1);
      ctx.globalAlpha = (1 - age) * 0.6 * wgt;
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.strokeStyle = col(pal, 'accent');
      ctx.beginPath(); ctx.arc(rp.x * w, rp.y * h, rad, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // ── finale ambient ──────────────────────────────────────────────────────
  private seedAmbient(): void {
    const kind = this.desc.finale.ambient;
    const n = Math.min(AMBIENT_MAX, kind.count);
    for (let i = 0; i < AMBIENT_MAX; i++) {
      const edge = kind.edgeOnly;
      const side = this.rnd() < 0.5 ? 0 : 1;
      const xEdge = EDGE_STRIP * this.rnd();
      this.ax[i] = edge ? (side === 0 ? xEdge : 1 - xEdge) : this.rnd();
      this.ay[i] = this.rnd();
      this.aph[i] = this.rnd() * 6.28;
      this.asz[i] = 0.6 + this.rnd() * 0.8;
      this.avx[i] = 0; this.avy[i] = 0;
    }
    void n;
    this.ambientSeeded = true;
  }

  /** Audit hook: false skips the atmosphere so a pixel test can see the elements alone. */
  atmosphereOn = true;

  /** Finale blend 0..1 is set by the runtime through `ambientLevel`. */
  ambientLevel = 0;

  private drawAmbient(ctx: CanvasRenderingContext2D, pal: ActPalette, wgt: number, dtMs: number, f: SceneFrameInput): void {
    if (this.ambientLevel <= 0.01 || f.quality < 2) return;
    if (!this.ambientSeeded) this.seedAmbient();
    const a = this.desc.finale.ambient;
    const count = Math.round(Math.min(AMBIENT_MAX, a.count) * (f.quality >= 3 ? 1 : 0.5));
    const dt = Math.min(0.1, dtMs / 1000) * (f.reduced ? 0.25 : 1);
    ctx.fillStyle = col(pal, a.color);
    ctx.strokeStyle = col(pal, a.color);
    const { w, h } = this;
    for (let i = 0; i < count; i++) {
      let x = this.ax[i]; let y = this.ay[i];
      const ph = this.aph[i]; const s = this.asz[i];
      switch (a.kind) {
        case 'embers': y -= dt * 0.16 * s; x += Math.sin(ph + y * 9) * dt * 0.03; break;
        case 'petals': y += dt * 0.09 * s; x += Math.sin(ph + y * 7) * dt * 0.06; break;
        case 'snow': y += dt * 0.12 * s; x += dt * 0.05 * s + Math.sin(ph + y * 5) * dt * 0.02; break;
        case 'wind': x += dt * 0.55 * s; break;
        case 'bunting': break;
      }
      if (y < -0.02) y = 1.02; if (y > 1.02) y = -0.02;
      if (x > 1.02) x = -0.02; if (x < -0.02) x = 1.02;
      this.ax[i] = x; this.ay[i] = y;
      ctx.globalAlpha = this.ambientLevel * wgt * (0.35 + 0.35 * Math.sin(ph * 3 + y * 6) ** 2);
      const px = x * w; const py = y * h; const r = Math.max(1.5, w * 0.006) * s;
      if (a.kind === 'wind') { ctx.lineWidth = Math.max(1.5, r * 0.7); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - w * 0.05 * s, py); ctx.stroke(); }
      else if (a.kind === 'petals') { ctx.beginPath(); ctx.ellipse(px, py, r * 1.6, r, ph, 0, Math.PI * 2); ctx.fill(); }
      else if (a.kind === 'bunting') { /* drawn as flags below */ }
      else { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); }
    }
    if (a.kind === 'bunting') this.drawBunting(ctx, pal, wgt, f);
  }

  private drawBunting(ctx: CanvasRenderingContext2D, pal: ActPalette, wgt: number, f: SceneFrameInput): void {
    const { w, h } = this;
    const y0 = h * (BOTTOM_BAND_START + 0.015);
    const n = 12;
    ctx.globalAlpha = this.ambientLevel * 0.85 * wgt;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n * w;
      const sag = Math.sin((i / (n - 1)) * Math.PI) * h * 0.012;
      const flutter = f.reduced ? 0 : Math.sin(f.nowMs / 400 + i) * h * 0.004;
      ctx.fillStyle = col(pal, i % 2 === 0 ? 'accent' : 'glow');
      ctx.beginPath();
      ctx.moveTo(x - w * 0.02, y0 + sag);
      ctx.lineTo(x + w * 0.02, y0 + sag);
      ctx.lineTo(x, y0 + sag + h * 0.03 + flutter);
      ctx.closePath(); ctx.fill();
    }
  }

  // ── cosmetics ───────────────────────────────────────────────────────────
  private drawCosmetics(ctx: CanvasRenderingContext2D, pal: ActPalette, wgt: number, nowMs: number, f: SceneFrameInput): void {
    for (const c of this.cosmetics) {
      if (!c.live) continue;
      const d = c.def;
      const age = (nowMs - c.at) / d.durationMs;
      if (age >= 1) { c.live = false; continue; }
      const sp = this.desc.sprites[c.sprite]; if (!sp) { c.live = false; continue; }
      const env = Math.min(1, age * 6, (1 - age) * 6) * this.cosmeticFade;
      const fromLeft = d.from === 'left';
      const x = d.band === 'edge'
        ? (fromLeft ? EDGE_STRIP * 0.5 : 1 - EDGE_STRIP * 0.5) * this.w
        : (fromLeft ? -0.08 + 1.16 * age : 1.08 - 1.16 * age) * this.w;
      const y = d.band === 'edge'
        ? (0.3 + 0.5 * (fromLeft ? age : 1 - age)) * this.h
        : this.bandTop(d.band) + d.yFrac * this.bandH(d.band);
      const pose = this.poseYou;
      const saved = pose.bob; pose.bob = f.reduced ? 0 : 0.5 + 0.5 * Math.sin(nowMs / 220);
      drawSprite(ctx, sp, x, y, d.heightFrac * this.h, pal, Math.min(d.alpha, BACKDROP_MAX_ALPHA) * env * wgt, pose, !fromLeft);
      pose.bob = saved;
    }
  }
}
