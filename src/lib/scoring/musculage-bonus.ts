// musculage-bonus.ts — SHARED, PURE. No DOM, no side effects.
//
// Owns the entire raw-score -> muscle age step, and nothing else:
//   1. bonusUplift()      — collectible bonus points -> uplift on the design-doc scale.
//   2. computeMusculage() — banded % + age factor + bonus + penalties -> bounded muscle age.
//   3. clampMusculage()   — the bound itself, exposed for the zero-score paths.
//
// This module NEVER touches band thresholds, ladders, the age-norm matrices,
// weightings, or displayScore. Those stay exactly as they are.

/**
 * Maps the engines' 0–100 banded percentage onto the design document's base
 * layer, whose ceiling is 120 points in EVERY level of EVERY mission.
 * A perfect banded run therefore reads 120, exactly as the design doc specifies.
 */
export const BASE_SCALE = 1.20;

/** A full collectible haul is worth this many points on the same 120-point scale. */
export const BONUS_MAX_UPLIFT = 30;

/** Muscle age may never exceed this multiple of the real age. */
export const MUSCULAGE_MAX_FACTOR = 2.0;

/** Muscle age may never fall below this multiple of the real age. */
export const MUSCULAGE_MIN_FACTOR = 0.5;

/** Absolute lower bound in years, regardless of MUSCULAGE_MIN_FACTOR. */
export const MUSCULAGE_ABSOLUTE_FLOOR = 14;

/* ===========================================================================
 * THE SINGLE AGE-NORMALISATION TABLE
 * ---------------------------------------------------------------------------
 * Source of truth: the clinical age-normalisation sheet. ONE table, used by
 * every engine. Rows chosen by the PRE-conditioned score, columns by age.
 * The <60 row is unreachable in play (the ladder floors at 60/61); it is kept
 * only as an arithmetic guard.
 * ========================================================================= */
export const AGE_NORM_MATRIX: number[][] = [
  [1.05, 1.10, 1.15, 1.20, 1.25],
  [1.00, 1.05, 1.10, 1.15, 1.20],
  [0.95, 1.00, 1.05, 1.10, 1.15],
  [0.85, 0.95, 1.00, 1.05, 1.10],
  [0.75, 0.85, 0.95, 1.00, 1.05],
  [0.65, 0.75, 0.85, 0.95, 1.00],
];

export const AGE_COHORTS = ['18–39', '40–49', '50–59', '60–69', '70+'];
export const AGE_NORM_ROW_LABELS = ['95–100', '90–94.99', '80–89.99', '70–79.99', '60–69.99', 'Below 60'];

/** Row index from the PRE-conditioned score. */
export function preCondRowIdx(pct: number): number {
  if (pct >= 95) return 0;
  if (pct >= 90) return 1;
  if (pct >= 80) return 2;
  if (pct >= 70) return 3;
  if (pct >= 60) return 4;
  return 5;
}

/** Column index from the player's age. */
export function ageCohortIdx(age: number): number {
  if (age <= 39) return 0;
  if (age <= 49) return 1;
  if (age <= 59) return 2;
  if (age <= 69) return 3;
  return 4;
}

/** The one lookup every engine must use. */
export function ageNormFactor(preCondPct: number, age: number): number {
  return AGE_NORM_MATRIX[preCondRowIdx(preCondPct)][ageCohortIdx(age)];
}

export interface BonusInput {
  /** Collectible bonus points the player actually earned this session. */
  points: number;
  /** The game's own bonus ceiling (rawData.bonusCeiling). */
  ceiling: number;
}

export interface MusculageInput {
  /** Banded pre-conditioned percentage, 0–100, BEFORE age normalisation. */
  preCondPct: number;
  /** Age-norm factor already looked up by the engine from its own matrix. */
  ageFactor: number;
  /** Player's real age in years. */
  age: number;
  /** Penalty points, subtracted AFTER age normalisation. Default 0. */
  penaltyPoints?: number;
  /** Collectible layer, if this game has one. */
  bonus?: BonusInput | null;
}

