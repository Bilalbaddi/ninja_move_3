/**
 * walk-scoring.ts — the Isotropy scoring for the scored Walk Speed levels.
 * Pure: no DOM, no clock.
 *
 * Everything here is from the Build Spec (Isotropy_5_Games_Build_Spec_Final,
 * compiled from the Constitution, the Charter and Code X):
 *
 *   A1  each measure falls in one of five bands; a band is worth band × 20
 *       points; pre-conditioned score = wx·x + wy·y; it does not depend on age;
 *       any completed walk earns at least 20;
 *   A2  the 2D matrix, weights 70 / 30;
 *   A3  the standard how-steady band for a fault count: 0 / 1 / 2 / 3 / ≥4;
 *   A5  conditioned score = pre-conditioned × the age factor for the
 *       person's cohort (and sex where the norms differ), capped at 100;
 *   B1  Level 2 (Code X p.101, Charter p.28): x = usual gait speed, best of
 *       two, published norms (Bohannon 2011): ≥1.30 / 1.15–1.29 / 1.00–1.14 /
 *       0.80–0.99 / <0.80 m/s; y = pauses or support in the timed 2 m (spec: 4 m);
 *       age factors by sex (Charter Table 3.3): 18–59 1.00 for both,
 *       60–69 M 1.00 · W 1.18, 70+ M 1.18 · W 1.42.
 *
 * The camera reads stops; a hand reaching for the wall (support) is not
 * something a side-on phone can see, so y counts stops only (reported as
 * such). Muscle Age is not in the Build Spec: the platform's own rule is used
 * (age ÷ conditioned share, inside the platform's standard clamp), from the
 * conditioned score before the cap.
 */
import { clampMusculage, MUSCULAGE_MAX_FACTOR } from '@/lib/scoring/musculage-bonus';

export type Band = 1 | 2 | 3 | 4 | 5;
/** The sex a norm row is read for. `null`: not stated (see `walkL2AgeFactor`). */
export type NormSex = 'M' | 'W' | null;

/** Points a band is worth (A1). */
export const bandPoints = (b: Band): number => b * 20;

/** The 2D matrix (A2), weights 70 / 30: x across, y down. */
export const WEIGHT_X_2D = 0.7;
export const WEIGHT_Y_2D = 0.3;

/** Usual gait speed band, Level 2 (N · published norms). Read on the speed to two decimals, as shown. */
export const USUAL_SPEED_EDGES = Object.freeze([1.3, 1.15, 1.0, 0.8]);

export function usualSpeedBand(speedMps: number): Band {
  const v = Math.round(speedMps * 100) / 100;
  if (v >= USUAL_SPEED_EDGES[0]) return 5;
  if (v >= USUAL_SPEED_EDGES[1]) return 4;
  if (v >= USUAL_SPEED_EDGES[2]) return 3;
  if (v >= USUAL_SPEED_EDGES[3]) return 2;
  return 1;
}

/** The standard fault-count band (A3, P · provisional): 0 → 5 … ≥4 → 1. */
export function faultBand(count: number): Band {
  const n = Math.max(0, Math.round(count));
  if (n === 0) return 5;
  if (n === 1) return 4;
  if (n === 2) return 3;
  if (n === 3) return 2;
  return 1;
}

/** The pre-conditioned score of the 2D matrix (A2): 20–100. */
export function preConditioned2D(x: Band, y: Band): number {
  return Math.round(WEIGHT_X_2D * bandPoints(x) + WEIGHT_Y_2D * bandPoints(y));
}

/** The five age cohorts of the Isotropy Age Standard (A5). */
export type Cohort = '18–39' | '40–49' | '50–59' | '60–69' | '70+';

export function cohortOf(age: number): Cohort {
  if (age >= 70) return '70+';
  if (age >= 60) return '60–69';
  if (age >= 50) return '50–59';
  if (age >= 40) return '40–49';
  return '18–39';
}

