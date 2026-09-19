import { describe, it, expect, afterEach } from 'vitest';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { standingPose } from '@/lib/testing/pose-landmarks';
import {
  SessionRecorder, packLandmarks, unpackLandmarks, countCheck, sessionFileName, SESSION_FORMAT,
} from './session-recorder';

describe('SessionRecorder', () => {
  let clock: FakeClock;
  afterEach(() => clock?.restore());

  it('is inert unless enabled: nothing buffered, no session produced', () => {
    clock = installFakeClock(0);
    const rec = new SessionRecorder('g', false);
    rec.begin({ cal: 1 }, { s: 1 });
    rec.frame(standingPose(), 100, 100);
    rec.event('pause');
    expect(rec.frameCount).toBe(0);
    expect(rec.isRecording).toBe(false);
    expect(rec.toSession(null)).toBeNull();
  });

  it('records frames, drops and pause events on the engine clock, without touching the input', () => {
    clock = installFakeClock(500);
    const rec = new SessionRecorder<{ cal: number }, { n: number }, { s: number }>('g', true);
    rec.begin({ cal: 7 }, { s: 1 });
    const lm = standingPose();
    const before = JSON.stringify(lm);
    clock.advance(33); rec.frame(lm, 640, 480);
    clock.advance(33); rec.frame(null, 640, 480);
    clock.advance(10); rec.event('pause');
    clock.advance(500); rec.event('resume');
    expect(JSON.stringify(lm)).toBe(before);
    rec.end();
    clock.advance(33); rec.frame(lm, 640, 480); // after end(): ignored

    const s = rec.toSession({ n: 3 })!;
    expect(s.format).toBe(SESSION_FORMAT);
    expect(s.startAt).toBe(500);
    expect(s.frames.map((f) => f.t)).toEqual([533, 566]);
    expect(s.frames[0]).toMatchObject({ w: 640, h: 480 });
    expect(s.frames[1].lm).toBeNull();
    expect(s.events).toEqual([{ t: 576, type: 'pause' }, { t: 1076, type: 'resume' }]);
    expect(s.calibration).toEqual({ cal: 7 });
    expect(s.result).toEqual({ n: 3 });
    // The whole file survives a JSON round trip.
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('packs landmarks losslessly to 5 decimals and unpacks them in order', () => {
    const lm = standingPose({ hipX: 0.512345678, hipY: 0.55, thighLen: 0.15, visibility: 0.87654321 });
    const back = unpackLandmarks(packLandmarks(lm));
    expect(back).toHaveLength(33);
    expect(back[23].x).toBeCloseTo(0.51235, 5);
    expect(back[23].visibility).toBeCloseTo(0.87654, 5);
  });

  it('names the file kriya-<game>-<stamp>.json', () => {
    expect(sessionFileName('bhangra-kickback', new Date(2026, 8, 19, 14, 5, 9))).toBe('kriya-bhangra-kickback-20260919-140509.json');
  });
});

describe('countCheck (the debug overlay counter)', () => {
  it('reads credited / missed / cue number / last outcome from the per-rep log', () => {
    expect(countCheck([])).toEqual({ credited: 0, faulted: 0, cueNumber: 1, last: '-' });
    const log = [
      { mode: 'base', result: 'clean' as const },
      { mode: 'base', result: 'fault' as const, faultReason: 'kick-timeout' },
      { mode: 'base', result: 'clean' as const },
    ];
    expect(countCheck(log)).toEqual({ credited: 2, faulted: 1, cueNumber: 4, last: 'credited' });
    expect(countCheck(log.slice(0, 2)).last).toBe('missed (kick-timeout)');
  });
});
