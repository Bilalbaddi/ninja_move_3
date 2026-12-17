/**
 * monsoon-lock.ts — a record, on this device only, that a Monsoon Lane level
 * was finished cleanly (the whole level done, not one splash), and the gate
 * that reads it. The source's rule is that harder levels open only after a
 * clean earlier level (and, for Monsoon Lane, that Level 3 opens only after a
 * clean Level 2): Level 1 writes the record that opens the Flooded Lane, and
 * Level 2 writes its own, which opens the High Tide. A blocked or missing store means "no
 * record" and never throws.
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

/** The game whose clean run on this device opens each gated Monsoon Lane level. */
export const MONSOON_LOCKED_BY: Readonly<Record<string, string>> = Object.freeze({
  'monsoon-lane-l2': 'monsoon-lane-l1',
  'monsoon-lane-l3': 'monsoon-lane-l2',
});

/** What the lock screen of a gated level says, and where its button goes. */
export interface MonsoonLockCopy {
  /** The gated level's number, on the lock tag. */
  level: 2 | 3;
  eyebrow: string;
  title: string;
  line: string;
  safety: string;
  cta: string;
  /** The level to finish cleanly first. */
  ctaHref: string;
  back: string;
}

const LOCK_SAFETY = 'The puddles and barriers exist only on the screen. Keep a sturdy chair back or counter within reach, and stop if you feel unsteady.';

export const MONSOON_LOCK_COPY: Readonly<Record<string, MonsoonLockCopy>> = Object.freeze({
  'monsoon-lane-l2': {
    level: 2,
    eyebrow: 'Level 2 · Flooded Lane',
    title: 'The flooded lane waits for a dry walk home',
    line: 'March the whole of the First Showers without a single splash, and the lane opens for the flood: knee-deep water, each knee lifted halfway to your hip.',
    safety: LOCK_SAFETY,
    cta: 'Go to the First Showers',
    ctaHref: '/app/games/monsoon-lane-l1',
    back: 'Back',
  },
  'monsoon-lane-l3': {
    level: 3,
    eyebrow: 'Level 3 · High Tide',
    title: 'The high tide waits for a dry walk through the flood',
    line: 'March the whole of the Flooded Lane without a single splash, and the lane opens for the high tide: the same march, and when each passing scooter sends a wave, one knee held up for three seconds until it has gone by.',
    safety: LOCK_SAFETY,
    cta: 'Go to the Flooded Lane',
    ctaHref: '/app/games/monsoon-lane-l2',
    back: 'Back',
  },
});

/** The lock screen copy for a gated level (the Flooded Lane's for any other id). */
export function monsoonLockCopy(gameId: string): MonsoonLockCopy {
  return MONSOON_LOCK_COPY[gameId] ?? MONSOON_LOCK_COPY['monsoon-lane-l2'];
}

/** True when the game is a gated Monsoon Lane level. */
export function isMonsoonGated(gameId: string, table: Readonly<Record<string, string>> = MONSOON_LOCKED_BY): boolean {
  return Object.prototype.hasOwnProperty.call(table, gameId);
}

/** Pure. `unlockParam` is the value of `?unlock=`; it only counts outside production. */
export function resolveMonsoonLock(
  gameId: string,
  has: (id: string) => boolean,
  unlockParam: string | null,
  isProduction: boolean,
  table: Readonly<Record<string, string>> = MONSOON_LOCKED_BY,
): 'open' | 'locked' {
  const requires = table[gameId];
  if (!requires) return 'open';
  if (!isProduction && unlockParam === '1') return 'open';
  return has(requires) ? 'open' : 'locked';
}
