// scoring.ts — KS5-L4 Wave Sweep (Compass) scoring pipeline (PURE — no DOM)
// Framework: Excel age-norm 6×5 matrix, 70/30 green/red weighting, 20-zone ceiling
// Cloned from meipayattu-bodywave/scoring.ts; only bandGreenBusts changed for L4 (ceiling 20 = 4 waves × 5 zones).
// This is the ONE sanctioned scoring change for Wave Sweep L4 — master spec §4.
// DO NOT MODIFY SCORING LOGIC.

import { computeMusculage } from '@/lib/scoring/musculage-bonus';

// Band index 0..4 → percentage fraction (not %)
const BAND_PCT = [0.61, 0.71, 0.81, 0.91, 1.00];

// X axis: ordered segment activations (ceiling 20 = 5 zones × 4 waves) — L4 ONLY
export function bandGreenBusts(g: number): number {
  if (g >= 18) return 4;
  if (g >= 15) return 3;
  if (g >= 11) return 2;
  if (g >= 5)  return 1;
  return 0;
}

// Y axis: sequence breaks (lower is better — inverted)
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
  xb:             number;
  yb:             number;
  preCondPct:     number;
  cohort:         number;
  factor:         number;
  conditionedPct: number;
  penalPoints:    number;
  effectivePct:   number;
  displayScore:   number;
  musculage:      number;
}

// Full pipeline: green activations + sequence breaks + age → musculage + display score
// penalPoints = 0 (sequence breaks priced into red band — no double-count)
export function computeCDE(greenBusts: number, redBusts: number, age: number, penalPoints: number): CDEResult {
  const pre        = preConditioned(greenBusts, redBusts);
  const preCondPct = pre.value * 100;
  const cohort     = ageCohortIdx(age);
  const rowIdx     = preCondRowIdx(preCondPct);
  const factor     = AGE_NORM_MATRIX[rowIdx][cohort];
  const conditionedPct = preCondPct * factor;                         // may exceed 100
  const effectivePct   = conditionedPct - (penalPoints || 0);
  const displayScore   = Math.min(100, Math.max(0, effectivePct));   // cap display at 100
  const mus            = computeMusculage({ preCondPct, ageFactor: factor, age, penaltyPoints: penalPoints || 0 });
  const musculage      = Math.round(mus.musculage);
  return {
    xb: pre.xb, yb: pre.yb,
    preCondPct, cohort, factor,
    conditionedPct, penalPoints: (penalPoints || 0),
    effectivePct, displayScore, musculage,
  };
}
