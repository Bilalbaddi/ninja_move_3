/**
 * pu-scoring.ts — the Isotropy scoring for the Push-up Test (EA3). Pure: no
 * DOM, no clock.
 *
 * From the Build Spec (Isotropy_5_Games_Build_Spec_Final, compiled from the
 * Constitution, the Charter and Code X):
 *
 *   A1  five bands per measure, a band worth band × 20; any completed
 *       performance earns at least 20; a measure not taken is "not
 *       measured", never 0;
 *   A2  the 2D matrix, weights 70 / 30;
 *   A3  the standard quality-ratio band (≥90 / 80–89 / 70–79 / 60–69 / ≤59 %);
 *   A5  conditioned = pre-conditioned × age factor, capped at 100;
 *   B5  Level 1, wall push-ups (Code X p.160): x = wall push-ups with the
 *       elbows reaching 90° (T · Isotropy target 20): ≥20 / 16–19 / 12–15 /
 *       8–11 / ≤7; y = depth, push-ups reaching 90° ÷ all push-ups (P);
 *       Tissue table: 18–39 1.00 · 40–49 1.19 · 50–59 1.41 · 60–69 1.48 ·
 *       70+ 1.81. Grade C: counts at half weight in its TVT component.
 *   B5  Level 2, knee push-ups, women (N · CSEP): ≥21 / 15–20 / 9–14 / 5–8 /
 *       ≤4; Level 3, full push-ups, men (N · CSEP): ≥29 / 20–28 / 12–19 /
 *       6–11 / ≤5; same depth; age factors 1.00 / 1.21 / 1.54* / 1.54 /
 *       1.88† (Charter Table 3.3).
 *
 * Endurance is "coming soon" (Build Spec A9, C2): the score is computed and
 * recorded, but nothing shows an Endurance number until the panel opens the
 * Isotropy (`ENDURANCE_ISOTROPY_OPEN`). Muscle Age is not in the Build Spec:
 * the platform's own rule (age ÷ conditioned share, inside the platform's
 * clamp) is used, as Arm Curl does.
 *
 * Choices the source leaves open [added]:
 *   · depth with no push-ups at all is not measured (nothing to divide), and
 *     the run is "not measured" rather than scored 20;
 *   · depth is a share rounded to the whole percent before it is banded.
 */
import { clampMusculage, MUSCULAGE_MAX_FACTOR } from '@/lib/scoring/musculage-bonus';
import { bandPoints, cohortOf, preConditioned2D, type Band, type Cohort } from '@/lib/walk-speed/walk-scoring';

export { bandPoints, cohortOf, preConditioned2D };
export type { Band, Cohort };

/**
 * The launch flag for the Endurance Isotropy (Build Spec C2: "gate the score
 * display behind a launch flag"). While false, the Push-up Test shows its
 * result in plain units with its bands, and no Endurance score or Muscle Age.
 */
export const ENDURANCE_ISOTROPY_OPEN = false;

/** Level 1's how-much edges, lower edge of bands 5, 4, 3, 2 (Code X p.160, Isotropy target 20). */
export const L1_WALL_EDGES: readonly number[] = Object.freeze([20, 16, 12, 8]);
/** Level 2's (knee push-ups, CSEP women) and Level 3's (full push-ups, CSEP men) edges. */
export const L2_KNEE_EDGES: readonly number[] = Object.freeze([21, 15, 9, 5]);
export const L3_FULL_EDGES: readonly number[] = Object.freeze([29, 20, 12, 6]);
/** The depth (quality ratio) edges, % (A3). */
export const DEPTH_EDGES: readonly number[] = Object.freeze([90, 80, 70, 60]);

/** Level 1's age factors: the Tissue table (Charter Table 3.1). */
export const PU_L1_AGE_FACTORS: Readonly<Record<Cohort, number>> = Object.freeze({
  '18–39': 1.0,
  '40–49': 1.19,
  '50–59': 1.41,
  '60–69': 1.48,
  '70+': 1.81,
});

/** Levels 2 and 3's age factors (Charter Table 3.3; 50–59 interpolated, 70+ from the Tissue table). */
export const PU_L23_AGE_FACTORS: Readonly<Record<Cohort, number>> = Object.freeze({
  '18–39': 1.0,
  '40–49': 1.21,
  '50–59': 1.54,
  '60–69': 1.54,
  '70+': 1.88,
});

