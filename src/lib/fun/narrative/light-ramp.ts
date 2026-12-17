/**
 * light-ramp.ts — pure, DOM-free maths for a continuous "the light is coming
 * up" ramp across a run (the dawn idea: a small table of colour stops sampled
 * continuously by run progress, never stepped).
 *
 * PAINT ONLY. Nothing here reaches an engine, pose detection, a cue or a
 * score: it turns a 0..1 run-progress fraction into colours and two scalar
 * levels, and derives the progress at which HUD chrome should firm up. A
 * caller reads the result to paint pixels and nothing else; no value from
 * this module may ever be written into rawData / GameResult.
 *
 * `sampleLightRamp` writes into an out-param because it runs once per frame.
 */
import { ACT_BLEND_BAND } from './acts';

/** One stop of the ramp. Colours are 6-digit `#rrggbb`. */
export interface LightStop {
  /** 0..1 run progress at which this stop fully owns the light. Ascending. */
  at: number;
  /** The strip of sky. */
  sky: string;
  /** Rock / walls. */
  wall: string;
  /** The nearest ice. */
  iceNear: string;
  /** The far ice, upstream. */
  iceFar: string;
  /** Ambient tint for glints and sheen. */
  ambient: string;
  /** Overall light level, 0..1. */
  intensity: number;
  /** 0..1 — how much low sun has reached the top of the walls. */
  sun: number;
}

export interface LightRamp {
  stops: readonly LightStop[];
  /** The single colour the sun paints on the wall tops. */
  sunColor: string;
}

export interface Rgb { r: number; g: number; b: number }

export interface LightSample {
  sky: Rgb; wall: Rgb; iceNear: Rgb; iceFar: Rgb; ambient: Rgb;
  intensity: number;
  sun: number;
}

type ColorField = 'sky' | 'wall' | 'iceNear' | 'iceFar' | 'ambient';
const COLOR_FIELDS: readonly ColorField[] = ['sky', 'wall', 'iceNear', 'iceFar', 'ambient'];

interface CompiledStop { at: number; c: Record<ColorField, Rgb>; intensity: number; sun: number }

/** A ramp with every hex parsed once, so per-frame sampling does no parsing. */
export interface CompiledLightRamp {
  readonly source: LightRamp;
  readonly stops: readonly CompiledStop[];
  readonly sun: Rgb;
}

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1, 7), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function compileLightRamp(ramp: LightRamp): CompiledLightRamp {
  if (ramp.stops.length === 0) throw new Error('light ramp needs at least one stop');
  for (let i = 1; i < ramp.stops.length; i++) {
    if (!(ramp.stops[i].at > ramp.stops[i - 1].at)) throw new Error('light ramp stops must be strictly ascending');
  }
  const stops = ramp.stops.map((s): CompiledStop => ({
    at: s.at,
    c: {
      sky: hexToRgb(s.sky), wall: hexToRgb(s.wall), iceNear: hexToRgb(s.iceNear),
      iceFar: hexToRgb(s.iceFar), ambient: hexToRgb(s.ambient),
    },
    intensity: s.intensity,
    sun: s.sun,
  }));
  return { source: ramp, stops, sun: hexToRgb(ramp.sunColor) };
}

export function createLightSample(): LightSample {
  const z = (): Rgb => ({ r: 0, g: 0, b: 0 });
  return { sky: z(), wall: z(), iceNear: z(), iceFar: z(), ambient: z(), intensity: 0, sun: 0 };
}

function safeProgress(p: number): number {
  if (!Number.isFinite(p)) return 0;
  return p < 0 ? 0 : p > 1 ? 1 : p;
}

/**
 * Piecewise-linear, clamped sample of the ramp at progress `p` — continuous
 * by construction (no step anywhere), held flat before the first stop and
 * after the last. OUT-PARAM: allocates nothing.
 */
export function sampleLightRamp(ramp: CompiledLightRamp, p: number, out: LightSample): void {
  const s = safeProgress(p);
  const st = ramp.stops;
  let a = st[0]; let b = st[0]; let t = 0;
  if (s <= st[0].at) { a = b = st[0]; }
  else if (s >= st[st.length - 1].at) { a = b = st[st.length - 1]; }
  else {
    for (let i = 0; i < st.length - 1; i++) {
      if (s >= st[i].at && s <= st[i + 1].at) {
        a = st[i]; b = st[i + 1];
        t = (s - a.at) / (b.at - a.at);
        break;
      }
    }
  }
  for (const k of COLOR_FIELDS) {
    const ca = a.c[k]; const cb = b.c[k]; const o = out[k];
    o.r = ca.r + (cb.r - ca.r) * t;
    o.g = ca.g + (cb.g - ca.g) * t;
    o.b = ca.b + (cb.b - ca.b) * t;
  }
  out.intensity = a.intensity + (b.intensity - a.intensity) * t;
  out.sun = a.sun + (b.sun - a.sun) * t;
}

/** WCAG relative luminance of an (unrounded) sRGB colour, 0..1. */
export function relativeLuminance(c: Rgb): number {
  const ch = (v: number): number => {
    const x = Math.max(0, Math.min(255, v)) / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
}

/** `rgba(r,g,b,a)` for a canvas fillStyle. */
export function rgbCss(c: Rgb, a = 1): string {
  return `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${a})`;
}

/**
 * WCAG AA's floor for large text. Once plain white text sitting straight on
 * the sky would fall below this contrast, the sky counts as "bright" and HUD
 * chrome must firm up.
 */
export const WHITE_ON_SKY_MIN_CONTRAST = 3;

/** The sky luminance at which white-on-sky contrast drops to `WHITE_ON_SKY_MIN_CONTRAST`. */
export const BRIGHT_SKY_LUMINANCE = (1 + 0.05) / WHITE_ON_SKY_MIN_CONTRAST - 0.05;

/** Sky luminance at progress `p` (allocates one sample — test/derivation use, not per frame). */
export function skyLuminanceAt(ramp: CompiledLightRamp, p: number): number {
  const s = createLightSample();
  sampleLightRamp(ramp, p, s);
  return relativeLuminance(s.sky);
}

/**
 * The run progress at which HUD chrome should switch to its bright variant,
 * DERIVED from the ramp itself (never a guessed literal): the first progress
 * at which the sky reaches `BRIGHT_SKY_LUMINANCE`, found by bisection on the
 * continuous ramp, minus `lead` so the chrome firms up BEFORE the sky turns.
 * Returns 1 (never) if the ramp never gets that bright.
 */
export function deriveBrightThreshold(
  ramp: CompiledLightRamp,
  opts: { luminance?: number; lead?: number } = {},
): number {
  const target = opts.luminance ?? BRIGHT_SKY_LUMINANCE;
  const lead = opts.lead ?? ACT_BLEND_BAND;
  if (skyLuminanceAt(ramp, 0) >= target) return 0;
  if (skyLuminanceAt(ramp, 1) < target) return 1;
  let lo = 0; let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (skyLuminanceAt(ramp, mid) >= target) hi = mid; else lo = mid;
  }
  return Math.max(0, hi - lead);
}
