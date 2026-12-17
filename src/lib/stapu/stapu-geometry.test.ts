import { describe, it, expect } from 'vitest';
import {
  FULL_FRAME, IDX, LandmarkSmoother, ankleSwapSuspect, bodySizes, bodySpan, courtRoom,
  footAtFloor, leftDirOf, ownSideOf, signedGap, trackingUnsure, visibleFrame,
} from './stapu-geometry';
import { TEST_ASPECT, TEST_HW_LL, leftSideForGap, stapuBody } from './stapu-test-body';

describe('visibleFrame', () => {
  it('is the full frame when the box has the frame aspect', () => {
    expect(visibleFrame(720, 1280, 360, 640)).toEqual({ x0: 0, x1: 1, y0: 0, y1: 1 });
  });
  it('crops the sides of a landscape frame shown in a portrait box', () => {
    const vf = visibleFrame(1280, 720, 375, 812);
    expect(vf.y0).toBe(0);
    expect(vf.y1).toBe(1);
    expect(vf.x1 - vf.x0).toBeCloseTo((375 / 812) / (1280 / 720), 5);
  });
});

describe('body sizes and signed gap', () => {
  it('reads leg length in frame-height units', () => {
    const s = bodySizes(stapuBody({ legLen: 0.25 }), TEST_ASPECT);
    expect(s.LL).toBeCloseTo(0.25, 3);
    expect(s.HW).toBeCloseTo(TEST_HW_LL * 0.25, 3);
  });

  it('reads g positive on the free foot side and negative once crossed, whichever way left lies', () => {
    for (const leftDir of [1, -1] as const) {
      for (const g of [0.5, -0.5]) {
        const lm = stapuBody({ leftDir, leftFoot: { side: leftSideForGap(g) } });
        const ld = leftDirOf(lm);
        expect(ld).toBe(leftDir);
        const gap = signedGap(lm[IDX.L_ANKLE].x, lm[IDX.R_ANKLE].x, ownSideOf('left', ld), TEST_ASPECT, 0.25);
        expect(gap).toBeCloseTo(g, 3);
      }
    }
  });
});

describe('floor level', () => {
  const floor = { ankleFloorY: 0.85, toeFloorY: 0.85 + 0.05 * 0.25 };
  it('uses the toe first', () => {
    const lm = stapuBody({ leftFoot: { lift: 0.05 } });
    expect(footAtFloor(lm[IDX.L_TOE], lm[IDX.L_ANKLE], floor, 0.25)).toBe(true);
    const up = stapuBody({ leftFoot: { lift: 0.1 } });
    expect(footAtFloor(up[IDX.L_TOE], up[IDX.L_ANKLE], floor, 0.25)).toBe(false);
  });
  it('falls back to the ankle when the toe is unsure', () => {
    const lm = stapuBody({ leftFoot: { lift: 0.1 }, visibility: { [IDX.L_TOE]: 0.2 } });
    expect(footAtFloor(lm[IDX.L_TOE], lm[IDX.L_ANKLE], floor, 0.25)).toBe(true);
    expect(footAtFloor(lm[IDX.L_TOE], lm[IDX.L_ANKLE], { ...floor, toeFloorY: null }, 0.25)).toBe(true);
  });
});

describe('framing', () => {
  it('passes the default body', () => {
    const lm = stapuBody();
    expect(bodySpan(lm)).toBeGreaterThan(0.3);
    expect(courtRoom(lm, TEST_ASPECT, 0.25, FULL_FRAME).ok).toBe(true);
  });
  it('fails court room off to one side, and narrow when too close', () => {
    expect(courtRoom(stapuBody({ hipX: 0.25 }), TEST_ASPECT, 0.25, FULL_FRAME)).toEqual({ ok: false, narrow: false });
    expect(courtRoom(stapuBody({ legLen: 0.45, floorY: 0.95 }), TEST_ASPECT, 0.45, FULL_FRAME).narrow).toBe(true);
  });
  it('holds when a core point or a wrist is unsure', () => {
    expect(trackingUnsure(stapuBody())).toBe(false);
    expect(trackingUnsure(stapuBody({ visibility: { [IDX.L_KNEE]: 0.3 } }))).toBe(true);
    expect(trackingUnsure(stapuBody({ visibility: { [IDX.R_WRIST]: 0.2 } }))).toBe(true);
    expect(trackingUnsure(null)).toBe(true);
  });
});

describe('ankle swap guard', () => {
  it('flags a frame where both ankles jumped to each other', () => {
    const a = stapuBody({ leftFoot: { side: leftSideForGap(0.5) } });
    const b = stapuBody({ leftFoot: { side: leftSideForGap(0.5) } });
    const swapped = ankleSwapSuspect(a[IDX.L_ANKLE], a[IDX.R_ANKLE], b[IDX.R_ANKLE], b[IDX.L_ANKLE], TEST_ASPECT, 0.25);
    expect(swapped).toBe(true);
    expect(ankleSwapSuspect(a[IDX.L_ANKLE], a[IDX.R_ANKLE], b[IDX.L_ANKLE], b[IDX.R_ANKLE], TEST_ASPECT, 0.25)).toBe(false);
  });
});

describe('LandmarkSmoother', () => {
  it('passes the first frame through and lags later ones', () => {
    const s = new LandmarkSmoother();
    expect(s.smooth([{ x: 0, y: 0 }], 33)[0].x).toBe(0);
    expect(s.smooth([{ x: 1, y: 0 }], 33)[0].x).toBeCloseTo(0.4, 5);
    s.reset();
    expect(s.smooth([{ x: 1, y: 0 }], 33)[0].x).toBe(1);
  });
});
