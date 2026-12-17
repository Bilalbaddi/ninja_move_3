/**
 * stapu-lock.ts — a record, on this device only, that a level was finished
 * cleanly (both legs, no slips, no support touches). Level 2 writes it; Level 3
 * reads it through the lock. A blocked or missing store means "no record" and
 * never throws.
 */

export const CLEAN_RUN_KEY_PREFIX = 'kriya.cleanRun.v1.';

export function recordCleanRun(gameId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CLEAN_RUN_KEY_PREFIX + gameId, '1');
  } catch {
    // A blocked store keeps no record.
  }
}

export function hasCleanRun(gameId: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(CLEAN_RUN_KEY_PREFIX + gameId) === '1';
  } catch {
    return false;
  }
}

/** The game whose clean run on this device opens each gated game. */
export const STAPU_LOCKED_BY: Readonly<Record<string, string>> = Object.freeze({
  'stapu-champion-l3': 'stapu-champion-l2',
});

export function isLockGated(gameId: string): boolean {
  return gameId in STAPU_LOCKED_BY;
}

/** Pure. `unlockParam` is the value of `?unlock=`; it only counts outside production. */
export function resolveLock(gameId: string, has: (id: string) => boolean, unlockParam: string | null, isProduction: boolean): 'open' | 'locked' {
  const requires = STAPU_LOCKED_BY[gameId];
  if (!requires) return 'open';
  if (!isProduction && unlockParam === '1') return 'open';
  return has(requires) ? 'open' : 'locked';
}