/** Level 1's TVT weight: grade C counts at half weight in its component (Build Spec A6, A10). */
export const PU_L1_TVT_WEIGHT = 0.5;

function bandOnEdges(v: number, edges: readonly number[]): Band {
  if (v >= edges[0]) return 5;
  if (v >= edges[1]) return 4;
  if (v >= edges[2]) return 3;
  if (v >= edges[3]) return 2;
  return 1;
}

/** Wall push-ups → Level 1's how-much band. */
export function wallBand(count: number): Band {
  return bandOnEdges(count, L1_WALL_EDGES);
}

/** Depth, whole percent → the how-steady band. */
export function depthBand(pct: number): Band {
  return bandOnEdges(pct, DEPTH_EDGES);
}

/** Depth: push-ups reaching 90° ÷ all push-ups, whole percent. Null with no push-ups. */
export function depthPct(deep: number, all: number): number | null {
  if (!(all > 0)) return null;
  return Math.round((Math.max(0, Math.min(deep, all)) / all) * 100);
}

/** What each band of Level 1's count reads, for the report. */
export const WALL_BAND_TEXT: Readonly<Record<Band, string>> = Object.freeze({
  5: '20 or more',
  4: '16–19',
  3: '12–15',
  2: '8–11',
  1: '7 or fewer',
});

export const DEPTH_BAND_TEXT: Readonly<Record<Band, string>> = Object.freeze({
  5: '90% or more',
  4: '80–89%',
  3: '70–79%',
  2: '60–69%',
  1: '59% or less',
});

export interface PuScore {
  countBand: Band;
  depthBand: Band;
  preConditioned: number;
  ageFactor: number;
  /** pre-conditioned × age factor, before the cap. */
  conditionedRaw: number;
  /** Capped at 100. */
  conditioned: number;
  musculage: number;
}

/**
 * Level 1's score from the wall push-ups counted and the depth, at an age.
 * Null when no push-up was made (nothing measured).
 */
export function scorePushUpL1(count: number, deep: number, all: number, age: number): PuScore | null {
  const pct = depthPct(deep, all);
  if (pct === null) return null;
  const xb = wallBand(count);
  const yb = depthBand(pct);
  const preConditioned = preConditioned2D(xb, yb);
  const ageFactor = PU_L1_AGE_FACTORS[cohortOf(age)];
  const conditionedRaw = preConditioned * ageFactor;
  const conditioned = Math.min(100, Math.round(conditionedRaw));
  const ratio = conditionedRaw / 100;
  const musculage = Math.round(clampMusculage(ratio > 0 ? age / ratio : age * MUSCULAGE_MAX_FACTOR, age));
  return { countBand: xb, depthBand: yb, preConditioned, ageFactor, conditionedRaw, conditioned, musculage };
}

export { bandOnEdges as puBandOnEdges };

// ── Level 2: knee push-ups (CSEP standard for women) ──────────────────────

/** Level 2's TVT weight: grade A counts in full (Build Spec A6, A10). */
export const PU_L2_TVT_WEIGHT = 1;

/** Knee push-ups → Level 2's how-much band (Code X p.160, N · CSEP women: ≥21 / 15–20 / 9–14 / 5–8 / ≤4). */
export function kneeBand(count: number): Band {
  return bandOnEdges(count, L2_KNEE_EDGES);
}

export const KNEE_BAND_TEXT: Readonly<Record<Band, string>> = Object.freeze({
  5: '21 or more',
  4: '15–20',
  3: '9–14',
  2: '5–8',
  1: '4 or fewer',
});

/**
 * The typical range for women from the knees (Code X p.158, "Range by age",
 * CSEP-PATH 2019: typical = good or fair). Code X publishes these three rows
 * only; another age has no row, and no range is shown.
 */
export interface KneeRangeRow {
  ageMin: number;
  ageMax: number;
  /** Above typical from this many. */
  above: number;
  /** Typical, lo–hi. */
  lo: number;
  hi: number;
  /** Below typical at this many or fewer. */
  below: number;
}

export const KNEE_RANGES_WOMEN: readonly KneeRangeRow[] = Object.freeze([
  { ageMin: 20, ageMax: 29, above: 21, lo: 10, hi: 20, below: 9 },
  { ageMin: 40, ageMax: 49, above: 15, lo: 5, hi: 14, below: 4 },
  { ageMin: 60, ageMax: 69, above: 12, lo: 2, hi: 11, below: 1 },
]);

