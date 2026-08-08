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
  bonusUpliftPct: number;
  /** (preCondPct x BASE_SCALE) + uplift — the design-doc pre-conditioned score. */
  preCondDocPct: number;
  /** preCondDocPct x ageFactor — the design-doc conditioned score. */
  conditionedDocPct: number;
  /** conditionedDocPct − penalties. */
  effectiveDocPct: number;
  /** Raw (unrounded) muscle age, already clamped. Caller rounds. */
  musculage: number;
  /** True when the clamp actually bit. */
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
 *   preCondDoc  = preCondPct x BASE_SCALE + bonusUplift
 *   condDoc     = preCondDoc x ageFactor
 *   effDoc      = condDoc − penaltyPoints        (penalties AFTER age norm)
 *   musculage   = clamp( age / (effDoc / 100) )
 */
export function computeMusculage(input: MusculageInput): MusculageResult {
  const preCondPct = isFinite(input.preCondPct) ? input.preCondPct : 0;
  const ageFactor  = isFinite(input.ageFactor) && input.ageFactor > 0 ? input.ageFactor : 1;
  const age        = input.age;
  const penalty    = isFinite(Number(input.penaltyPoints)) ? Number(input.penaltyPoints) : 0;

  const upliftPct         = bonusUplift(input.bonus);
  const preCondDocPct     = preCondPct * BASE_SCALE + upliftPct;
  const conditionedDocPct = preCondDocPct * ageFactor;
  const effectiveDocPct   = conditionedDocPct - penalty;

  const raw     = age / Math.max(0.01, effectiveDocPct / 100);
  const clamped = clampMusculage(raw, age);

  return {
    bonusUpliftPct: upliftPct,
    preCondDocPct,
    conditionedDocPct,
    effectiveDocPct,
    musculage: clamped,
    clamped: clamped !== raw,
  };
}
