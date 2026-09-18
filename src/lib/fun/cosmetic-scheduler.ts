/**
 * cosmetic-scheduler.ts — picks 2-3 seeded, cosmetic-only "surprise events"
 * (a tractor trundling past, a peacock on a wall...) restricted to windows
 * the CALLER declares safe (between cues, never during a special moment).
 * Game-agnostic: the pool of cosmetic ids and what "safe window" means are
 * entirely the caller's — this file only does the seeded picking.
 */
import { createSeededRandom } from './prng';

export interface SafeWindow { startMs: number; endMs: number }

export interface CosmeticPick {
  cosmeticId: string;
  atMs: number;
}

/**
 * Deterministic for a given seed: picks up to `count` (cosmeticId, time)
 * pairs, each time drawn from inside one of `safeWindows` (never outside
 * them), each cosmetic id drawn from `pool`. If there are fewer safe
 * windows than requested picks, returns as many as fit — never invents a
 * window outside what the caller declared safe.
 */
export function pickCosmetics(
  seed: number, pool: string[], safeWindows: SafeWindow[], count: number,
): CosmeticPick[] {
  if (pool.length === 0 || safeWindows.length === 0 || count <= 0) return [];
  const rand = createSeededRandom(seed);
  const windows = [...safeWindows].sort((a, b) => a.startMs - b.startMs);
  const picks: CosmeticPick[] = [];
  const n = Math.min(count, windows.length);
  // Spread picks across distinct windows rather than clustering — pick n
  // distinct window indices via a simple seeded shuffle-take.
  const indices = windows.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  for (let i = 0; i < n; i++) {
    const w = windows[indices[i]];
    const atMs = w.startMs + rand() * Math.max(0, w.endMs - w.startMs);
    const cosmeticId = pool[Math.floor(rand() * pool.length)];
    picks.push({ cosmeticId, atMs });
  }
  return picks.sort((a, b) => a.atMs - b.atMs);
}
