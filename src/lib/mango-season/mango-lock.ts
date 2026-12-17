/**
 * mango-lock.ts — a record, on this device only, that a Mango Season level
 * was finished cleanly (every mango golden, every squat clean, no stumble).
 * The source's rule is that harder levels open only after a clean earlier
 * level: Level 1 writes the record and Level 2 reads it through the lock;
 * Level 2 writes its own, which opens Level 3. A blocked or missing store means
 * "no record" and never throws.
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

/** The game whose clean run on this device opens each gated Mango Season level. */
export const MANGO_LOCKED_BY: Readonly<Record<string, string>> = Object.freeze({
  'mango-season-l2': 'mango-season-l1',
  'mango-season-l3': 'mango-season-l2',
});

/** What the lock screen of a gated level says, and where its button goes. */
export interface MangoLockCopy {
  /** The gated level's number, carved on the lock tag. */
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

const LOCK_SAFETY = 'This is a jumping activity. Skip it if you have knee, hip, ankle or back pain, or have been advised not to jump or squat deeply.';

export const MANGO_LOCK_COPY: Readonly<Record<string, MangoLockCopy>> = Object.freeze({
  'mango-season-l2': {
    level: 2,
    eyebrow: 'Level 2 · The Heavy Bough',
    title: 'The heavy bough waits for a clean harvest',
    line: 'Gather all three mangoes of the Low Branches with golden landings, clean squats and no stumble, and Grandfather will take you to the heavy bough.',
    safety: LOCK_SAFETY,
    cta: 'Go to the Low Branches',
    ctaHref: '/app/games/mango-season-l1',
    back: 'Back',
  },
  'mango-season-l3': {
    level: 3,
    eyebrow: 'Level 3 · Before the Rain',
    title: 'The last mangoes wait for a clean harvest',
    line: 'Gather all five mangoes of the Heavy Bough with golden landings, clean squats and no stumble, and Grandfather will take you to clear the tree before the monsoon.',
    safety: LOCK_SAFETY,
    cta: 'Go to the Heavy Bough',
    ctaHref: '/app/games/mango-season-l2',
    back: 'Back',
  },
});

/** The lock screen copy for a gated level (the Heavy Bough's for any other id). */
export function mangoLockCopy(gameId: string): MangoLockCopy {
  return MANGO_LOCK_COPY[gameId] ?? MANGO_LOCK_COPY['mango-season-l2'];
}

/** True when the game is a gated Mango Season level. */
export function isMangoGated(gameId: string, table: Readonly<Record<string, string>> = MANGO_LOCKED_BY): boolean {
  return Object.prototype.hasOwnProperty.call(table, gameId);
}

/** Pure. `unlockParam` is the value of `?unlock=`; it only counts outside production. */
export function resolveMangoLock(
  gameId: string,
  has: (id: string) => boolean,
  unlockParam: string | null,
  isProduction: boolean,
  table: Readonly<Record<string, string>> = MANGO_LOCKED_BY,
): 'open' | 'locked' {
  const requires = table[gameId];
  if (!requires) return 'open';
  if (!isProduction && unlockParam === '1') return 'open';
  return has(requires) ? 'open' : 'locked';
}
