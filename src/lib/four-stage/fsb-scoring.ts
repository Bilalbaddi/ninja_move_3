/**
 * fsb-scoring.ts — the Isotropy scoring for the Four-Stage Balance levels
 * (BA3). Pure: no DOM, no clock.
 *
 * From the Build Spec (Isotropy_5_Games_Build_Spec_Final, compiled from the
 * Constitution, the Charter and Code X):
 *
 *   A1  five bands per measure, a band worth band × 20; pre-conditioned
 *       score = wx·x + wy·y, independent of age; any completed performance
 *       earns at least 20; a measure not taken is "not measured", never 0;
 *   A2  the 2D matrix, weights 70 / 30;
 *   A3  the standard how-steady band for sway excursions per 10 s:
 *       ≤0.5 / 0.6–1.0 / 1.1–2.0 / 2.1–3.0 / >3.0 (P · provisional);
 *   A5  conditioned = pre-conditioned × age factor, capped at 100;
 *   B2  Level 1 (Code X p.14, Charter p.13): x = seconds held across stage 1
 *       and stage 2, 10 s each, most 20 (X · published cut-off):
 *       20.0 / 17.5–19.9 / 15.0–17.4 / 10.0–14.9 / <10.0;
 *       y = sway excursions per 10 s; age factors (Timing table, 70+ held at
 *       1.21 for this level per Charter Table 3.3):
 *       18–39 1.00 · 40–49 1.08 · 50–59 1.11 · 60–69 1.21 · 70+ 1.21.
 *   B2  Level 2 (same page): x = all four stages, most 40:
 *       40.0 / 35.0–39.9 / 30.0–34.9 / 20.0–29.9 / <20.0; same y and factors.
 *
 * The generic Isotropy pieces (bands, matrix, cohorts) are the ones Walk Speed
 * already uses, so the two standard tests can never disagree on them. Muscle
 * Age is not in the Build Spec: the platform's own rule is used (age ÷
 * conditioned share, inside the platform's clamp), as Walk Speed does.
 */
import { clampMusculage, MUSCULAGE_MAX_FACTOR } from '@/lib/scoring/musculage-bonus';
import { bandPoints, cohortOf, preConditioned2D, type Band, type Cohort } from '@/lib/walk-speed/walk-scoring';

export { bandPoints, cohortOf, preConditioned2D };
export type { Band, Cohort };

/** Seconds a stage is held for (Code X p.13). */
export const STAGE_HOLD_SEC = 10;

/** Level 1's seconds-held edges (most 20). */
export const L1_SECONDS_EDGES = Object.freeze([20.0, 17.5, 15.0, 10.0]);
/** Level 2's seconds-held edges (most 40). */
export const L2_SECONDS_EDGES = Object.freeze([40.0, 35.0, 30.0, 20.0]);

/** A seconds-held total to one decimal, as shown. */
export const round1 = (v: number): number => Math.round(v * 10) / 10;

function bandOnEdges(v: number, edges: readonly number[]): Band {
  if (v >= edges[0]) return 5;
  if (v >= edges[1]) return 4;
  if (v >= edges[2]) return 3;
  if (v >= edges[3]) return 2;
  return 1;
}

/** Seconds held across stages → how-much band (Level 1: most 20). */
export function secondsBandL1(totalSec: number): Band {
  return bandOnEdges(round1(totalSec), L1_SECONDS_EDGES);
}

/** Seconds held across stages → how-much band (Level 2: most 40). */
export function secondsBandL2(totalSec: number): Band {
  return bandOnEdges(round1(totalSec), L2_SECONDS_EDGES);
}

/** Sway excursions per 10 s (one decimal) → how-steady band (Build Spec A3). */
export function swayBand(per10s: number): Band {
  const v = round1(per10s);
  if (v <= 0.5) return 5;
  if (v <= 1.0) return 4;
  if (v <= 2.0) return 3;
  if (v <= 3.0) return 2;
  return 1;
}

/** The band's text, for the report. */
export const SECONDS_BAND_TEXT_L1: Readonly<Record<Band, string>> = Object.freeze({
  5: '20 s, both stances held',
  4: '17.5–19.9 s',
  3: '15.0–17.4 s',
  2: '10.0–14.9 s',
  1: 'under 10 s',
});

