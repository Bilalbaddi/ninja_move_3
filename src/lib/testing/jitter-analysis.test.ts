import { describe, it, expect } from 'vitest';
import { applyJitter, JITTER_SIGMA, seededRandom, type JitterLevel } from './noise';
import { standingPose } from './pose-landmarks';
import { packLandmarks, type RecordedFrame } from '@/lib/game/session-recorder';
import { describeJitter, matchJitterLevel, measureSessionJitter } from './jitter-analysis';

/** A person moving smoothly (a swaying hip and a swinging knee) plus known noise. */
function session(sigmaLevel: JitterLevel | null, fps: number, seconds = 20, seed = 7) {
  const rand = seededRandom(seed);
  const frames: RecordedFrame[] = [];
  for (let t = 0; t < seconds * 1000; t += 1000 / fps) {
    const sway = 0.03 * Math.sin(t / 700);
    const swing = 0.06 * Math.sin(t / 450);
    let lm = standingPose({ hipX: 0.5 + sway, hipY: 0.55, thighLen: 0.15, leftKneeBack: swing, rightKneeBack: 0 });
    if (sigmaLevel) lm = applyJitter(lm, sigmaLevel, rand);
    frames.push({ t, w: 100, h: 100, lm: packLandmarks(lm) });
  }
  return { frames };
}

describe('measureSessionJitter', () => {
  it.each(['light', 'medium', 'heavy'] as JitterLevel[])(
    'recovers the injected %s jitter to within 15%%, through real smooth movement, at 30 and 50 fps',
    (level) => {
      for (const fps of [30, 50]) {
        const r = measureSessionJitter(session(level, fps));
        expect(Math.abs(r.sigma / JITTER_SIGMA[level] - 1)).toBeLessThan(0.15);
        expect(r.matches).toBe(level);
        expect(r.sigmaInThighLengths).toBeCloseTo(r.sigma / 0.15, 1);
      }
    },
  );

  it('reads a noise-free recording as "none"', () => {
    const r = measureSessionJitter(session(null, 30));
    expect(r.sigma).toBeLessThan(JITTER_SIGMA.light / 2);
    expect(r.matches).toBe('none');
  });

  it('ignores dropped frames and low-visibility landmarks instead of counting them as jitter', () => {
    const s = session('light', 30);
    const holed = s.frames.map((f, i) => (i % 7 === 0 ? { ...f, lm: null } : f));
    expect(measureSessionJitter({ frames: holed }).matches).toBe('light');
    const dim = s.frames.map((f) => ({ ...f, lm: f.lm!.map((v, k) => (k % 4 === 3 ? 0.1 : v)) }));
    expect(measureSessionJitter({ frames: dim }).samples).toBe(0);
  });

  it('maps a sigma to the nearest harness column on a log scale', () => {
    expect(matchJitterLevel(0.0004)).toBe('none');
    expect(matchJitterLevel(0.003)).toBe('light');
    expect(matchJitterLevel(0.005)).toBe('light');
    expect(matchJitterLevel(0.006)).toBe('medium');
    expect(matchJitterLevel(0.010)).toBe('medium');
    expect(matchJitterLevel(0.016)).toBe('heavy');
    expect(matchJitterLevel(NaN)).toBe('none');
  });

  it('describes the verdict in words', () => {
    expect(describeJitter(measureSessionJitter(session('medium', 30)))).toMatch(/matches the harness's "medium" column/);
  });
});

describe('measureSessionJitter frame gap', () => {
  it('reports the median gap between frames the camera actually delivered', () => {
    expect(Math.round(measureSessionJitter(session('light', 30)).medianFrameGapMs)).toBe(33);
    expect(Math.round(measureSessionJitter(session('light', 10)).medianFrameGapMs)).toBe(100);
  });
});
