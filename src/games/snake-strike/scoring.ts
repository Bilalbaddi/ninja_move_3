// scoring.ts — NN8 Snake Strike scoring pipeline (PURE — no DOM)
// Framework: Excel age-norm 6×5 matrix, 70/30 green/red weighting, 18-strike ceiling
// Cloned from high_kick (FA7) — only bandGreenBusts thresholds changed for 18-ceiling.
// Direct port of scoring.js — logic is identical, only TypeScript types added.
// DO NOT MODIFY SCORING LOGIC.

import { computeMusculage } from '@/lib/scoring/musculage-bonus';

// Band index 0..4 → percentage fraction (not %)
const BAND_PCT = [0.61, 0.71, 0.81, 0.91, 1.00];

// X axis: clean strikes (ceiling 18 — 6 strikes × 3 tiers)
export function bandGreenBusts(g: number): number {
  if (g >= 16) return 4;
  if (g >= 14) return 3;
  if (g >= 10) return 2;
  if (g >= 6)  return 1;
  return 0;
}

// Y axis: red events (trap strikes + stance-rise, lower is better — inverted)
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
  xb:            number;
  yb:            number;
  preCondPct:    number;
  cohort:        number;
  factor:        number;
  conditionedPct: number;
  penalPoints:   number;
  effectivePct:  number;
  displayScore:  number;
  musculage:     number;
}

// Full pipeline: green busts + red events + age → musculage + display score
// penalPoints = 0 for Snake Strike (red events priced into red band — no double-count)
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