/** Level 2's age factors (Charter Table 3.3; Build Spec B1 L2), published norms by sex. */
export const WALK_L2_AGE_FACTORS: Readonly<Record<Cohort, { M: number; W: number }>> = Object.freeze({
  '18–39': { M: 1.0, W: 1.0 },
  '40–49': { M: 1.0, W: 1.0 },
  '50–59': { M: 1.0, W: 1.0 },
  '60–69': { M: 1.0, W: 1.18 },
  '70+': { M: 1.18, W: 1.42 },
});

/** The norm row for the gender the player gave. */
export function normSexOf(gender: string | null | undefined): NormSex {
  if (gender === 'male') return 'M';
  if (gender === 'female') return 'W';
  return null;
}

/**
 * Level 2's age factor. The norms are published for men and women only; with
 * no sex stated the smaller of the two is used, so a guess never raises the
 * score.
 */
export function walkL2AgeFactor(age: number, sex: NormSex): number {
  const row = WALK_L2_AGE_FACTORS[cohortOf(age)];
  if (sex === 'M') return row.M;
  if (sex === 'W') return row.W;
  return Math.min(row.M, row.W);
}

export interface WalkL2Score {
  speedBand: Band;
  steadyBand: Band;
  preConditioned: number;
  ageFactor: number;
  /** pre-conditioned × age factor, before the cap. */
  conditionedRaw: number;
  /** Capped at 100: what the player is shown. */
  conditioned: number;
  musculage: number;
}

/** Level 2's score for a usual gait speed and its stops, at an age and sex. */
export function scoreWalkL2(speedMps: number, stops: number, age: number, sex: NormSex): WalkL2Score {
  const speedBand = usualSpeedBand(speedMps);
  const steadyBand = faultBand(stops);
  const preConditioned = preConditioned2D(speedBand, steadyBand);
  const ageFactor = walkL2AgeFactor(age, sex);
  const conditionedRaw = preConditioned * ageFactor;
  const conditioned = Math.min(100, Math.round(conditionedRaw));
  const ratio = conditionedRaw / 100;
  const musculage = clampMusculage(ratio > 0 ? age / ratio : age * MUSCULAGE_MAX_FACTOR, age);
  return { speedBand, steadyBand, preConditioned, ageFactor, conditionedRaw, conditioned, musculage };
}

// ───────────────────────────────────────────────────────────────────────────
// Level 3 · Before the Bells Ring (Code X p.101; Build Spec B1 L3)
//   x = fast gait speed, best of two (T · Isotropy target 2.0 m/s):
//       ≥2.00 / 1.60–1.99 / 1.20–1.59 / 0.80–1.19 / <0.80 m/s;
//   y = gait speed reserve, fast minus usual (P · provisional):
//       ≥0.60 / 0.45–0.59 / 0.30–0.44 / 0.15–0.29 / <0.15 m/s;
//   2D matrix, 70 / 30; age factor from the Isotropy Age Standard, Timing
//   table (Charter Table 3.1), the same for men and women:
//       18–39 1.00 · 40–49 1.08 · 50–59 1.11 · 60–69 1.21 · 70+ 1.47.
// ───────────────────────────────────────────────────────────────────────────

/** Fast gait speed band edges, Level 3 (T · Isotropy target). Read on the speed to two decimals. */
export const FAST_SPEED_EDGES = Object.freeze([2.0, 1.6, 1.2, 0.8]);
/** Gait speed reserve band edges, Level 3 (P · provisional). Read on the reserve to two decimals. */
export const RESERVE_EDGES = Object.freeze([0.6, 0.45, 0.3, 0.15]);

function bandOn(v: number, edges: readonly number[]): Band {
  const r = Math.round(v * 100) / 100;
  if (r >= edges[0] - 1e-9) return 5;
  if (r >= edges[1] - 1e-9) return 4;
  if (r >= edges[2] - 1e-9) return 3;
  if (r >= edges[3] - 1e-9) return 2;
  return 1;
}

export function fastSpeedBand(speedMps: number): Band {
  return bandOn(speedMps, FAST_SPEED_EDGES);
}

export function reserveBand(reserveMps: number): Band {
  return bandOn(reserveMps, RESERVE_EDGES);
}

