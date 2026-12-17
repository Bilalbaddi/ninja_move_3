/**
 * gorge-painter.ts — The Zanskar Ice Crossing's continuous paint, plugged into the shared world
 * runtime through its `painter` hook (no new scene system):
 *
 *  under — the light ramp: the narrow strip of sky between steep, close walls; the walls; the
 *          amber of low sun on the wall tops (the only warm colour in the game, zero until the
 *          last third); the far and near ice with its sheen; the gorge narrowing upstream in
 *          Act I; snow lifting off the ice in the Frozen Crossing's held beat.
 *  over  — the frost vignette (the stake) and the single glint of a crystal catching the light.
 *
 * PAINT ONLY. Its inputs are the run progress (game clock), two display-only HUD signals
 * (`hipLineDown`, `liveLiftFrac`) and a handful of events. Nothing here is read back by the
 * engine, rawData, GameResult or the score — see narrative-is-inert.test.ts.
 *
 * Legibility: the frost is confined to the side strips (EDGE_STRIP of the width each side), so at
 * maximum frost it never reaches the centre third, and because the world runtime runs `over`
 * before the caller's spotlight / range arc / orbs, it can never cover the knee markers or the
 * hip line. Atmosphere stays within ATMOSPHERE_MAX_ALPHA in the bands; elements within
 * BACKDROP_MAX_ALPHA in the safe cells.
 */
import { actWeights, type ActWeights } from '@/lib/fun/narrative/acts';
import {
  createLightSample, hexToRgb, rgbCss, sampleLightRamp, type CompiledLightRamp, type LightSample, type Rgb,
} from '@/lib/fun/narrative/light-ramp';
import { ATMOSPHERE_MAX_ALPHA, BACKDROP_MAX_ALPHA, BOTTOM_BAND_START, EDGE_STRIP, TOP_BAND_END } from '@/lib/fun/scene/safe-rect';
import { createSeededRandom } from '@/lib/fun/prng';
import type { WorldPainter, WorldPaintFrame } from '@/lib/fun/scene/world-runtime';
import {
  createFrost, settleFrost, stepFrost, warmFrost, type FrostConfig, type FrostModel,
} from './frost';

/** The sky between the walls at the very top of the frame, as a fraction of its width. */
export const SKY_STRIP_TOP_FRAC = 0.2;
const GLINT_MS = 700;
const HOLD_FLECKS = 10;

export interface GorgePainterOptions {
  light: CompiledLightRamp;
  frost: { color: string; maxAlpha: number; model: FrostConfig };
  /** Live, display-only HUD signals — read each frame, never written. */
  hipLineDown: () => boolean;
  liveLiftFrac: () => number | null;
}

export interface GorgePainter extends WorldPainter {
  /** A clean march: warmth pushes the frost back. */
  warm(nowMs: number): void;
  /** The final march has resolved: the frost holds where it ended. */
  settle(): void;
  /** A crystal catches the light at canvas-normalised `at` (null = on the ice, centre). One glint, not a burst. */
  glint(at: { x: number; y: number } | null, nowMs: number): void;
  /** 0..1 — the Frozen Crossing's held beat (the gorge goes quiet, snow lifts off the ice). */
  setHold(level: number): void;
  /** Read-only, for tests and ?debug=1 — never for anything that scores. */
  readonly frost: Readonly<FrostModel>;
}

