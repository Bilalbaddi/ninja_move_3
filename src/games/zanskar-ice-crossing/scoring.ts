// scoring.ts — The Zanskar Ice Crossing scoring pipeline (PURE — no DOM)
//
// Thin wrapper around the shared Ten Worlds spine (see
// src/lib/scoring/ten-worlds-spine.ts). This game does NOT use the legacy
// computeCDE()/computeMusculage() engines — see the build prompt §0 for why.

import { computeTenWorldsScore, computeMuscleMood, type TenWorldsScoreResult, type MuscleMood } from '@/lib/scoring/ten-worlds-spine';
import { GAME, _buildFrozenSchedule } from './activity';
import type { RawGameData } from './types';

/** Derived, not hard-coded — see Phase 0/4 finding below. 20 base marches /
 *  5-per-streak = exactly 4 crystals, with headroom against MAX_CRYSTALS. */
export const REACHABLE_CRYSTALS = Math.min(GAME.MAX_CRYSTALS, Math.floor(GAME.BASE_MARCH_COUNT / GAME.STREAK_WINDOW));

/**
 * PHASE 0/4 FINDING: _buildFrozenSchedule (activity.ts) — unlike
 * _buildBaseSchedule, which reserves a 1500ms buffer before its own cutoff
 * (FROZEN_START_MS) — schedules its LAST mark at exactly FROZEN_END_MS, with
 * no buffer before the Frozen Crossing's own end. That mark activates in the
 * same frame the crossing ends and is immediately preempted before it can
 * ever resolve (confirmed by simulation — see scoring.test.ts), so only
 * FROZEN_MARCH_COUNT-1 marches are actually reachable, not FROZEN_MARCH_COUNT.
 *
 * This is a scheduling/cutoff interaction, not a detection defect, and
 * fixing it would mean changing WHEN a mark is scheduled — which the build
 * prompt's Decision Rules freeze ("never change... the cue timeline as it
 * exists in current code"). So this ceiling is derived from what the FROZEN
 * schedule actually delivers (computed here, not hand-typed), and the gap is
 * flagged to Govind as an open item rather than silently patched.
 */
export const REACHABLE_FROZEN_MARCHES = _buildFrozenSchedule().filter((m) => m.timeMs < GAME.FROZEN_END_MS).length;

/** This game's own bonus ceiling — REACHABLE_CRYSTALS x 5 + REACHABLE_
 *  FROZEN_MARCHES x 8. See REACHABLE_FROZEN_MARCHES's doc comment for why
 *  this is 76 (4x5 + 7x8), not the build prompt §5 scoring table's nominal
 *  84 (4x5 + 8x8) — the extra 8 points are not reachable against the
 *  CURRENT, frozen cue schedule. */
export const BONUS_CEILING = REACHABLE_CRYSTALS * GAME.PTS_CRYSTAL + REACHABLE_FROZEN_MARCHES * GAME.PTS_FROZEN;

export interface ZanskarIceCrossingScoreResult extends TenWorldsScoreResult {
  muscleMood: MuscleMood;
}

export function computeZanskarIceCrossingScore(rawData: RawGameData, age: number): ZanskarIceCrossingScoreResult {
  const result = computeTenWorldsScore({
    baseScore: rawData.baseScore,
    bonusScore: rawData.bonusScore,
    age,
  });

  const muscleMood = computeMuscleMood({
    played: true,
    conditionedPct: result.conditionedPct,
    bonusScore: rawData.bonusScore,
    bonusCeiling: BONUS_CEILING,
    consecutiveMissedCollectibleWindows: rawData.consecutiveMissedCrystalWindows,
  });

  return { ...result, muscleMood };
}
