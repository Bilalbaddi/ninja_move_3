/**
 * curl-scoring.ts — the Isotropy scoring for the scored Arm Curl levels
 * (SA3). Pure: no DOM, no clock.
 *
 * From the Build Spec (Isotropy_5_Games_Build_Spec_Final, compiled from the
 * Constitution, the Charter and Code X):
 *
 *   A1  five bands per measure, a band worth band × 20; two-sided tests use
 *       the mean of both sides; any completed performance earns at least 20;
 *       a measure not taken is "not measured", never 0;
 *   A2  the 3D matrix, weights 60 / 25 / 15;
 *   A3  the standard fault-count band (0 / 1 / 2 / 3 / ≥4) and the limb
 *       symmetry index band (≥90 / 80–89 / 70–79 / 60–69 / ≤59);
 *   A5  conditioned = pre-conditioned × age factor, capped at 100;
 *   B4  Level 2 (Code X p.131, Charter p.33): x = curls in 30 s, the mean of
 *       both arms, by sex (N · Senior Fitness Test norms, Rikli 1999):
 *         men   ≥22 / 18–21 / 14–17 / 11–13 / ≤10
 *         women ≥19 / 16–18 / 13–15 / 10–12 / ≤9
 *       y = partial curls (a curl not reaching full bend, or the upper arm
 *       swinging; P); z = limb symmetry index, weaker ÷ stronger × 100 (X);
 *       age factors (Tissue table, 70+ = 1.74 per Charter Table 3.3):
 *       18–39 1.00 · 40–49 1.19 · 50–59 1.41 · 60–69 1.48 · 70+ 1.74.
 *   B4  Level 3 (same page): x = curls with the heavier load, the mean of
 *       both arms (T · Isotropy target 20): ≥20 / 16–19 / 12–15 / 8–11 / ≤7;
 *       same y and z; Tissue table, 70+ = 1.81.
 *
 * Choices the source leaves open [added]:
 *   · the mean of two whole counts can end in .5; a band is reached at its
 *     lower edge ("M 18–21" is 18 up to, not including, 22), so 21.5 for a
 *     man is band 4 and 22 is band 5;
 *   · partial curls are a fault count "per set" (A3); each arm is a set, so
 *     the count scored is the mean of both arms' partial curls, rounded half
 *     up (1 and 2 → 2);
 *   · the norms are published for men and women only; with no sex stated the
 *     men's row is used (the higher edges), so a guess never raises the band.
 *
 * Strength is "coming soon" (Build Spec A9, C2): the score is computed and
 * recorded, but nothing shows a Strength number until the panel opens the
 * Isotropy (`STRENGTH_ISOTROPY_OPEN`). Muscle Age is not in the Build Spec:
 * the platform's own rule (age ÷ conditioned share, inside the platform's
 * clamp) is used, as Walk Speed and Four-Stage Balance do.
 */
import { clampMusculage, MUSCULAGE_MAX_FACTOR } from '@/lib/scoring/musculage-bonus';
import { bandPoints, cohortOf, faultBand, normSexOf, type Band, type Cohort } from '@/lib/walk-speed/walk-scoring';
import { preConditioned3D, symmetryBand, symmetryIndex } from '@/lib/four-stage/fsb-scoring';

export { bandPoints, cohortOf, faultBand, normSexOf, preConditioned3D, symmetryBand, symmetryIndex };
export type { Band, Cohort };

/**
 * The launch flag for the Strength Isotropy (Build Spec C2: "gate the score
 * display behind a launch flag"). While false, Arm Curl shows its result in
 * plain units with its bands, and no Strength score or Muscle Age.
 */
export const STRENGTH_ISOTROPY_OPEN = false;

/** The row of the norm table a player is read on. */
export type CurlSex = 'M' | 'W';

/** The player's row: the sex they gave, or the men's row when none was given (never raises the band). */
export function curlSexOf(gender: string | null | undefined): CurlSex {
  return normSexOf(gender) ?? 'M';
}

/** Seconds of curls per arm (Code X p.130). */
export const CURL_SEC = 30;

/** The standard curl weight, kg (Charter p.4: 2.3 kg women, 3.6 kg men, ±0.1 kg). */
export const STANDARD_LOAD_KG: Readonly<Record<CurlSex, number>> = Object.freeze({ W: 2.3, M: 3.6 });
/** Level 3's load: 1.5 × the standard (Code X p.130: 3.4 kg women, 5.4 kg men). */
export const HEAVY_LOAD_KG: Readonly<Record<CurlSex, number>> = Object.freeze({ W: 3.4, M: 5.4 });

/** Level 2's curl edges, lower edge of bands 5, 4, 3, 2 (Code X p.131). */
export const L2_CURL_EDGES: Readonly<Record<CurlSex, readonly number[]>> = Object.freeze({
  M: Object.freeze([22, 18, 14, 11]),
  W: Object.freeze([19, 16, 13, 10]),
});
/** Level 3's curl edges (Isotropy target 20). */
export const L3_CURL_EDGES: readonly number[] = Object.freeze([20, 16, 12, 8]);

function bandOnEdges(v: number, edges: readonly number[]): Band {
  if (v >= edges[0]) return 5;
  if (v >= edges[1]) return 4;
  if (v >= edges[2]) return 3;
  if (v >= edges[3]) return 2;
  return 1;
}

/** The mean curls of both arms → Level 2's how-much band. */
export function curlBandL2(meanCurls: number, sex: CurlSex): Band {
  return bandOnEdges(meanCurls, L2_CURL_EDGES[sex]);
}

