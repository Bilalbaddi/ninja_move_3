import { describe, it, expect } from 'vitest';
import { StapuStaircase, frameTopFor } from './stapu-staircase';

describe('StapuStaircase', () => {
  it('grows 0.1 LL per clean tap and counts a step each time', () => {
    const s = new StapuStaircase();
    s.startLeg('right');
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) {
      seen.push(s.nextDistance('side', 'right'));
      s.onOutcome('side', 'right', 'clean');
    }
    expect(seen).toEqual([0.5, 0.6, 0.7]);
    expect(s.steps('right', 'side')).toBe(3);
    expect(s.nextDistance('side', 'right')).toBe(0.8);
  });

  it('alternates side and cross', () => {
    const s = new StapuStaircase();
    s.startLeg('right');
    expect(s.box).toBe('side');
    s.onOutcome('side', 'right', 'clean');
    expect(s.box).toBe('cross');
    s.onOutcome('cross', 'right', 'missed');
    expect(s.box).toBe('side');
  });

  it('keeps a box open after one miss, then grows on a clean tap at the same distance', () => {
    const s = new StapuStaircase();
    s.startLeg('right');
    s.onOutcome('side', 'right', 'missed');
    expect(s.isClosed('right', 'side')).toBe(false);
    expect(s.nextDistance('side', 'right')).toBe(0.5);
    s.onOutcome('side', 'right', 'clean');
    expect(s.nextDistance('side', 'right')).toBe(0.6);
  });

  it('closes a box after two misses in a row; the other carries on alone', () => {
    const s = new StapuStaircase();
    s.startLeg('right');
    s.onOutcome('side', 'right', 'missed');
    s.onOutcome('cross', 'right', 'clean');
    s.onOutcome('side', 'right', 'missed');
    expect(s.isClosed('right', 'side')).toBe(true);
    expect(s.box).toBe('cross');
    s.onOutcome('cross', 'right', 'clean');
    expect(s.box).toBe('cross');
    expect(s.legDone('right')).toBe(false);
  });

  it('counts a slipped attempt as a staircase failure', () => {
    const s = new StapuStaircase();
    s.startLeg('left');
    s.onOutcome('cross', 'left', 'slipped');
    s.onOutcome('cross', 'left', 'slipped');
    expect(s.isClosed('left', 'cross')).toBe(true);
    expect(s.steps('left', 'cross')).toBe(0);
  });

  it('closes a box on a clean tap at the top', () => {
    const s = new StapuStaircase();
    s.startLeg('right');
    for (let i = 0; i < 6; i++) s.onOutcome('cross', 'right', 'clean');
    expect(s.steps('right', 'cross')).toBe(6);
    expect(s.isClosed('right', 'cross')).toBe(true);
    for (let i = 0; i < 8; i++) s.onOutcome('side', 'right', 'clean');
    expect(s.steps('right', 'side')).toBe(8);
    expect(s.legDone('right')).toBe(true);
    expect(s.box).toBeNull();
    expect(s.cappedByFrame).toBe(false);
  });

  it('offers a lower frame top, flags the cap, and flags clearing it', () => {
    const s = new StapuStaircase();
    s.startLeg('right', { side: 0.7, cross: 1.4 });
    expect(s.top('right', 'side')).toBe(0.7);
    expect(s.top('right', 'cross')).toBe(1.0);
    expect(s.cappedByFrame).toBe(true);
    expect(s.clearedFrameCap).toBe(false);
    for (let i = 0; i < 3; i++) s.onOutcome('side', 'right', 'clean');
    expect(s.isClosed('right', 'side')).toBe(true);
    expect(s.clearedFrameCap).toBe(true);
    expect(s.lowestTop('side')).toBe(0.7);
    expect(s.lowestTop('cross')).toBe(1.0);
  });

  it('works out the frame top from the room available', () => {
    expect(frameTopFor(1.3)).toBe(1.2);
    expect(frameTopFor(0.898)).toBe(0.7);
    expect(frameTopFor(0.6)).toBe(0.5);
    expect(frameTopFor(0.59)).toBe(0.4);
  });
});
