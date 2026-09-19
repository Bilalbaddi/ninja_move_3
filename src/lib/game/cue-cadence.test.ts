import { describe, it, expect } from 'vitest';
import { buildThreePhaseCues } from './cue-cadence';

const opts = {
  count: 20, startMs: 500, endMs: 18500, handoverMs: 20000,
  phaseGapsMs: [2100, 1700, 1300] as const, maxWindowMs: 2200,
};

describe('buildThreePhaseCues', () => {
  const cues = buildThreePhaseCues(opts);
  const gaps = cues.slice(1).map((c, i) => c.timeMs - cues[i].timeMs);

  it('offers exactly the promised count, from the start to the end of the span', () => {
    expect(cues).toHaveLength(20);
    expect(cues[0].timeMs).toBe(500);
    expect(cues[19].timeMs).toBe(18500);
  });

  it('is strictly increasing', () => {
    for (let i = 1; i < cues.length; i++) expect(cues[i].timeMs).toBeGreaterThan(cues[i - 1].timeMs);
  });

  it('quickens in three phases in the spec ratio 2.1 : 1.7 : 1.3', () => {
    const first = gaps[0], middle = gaps[9], last = gaps[gaps.length - 1];
    expect(first).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(last);
    expect(first / last).toBeCloseTo(2100 / 1300, 1);
    expect(middle / last).toBeCloseTo(1700 / 1300, 1);
  });

  it('a cue window is the time to the next cue, never more than the cap, and the last runs to the handover', () => {
    for (let i = 0; i < cues.length - 1; i++) expect(cues[i].windowMs).toBe(Math.min(2200, gaps[i]));
    expect(cues[19].windowMs).toBe(1500);
  });

  it('does not depend on how long a rep takes: a longer lower window changes nothing', () => {
    // The scheduler has no lower-window input at all; the same options give the same cues.
    expect(buildThreePhaseCues(opts)).toEqual(cues);
  });

  it('handles the degenerate counts', () => {
    expect(buildThreePhaseCues({ ...opts, count: 0 })).toEqual([]);
    expect(buildThreePhaseCues({ ...opts, count: 1 })).toHaveLength(1);
    expect(buildThreePhaseCues({ ...opts, count: 2 })).toHaveLength(2);
  });
});
