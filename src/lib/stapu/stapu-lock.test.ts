import { afterEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { hasCleanRun, recordCleanRun, resolveLock } from './stapu-lock';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('stapu clean-run record', () => {
  it('is false with no record and true after recording', () => {
    expect(hasCleanRun('stapu-champion-l2')).toBe(false);
    recordCleanRun('stapu-champion-l2');
    expect(hasCleanRun('stapu-champion-l2')).toBe(true);
    expect(hasCleanRun('stapu-champion-l1')).toBe(false);
  });

  it('is false when storage throws, and recording never throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => recordCleanRun('stapu-champion-l2')).not.toThrow();
    expect(hasCleanRun('stapu-champion-l2')).toBe(false);
  });
});

describe('stapu level lock', () => {
  const none = () => false;
  const all = () => true;

  it('opens a game with no requirement', () => {
    expect(resolveLock('stapu-champion-l2', none, null, true)).toBe('open');
    expect(resolveLock('nagada-duel', none, null, false)).toBe('open');
  });

  it('locks Level 3 with no clean Level 2 record and opens it with one', () => {
    expect(resolveLock('stapu-champion-l3', none, null, true)).toBe('locked');
    expect(resolveLock('stapu-champion-l3', id => id === 'stapu-champion-l2', null, true)).toBe('open');
    expect(resolveLock('stapu-champion-l3', id => id === 'stapu-champion-l1', null, true)).toBe('locked');
    expect(resolveLock('stapu-champion-l3', all, null, true)).toBe('open');
  });

  it('opens with unlock=1 outside production only', () => {
    expect(resolveLock('stapu-champion-l3', none, '1', false)).toBe('open');
    expect(resolveLock('stapu-champion-l3', none, '1', true)).toBe('locked');
    expect(resolveLock('stapu-champion-l3', none, 'yes', false)).toBe('locked');
  });

  it('reads the real record: locked until Level 2 is recorded clean', () => {
    expect(resolveLock('stapu-champion-l3', hasCleanRun, null, true)).toBe('locked');
    recordCleanRun('stapu-champion-l2');
    expect(resolveLock('stapu-champion-l3', hasCleanRun, null, true)).toBe('open');
  });

  it('puts the gate in front of the shell on the game route', () => {
    const page = readFileSync(path.resolve(__dirname, '../../app/app/games/[gameId]/page.tsx'), 'utf8');
    expect(page).toContain('StapuLevelGate');
    expect(page.indexOf('<StapuLevelGate')).toBeGreaterThan(-1);
    expect(page.indexOf('<StapuLevelGate')).toBeLessThan(page.indexOf('<IsotropyFlowShell'));
  });
});
