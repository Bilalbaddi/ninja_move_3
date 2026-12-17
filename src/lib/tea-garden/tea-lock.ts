/**
 * tea-lock.ts — a record, on this device only, that a Tea Garden of
 * Darjeeling level was finished cleanly (every pluck made and dropped in,
 * not one slip), and the gate that reads it. The source: "each level opens
 * only after a clean earlier level". Level 1 is open to everyone and writes
 * the record that will open the Steep Terrace. A blocked or missing store
 * means "no record" and never throws (the same key scheme as the other
 * activities). The Steep Terrace opens after a clean Lower Slope, and the
 * Ridge after a clean Steep Terrace.
 */

export const CLEAN_RUN_KEY_PREFIX = 'kriya.cleanRun.v1.';

export function recordTeaCleanRun(gameId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CLEAN_RUN_KEY_PREFIX + gameId, '1');
  } catch {
    // A blocked store keeps no record.
  }
}

export function hasTeaCleanRun(gameId: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(CLEAN_RUN_KEY_PREFIX + gameId) === '1';
  } catch {
    return false;
  }
}

/** The game whose clean run on this device opens each gated Tea Garden level (Level 1 is open). */
export const TEA_LOCKED_BY: Readonly<Record<string, string>> = Object.freeze({
  'tea-garden-darjeeling-l2': 'tea-garden-darjeeling-l1',
  'tea-garden-darjeeling-l3': 'tea-garden-darjeeling-l2',
});

/** What the lock screen of a gated level says, and where its button goes. */
export interface TeaLockCopy {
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

export const TEA_LOCK_COPY: Readonly<Record<string, TeaLockCopy>> = Object.freeze({
  'tea-garden-darjeeling-l2': {
    level: 2,
    eyebrow: 'Level 2 · Steep Terrace',
    title: 'The steep terrace waits for a steady plucker',
    line: 'Pluck all ten sprigs on the Lower Slope with your feet still and every leaf in the basket, and the pluckers will take you up the hill: a narrow terrace where the ground falls away, and every pluck made on one leg.',
    safety: 'Keep a sturdy chair back within reach, just behind you to one side. Lift the foot only as high as is comfortable. If you have a recent leg injury, or have been told to avoid standing on one leg, stay with Level 1.',
    cta: 'Go to the Lower Slope',
    ctaHref: '/app/games/tea-garden-darjeeling-l1',
    back: 'Back',
  },
  'tea-garden-darjeeling-l3': {
    level: 3,
    eyebrow: 'Level 3 · The Ridge',
    title: 'The ridge waits for a plucker steady on one leg',
    line: 'Pluck all ten sprigs on the Steep Terrace on one leg, with every leaf in the basket and not a pebble moved, and the pluckers will take you to the very top: a ledge wide enough for one foot, where the foot stays up from the bush all the way to the basket.',
    safety: 'Keep a sturdy chair back within reach, just behind you to one side. Lift the foot only as high as is comfortable, and put it down whenever you need to. If you have a recent leg injury, or have been told to avoid twisting your back or standing on one leg, stay with the earlier levels.',
    cta: 'Go to the Steep Terrace',
    ctaHref: '/app/games/tea-garden-darjeeling-l2',
    back: 'Back',
  },
});

/** The lock screen copy for a gated level (the Steep Terrace's for any other id). */
export function teaLockCopy(gameId: string): TeaLockCopy {
  return TEA_LOCK_COPY[gameId] ?? TEA_LOCK_COPY['tea-garden-darjeeling-l2'];
}

/** True when the game is a gated Tea Garden level. */
export function isTeaGated(gameId: string, table: Readonly<Record<string, string>> = TEA_LOCKED_BY): boolean {
  return Object.prototype.hasOwnProperty.call(table, gameId);
}

/** Pure. `unlockParam` is the value of `?unlock=`; it only counts outside production. */
export function resolveTeaLock(
  gameId: string,
  has: (id: string) => boolean,
  unlockParam: string | null,
  isProduction: boolean,
  table: Readonly<Record<string, string>> = TEA_LOCKED_BY,
): 'open' | 'locked' {
  const requires = table[gameId];
  if (!requires) return 'open';
  if (!isProduction && unlockParam === '1') return 'open';
  return has(requires) ? 'open' : 'locked';
}
