/**
 * shikara-lock.ts — a record, on this device only, that a Shikara on Dal Lake
 * level was finished cleanly (every stroke made, the boat never rocked), and
 * the gate that reads it. The source's rule is that harder levels open only
 * after a clean earlier level: Level 1 writes the record that opens the Open
 * Lake, and Level 2 writes its own, which opens the Floating Market. A
 * blocked or missing store means "no record" and never throws (the same key
 * scheme as the other activities).
 */

export const CLEAN_RUN_KEY_PREFIX = 'kriya.cleanRun.v1.';

export function recordShikaraCleanRun(gameId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CLEAN_RUN_KEY_PREFIX + gameId, '1');
  } catch {
    // A blocked store keeps no record.
  }
}

export function hasShikaraCleanRun(gameId: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(CLEAN_RUN_KEY_PREFIX + gameId) === '1';
  } catch {
    return false;
  }
}

/** The game whose clean run on this device opens each gated Shikara level. */
export const SHIKARA_LOCKED_BY: Readonly<Record<string, string>> = Object.freeze({
  'shikara-dal-lake-l2': 'shikara-dal-lake-l1',
  'shikara-dal-lake-l3': 'shikara-dal-lake-l2',
});

/** What the lock screen of a gated level says, and where its button goes. */
export interface ShikaraLockCopy {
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

const LOCK_SAFETY = 'Use a sturdy chair without wheels, set against a wall so it cannot slide. Stop if you feel dizzy or unsteady.';

export const SHIKARA_LOCK_COPY: Readonly<Record<string, ShikaraLockCopy>> = Object.freeze({
  'shikara-dal-lake-l2': {
    level: 2,
    eyebrow: 'Level 2 · Open Lake',
    title: 'The open lake waits for a steady boatman',
    line: 'Paddle all eighteen strokes of the Quiet Canals without the boat rocking once, and the boatmen will let you out onto the open lake: the wind up, water splashing into the boat, and both feet lifted off the floor to keep them dry.',
    safety: LOCK_SAFETY,
    cta: 'Go to the Quiet Canals',
    ctaHref: '/app/games/shikara-dal-lake-l1',
    back: 'Back',
  },
  'shikara-dal-lake-l3': {
    level: 3,
    eyebrow: 'Level 3 · Floating Market',
    title: 'The floating market opens to a steady boatman',
    line: 'Cross the Open Lake with all eighteen strokes made and both feet dry the whole way, and the boatmen will take you into the floating market before sunrise: no chair, a sitting position held in the air, and the paddle still going.',
    safety: 'Clear a space with no chair behind you and a wall or counter within reach. Stand up whenever you need to: it is counted, never punished. If your knees hurt, stay with Levels 1 and 2.',
    cta: 'Go to the Open Lake',
    ctaHref: '/app/games/shikara-dal-lake-l2',
    back: 'Back',
  },
});

/** The lock screen copy for a gated level (the Open Lake's for any other id). */
export function shikaraLockCopy(gameId: string): ShikaraLockCopy {
  return SHIKARA_LOCK_COPY[gameId] ?? SHIKARA_LOCK_COPY['shikara-dal-lake-l2'];
}

/** True when the game is a gated Shikara level. */
export function isShikaraGated(gameId: string, table: Readonly<Record<string, string>> = SHIKARA_LOCKED_BY): boolean {
  return Object.prototype.hasOwnProperty.call(table, gameId);
}

/** Pure. `unlockParam` is the value of `?unlock=`; it only counts outside production. */
export function resolveShikaraLock(
  gameId: string,
  has: (id: string) => boolean,
  unlockParam: string | null,
  isProduction: boolean,
  table: Readonly<Record<string, string>> = SHIKARA_LOCKED_BY,
): 'open' | 'locked' {
  const requires = table[gameId];
  if (!requires) return 'open';
  if (!isProduction && unlockParam === '1') return 'open';
  return has(requires) ? 'open' : 'locked';
}
