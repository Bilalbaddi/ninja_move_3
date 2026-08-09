// scoring.ts — FA9 Cross-Body Reach scoring pipeline (PURE — no DOM)
// Framework: Excel age-norm 6×5 matrix, 70/30 green/red weighting.
// Cloned from high_kick/js/scoring.js canon (identical to all shipped games,
// same mapping convention as ankle-rocker KS7 / standing-hip-opener KS8 / reach-and-rise KS9).
// Green (X, primary) = leftReachCount (ceiling 10).
// Red   (Y, inverted) = rightMissed = 10 - rightReachCount.
// penalPoints = once-counted penal deductions (5/10/15), applied separately.
// DO NOT MODIFY SCORING LOGIC.

import { computeMusculage } from '@/lib/scoring/musculage-bonus';

// Band index 0..4 — percentage fraction (not %)
const BAND_PCT = [0.61, 0.71, 0.81, 0.91, 1.00];

// X axis: completed left-arm cross-reaches, ceiling 10 — higher is better
export function bandGreenBusts(g: number): number {
  if (g >= 9) return 4;
  if (g >= 7) return 3;
  if (g >= 5) return 2;
  if (g >= 3) return 1;
  return 0;
}

// Y axis: right-arm reaches MISSED = 10 - rightReachCount — lower is better (inverted)
export function bandRedBusts(r: number): number {
  if (r <= 0) return 4;
  if (r <= 1) return 3;
  if (r <= 2) return 2;
  if (r <= 4) return 1;
  return 0;
}

// Pre-conditioned score: green primary 70%, red 30%
export function preConditioned(g: number, r: number): { xb: number; yb: number; value: number } {
  const xb = bandGreenBusts(g);
  const yb = bandRedBusts(r);
  return { xb, yb, value: 0.70 * BAND_PCT[xb] + 0.30 * BAND_PCT[yb] };
}

// Age normalisation comes from the SINGLE shared table — see
// src/lib/scoring/musculage-bonus.ts. Re-exported so report screens keep working.
import { AGE_NORM_MATRIX, AGE_COHORTS, preCondRowIdx, ageCohortIdx } from '@/lib/scoring/musculage-bonus';
export { AGE_NORM_MATRIX, AGE_COHORTS, preCondRowIdx, ageCohortIdx };

export interface CDEResult {
  xb: number;
  yb: number;
  preCondPct: number;
  cohort: number;
  factor: number;
  conditionedPct: number;
  penalPoints: number;
  effectivePct: number;
  displayScore: number;
  musculage: number;
}

// Full pipeline: left-arm reaches (green) + right-arm-missed (red) + penalties + age → musculage + display
// green = leftReachCount ; red = 10 - rightReachCount ; penalPoints = summed penal deductions
export function computeCDE(greenBusts: number, redBusts: number, age: number, penalPoints: number): CDEResult {
  const pre            = preConditioned(greenBusts, redBusts);
  const preCondPct     = pre.value * 100;
  const cohort         = ageCohortIdx(age);
  const rowIdx         = preCondRowIdx(preCondPct);
  const factor         = AGE_NORM_MATRIX[rowIdx][cohort];
  const conditionedPct = preCondPct * factor;                       // may exceed 100
  const effectivePct   = conditionedPct - (penalPoints || 0);
  const displayScore   = Math.min(100, Math.max(0, effectivePct));  // cap DISPLAY at 100
  const mus            = computeMusculage({ preCondPct, ageFactor: factor, age, penaltyPoints: penalPoints || 0 });
  const musculage      = Math.round(mus.musculage);
  return {
    xb: pre.xb, yb: pre.yb,
    preCondPct, cohort, factor,
    conditionedPct, penalPoints: (penalPoints || 0),
    effectivePct, displayScore, musculage,
  };
}
