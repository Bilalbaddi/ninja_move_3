/**
 * acts.ts — pure, DOM-free, framework-free act-progress maths shared by
 * every game's in-play story layer.
 *
 * Nothing in this file reaches an engine, pose detection or the score: it
 * only turns a 0..1 run-progress fraction into "which act" and "how much of
 * each act's colour/copy should show right now", so a scene can cross-fade
 * continuously instead of popping at a boundary. A game's own theme still
 * owns the millisecond boundaries (`<slug>.theme.ts` `acts[].startMs`); this
 * module only works in fractions of the whole run, so the same maths holds
 * however long a round turns out to be.
 */

export type ActId = 1 | 2 | 3;

export const ACT_BOUNDS = { ACT2_START: 1 / 3, ACT3_START: 2 / 3 } as const;
export const ACT_BLEND_BAND = 0.05;

export interface ActMeta {
  id: ActId;
  numeral: 'I' | 'II' | 'III';
  /** 1–2 plain words. Must be legible on a 40px chip. */
  name: string;
  /** One line. Hard cap 62 characters — pinned by a test. */
  beat: string;
  /** CSS hex. */
  accent: string;
}

export interface ActWeights { w1: number; w2: number; w3: number }

/** Smoothstep, clamped to 0..1 input. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** A finite, 0..1-clamped progress fraction — a null/NaN/out-of-range timer
 *  lands on act 1 (p = 0) rather than propagating NaN into the scene. */
function safeProgress(p: number): number {
  if (!Number.isFinite(p)) return 0;
  return Math.max(0, Math.min(1, p));
}

/** Pure: which act is `p` (0..1 run progress) in? */
export function actForProgress(p: number): ActId {
  const s = safeProgress(p);
  if (s >= ACT_BOUNDS.ACT3_START) return 3;
  if (s >= ACT_BOUNDS.ACT2_START) return 2;
  return 1;
}

/**
 * Smooth 3-way cross-fade weight for each act at progress `p`. OUT-PARAM —
 * called once per frame, must not allocate. `w1 + w2 + w3 === 1` always.
 */
export function actWeights(p: number, out: ActWeights): void {
  const s = safeProgress(p);
  const band = ACT_BLEND_BAND;

  // How far into the 1→2 crossfade band we are (0 before it starts, 1 once act 2 fully owns the frame).
  const into2 = smoothstep(ACT_BOUNDS.ACT2_START - band, ACT_BOUNDS.ACT2_START + band, s);
  // How far into the 2→3 crossfade band we are.
  const into3 = smoothstep(ACT_BOUNDS.ACT3_START - band, ACT_BOUNDS.ACT3_START + band, s);

  // Before act 1 is done handing off, it holds (1 - into2) of the frame;
  // act 2 holds into2 minus however much it has already handed to act 3;
  // act 3 holds whatever it has been handed.
  const w1 = 1 - into2;
  const w3 = into3;
  const w2 = 1 - w1 - w3;

  out.w1 = w1; out.w2 = w2; out.w3 = w3;
}