/** The published row for an age, or null when Code X has none. */
export function kneeRangeFor(age: number): KneeRangeRow | null {
  return KNEE_RANGES_WOMEN.find(r => age >= r.ageMin && age <= r.ageMax) ?? null;
}

/** Where a count sits in the published row. */
export function kneeRangePlace(count: number, row: KneeRangeRow): 'above' | 'typical' | 'below' {
  if (count >= row.above) return 'above';
  if (count <= row.below) return 'below';
  return 'typical';
}

/**
 * Level 2's score from the knee push-ups counted and the depth, at an age:
 * the 2D matrix 70 / 30, conditioned by Levels 2 and 3's age factors, capped
 * at 100. Null when no push-up was made (nothing measured).
 */
export function scorePushUpL2(count: number, deep: number, all: number, age: number): PuScore | null {
  const pct = depthPct(deep, all);
  if (pct === null) return null;
  const xb = kneeBand(count);
  const yb = depthBand(pct);
  const preConditioned = preConditioned2D(xb, yb);
  const ageFactor = PU_L23_AGE_FACTORS[cohortOf(age)];
  const conditionedRaw = preConditioned * ageFactor;
  const conditioned = Math.min(100, Math.round(conditionedRaw));
  const ratio = conditionedRaw / 100;
  const musculage = Math.round(clampMusculage(ratio > 0 ? age / ratio : age * MUSCULAGE_MAX_FACTOR, age));
  return { countBand: xb, depthBand: yb, preConditioned, ageFactor, conditionedRaw, conditioned, musculage };
}

/** The norm row a gender reads: CSEP publishes knee push-ups for women and full push-ups for men. */
export function normSexOf(gender: string | undefined): 'W' | 'M' | null {
  if (gender === 'female') return 'W';
  if (gender === 'male') return 'M';
  return null;
}

// ── Level 3: full push-ups (CSEP standard for men) ───────────────────────

/** Level 3's TVT weight: grade A counts in full (Build Spec A6, A10). */
export const PU_L3_TVT_WEIGHT = 1;

/** Full push-ups → Level 3's how-much band (Code X p.160, N · CSEP men: ≥29 / 20–28 / 12–19 / 6–11 / ≤5). */
export function fullBand(count: number): Band {
  return bandOnEdges(count, L3_FULL_EDGES);
}

export const FULL_BAND_TEXT: Readonly<Record<Band, string>> = Object.freeze({
  5: '29 or more',
  4: '20–28',
  3: '12–19',
  2: '6–11',
  1: '5 or fewer',
});

/**
 * The typical range for men from the toes (Code X p.158, "Range by age",
 * CSEP-PATH 2019: typical = good or fair). Code X publishes these three rows
 * only; another age has no row, and no range is shown.
 */
export const FULL_RANGES_MEN: readonly KneeRangeRow[] = Object.freeze([
  { ageMin: 20, ageMax: 29, above: 29, lo: 17, hi: 28, below: 16 },
  { ageMin: 40, ageMax: 49, above: 17, lo: 10, hi: 16, below: 9 },
  { ageMin: 60, ageMax: 69, above: 11, lo: 5, hi: 10, below: 4 },
]);

/** The published men's row for an age, or null when Code X has none. */
export function fullRangeFor(age: number): KneeRangeRow | null {
  return FULL_RANGES_MEN.find(r => age >= r.ageMin && age <= r.ageMax) ?? null;
}

/**
 * Level 3's score from the full push-ups counted and the depth, at an age:
 * the 2D matrix 70 / 30, conditioned by Levels 2 and 3's age factors, capped
 * at 100. Null when no push-up was made (nothing measured).
 */
export function scorePushUpL3(count: number, deep: number, all: number, age: number): PuScore | null {
  const pct = depthPct(deep, all);
  if (pct === null) return null;
  const xb = fullBand(count);
  const yb = depthBand(pct);
  const preConditioned = preConditioned2D(xb, yb);
  const ageFactor = PU_L23_AGE_FACTORS[cohortOf(age)];
  const conditionedRaw = preConditioned * ageFactor;
  const conditioned = Math.min(100, Math.round(conditionedRaw));
  const ratio = conditionedRaw / 100;
  const musculage = Math.round(clampMusculage(ratio > 0 ? age / ratio : age * MUSCULAGE_MAX_FACTOR, age));
  return { countBand: xb, depthBand: yb, preConditioned, ageFactor, conditionedRaw, conditioned, musculage };
}
