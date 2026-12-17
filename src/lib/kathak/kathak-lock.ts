/**
 * kathak-lock.ts — a record, on this device only, that a Kathak level was
 * finished cleanly (all six turns finished, no stumble anywhere, no pause for
 * dizziness or safety). Level 1 writes it and Level 2 reads it through the
 * lock; Level 2 writes its own for Level 3, which writes none. A blocked or
 * corrupt store means "no record" and never throws.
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

/** The game whose clean run on this device opens each gated Kathak level. */
export const KATHAK_LOCKED_BY: Readonly<Record<string, string>> = Object.freeze({
  'kathak-chakkar-l2': 'kathak-chakkar-l1',
  'kathak-chakkar-l3': 'kathak-chakkar-l2',
});

/** What the lock screen of a gated level says, and where its button goes. */
export interface KathakLockCopy {
  eyebrow: string;
  title: string;
  line: string;
  safety: string;
  cta: string;
  /** The level to perform cleanly first. */
  ctaHref: string;
  back: string;
}

const LOCK_SAFETY = 'If you have active vertigo, perform this only when your clinician has cleared you.';

export const KATHAK_LOCK_COPY: Readonly<Record<string, KathakLockCopy>> = Object.freeze({
  'kathak-chakkar-l2': {
    eyebrow: 'Dress Rehearsal',
    title: 'The rehearsal opens after a clean First Lesson',
    line: 'Perform all six half turns of Level 1 with no stumble, and the Dress Rehearsal opens.',
    safety: LOCK_SAFETY,
    cta: 'Go to the First Lesson',
    ctaHref: '/app/games/kathak-chakkar-l1',
    back: 'Back',
  },
  'kathak-chakkar-l3': {
    eyebrow: 'Stage Night',
    title: 'The stage opens after a clean Dress Rehearsal',
    line: 'Perform all six full turns of Level 2 with no stumble, and Stage Night opens.',
    safety: LOCK_SAFETY,
    cta: 'Go to the Dress Rehearsal',
    ctaHref: '/app/games/kathak-chakkar-l2',
    back: 'Back',
  },
});

/** The lock screen copy for a gated level (the Dress Rehearsal's for any other id). */
export function kathakLockCopy(gameId: string): KathakLockCopy {
  return KATHAK_LOCK_COPY[gameId] ?? KATHAK_LOCK_COPY['kathak-chakkar-l2'];
}

/** True when the game is a gated Kathak level. */
export function isKathakGated(gameId: string, table: Readonly<Record<string, string>> = KATHAK_LOCKED_BY): boolean {
  return Object.prototype.hasOwnProperty.call(table, gameId);
}

/** Pure. `unlockParam` is the value of `?unlock=`; it only counts outside production. */
export function resolveLock(
  gameId: string,
  has: (id: string) => boolean,
  unlockParam: string | null,
  isProduction: boolean,
  table: Readonly<Record<string, string>> = KATHAK_LOCKED_BY,
): 'open' | 'locked' {
  const requires = table[gameId];
  if (!requires) return 'open';
  if (!isProduction && unlockParam === '1') return 'open';
  return has(requires) ? 'open' : 'locked';
}
