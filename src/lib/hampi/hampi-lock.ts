/**
 * hampi-lock.ts — a record, on this device only, that a Boulders of Hampi
 * level was finished cleanly (every landing still, not one slide, no reach
 * for the support, and on a leap level every crossing a leap), and the gate
 * that reads it. A blocked or missing store means "no record" and never
 * throws (the same key scheme as the other activities, so the records of
 * Stapu Champion and Monsoon Lane are read here too).
 *
 * Level 1, the River Bank, is open to everyone (the source: "Level 1 is a
 * step and suits most people") and writes the record. The source opens
 * Levels 2 and 3 "only after clean results in Stapu Champion and Monsoon
 * Lane", and every activity opens a harder level only after a clean earlier
 * one. So the Boulder Field asks for three clean results on this device: the
 * River Bank, Stapu Champion's Big Court (the level whose clean run also
 * opens Stapu's hopping final), and any level of Monsoon Lane.
 */

export const CLEAN_RUN_KEY_PREFIX = 'kriya.cleanRun.v1.';

export function recordHampiCleanRun(gameId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CLEAN_RUN_KEY_PREFIX + gameId, '1');
  } catch {
    // A blocked store keeps no record.
  }
}

export function hasHampiCleanRun(gameId: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(CLEAN_RUN_KEY_PREFIX + gameId) === '1';
  } catch {
    return false;
  }
}

/** One thing a gated level asks for: a clean run of any of `anyOf` on this device. */
export interface HampiRequirement {
  /** The activity, as the lock screen names it. */
  name: string;
  /** What "clean" means there, in a few words. */
  detail: string;
  anyOf: readonly string[];
  /** Where its button goes. */
  href: string;
}

/** What each gated Boulders of Hampi level asks for (Level 1 is open). */
export const HAMPI_LOCKED_BY: Readonly<Record<string, readonly HampiRequirement[]>> = Object.freeze({
  'boulders-hampi-l2': [
    {
      name: 'Boulders of Hampi · The River Bank',
      detail: 'All ten landings still, not one slide',
      anyOf: ['boulders-hampi-l1'],
      href: '/app/games/boulders-hampi-l1',
    },
    {
      name: 'Stapu Champion · The Big Court',
      detail: 'Both legs, not one slip',
      // The Big Court writes the record; the Final would too, were it ever to.
      anyOf: ['stapu-champion-l2', 'stapu-champion-l3'],
      href: '/app/games/stapu-champion-l2',
    },
    {
      name: 'Monsoon Lane',
      detail: 'Any level, every puddle crossed dry',
      anyOf: ['monsoon-lane-l1', 'monsoon-lane-l2', 'monsoon-lane-l3'],
      href: '/app/games/monsoon-lane-l1',
    },
  ],
});

/** Is this Boulders of Hampi level gated (closed until its clean runs are on this device)? */
export function isHampiGated(gameId: string, table: Readonly<Record<string, readonly HampiRequirement[]>> = HAMPI_LOCKED_BY): boolean {
  return (table[gameId]?.length ?? 0) > 0;
}

/** Each requirement of a gated level, and whether this device already holds it. Empty for an open level. */
export function hampiRequirementStatus(
  gameId: string,
  has: (id: string) => boolean,
  table: Readonly<Record<string, readonly HampiRequirement[]>> = HAMPI_LOCKED_BY,
): { req: HampiRequirement; met: boolean }[] {
  return (table[gameId] ?? []).map(req => ({ req, met: req.anyOf.some(id => has(id)) }));
}

/** Pure. `unlockParam` is the value of `?unlock=`; it only counts outside production. */
export function resolveHampiLock(
  gameId: string,
  has: (id: string) => boolean,
  unlockParam: string | null,
  isProduction: boolean,
  table: Readonly<Record<string, readonly HampiRequirement[]>> = HAMPI_LOCKED_BY,
): 'open' | 'locked' {
  if (!isHampiGated(gameId, table)) return 'open';
  if (!isProduction && unlockParam === '1') return 'open';
  return hampiRequirementStatus(gameId, has, table).every(s => s.met) ? 'open' : 'locked';
}

/** What the lock screen of a gated level says. */
export interface HampiLockCopy {
  /** The gated level's number, on the lock tablet. */
  level: 2 | 3;
  eyebrow: string;
  title: string;
  line: string;
  safety: string;
  back: string;
}

export const HAMPI_LOCK_COPY: Readonly<Record<string, HampiLockCopy>> = Object.freeze({
  'boulders-hampi-l2': {
    level: 2,
    eyebrow: 'Level 2 · The Boulder Field',
    title: 'The boulder field waits for sure feet',
    line: 'Past the river the path climbs into a field of giant boulders, with air between the rocks: every crossing is a small leap. Show steady landings on one leg first, here and in two other activities, and the way opens.',
    safety: 'Leaping is for people with no recent leg injury, unless a clinician has cleared it. Keep a sturdy chair back within reach, just behind you, on a floor that is not slippery: barefoot or in shoes, never in socks.',
    back: 'Back',
  },
});

/** The lock screen copy for a gated level (the Boulder Field's for any other id). */
export function hampiLockCopy(gameId: string): HampiLockCopy {
  return HAMPI_LOCK_COPY[gameId] ?? HAMPI_LOCK_COPY['boulders-hampi-l2'];
}
