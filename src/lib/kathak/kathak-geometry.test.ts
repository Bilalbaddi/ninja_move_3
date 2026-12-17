import { describe, expect, it } from 'vitest';
import { bodySizes, faceState, turnRoom, visibleFrame } from './kathak-geometry';
import { TEST_ASPECT, TEST_LL, TEST_SW_LL, kathakBody } from './kathak-test-body';

describe('kathak visible frame', () => {
  it('a landscape frame in a phone box shows about the middle 26% of the width and all of the height', () => {
    const vf = visibleFrame(1280, 720, 375, 812);
    expect(vf.x1 - vf.x0).toBeCloseTo(0.26, 2);
    expect(vf.x0).toBeCloseTo((1 - (vf.x1 - vf.x0)) / 2, 6);
    expect(vf.y0).toBe(0);
    expect(vf.y1).toBe(1);
  });

  it('a portrait frame in the same box shows about 82% of the width', () => {
    const vf = visibleFrame(720, 1280, 375, 812);
    expect(vf.x1 - vf.x0).toBeCloseTo(0.82, 2);
    expect(vf.y1 - vf.y0).toBe(1);
  });
});

describe('kathak body sizes and room', () => {
  it('measures the synthetic body in frame-height units', () => {
    const s = bodySizes(kathakBody(), TEST_ASPECT);
    expect(s.LL).toBeGreaterThan(TEST_LL * 0.98);
    expect(s.SW0).toBeCloseTo(TEST_SW_LL * TEST_LL, 4);
  });

  it('reads the face as seen facing the camera and hidden from behind', () => {
    expect(faceState(kathakBody({ angle: 0 }))).toBe('seen');
    expect(faceState(kathakBody({ angle: 180 }))).toBe('hidden');
  });

  it('asks the player to step back when the visible frame is too narrow', () => {
    const lm = kathakBody();
    expect(turnRoom(lm, TEST_ASPECT, TEST_LL, { x0: 0, x1: 1, y0: 0, y1: 1 }).ok).toBe(true);
    const narrow = turnRoom(lm, TEST_ASPECT, TEST_LL, { x0: 0.3, x1: 0.7, y0: 0, y1: 1 });
    expect(narrow.ok).toBe(false);
    expect(narrow.stepBack).toBe(true);
  });
});