export function createGorgePainter(o: GorgePainterOptions): GorgePainter {
  const s: LightSample = createLightSample();
  const weights: ActWeights = { w1: 1, w2: 0, w3: 0 };
  const frost = createFrost(o.frost.model);
  const frostRgb = hexToRgb(o.frost.color);
  const white: Rgb = { r: 255, g: 255, b: 255 };
  const glintRgb: Rgb = { r: 0, g: 0, b: 0 };
  const signals = { hipLineDown: false, liveLiftFrac: null as number | null };
  let glintAt = -Infinity; let glintX = 0.5; let glintY = 0.5;
  let hold = 0;

  // Geometry, rebuilt only when the canvas size changes.
  let gw = 0; let gh = 0;
  let wall: Path2D | null = null;
  let sunBand: Path2D | null = null;
  let narrowing: Path2D | null = null;
  let frostGrad: CanvasGradient | null = null;
  let frostSpikes: Path2D | null = null;
  const fleckX = new Float32Array(HOLD_FLECKS);
  const fleckPh = new Float32Array(HOLD_FLECKS);

  function build(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    gw = w; gh = h;
    const rnd = createSeededRandom(0xc4ad);
    // Left wall: from the top edge (inner edge SKY_STRIP_TOP_FRAC from the centre) steeply down
    // to the side strip at the band's foot, then down the strip to the floor. Right = mirror.
    const topInner = (0.5 - SKY_STRIP_TOP_FRAC / 2) * w;
    const bandFoot = TOP_BAND_END * h;
    const p = new Path2D();
    p.moveTo(0, 0);
    p.lineTo(topInner, 0);
    const n = 8;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const x = topInner + (EDGE_STRIP * w - topInner) * k + (i < n ? (rnd() - 0.5) * 0.03 * w : 0);
      p.lineTo(x, bandFoot * k);
    }
    for (let i = 1; i <= 10; i++) {
      p.lineTo(EDGE_STRIP * w * (0.8 + 0.2 * rnd()), bandFoot + (h - bandFoot) * (i / 10));
    }
    p.lineTo(0, h);
    p.closePath();
    wall = p;

    // Sunlit wall tops: a thin band hugging the inner edge near the top of the frame.
    const sb = new Path2D();
    const sunDepth = 0.09 * h;
    const sunTopX = topInner; const sunFootX = topInner + (EDGE_STRIP * w - topInner) * (sunDepth / bandFoot);
    sb.moveTo(sunTopX - 0.05 * w, 0);
    sb.lineTo(sunTopX, 0);
    sb.lineTo(sunFootX, sunDepth);
    sb.lineTo(sunFootX - 0.04 * w, sunDepth);
    sb.closePath();
    sunBand = sb;

    // The gorge narrowing away upstream: a darker V closing the bottom of the sky strip.
    const nv = new Path2D();
    nv.moveTo(topInner, bandFoot * 0.35);
    nv.lineTo(w / 2 - 0.015 * w, bandFoot);
    nv.lineTo(topInner - 0.02 * w, bandFoot);
    nv.closePath();
    narrowing = nv;

    // Frost: a fixed gradient across one side strip (full opacity at the screen edge → clear),
    // scaled per frame by transform so nothing is allocated while playing.
    const g = ctx.createLinearGradient(0, 0, EDGE_STRIP * w, 0);
    g.addColorStop(0, rgbCss(frostRgb, 1));
    g.addColorStop(0.55, rgbCss(frostRgb, 0.45));
    g.addColorStop(1, rgbCss(frostRgb, 0));
    frostGrad = g;
    const fs = new Path2D();
    fs.moveTo(0, 0);
    for (let i = 0; i <= 28; i++) {
      const spike = i % 2 === 0 ? 0.45 + rnd() * 0.4 : 0.15 + rnd() * 0.2;
      fs.lineTo(EDGE_STRIP * w * spike, (i / 28) * h);
    }
    fs.lineTo(0, h);
    fs.closePath();
    frostSpikes = fs;

    for (let i = 0; i < HOLD_FLECKS; i++) { fleckX[i] = 0.18 + 0.64 * rnd(); fleckPh[i] = rnd(); }
  }

  function fillWalls(ctx: CanvasRenderingContext2D, w: number): void {
    if (!wall) return;
    ctx.fill(wall);
    ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.fill(wall); ctx.restore();
  }

  const painter: GorgePainter = {
    get frost() { return frost; },
    warm(nowMs) { warmFrost(frost, nowMs); },
    settle() { settleFrost(frost); },
    glint(at, nowMs) {
      glintAt = nowMs;
      glintX = at ? at.x : 0.5;
      glintY = at ? at.y : BOTTOM_BAND_START + 0.5 * (1 - BOTTOM_BAND_START);
    },
    setHold(level) { hold = Math.max(0, Math.min(1, level)); },

    under(ctx, w, h, f: WorldPaintFrame) {
      if (w !== gw || h !== gh || !wall) build(ctx, w, h);
      sampleLightRamp(o.light, f.progress, s);
      if (!f.sceneOn || !f.bandClip || !f.safeClip) return;
      actWeights(f.progress, weights);
      const topBand = TOP_BAND_END * h; const bottom = BOTTOM_BAND_START * h;

      // 1. Atmosphere — bands only, never over ATMOSPHERE_MAX_ALPHA.
      ctx.save();
      ctx.clip(f.bandClip);
      ctx.globalAlpha = ATMOSPHERE_MAX_ALPHA;
      ctx.fillStyle = rgbCss(s.sky); ctx.fillRect(0, 0, w, topBand);
      ctx.fillStyle = rgbCss(s.wall); fillWalls(ctx, w);
      // Act I's large element: the gorge narrowing in the dark, fading as Act II takes the frame.
      if (narrowing && weights.w1 > 0.01) {
        ctx.globalAlpha = ATMOSPHERE_MAX_ALPHA * weights.w1;
        ctx.fill(narrowing);
        ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.fill(narrowing); ctx.restore();
      }
      // Act III's large element: first light on the wall tops. Zero until the ramp says so.
      if (sunBand && s.sun > 0.001) {
        ctx.globalAlpha = ATMOSPHERE_MAX_ALPHA * s.sun;
        ctx.fillStyle = rgbCss(o.light.sun);
        ctx.fill(sunBand);
        ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.fill(sunBand); ctx.restore();
      }
      // The ice: far ice upstream, then the ice you are lying on; its sheen rises with the light
      // and with the Frozen Crossing's wind.
      ctx.globalAlpha = ATMOSPHERE_MAX_ALPHA * 0.9;
      ctx.fillStyle = rgbCss(s.iceFar); ctx.fillRect(0, bottom, w, (h - bottom) * 0.3);
      ctx.fillStyle = rgbCss(s.iceNear); ctx.fillRect(0, bottom + (h - bottom) * 0.3, w, (h - bottom) * 0.7);
      ctx.globalAlpha = Math.min(ATMOSPHERE_MAX_ALPHA, ATMOSPHERE_MAX_ALPHA * (0.15 + 0.45 * s.intensity + 0.4 * f.finale));
      ctx.fillStyle = rgbCss(s.ambient); ctx.fillRect(0, bottom + (h - bottom) * 0.42, w, Math.max(2, h * 0.006));
      ctx.restore();

      // 2. Elements — safe cells below the top band: the walls rising either side of the frame.
      ctx.save();
      ctx.clip(f.safeClip);
      ctx.beginPath(); ctx.rect(0, topBand, w, h - topBand); ctx.clip();
      ctx.globalAlpha = BACKDROP_MAX_ALPHA * 0.8;
      ctx.fillStyle = rgbCss(s.wall); fillWalls(ctx, w);
      // The held beat: the gorge goes quiet and snow lifts off the ice ahead.
      if (hold > 0.01) {
        ctx.fillStyle = rgbCss(s.ambient);
        const t = f.nowMs / 1000;
        for (let i = 0; i < HOLD_FLECKS; i++) {
          const rise = f.reduced ? 0.4 : (t * 0.35 + fleckPh[i]) % 1;
          const y = h - (h - bottom) * (0.15 + 0.7 * rise);
          ctx.globalAlpha = BACKDROP_MAX_ALPHA * hold * (1 - rise) * 0.9;
          ctx.beginPath(); ctx.arc(fleckX[i] * w, y, Math.max(1.5, w * 0.004), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    },

    over(ctx, w, h, f: WorldPaintFrame) {
      if (w !== gw || h !== gh || !wall) build(ctx, w, h);
      signals.hipLineDown = o.hipLineDown();
      signals.liveLiftFrac = o.liveLiftFrac();
      stepFrost(frost, signals, f.nowMs, f.dtMs, o.frost.model);

      // The frost: never red, never a cross. It creeps in from each side edge (reduced motion:
      // it does not creep, only deepens) and is capped at the side strip, so the centre third
      // and the working area stay clear at maximum frost.
      if (frost.level > 0.005 && frostGrad && frostSpikes) {
        const reach = f.reduced ? 1 : 0.45 + 0.55 * frost.level;
        for (let side = 0; side < 2; side++) {
          ctx.save();
          if (side === 1) { ctx.translate(w, 0); ctx.scale(-1, 1); }
          ctx.scale(reach, 1);
          ctx.globalAlpha = o.frost.maxAlpha * frost.level;
          ctx.fillStyle = frostGrad;
          ctx.fillRect(0, 0, EDGE_STRIP * w, h);
          ctx.globalAlpha = o.frost.maxAlpha * frost.level * 0.6;
          ctx.fill(frostSpikes);
          ctx.restore();
        }
      }

      // One glint, tinted from the CURRENT light so it reads as the same world at any point in
      // the run. Under reduced motion it fades in place without swelling.
      const age = (f.nowMs - glintAt) / GLINT_MS;
      if (age >= 0 && age < 1) {
        mix(s.ambient, white, 0.55, glintRgb);
        const cx = glintX * w; const cy = glintY * h;
        const r = Math.max(4, w * 0.012) * (f.reduced ? 1 : 0.6 + 0.8 * Math.sin(age * Math.PI));
        ctx.globalAlpha = Math.min(1, (1 - age) * 1.2);
        ctx.fillStyle = rgbCss(glintRgb);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 2); ctx.lineTo(cx + r * 0.35, cy - r * 0.35); ctx.lineTo(cx + r * 2, cy);
        ctx.lineTo(cx + r * 0.35, cy + r * 0.35); ctx.lineTo(cx, cy + r * 2); ctx.lineTo(cx - r * 0.35, cy + r * 0.35);
        ctx.lineTo(cx - r * 2, cy); ctx.lineTo(cx - r * 0.35, cy - r * 0.35);
        ctx.closePath(); ctx.fill();
      }
    },
  };
  return painter;
}

function mix(a: Rgb, b: Rgb, t: number, out: Rgb): void {
  out.r = a.r + (b.r - a.r) * t; out.g = a.g + (b.g - a.g) * t; out.b = a.b + (b.b - a.b) * t;
}