export const SECONDS_BAND_TEXT_L2: Readonly<Record<Band, string>> = Object.freeze({
  5: '40 s, all four stances held',
  4: '35.0–39.9 s',
  3: '30.0–34.9 s',
  2: '20.0–29.9 s',
  1: 'under 20 s',
});

export const SWAY_BAND_TEXT: Readonly<Record<Band, string>> = Object.freeze({
  5: '0.5 or fewer per 10 s',
  4: '0.6–1.0 per 10 s',
  3: '1.1–2.0 per 10 s',
  2: '2.1–3.0 per 10 s',
  1: 'more than 3 per 10 s',
});

/** Levels 1 and 2's age factors (Charter Table 3.3; Timing table with 70+ held at 1.21). */
export const FSB_L1_AGE_FACTORS: Readonly<Record<Cohort, number>> = Object.freeze({
  '18–39': 1.0,
  '40–49': 1.08,
  '50–59': 1.11,
  '60–69': 1.21,
  '70+': 1.21,
});

export function fsbL1AgeFactor(age: number): number {
  return FSB_L1_AGE_FACTORS[cohortOf(age)];
}

/** Level 2 uses the same factors (Charter Table 3.3; Build Spec B2 L2: 70+ held at 1.21). */
export const FSB_L2_AGE_FACTORS = FSB_L1_AGE_FACTORS;

export function fsbL2AgeFactor(age: number): number {
  return FSB_L2_AGE_FACTORS[cohortOf(age)];
}

export interface FsbScore {
  secondsBand: Band;
  swayBand: Band;
  preConditioned: number;
  ageFactor: number;
  /** pre-conditioned × age factor, before the cap. */
  conditionedRaw: number;
  /** Capped at 100: what the player is shown. */
  conditioned: number;
  musculage: number;
}

function conditionAt(secondsB: Band, swayB: Band, factor: number, age: number): FsbScore {
  const preConditioned = preConditioned2D(secondsB, swayB);
  const conditionedRaw = preConditioned * factor;
  const conditioned = Math.min(100, Math.round(conditionedRaw));
  const ratio = conditionedRaw / 100;
  const musculage = clampMusculage(ratio > 0 ? age / ratio : age * MUSCULAGE_MAX_FACTOR, age);
  return { secondsBand: secondsB, swayBand: swayB, preConditioned, ageFactor: factor, conditionedRaw, conditioned, musculage };
}

/**
 * Level 1's score: seconds held across the two stances and sway excursions per
 * 10 s of holding, at an age.
 */
export function scoreFsbL1(totalHeldSec: number, swayPer10: number, age: number): FsbScore {
  return conditionAt(secondsBandL1(totalHeldSec), swayBand(swayPer10), fsbL1AgeFactor(age), age);
}

/**
 * Level 2's score: seconds held across all four stances (most 40) and sway
 * excursions per 10 s of holding, at an age.
 */
export function scoreFsbL2(totalHeldSec: number, swayPer10: number, age: number): FsbScore {
  return conditionAt(secondsBandL2(totalHeldSec), swayBand(swayPer10), fsbL2AgeFactor(age), age);
}

/**
 * SPPB balance points from the stances held (Guralnik 1994; reported, not
 * scored): side by side 10 s = 1, half forward (semi-tandem) 10 s = 1, heel to
 * toe 10 s = 2, 3.0–9.9 s = 1. Level 1 reads the first two positions only.
 */
export function sppbPoints(sideBySideSec: number | null, halfForwardSec: number | null, heelToToeSec: number | null = null): number {
  let p = 0;
  if ((sideBySideSec ?? 0) >= STAGE_HOLD_SEC) p += 1;
  if ((halfForwardSec ?? 0) >= STAGE_HOLD_SEC) p += 1;
  if (heelToToeSec !== null) {
    if (heelToToeSec >= STAGE_HOLD_SEC) p += 2;
    else if (heelToToeSec >= 3) p += 1;
  }
  return p;
}

// ── Level 3, Long tandem (The Night Show) ──────────────────────────────────
//
// Code X p.14 (Build Spec B2 L3): heel to toe, arms crossed, up to 30 s with
// each foot in front, best of 2.
//   x = heel-to-toe hold, the mean of both feet in front (T · Isotropy
//       target): ≥30.0 / 24.0–29.9 / 18.0–23.9 / 12.0–17.9 / <12.0, 60%;
//   y = sway excursions per 10 s (P), 25%;
//   z = limb symmetry index, shorter hold ÷ longer hold × 100 (X · the 90%
//       published cut-off): ≥90 / 80–89 / 70–79 / 60–69 / ≤59, 15%;
//   the 3D matrix (A2): 60% of x points + 25% of y points + 15% of z points;
//   age factors: the Timing table (Charter Table 3.1), 70+ = 1.47.