/** The gait speed reserve: fast minus usual, each as shown (two decimals), m/s to two decimals. */
export function gaitReserve(fastMps: number, usualMps: number): number {
  const f = Math.round(fastMps * 100);
  const u = Math.round(usualMps * 100);
  return (f - u) / 100;
}

/** The Isotropy Age Standard, Timing table (Charter Table 3.1): Level 3's factors, for men and women alike. */
export const TIMING_AGE_FACTORS: Readonly<Record<Cohort, number>> = Object.freeze({
  '18–39': 1.0,
  '40–49': 1.08,
  '50–59': 1.11,
  '60–69': 1.21,
  '70+': 1.47,
});

export function walkL3AgeFactor(age: number): number {
  return TIMING_AGE_FACTORS[cohortOf(age)];
}

export interface WalkL3Score {
  speedBand: Band;
  reserveBand: Band;
  /** Fast minus usual, m/s, two decimals (can be below 0 if the fast walk was slower). */
  reserveMps: number;
  preConditioned: number;
  ageFactor: number;
  conditionedRaw: number;
  conditioned: number;
  musculage: number;
}

/** Level 3's score for a fast and a usual gait speed at an age. */
export function scoreWalkL3(fastMps: number, usualMps: number, age: number): WalkL3Score {
  const reserveMps = gaitReserve(fastMps, usualMps);
  const speedBand = fastSpeedBand(fastMps);
  const rb = reserveBand(reserveMps);
  const preConditioned = preConditioned2D(speedBand, rb);
  const ageFactor = walkL3AgeFactor(age);
  const conditionedRaw = preConditioned * ageFactor;
  const conditioned = Math.min(100, Math.round(conditionedRaw));
  const ratio = conditionedRaw / 100;
  const musculage = clampMusculage(ratio > 0 ? age / ratio : age * MUSCULAGE_MAX_FACTOR, age);
  return { speedBand, reserveBand: rb, reserveMps, preConditioned, ageFactor, conditionedRaw, conditioned, musculage };
}

// ───────────────────────────────────────────────────────────────────────────
// Range by age (Code X p.99, Bohannon 2011): the typical usual gait speed.
// ───────────────────────────────────────────────────────────────────────────

export interface TypicalSpeed {
  /** The age row, as printed. */
  ages: string;
  /** Typical (average) speed for this sex, as printed (a range for some rows). */
  text: string;
  /** Its lower edge, m/s, for comparison. */
  low: number;
  /** Below this is below typical (low performance), m/s. */
  lowCut: number;
}

const RANGE_ROWS: ReadonlyArray<{ min: number; ages: string; M: [string, number]; W: [string, number]; lowCut: number }> = [
  { min: 0, ages: '20–39', M: ['1.36–1.43', 1.36], W: ['1.34', 1.34], lowCut: 1.0 },
  { min: 40, ages: '40–59', M: ['1.43', 1.43], W: ['1.31–1.39', 1.31], lowCut: 1.0 },
  { min: 60, ages: '60–69', M: ['1.34', 1.34], W: ['1.24', 1.24], lowCut: 1.0 },
  { min: 70, ages: '70–79', M: ['1.26', 1.26], W: ['1.13', 1.13], lowCut: 1.0 },
  { min: 80, ages: '80–99', M: ['0.97', 0.97], W: ['0.94', 0.94], lowCut: 0.8 },
];

/** The typical usual gait speed for an age and sex, or null with no sex stated. */
export function typicalUsualSpeed(age: number, sex: NormSex): TypicalSpeed | null {
  if (!sex) return null;
  let row = RANGE_ROWS[0];
  for (const r of RANGE_ROWS) if (age >= r.min) row = r;
  const [text, low] = row[sex];
  return { ages: row.ages, text, low, lowCut: row.lowCut };
}

/** The low-performance cut for an age (under 1.0 m/s; under 0.8 m/s from 80). */
export function lowSpeedCut(age: number): number {
  return age >= 80 ? 0.8 : 1.0;
}
