// scoring.ts — NN8 Snake Strike · Level 2 scoring pipeline (PURE — no DOM)
// Framework: Excel age-norm 6×5 matrix, 70/30 green/red weighting.
// Same scoring framework as snake-strike (Level 3); green band scored against this level's MAX_GREEN.
// Direct port of scoring.js — logic is identical, only TypeScript types added.

import { computeMusculage } from '@/lib/scoring/musculage-bonus';

// Snake Strike — same scoring framework; green band scored against this level's target ceiling.
const MAX_GREEN = 8;   // Level 1 = 5 ; Level 2 = 8   (Level 3 keeps its raw 18-ceiling bands)

// Band index 0..4 → percentage fraction (not %)
const BAND_PCT = [0.61, 0.71, 0.81, 0.91, 1.00];

// X axis: clean strikes as a fraction of this level's available targets.
// (thresholds equal the current 17/18, 14/18, 10/18, 6/18 boundaries → identical for the 18 game)
export function bandGreenBusts(g: number): number {
  const p = MAX_GREEN > 0 ? g / MAX_GREEN : 0;
  if (p >= 0.85) return 4;
  if (p >= 0.70) return 3;
  if (p >= 0.55) return 2;
  if (p >= 0.33) return 1;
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
