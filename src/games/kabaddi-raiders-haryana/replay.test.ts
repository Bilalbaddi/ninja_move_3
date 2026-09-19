/**
 * replay.test.ts — a recorded session, replayed through the REAL Kabaddi
 * engine, gives the same per-rep log and score every time.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { buildFrames } from '@/lib/testing/rep-scenarios';
import { replaySession } from '@/lib/testing/session-replay';
import { SessionRecorder, type RecordedSession } from '@/lib/game/session-recorder';
import { auditCases, createEngineFor, runCase } from './audit-cases';
import { fixtureCalibrationData } from './test-helpers';
import { REP_OPPORTUNITIES_TOTAL } from './activity';
import type { CalibrationData, RawGameData } from './types';

/** Records a scripted performance exactly as the game layer would: through a
 *  SessionRecorder, on the engine's own clock, then through JSON. */
function record(caseName: string, noise = {}): { session: RecordedSession<CalibrationData, RawGameData, unknown>; live: RawGameData } {
  const c = auditCases().find((x) => x.name === caseName)!;
  const live = runCase({ ...c, noise: { ...c.noise, ...noise } }).result.raw!;
  const frames = buildFrames(c.poseAt, { ...c.noise, ...noise, seed: 1234 });
  const clock: FakeClock = installFakeClock(1000);
  try {
    const rec = new SessionRecorder<CalibrationData, RawGameData, unknown>('kabaddi-raiders-haryana', true);
    rec.begin(fixtureCalibrationData(), {});
    for (const f of frames) {
      clock.set(1000 + f.t);
      rec.frame(f.lm, 100, 100);
    }
    rec.end();
    const session = JSON.parse(JSON.stringify(rec.toSession(live)));
    return { session, live };
  } finally {
    clock.restore();
  }
}

describe('bhangra session replay', () => {
  afterEach(() => vi.restoreAllMocks());

  it('replays a recorded session to the same per-rep log and score as the live run', () => {
    const { session, live } = record('middle of window');
    const out = replaySession(session, createEngineFor);
    expect(out.completed).toBe(true);
    expect(out.raw!.repLog.map((r) => [r.mode, r.idx, r.result, r.faultReason])).toEqual(
      live.repLog.map((r) => [r.mode, r.idx, r.result, r.faultReason]),
    );
    expect(out.raw!.cleanTucksCompleted).toBe(live.cleanTucksCompleted);
    expect(out.raw!.finalRaidTucksCompleted).toBe(live.finalRaidTucksCompleted);
    expect(out.raw!.baseScore).toBe(live.baseScore);
    expect(out.raw!.bonusScore).toBe(live.bonusScore);
  });

  it('is deterministic: the same file gives the identical result on every replay', () => {
    const { session } = record('genuine + medium jitter');
    const a = replaySession(session, createEngineFor);
    const b = replaySession(session, createEngineFor);
    const c = replaySession(structuredClone(session), createEngineFor);
    expect(JSON.stringify(b.raw)).toBe(JSON.stringify(a.raw));
    expect(JSON.stringify(c.raw)).toBe(JSON.stringify(a.raw));
    expect(JSON.stringify(b.huds)).toBe(JSON.stringify(a.huds));
  });

  it('replays a pause/resume span the way the live clock saw it', () => {
    const { session } = record('middle of window');
    // Pause for 40 s in the middle of the round: the round must still finish
    // with every rep resolved (paused time is not round time).
    const mid = session.startAt + 6000;
    const shifted: RecordedSession<CalibrationData, RawGameData, unknown> = {
      ...session,
      frames: session.frames.map((f) => (f.t >= mid ? { ...f, t: f.t + 40000 } : f)),
      events: [{ t: mid, type: 'pause' }, { t: mid + 40000, type: 'resume' }],
    };
    const out = replaySession(shifted, createEngineFor);
    expect(out.completed).toBe(true);
    expect(out.raw!.cleanTucksCompleted + out.raw!.finalRaidTucksCompleted).toBe(REP_OPPORTUNITIES_TOTAL);
  });
});
