import { describe, it, expect } from 'vitest';
import { StreakMeter } from './streak-meter';

describe('StreakMeter', () => {
  it('fills once every windowSize clean reps and reports the collection count', () => {
    const meter = new StreakMeter({ windowSize: 5 });
    const events: string[] = [];
    meter.onEvent((e) => events.push(e.type));
    for (let i = 0; i < 5; i++) meter.onClean();
    expect(meter.state.collections).toBe(1);
    expect(meter.state.progress).toBe(0);
    expect(events.filter((t) => t === 'filled')).toHaveLength(1);
  });

  it('a miss resets progress to 0 without affecting past collections', () => {
    const meter = new StreakMeter({ windowSize: 5 });
    meter.onClean(); meter.onClean(); meter.onClean();
    meter.onMiss();
    expect(meter.state.progress).toBe(0);
    expect(meter.state.collections).toBe(0);
  });

  it('never collects past maxCollections, even with many more clean reps', () => {
    const meter = new StreakMeter({ windowSize: 2, maxCollections: 1 });
    for (let i = 0; i < 10; i++) meter.onClean();
    expect(meter.state.collections).toBe(1);
  });

  it('a miss when progress is already 0 does not emit a spurious reset', () => {
    const meter = new StreakMeter({ windowSize: 5 });
    const events: string[] = [];
    meter.onEvent((e) => events.push(e.type));
    meter.onMiss();
    expect(events).toEqual([]);
  });

  it('reset() clears both progress and collections', () => {
    const meter = new StreakMeter({ windowSize: 3 });
    meter.onClean(); meter.onClean(); meter.onClean();
    expect(meter.state.collections).toBe(1);
    meter.reset();
    expect(meter.state).toEqual({ progress: 0, collections: 0 });
  });
});
