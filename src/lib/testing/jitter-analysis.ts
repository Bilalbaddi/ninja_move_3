/**
 * jitter-analysis.ts — how much do REAL cameras jitter?
 *
 * Answers, from a recorded session (see `@/lib/game/session-recorder`), the
 * question the synthetic noise columns can't: which of the harness's jitter
 * levels (none / light / medium / heavy) does a real camera actually match?
 *
 * ── METHOD ──
 * A patient is moving, so the frame-to-frame difference of a landmark is mostly
 * MOTION, not noise. The second difference d2[i] = p[i-1] - 2 p[i] + p[i+1]
 * cancels smooth motion (constant velocity gives exactly 0) and leaves noise:
 * for independent per-frame noise of standard deviation σ, Var(d2) = 6 σ². The
 * estimate is taken from the MEDIAN absolute value of d2 (robust to the frames
 * where the patient actually accelerates), scaled: σ̂ = 1.4826 · MAD(d2) / √6.
 * Only triples of consecutive, well-spaced, visible frames are used.
 *
 * `JITTER_SIGMA` (noise.ts) is the σ the harness adds per coordinate per frame,
 * in normalised image units — so σ̂ is directly comparable to it.
 */
import { JITTER_SIGMA, type JitterLevel } from './noise';
import type { RecordedSession } from '@/lib/game/session-recorder';

/** The landmarks the games actually read (shoulders, hips, knees, ankles). */
export const JITTER_LANDMARKS = [11, 12, 23, 24, 25, 26, 27, 28] as const;

export interface JitterReport {
  /** Estimated per-coordinate σ, harness units (normalised image coordinates). */
  sigma: number;
  /** The same, in thigh-lengths (σ ÷ the person's hip-to-knee length). */
  sigmaInThighLengths: number;
  /** The thigh length used, in the same normalised units. */
  thighLength: number;
  /** Nearest harness column. 'none' when σ is under half the light level. */
  matches: JitterLevel | 'none';
  /** Per-landmark σ̂ so a single misbehaving joint can be seen. */
  perLandmark: Record<number, number>;
  /** How many independent second-difference samples the estimate rests on. */
  samples: number;
  /** Median gap between usable frames (ms) — the pose rate the camera gave. */
  medianFrameGapMs: number;
}

const median = (xs: number[]) => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Nearest harness level on a log scale; 'none' below half of light. */
export function matchJitterLevel(sigma: number): JitterLevel | 'none' {
  if (!(sigma > 0) || sigma < JITTER_SIGMA.light / 2) return 'none';
  let best: JitterLevel = 'light';
  let bestD = Infinity;
  for (const level of ['light', 'medium', 'heavy'] as JitterLevel[]) {
    const d = Math.abs(Math.log(sigma / JITTER_SIGMA[level]));
    if (d < bestD) { bestD = d; best = level; }
  }
  return best;
}

export function measureSessionJitter(
  session: Pick<RecordedSession, 'frames'>,
  opts: { visMin?: number; maxGapRatio?: number } = {},
): JitterReport {
  const visMin = opts.visMin ?? 0.4;
  const maxGapRatio = opts.maxGapRatio ?? 1.5;
  const frames = session.frames;

  const perLandmark: Record<number, number> = {};
  const all: number[] = [];
  const gaps: number[] = [];
  const thighs: number[] = [];

  for (const idx of JITTER_LANDMARKS) {
    const d2: number[] = [];
    for (let i = 1; i < frames.length - 1; i++) {
      const a = frames[i - 1], b = frames[i], c = frames[i + 1];
      if (!a.lm || !b.lm || !c.lm) continue;
      const g1 = b.t - a.t, g2 = c.t - b.t;
      if (g1 <= 0 || g2 <= 0 || Math.max(g1, g2) / Math.min(g1, g2) > maxGapRatio) continue;
      if (a.lm[idx * 4 + 3] < visMin || b.lm[idx * 4 + 3] < visMin || c.lm[idx * 4 + 3] < visMin) continue;
      for (const k of [0, 1]) {
        d2.push(Math.abs(a.lm[idx * 4 + k] - 2 * b.lm[idx * 4 + k] + c.lm[idx * 4 + k]));
      }
    }
    if (d2.length > 0) {
      perLandmark[idx] = (1.4826 * median(d2)) / Math.sqrt(6);
      all.push(...d2);
    }
  }

  for (let i = 1; i < frames.length; i++) {
    if (frames[i].lm && frames[i - 1].lm) gaps.push(frames[i].t - frames[i - 1].t);
  }

  for (const f of frames) {
    if (!f.lm) continue;
    for (const [h, k] of [[23, 25], [24, 26]] as const) {
      if (f.lm[h * 4 + 3] >= visMin && f.lm[k * 4 + 3] >= visMin) {
        thighs.push(Math.hypot(f.lm[h * 4] - f.lm[k * 4], f.lm[h * 4 + 1] - f.lm[k * 4 + 1]));
      }
    }
  }

  const sigma = all.length ? (1.4826 * median(all)) / Math.sqrt(6) : NaN;
  const thighLength = median(thighs);
  return {
    sigma,
    sigmaInThighLengths: sigma / thighLength,
    thighLength,
    matches: matchJitterLevel(sigma),
    perLandmark,
    samples: all.length,
    medianFrameGapMs: median(gaps),
  };
}

/** A one-paragraph, human-readable verdict for the report. */
export function describeJitter(r: JitterReport): string {
  return `${(r.sigma * 1000).toFixed(2)}/1000 of the frame per coordinate `
    + `(${(r.sigmaInThighLengths * 100).toFixed(1)}% of a thigh), from ${r.samples} samples at a median `
    + `${Math.round(r.medianFrameGapMs)} ms between frames → matches the harness's "${r.matches}" column `
    + `(none <${JITTER_SIGMA.light / 2}, light ${JITTER_SIGMA.light}, medium ${JITTER_SIGMA.medium}, heavy ${JITTER_SIGMA.heavy}).`;
}
