import { describe, it, expect } from 'vitest';
import { SpotlightRenderer } from './spotlight';

describe('SpotlightRenderer', () => {
  it('renders exactly the requested joints when they are clearly visible', () => {
    const s = new SpotlightRenderer();
    const out = s.update(0, ['leftHip', 'leftKnee'], [
      { jointId: 'leftHip', x: 0.5, y: 0.5, visibility: 1 },
      { jointId: 'leftKnee', x: 0.5, y: 0.6, visibility: 1 },
    ]);
    expect(out.map((o) => o.jointId).sort()).toEqual(['leftHip', 'leftKnee']);
    expect(out.every((o) => o.alpha === 1)).toBe(true);
  });

  it('never renders more than maxSpotlights, even if more joints are requested', () => {
    const s = new SpotlightRenderer({ maxSpotlights: 2 });
    const out = s.update(0, ['a', 'b', 'c'], [
      { jointId: 'a', x: 0, y: 0, visibility: 1 },
      { jointId: 'b', x: 0, y: 0, visibility: 1 },
      { jointId: 'c', x: 0, y: 0, visibility: 1 },
    ]);
    expect(out.length).toBeLessThanOrEqual(2);
  });

  it('a never-seen joint renders nothing (no NaN position, just omitted)', () => {
    const s = new SpotlightRenderer();
    const out = s.update(0, ['ghost'], []);
    expect(out).toEqual([]);
  });

  it('fades a joint below the visibility threshold for longer than fadeAfterMs', () => {
    const s = new SpotlightRenderer({ fadeAfterMs: 300, fadeRampMs: 300, visibilityThreshold: 0.5 });
    s.update(0, ['knee'], [{ jointId: 'knee', x: 0.5, y: 0.5, visibility: 1 }]);
    // Goes low-confidence at t=0 conceptually; hasn't been low long enough yet at t=100.
    let out = s.update(100, ['knee'], [{ jointId: 'knee', x: 0.5, y: 0.5, visibility: 0.1 }]);
    expect(out[0].alpha).toBe(1);
    // Well past fadeAfterMs+fadeRampMs since going low — should be fully faded.
    out = s.update(700, ['knee'], [{ jointId: 'knee', x: 0.5, y: 0.5, visibility: 0.1 }]);
    expect(out[0]?.alpha ?? 0).toBeLessThan(0.2);
  });

  it('recovers to full alpha as soon as visibility returns above threshold', () => {
    const s = new SpotlightRenderer({ fadeAfterMs: 100, fadeRampMs: 100 });
    s.update(0, ['knee'], [{ jointId: 'knee', x: 0.5, y: 0.5, visibility: 1 }]);
    s.update(300, ['knee'], [{ jointId: 'knee', x: 0.5, y: 0.5, visibility: 0.1 }]); // fully faded by now
    const out = s.update(320, ['knee'], [{ jointId: 'knee', x: 0.5, y: 0.5, visibility: 1 }]);
    expect(out[0].alpha).toBe(1);
  });

  it('never draws a position older than maxStaleMs — the joint drops out of the render list', () => {
    const s = new SpotlightRenderer({ maxStaleMs: 500 });
    s.update(0, ['knee'], [{ jointId: 'knee', x: 0.5, y: 0.5, visibility: 1 }]);
    // Landmark vanishes entirely (occluded by a chair) for well over 500ms.
    const out = s.update(900, ['knee'], []);
    expect(out).toEqual([]);
  });

  it('smooths toward the target rather than jumping to it frame to frame', () => {
    const s = new SpotlightRenderer();
    s.update(0, ['knee'], [{ jointId: 'knee', x: 0.2, y: 0.2, visibility: 1 }]);
    const out = s.update(16, ['knee'], [{ jointId: 'knee', x: 0.8, y: 0.2, visibility: 1 }]);
    expect(out[0].x).toBeGreaterThan(0.2);
    expect(out[0].x).toBeLessThan(0.8);
  });

  it('reset() clears history so the next sample snaps rather than smoothing in from stale state', () => {
    const s = new SpotlightRenderer();
    s.update(0, ['knee'], [{ jointId: 'knee', x: 0.1, y: 0.1, visibility: 1 }]);
    s.reset();
    const out = s.update(0, ['knee'], [{ jointId: 'knee', x: 0.9, y: 0.9, visibility: 1 }]);
    expect(out[0].x).toBeCloseTo(0.9, 5);
    expect(out[0].y).toBeCloseTo(0.9, 5);
  });
});
