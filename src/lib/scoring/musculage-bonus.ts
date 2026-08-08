// musculage-bonus.ts — SHARED, PURE. No DOM, no imports, no side effects.
//
// Two responsibilities, and nothing else:
//   1. bonusUplift()    — turn a game's collectible bonus points into a
//                         pre-conditioned-percentage uplift (0 .. BONUS_MAX_UPLIFT).
//   2. clampMusculage() — bound the final muscle age to a sensible band around
//                         the player's real age.
//
// This module NEVER touches band thresholds, ladders, the age-norm matrices,
// weightings, penalties, or displayScore. Those stay exactly as they are.

/** Full collectible haul is worth at most this many pre-conditioned percentage points. */
export const BONUS_MAX_UPLIFT = 20;

/** Muscle age may never exceed this multiple of the real age (a bad run cannot "double" the age). */
export const MUSCULAGE_MAX_FACTOR = 2.0;

/** Muscle age may never fall below this multiple of the real age (a great run cannot "halve" it). */
export const MUSCULAGE_MIN_FACTOR = 0.5;

/** Absolute lower bound in years, regardless of MUSCULAGE_MIN_FACTOR. */
export const MUSCULAGE_ABSOLUTE_FLOOR = 14;

export interface BonusInput {
  /** Collectible bonus points the player actually earned this session. */
  points: number;
  /** The game's own bonus ceiling (rawData.bonusCeiling). */
  ceiling: number;
}

/**
 * Bonus points → pre-conditioned percentage uplift.
 * Returns 0 for missing/zero/negative/non-finite input, so games with no
 * collectible layer are arithmetically unaffected.
 */
export function bonusUplift(bonus?: BonusInput | null): number {
  if (!bonus) return 0;
  const points  = Number(bonus.points);
  const ceiling = Number(bonus.ceiling);
  if (!isFinite(points) || !isFinite(ceiling)) return 0;
  if (points <= 0 || ceiling <= 0) return 0;
  const ratio = Math.min(1, points / ceiling);
  return BONUS_MAX_UPLIFT * ratio;
}

/**
 * Bound the muscle age. Applied to the RAW (unrounded) musculage; the caller
 * does its own rounding afterwards so each engine keeps its existing precision.
 */
export function clampMusculage(musculage: number, age: number): number {
  if (!isFinite(musculage) || !isFinite(age) || age <= 0) return musculage;
  const max = age * MUSCULAGE_MAX_FACTOR;
  const min = Math.max(MUSCULAGE_ABSOLUTE_FLOOR, age * MUSCULAGE_MIN_FACTOR);
  if (min > max) return max;
  return Math.min(max, Math.max(min, musculage));
}