/** Seconds of one Level 3 hold (Code X p.13). */
export const L3_HOLD_SEC = 30;
/** Level 3's hold edges (mean of both feet, most 30). */
export const L3_HOLD_EDGES = Object.freeze([30.0, 24.0, 18.0, 12.0]);
/** The limb symmetry index edges (Build Spec A3), whole percent. */
export const SYMMETRY_EDGES = Object.freeze([90, 80, 70, 60]);

/** Weights of the 3D matrix (A1, A2). */
export const WEIGHT_X_3D = 0.6;
export const WEIGHT_Y_3D = 0.25;
export const WEIGHT_Z_3D = 0.15;

/** The pre-conditioned score of the 3D matrix (A2): 20–100. */
export function preConditioned3D(x: Band, y: Band, z: Band): number {
  return Math.round(WEIGHT_X_3D * bandPoints(x) + WEIGHT_Y_3D * bandPoints(y) + WEIGHT_Z_3D * bandPoints(z));
}

/** Heel-to-toe hold, mean of both feet (one decimal) → how-much band. */
export function holdBandL3(meanSec: number): Band {
  return bandOnEdges(round1(meanSec), L3_HOLD_EDGES);
}

/** Limb symmetry index (whole percent) → how-even band. */
export function symmetryBand(lsiPct: number): Band {
  return bandOnEdges(Math.round(lsiPct), SYMMETRY_EDGES);
}

/**
 * The limb symmetry index of two holds: shorter ÷ longer × 100, whole
 * percent. Null when neither foot held for any time at all (nothing to
 * compare: "not measured", never 0).
 */
export function symmetryIndex(a: number, b: number): number | null {
  const longer = Math.max(a, b);
  if (!(longer > 0)) return null;
  return Math.round((Math.min(a, b) / longer) * 100);
}

export const HOLD_BAND_TEXT_L3: Readonly<Record<Band, string>> = Object.freeze({
  5: '30 s, both feet',
  4: '24.0–29.9 s',
  3: '18.0–23.9 s',
  2: '12.0–17.9 s',
  1: 'under 12 s',
});

export const SYMMETRY_BAND_TEXT: Readonly<Record<Band, string>> = Object.freeze({
  5: '90% or more',
  4: '80–89%',
  3: '70–79%',
  2: '60–69%',
  1: '59% or less',
});

/** Level 3's age factors: the Isotropy Age Standard's Timing table (Charter Table 3.1), 70+ = 1.47. */
export const FSB_L3_AGE_FACTORS: Readonly<Record<Cohort, number>> = Object.freeze({
  '18–39': 1.0,
  '40–49': 1.08,
  '50–59': 1.11,
  '60–69': 1.21,
  '70+': 1.47,
});

export function fsbL3AgeFactor(age: number): number {
  return FSB_L3_AGE_FACTORS[cohortOf(age)];
}

export interface FsbL3Score extends FsbScore {
  symmetryBand: Band;
}

/**
 * Level 3's score: the mean heel-to-toe hold of both feet in front, sway
 * excursions per 10 s of holding, and the limb symmetry index, at an age.
 */
export function scoreFsbL3(meanHoldSec: number, swayPer10: number, lsiPct: number, age: number): FsbL3Score {
  const xb = holdBandL3(meanHoldSec);
  const yb = swayBand(swayPer10);
  const zb = symmetryBand(lsiPct);
  const factor = fsbL3AgeFactor(age);
  const preConditioned = preConditioned3D(xb, yb, zb);
  const conditionedRaw = preConditioned * factor;
  const conditioned = Math.min(100, Math.round(conditionedRaw));
  const ratio = conditionedRaw / 100;
  const musculage = clampMusculage(ratio > 0 ? age / ratio : age * MUSCULAGE_MAX_FACTOR, age);
  return { secondsBand: xb, swayBand: yb, symmetryBand: zb, preConditioned, ageFactor: factor, conditionedRaw, conditioned, musculage };
}