/** The mean curls of both arms → Level 3's how-much band. */
export function curlBandL3(meanCurls: number): Band {
  return bandOnEdges(meanCurls, L3_CURL_EDGES);
}

/** The mean of the two arms' curls, to the half. */
export function meanCurls(a: number, b: number): number {
  return (a + b) / 2;
}

/** Partial curls per set: the mean of both arms, rounded half up. */
export function partialPerSet(a: number, b: number): number {
  return Math.floor((a + b) / 2 + 0.5);
}

/** What each band of Level 2's curls reads, for the report: "14–17 curls for men". */
export function curlBandTextL2(band: Band, sex: CurlSex): string {
  const e = L2_CURL_EDGES[sex];
  const who = sex === 'M' ? 'men' : 'women';
  switch (band) {
    case 5: return `${e[0]} or more curls for ${who}`;
    case 4: return `${e[1]}–${e[0] - 1} curls for ${who}`;
    case 3: return `${e[2]}–${e[1] - 1} curls for ${who}`;
    case 2: return `${e[3]}–${e[2] - 1} curls for ${who}`;
    default: return `${e[3] - 1} or fewer curls for ${who}`;
  }
}

export const PARTIAL_BAND_TEXT: Readonly<Record<Band, string>> = Object.freeze({
  5: 'none',
  4: '1 per set',
  3: '2 per set',
  2: '3 per set',
  1: '4 or more per set',
});

/** Level 2's age factors: the Tissue table, 70+ = 1.74 (Charter Table 3.3). Same for men and women. */
export const CURL_L2_AGE_FACTORS: Readonly<Record<Cohort, number>> = Object.freeze({
  '18–39': 1.0,
  '40–49': 1.19,
  '50–59': 1.41,
  '60–69': 1.48,
  '70+': 1.74,
});

/** Level 3's age factors: the Tissue table (Charter Table 3.1), 70+ = 1.81. */
export const CURL_L3_AGE_FACTORS: Readonly<Record<Cohort, number>> = Object.freeze({
  '18–39': 1.0,
  '40–49': 1.19,
  '50–59': 1.41,
  '60–69': 1.48,
  '70+': 1.81,
});

export interface CurlScore {
  curlBand: Band;
  partialBand: Band;
  symmetryBand: Band;
  preConditioned: number;
  ageFactor: number;
  /** pre-conditioned × age factor, before the cap. */
  conditionedRaw: number;
  /** Capped at 100. */
  conditioned: number;
  musculage: number;
}

function conditionAt(xb: Band, yb: Band, zb: Band, factor: number, age: number): CurlScore {
  const preConditioned = preConditioned3D(xb, yb, zb);
  const conditionedRaw = preConditioned * factor;
  const conditioned = Math.min(100, Math.round(conditionedRaw));
  const ratio = conditionedRaw / 100;
  const musculage = clampMusculage(ratio > 0 ? age / ratio : age * MUSCULAGE_MAX_FACTOR, age);
  return { curlBand: xb, partialBand: yb, symmetryBand: zb, preConditioned, ageFactor: factor, conditionedRaw, conditioned, musculage };
}

/**
 * Level 2's score from both arms' full curls and partial curls, at an age and
 * on a sex's row. Both arms must have been read (the score uses their mean
 * and their symmetry); with neither arm curling at all there is no symmetry
 * to read, and this returns null ("not measured").
 */
export function scoreCurlL2(
  curlsA: number, curlsB: number, partialA: number, partialB: number, age: number, sex: CurlSex,
): CurlScore | null {
  const lsi = symmetryIndex(curlsA, curlsB);
  if (lsi === null) return null;
  return conditionAt(
    curlBandL2(meanCurls(curlsA, curlsB), sex),
    faultBand(partialPerSet(partialA, partialB)),
    symmetryBand(lsi),
    CURL_L2_AGE_FACTORS[cohortOf(age)],
    age,
  );
}

/** Level 3's score: the same, on the heavier load's target bands and the Tissue factors. */
export function scoreCurlL3(curlsA: number, curlsB: number, partialA: number, partialB: number, age: number): CurlScore | null {
  const lsi = symmetryIndex(curlsA, curlsB);
  if (lsi === null) return null;
  return conditionAt(
    curlBandL3(meanCurls(curlsA, curlsB)),
    faultBand(partialPerSet(partialA, partialB)),
    symmetryBand(lsi),
    CURL_L3_AGE_FACTORS[cohortOf(age)],
    age,
  );
}

// ── Range by age (Code X p.129) ─────────────────────────────────────────

/** One row of the published range: the middle 50% of the Senior Fitness Test norms (Rikli 1999). */
export interface CurlRangeRow {
  ageMin: number;
  ageMax: number;
  M: readonly [number, number];
  W: readonly [number, number];
}

/** Code X p.129, "Range by age (30-second arm curl, 60+, standard load)". Only these rows are published there. */
export const CURL_RANGE_ROWS: readonly CurlRangeRow[] = Object.freeze([
  { ageMin: 60, ageMax: 64, M: [16, 22] as const, W: [13, 19] as const },
  { ageMin: 70, ageMax: 74, M: [14, 21] as const, W: [12, 17] as const },
  { ageMin: 80, ageMax: 84, M: [13, 19] as const, W: [10, 16] as const },
  { ageMin: 90, ageMax: 94, M: [10, 14] as const, W: [8, 13] as const },
]);

/** The published typical range for an age, or null when Code X gives no row for it. */
export function curlRangeFor(age: number): CurlRangeRow | null {
  return CURL_RANGE_ROWS.find(r => age >= r.ageMin && age <= r.ageMax) ?? null;
}

/** "16.5" or "16": a mean of two arms as shown. */
export function fmtCurls(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}
