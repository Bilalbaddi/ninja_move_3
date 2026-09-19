/**
 * decoy-ignored.test.ts — the one event added for the world layer.
 *
 * `decoyIgnored` is emitted beside the existing repScored for a decoy the patient
 * correctly held still on. It changes no control flow: the emitted count equals the
 * engine's own decoysCorrectlyIgnored, and the round's totals and per-rep log are
 * identical with and without a listener.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxLowCue: vi.fn(), sfxHighCue: vi.fn(), sfxDecoyCue: vi.fn(), sfxCorrectAnswer: vi.fn(),
  sfxWrongAnswer: vi.fn(), sfxEmberCollected: vi.fn(), sfxStormStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GameEventBus } from '@/lib/fun/event-bus';
import { makeActivityHarness, driveRound, cleanPerformerFrame } from './test-helpers';
import type { RawGameData } from './types';

let clock: FakeClock;
afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

function run(bus?: GameEventBus): RawGameData {
  clock = installFakeClock(1000);
  const h = makeActivityHarness(bus);
  driveRound(clock, h, (t) => cleanPerformerFrame(t));
  const raw = h.onComplete.mock.calls[0]?.[0] as RawGameData;
  clock.restore();
  return raw;
}

describe('decoyIgnored', () => {
  it('is emitted once per correctly-ignored decoy, alongside that decoy\'s repScored', () => {
    const bus = new GameEventBus();
    const ignored: string[] = []; const scored: string[] = [];
    bus.on('decoyIgnored', (p) => ignored.push(p.cueId));
    bus.on('repScored', (p) => { if (p.cueId.startsWith('decoy-')) scored.push(p.cueId); });
    const raw = run(bus);
    expect(ignored.length).toBe(raw.decoysCorrectlyIgnored);
    expect(ignored.length).toBeGreaterThan(0);
    expect(ignored).toEqual(scored);
  });

  it('changes nothing about the round: totals and the per-rep log are identical with and without a listener', () => {
    const plain = run();
    const bus = new GameEventBus();
    bus.on('decoyIgnored', () => undefined);
    const observed = run(bus);
    expect(JSON.stringify(observed.repLog)).toBe(JSON.stringify(plain.repLog));
    expect(observed.baseScore).toBe(plain.baseScore);
    expect(observed.bonusScore).toBe(plain.bonusScore);
    expect(observed.decoysCorrectlyIgnored).toBe(plain.decoysCorrectlyIgnored);
  });
});
