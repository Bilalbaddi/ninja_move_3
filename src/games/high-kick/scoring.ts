// scoring.ts — FA7 Great Warrior · Level 3 scoring pipeline (PURE — no DOM)
// Framework: Excel age-norm 6×5 matrix, 70/30 green/red weighting, 8-orb ceiling
// Identical to Peacock Stance (BB6) except bandGreenBusts uses a relaxed hit-rate
// against MAX_ORBS = 8 (manager-approved — hitting the available orbs should score well).
// Direct port of scoring.js — logic is identical, only TypeScript types added.

// Band index 0..4 → percentage fraction (not %)
const BAND_PCT = [0.61, 0.71, 0.81, 0.91, 1.00];

// Great Warrior · Level 3 — relaxed, level-aware scoring. Framework unchanged; only the green band is
// recalibrated to a hit-rate so hitting the available orbs scores well (manager-approved).
import { bonusUplift, clampMusculage, type BonusInput } from '@/lib/scoring/musculage-bonus';

const MAX_ORBS = 8;   // 4 orbs × 2 legs — one clean pass per leg

// X axis: GREEN orb busts as a fraction of the available orbs (RELAXED — was raw-count ≥22 for top).
export function bandGreenBusts(g: number): number {
  const p = MAX_ORBS > 0 ? g / MAX_ORBS : 0;
  if (p >= 0.75) return 4;   // hit ~75%+ of the 8 orbs → top band (≈6+)
  if (p >= 0.55) return 3;   // ≈5+
  if (p >= 0.38) return 2;   // ≈3+
  if (p >= 0.20) return 1;   // ≈2+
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

// Excel age-norm matrix — 6 rows (pre-cond % band) × 5 cols (age cohort)
// Rows: 95-100, 90-94.99, 80-89.99, 70-79.99, 60-69.99, <60
// Cols: 18-39, 40-49, 50-59, 60-69, 70+
export const AGE_NORM_MATRIX: number[][] = [
  [1.05, 1.10, 1.15, 1.20, 1.25],
  [1.00, 1.05, 1.10, 1.15, 1.20],
  [0.95, 1.00, 1.05, 1.10, 1.15],
  [0.85, 0.95, 1.00, 1.05, 1.10],
  [0.75, 0.85, 0.95, 1.00, 1.05],
  [0.65, 0.75, 0.85, 0.95, 1.00],
];

export const AGE_COHORTS = ['18–39', '40–49', '50–59', '60–69', '70+'];

export function preCondRowIdx(pct: number): number {
  if (pct >= 95) return 0;
  if (pct >= 90) return 1;
  if (pct >= 80) return 2;
  if (pct >= 70) return 3;
  if (pct >= 60) return 4;
  return 5;
}

export function ageCohortIdx(age: number): number {
  if (age <= 39) return 0;
  if (age <= 49) return 1;
  if (age <= 59) return 2;
  if (age <= 69) return 3;
  return 4;
}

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
  bonusUpliftPct?: number;
  preCondPctWithBonus?: number;
  conditionedPctWithBonus?: number;
  effectivePctWithBonus?: number;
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

  // --- BONUS TRACK (musculage only) ---------------------------------------
  // Collectibles lift the pre-conditioned % and may therefore move the player
  // into a higher age-norm row, exactly as the design document describes.
  // preCondPct / factor / conditionedPct / effectivePct / displayScore above
  // are DELIBERATELY untouched.
  const uplift         = bonusUplift(bonus);
  const preCondPctB    = preCondPct + uplift;
  const factorB        = AGE_NORM_MATRIX[preCondRowIdx(preCondPctB)][cohort];
  const conditionedPctB = preCondPctB * factorB;
  const effectivePctB  = conditionedPctB - (penalPoints || 0);
  const condFractionB  = Math.max(0.01, effectivePctB / 100);
  const musculage      = Math.round(clampMusculage(age / condFractionB, age));
  return {
    xb: pre.xb, yb: pre.yb,
    preCondPct, cohort, factor,
    conditionedPct, penalPoints: (penalPoints || 0),
    effectivePct, displayScore, musculage,
    bonusUpliftPct: uplift, preCondPctWithBonus: preCondPctB,
    conditionedPctWithBonus: conditionedPctB, effectivePctWithBonus: effectivePctB,
  };
}
