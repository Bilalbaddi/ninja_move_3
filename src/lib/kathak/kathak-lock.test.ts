import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import {
  KATHAK_LOCKED_BY, hasCleanRun, isKathakGated, kathakLockCopy, recordCleanRun, resolveLock,
} from './kathak-lock';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const TABLE = { 'kathak-chakkar-l2': 'kathak-chakkar-l1' };
const none = () => false;

describe('kathak clean-run record and lock', () => {
  it('gates Level 2 behind a clean Level 1 and Level 3 behind a clean Level 2, and nothing else', () => {
    expect(KATHAK_LOCKED_BY).toEqual({ 'kathak-chakkar-l2': 'kathak-chakkar-l1', 'kathak-chakkar-l3': 'kathak-chakkar-l2' });
    expect(Object.isFrozen(KATHAK_LOCKED_BY)).toBe(true);
  });

  it('no record means locked when a game is gated; a record means open', () => {
    expect(resolveLock('kathak-chakkar-l2', none, null, true, TABLE)).toBe('locked');
    expect(resolveLock('kathak-chakkar-l2', id => id === 'kathak-chakkar-l1', null, true, TABLE)).toBe('open');
    expect(resolveLock('kathak-chakkar-l1', none, null, true, TABLE)).toBe('open');
  });

  it('unlock=1 opens a gated game only outside production', () => {
    expect(resolveLock('kathak-chakkar-l2', none, '1', false, TABLE)).toBe('open');
    expect(resolveLock('kathak-chakkar-l2', none, '1', true, TABLE)).toBe('locked');
  });

  it('records and reads a clean run under its key', () => {
    expect(hasCleanRun('kathak-chakkar-l1')).toBe(false);
    recordCleanRun('kathak-chakkar-l1');
    expect(localStorage.getItem('kriya.cleanRun.v1.kathak-chakkar-l1')).toBe('1');
    expect(hasCleanRun('kathak-chakkar-l1')).toBe(true);
  });

  it('a store that throws means no record, and recording never throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => recordCleanRun('kathak-chakkar-l1')).not.toThrow();
    expect(hasCleanRun('kathak-chakkar-l1')).toBe(false);
  });
});

describe('kathak lock · Level 2 (Dress Rehearsal)', () => {
  const l1Only = (id: string) => id === 'kathak-chakkar-l1';

  it('Level 2 with no Level 1 record is locked; with one it is open', () => {
    expect(resolveLock('kathak-chakkar-l2', none, null, true)).toBe('locked');
    expect(resolveLock('kathak-chakkar-l2', l1Only, null, true)).toBe('open');
    recordCleanRun('kathak-chakkar-l1');
    expect(resolveLock('kathak-chakkar-l2', hasCleanRun, null, true)).toBe('open');
  });

  it('unlock=1 opens Level 2 only outside production', () => {
    expect(resolveLock('kathak-chakkar-l2', none, '1', false)).toBe('open');
    expect(resolveLock('kathak-chakkar-l2', none, '1', true)).toBe('locked');
    expect(resolveLock('kathak-chakkar-l2', none, '0', false)).toBe('locked');
  });

  it('a store that throws means locked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(resolveLock('kathak-chakkar-l2', hasCleanRun, null, true)).toBe('locked');
  });

  it('Level 1 is never gated', () => {
    expect(isKathakGated('kathak-chakkar-l1')).toBe(false);
    expect(isKathakGated('kathak-chakkar-l2')).toBe(true);
    expect(resolveLock('kathak-chakkar-l1', none, null, true)).toBe('open');
  });

  it('the game page puts the Kathak gate before the shell', () => {
    const page = readFileSync(path.resolve(__dirname, '../../app/app/games/[gameId]/page.tsx'), 'utf8');
    const gate = page.indexOf('<KathakLevelGate');
    expect(gate).toBeGreaterThan(-1);
    expect(page.indexOf('isKathakGated(')).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(page.indexOf('<IsotropyFlowShell'));
  });
});

describe('kathak lock · Level 3 (Stage Night)', () => {
  const l2Only = (id: string) => id === 'kathak-chakkar-l2';
  const l1Only = (id: string) => id === 'kathak-chakkar-l1';

  it('Level 3 with no Level 2 record is locked; with one it is open', () => {
    expect(isKathakGated('kathak-chakkar-l3')).toBe(true);
    expect(resolveLock('kathak-chakkar-l3', none, null, true)).toBe('locked');
    expect(resolveLock('kathak-chakkar-l3', l1Only, null, true)).toBe('locked');
    expect(resolveLock('kathak-chakkar-l3', l2Only, null, true)).toBe('open');
    recordCleanRun('kathak-chakkar-l2');
    expect(resolveLock('kathak-chakkar-l3', hasCleanRun, null, true)).toBe('open');
  });

  it('unlock=1 opens Level 3 only outside production', () => {
    expect(resolveLock('kathak-chakkar-l3', none, '1', false)).toBe('open');
    expect(resolveLock('kathak-chakkar-l3', none, '1', true)).toBe('locked');
  });

  it('the lock screen copy is chosen by game id: Level 3 names the Dress Rehearsal and links to it', () => {
    const l3 = kathakLockCopy('kathak-chakkar-l3');
    expect(l3.eyebrow).toBe('Stage Night');
    expect(l3.title).toBe('The stage opens after a clean Dress Rehearsal');
    expect(l3.line).toBe('Perform all six full turns of Level 2 with no stumble, and Stage Night opens.');
    expect(l3.cta).toBe('Go to the Dress Rehearsal');
    expect(l3.ctaHref).toBe('/app/games/kathak-chakkar-l2');
    expect(l3.back).toBe('Back');
  });

  it("Level 2's lock copy is unchanged", () => {
    const l2 = kathakLockCopy('kathak-chakkar-l2');
    expect(l2).toEqual({
      eyebrow: 'Dress Rehearsal',
      title: 'The rehearsal opens after a clean First Lesson',
      line: 'Perform all six half turns of Level 1 with no stumble, and the Dress Rehearsal opens.',
      safety: 'If you have active vertigo, perform this only when your clinician has cleared you.',
      cta: 'Go to the First Lesson',
      ctaHref: '/app/games/kathak-chakkar-l1',
      back: 'Back',
    });
    expect(kathakLockCopy('kathak-chakkar-l3').safety).toBe(l2.safety);
  });

  it('the Level 2 layer records its clean run; the Level 3 layer records none', () => {
    const read = (p: string) => readFileSync(path.resolve(__dirname, p), 'utf8');
    expect(read('../../components/games/kathak-chakkar-l2/game-layer.tsx')).toContain('recordCleanRun(GAME_ID)');
    expect(read('../../components/games/kathak-chakkar-l3/game-layer.tsx')).not.toContain('recordCleanRun(');
  });
});
