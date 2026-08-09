// scoring.ts — Great Warrior · Level 1 scoring pipeline (PURE — no DOM)
// Framework: identical to FA7 High Front Kick — Excel age-norm 6×5 matrix, 70/30 green/red
// weighting — except bandGreenBusts is recalibrated to a hit-rate against this level's
// MAX_ORBS (relaxed, level-aware scoring), since every level now presents the same 8-orb
// ladder (4 orbs × 2 legs) rather than a level-scaled tier count.

// Great Warrior — relaxed, level-aware scoring. Framework identical to High Front Kick;
// only the green band is recalibrated to a hit-rate so hitting the available orbs scores well.
import { computeMusculage, type BonusInput } from '@/lib/scoring/musculage-bonus';

const MAX_ORBS = 8;   // 4 orbs × 2 legs — one clean pass per leg (all three levels)

// Band index 0..4 → percentage fraction (not %)
const BAND_PCT = [0.61, 0.71, 0.81, 0.91, 1.00];

// X axis: GREEN orb busts as a fraction of this level's available orbs (RELAXED).
export function bandGreenBusts(g: number): number {
  const p = MAX_ORBS > 0 ? g / MAX_ORBS : 0;
  if (p >= 0.75) return 4;   // hit ~75%+ of available orbs → top band
  if (p >= 0.55) return 3;
  if (p >= 0.38) return 2;
  if (p >= 0.20) return 1;
  return 0;
}

// Y axis: lean penalties (lower is better — inverted)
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
  baseScore?: number;
  bonusScore?: number;
  totalScore?: number;
  conditionedNoBonus?: number;
  conditionedWithBonus?: number;
  musculageNoBonus?: number;
}

// Full pipeline: green busts + lean penalties + age → musculage + display score
// penalPoints = 0 for High Kick (lean is priced into red band — no double-count)
export function computeCDE(greenBusts: number, redBusts: number, age: number, penalPoints: number,
  bonus?: BonusInput | null,
): CDEResult {
  const pre        = preConditioned(greenBusts, redBusts);
  const preCondPct = pre.value * 100;
  const cohort     = ageCohortIdx(age);
  const rowIdx     = preCondRowIdx(preCondPct);
  const factor     = AGE_NORM_MATRIX[rowIdx][cohort];
  const conditionedPct = preCondPct * factor;                         // may exceed 100
  const effectivePct   = conditionedPct - (penalPoints || 0);
  const displayScore   = Math.min(100, Math.max(0, effectivePct));   // cap display at 100

  // --- MUSCULAGE TRACK -----------------------------------------------------
  // Base is rescaled onto the design document's 120-point base ceiling and the
  // collectible layer is added on the same scale. preCondPct / factor /
  // conditionedPct / effectivePct / displayScore above are DELIBERATELY untouched.
  const mus            = computeMusculage({ preCondPct, ageFactor: factor, age, penaltyPoints: penalPoints || 0, bonus });
  const musculage      = Math.round(mus.musculage);
  return {
    xb: pre.xb, yb: pre.yb,
    preCondPct, cohort, factor,
    conditionedPct, penalPoints: (penalPoints || 0),
    effectivePct, displayScore, musculage,
    baseScore: mus.baseScore, bonusScore: mus.bonusScore, totalScore: mus.totalScore,
    conditionedNoBonus: mus.conditionedNoBonus, conditionedWithBonus: mus.conditionedWithBonus,
    musculageNoBonus: Math.round(mus.musculageNoBonus),
  };
}
