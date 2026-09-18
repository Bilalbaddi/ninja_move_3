/**
 * trophy-shelf.ts — a per-device (localStorage), per-game record of pins
 * earned and the best score seen, for the end-screen's "your best so far"
 * comparison. Display only — nothing here is read by any scoring path.
 *
 * Every access is wrapped in try/catch: a private-browsing tab, a full
 * quota, or storage disabled outright must never crash the game — it just
 * means the shelf reports empty and every write silently no-ops.
 */

export interface TrophyShelfRecord {
  bestScore: number;
  pinsCollected: number;
  runsPlayed: number;
}

const STORAGE_PREFIX = 'kriya-trophy-shelf:';

function readRaw(gameId: string): TrophyShelfRecord | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(STORAGE_PREFIX + gameId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TrophyShelfRecord>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      pinsCollected: typeof parsed.pinsCollected === 'number' ? parsed.pinsCollected : 0,
      runsPlayed: typeof parsed.runsPlayed === 'number' ? parsed.runsPlayed : 0,
    };
  } catch {
    return null;
  }
}

/** The record for `gameId`, or the zero-record if storage is empty/unavailable. */
export function getTrophyShelf(gameId: string): TrophyShelfRecord {
  return readRaw(gameId) ?? { bestScore: 0, pinsCollected: 0, runsPlayed: 0 };
}

/**
 * Records one completed run. Returns the updated record (or the unchanged
 * current record if storage failed) so a caller can show "best so far"
 * immediately without a second read.
 */
export function recordRun(gameId: string, run: { score: number; pinsEarnedThisRun: number }): TrophyShelfRecord {
  const current = getTrophyShelf(gameId);
  const updated: TrophyShelfRecord = {
    bestScore: Math.max(current.bestScore, run.score),
    pinsCollected: current.pinsCollected + Math.max(0, run.pinsEarnedThisRun),
    runsPlayed: current.runsPlayed + 1,
  };
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_PREFIX + gameId, JSON.stringify(updated));
    }
  } catch {
    return current; // write failed — report what's still actually stored
  }
  return updated;
}
