/**
 * mango-storm.ts — how far the monsoon has come at Level 3, Before the Rain.
 * Pure. The storm follows the harvest, never the clock: the clouds close in
 * as mangoes come off the tree, so they set the mood and never the pace. The
 * painted scene and the storm sounds both read it, so they always agree.
 */
import type { MangoStage } from './mango-hud';

/** Stages in which the current mango is already off the tree. */
const OFF_THE_TREE: ReadonlySet<MangoStage> = new Set<MangoStage>(['air', 'landing', 'basket', 'breath']);

/** Mangoes no longer hanging on the tree (in the basket, in the hands, or taken), 0..total. */
export function mangoesPicked(stage: MangoStage, mango: number, total: number): number {
  if (!(total > 0)) return 0;
  if (stage === 'intro') return 0;
  if (stage === 'ending') return total;
  const n = mango - 1 + (OFF_THE_TREE.has(stage) ? 1 : 0);
  return Math.max(0, Math.min(total, Number.isFinite(n) ? n : 0));
}

/** The storm's progress, 0 (clouds far out at sea) to 1 (overhead), by the harvest. */
export function stormProgress(stage: MangoStage, mango: number, total: number): number {
  if (!(total > 0)) return 0;
  return mangoesPicked(stage, mango, total) / total;
}
