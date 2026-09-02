// ten-worlds-spine.ts — SHARED, PURE. No DOM, no side effects.
// The Common Scoring Spine for the "Ten Games, Ten Worlds" set
// (Kriya_Ten_Games_Ten_Worlds.docx, Section 0.3).
//
// Reuses ONLY the age-normalisation table from musculage-bonus.ts.
// Does NOT reuse computeMusculage()/bonusUplift() — those cap the bonus
// contribution at BONUS_MAX_UPLIFT (30), and this spec's bonus layer is
// explicitly uncapped: a full streak or clean rush is itself a clinical
// signal of sustained attention, and capping it at 30 would throw that away.

import { ageNormFactor, clampMusculage, MUSCULAGE_MAX_FACTOR } from './musculage-bonus';

/** Every Ten Worlds game's base layer ceiling — the single invariant that
 *  keeps a Reflex Musculage, a Balance Musculage, a Mobility Musculage and
 *  a Range-of-Motion Musculage comparable to one another. Do not change
 *  per-game; if a game's own point math doesn't add up to 120, fix the
 *  point math, not this constant. */
export const TEN_WORLDS_BASE_CEILING = 120;

export interface TenWorldsScoreInput {
  /** Raw points earned in the base layer this session. Will be clamped to [0, 120]. */
  baseScore: number;
  /** Raw points earned in the bonus/collectible layer this session. Uncapped, must be >= 0. */
  bonusScore: number;
  /** Player's real age in years. */
  age: number;
}

export interface TenWorldsScoreResult {
  baseScore: number;
  bonusScore: number;
  /** baseScore + bonusScore — the pre-conditioned score, per Section 0.3. */
  preConditionedScore: number;
  /** preConditionedScore expressed as a % of the 120-point base ceiling. CAN exceed 100. */
  preCondPct: number;
  /** Looked up from the shared AGE_NORM_MATRIX via preCondPct + age. */
  ageFactor: number;
  /** preCondPct * ageFactor. CAN exceed 100 — that headroom is what lets a
   *  well-conditioned player's Musculage drop below their real age. */
  conditionedPct: number;
  /** conditionedPct clamped to [0, 100] — what the UI shows as "your score". */
  displayScore: number;
  /** age / (conditionedPct / 100), bounded by the platform's standard
   *  Musculage safety clamp (see note below). */
  musculage: number;
}

/**
 * The Ten Worlds pipeline (Section 0.3, "From score to Musculage"):
 *   preConditionedScore = baseScore + bonusScore
 *   preCondPct          = preConditionedScore / 120 * 100      (uncapped upward)
 *   ageFactor           = standard age normalisation (shared table)
 *   conditionedPct      = preCondPct * ageFactor                (uncapped upward)
 *   musculage           = age / (conditionedPct / 100)
 *
 * Implementation note (not in the source doc, added for safety): the raw
 * age/(conditionedPct/100) division is passed through the platform's
 * existing clampMusculage() bound — [max(14, age*0.5), age*2.0] — the same
 * safety rail every other game on the platform already uses, so a near-zero
 * conditioned score can't render an absurd 400-year Musculage. If Govind
 * wants the truly uncapped figure instead, delete the clampMusculage() call
 * below and return musculageRaw directly.
 */
export function computeTenWorldsScore(input: TenWorldsScoreInput): TenWorldsScoreResult {
  const baseScore = Math.max(0, Math.min(TEN_WORLDS_BASE_CEILING, input.baseScore));
  const bonusScore = Math.max(0, input.bonusScore);
  const preConditionedScore = baseScore + bonusScore;
  const preCondPct = (preConditionedScore / TEN_WORLDS_BASE_CEILING) * 100;
  const ageFactor = ageNormFactor(preCondPct, input.age);
  const conditionedPct = preCondPct * ageFactor;
  const displayScore = Math.max(0, Math.min(100, conditionedPct));

  const conditionedRatio = conditionedPct / 100;
  const musculageRaw =
    conditionedRatio > 0 ? input.age / conditionedRatio : input.age * MUSCULAGE_MAX_FACTOR;
  const musculage = clampMusculage(musculageRaw, input.age);

  return { baseScore, bonusScore, preConditionedScore, preCondPct, ageFactor, conditionedPct, displayScore, musculage };
}

export type MuscleMood = 'active' | 'relaxed' | 'stressed';

export interface MuscleMoodInput {
  /** False only for an unplayed game (score forced to 0). */
  played: boolean;
  /** Same conditionedPct returned by computeTenWorldsScore — can exceed 100. */
  conditionedPct: number;
  /** This session's bonus points earned. */
  bonusScore: number;
  /** This game's own bonus ceiling (see each game's scoring.ts). */
  bonusCeiling: number;
  /** Longest run of consecutive missed collectible windows THIS session. */
  consecutiveMissedCollectibleWindows: number;
}

/**
 * The 8-rule ordered cascade from Section 0.3, evaluated strictly in the
 * numbered order, first match wins.
 *
 * SPEC OBSERVATION (flag this to Govind, don't silently "fix" it): rules 1–5
 * already partition the ENTIRE score range for a played game (every score is
 * either >80, >60, >40, >20, or <=20-but-played) — so under a strict
 * first-match-wins read of the numbering, rules 6 and 7 can never actually
 * fire; one of rules 1–5 always matches first. This function is implemented
 * exactly as specified. If the intent was for 6/7 to be reachable, they'd
 * need to be checked BEFORE rule 2 — that's a design call for Govind, not
 * something to guess at here.
 */
export function computeMuscleMood(input: MuscleMoodInput): MuscleMood {
  if (!input.played) return 'stressed'; // catch-all: doesn't match rule 5's "game was played" clause
  const s = input.conditionedPct;
  if (s > 80) return 'active';   // rule 1
  if (s > 60) return 'relaxed';  // rule 2
  if (s > 40) return 'relaxed';  // rule 3
  if (s > 20) return 'stressed'; // rule 4
  // s <= 20 from here — rule 5's condition ("game was played") is already satisfied
  if (input.bonusCeiling > 0 && input.bonusScore >= 0.5 * input.bonusCeiling) return 'active'; // rule 6 (see note above — dead code under strict ordering, kept for spec fidelity)
  if (input.consecutiveMissedCollectibleWindows >= 3) return 'stressed'; // rule 7 (same note)
  return 'stressed'; // rule 5 / rule 8 catch-all
}