export interface MusculageResult {
  /** Banded performance on the 120-point base scale, BEFORE any bonus. */
  baseScore: number;
  /** The collectible bonus, on the same 120-point scale. 0 when there is none. */
  bonusScore: number;
  /** baseScore + bonusScore — the pre-conditioned score that gets age-adjusted. */
  totalScore: number;

  /** baseScore × ageFactor — penalties applied. The "without bonus" figure. */
  conditionedNoBonus: number;
  /** totalScore × ageFactor — penalties applied. The "with bonus" figure. */
  conditionedWithBonus: number;

  /** Muscle age the player would have had with NO bonus. Raw, already clamped. */
  musculageNoBonus: number;
  /** Muscle age including the bonus. Raw, already clamped. Caller rounds. */
  musculage: number;

  /** True when the clamp bit on the with-bonus figure. */
  clamped: boolean;
}

/**
 * Bonus points -> uplift. Returns 0 for missing/zero/negative/non-finite input,
 * so games with no collectible layer are arithmetically unaffected.
 */
export function bonusUplift(bonus?: BonusInput | null): number {
  if (!bonus) return 0;
  const points  = Number(bonus.points);
  const ceiling = Number(bonus.ceiling);
  if (!isFinite(points) || !isFinite(ceiling)) return 0;
  if (points <= 0 || ceiling <= 0) return 0;
  return BONUS_MAX_UPLIFT * Math.min(1, points / ceiling);
}

/** Bound the muscle age to [max(FLOOR, age x MIN), age x MAX]. */
export function clampMusculage(musculage: number, age: number): number {
  if (!isFinite(musculage) || !isFinite(age) || age <= 0) return musculage;
  const max = age * MUSCULAGE_MAX_FACTOR;
  const min = Math.max(MUSCULAGE_ABSOLUTE_FLOOR, age * MUSCULAGE_MIN_FACTOR);
  if (min > max) return max;
  return Math.min(max, Math.max(min, musculage));
}

/**
 * The single muscle-age pipeline for all three engines.
 *
 *   baseScore    = preCondPct × BASE_SCALE          (0 .. 120)
 *   bonusScore   = BONUS_MAX_UPLIFT × bonusRatio    (0 .. 30)
 *   totalScore   = baseScore + bonusScore
 *   conditioned  = totalScore × ageFactor − penalties
 *   musculage    = clamp( age / (conditioned / 100) )
 *
 * The same chain is run a second time with bonusScore forced to 0, so the
 * report can show what the player scored WITHOUT the bonus alongside the
 * figure WITH it.
 */
export function computeMusculage(input: MusculageInput): MusculageResult {
  const preCondPct = isFinite(input.preCondPct) ? input.preCondPct : 0;
  const ageFactor  = isFinite(input.ageFactor) && input.ageFactor > 0 ? input.ageFactor : 1;
  const age        = input.age;
  const penalty    = isFinite(Number(input.penaltyPoints)) ? Number(input.penaltyPoints) : 0;

  const baseScore  = preCondPct * BASE_SCALE;
  const bonusScore = bonusUplift(input.bonus);
  const totalScore = baseScore + bonusScore;

  const conditionedNoBonus   = baseScore  * ageFactor - penalty;
  const conditionedWithBonus = totalScore * ageFactor - penalty;

  const rawNoBonus   = age / Math.max(0.01, conditionedNoBonus / 100);
  const rawWithBonus = age / Math.max(0.01, conditionedWithBonus / 100);
  const clampedWith  = clampMusculage(rawWithBonus, age);

  return {
    baseScore,
    bonusScore,
    totalScore,
    conditionedNoBonus,
    conditionedWithBonus,
    musculageNoBonus: clampMusculage(rawNoBonus, age),
    musculage: clampedWith,
    clamped: clampedWith !== rawWithBonus,
  };
}
