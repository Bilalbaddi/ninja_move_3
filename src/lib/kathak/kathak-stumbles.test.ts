import { describe, expect, it } from 'vitest';
import { IDX, shoulderMidX } from './kathak-geometry';
import { SettleTracker } from './kathak-settle';
import { SIDE_STEP_LL, StumbleDetector, SUPPORT_MS, SUPPORT_OUT_SW } from './kathak-stumbles';
import { TurnTracker } from './kathak-turn';
import { TEST_ASPECT, TEST_LL, TEST_SW_LL, TEST_TR_LL, kathakBody } from './kathak-test-body';

const SW0 = TEST_SW_LL * TEST_LL;
const TR = TEST_TR_LL * TEST_LL;
const det = () => new StumbleDetector(TEST_LL, SW0, TR, TEST_ASPECT);

describe('kathak stumbles', () => {
  it('stepped sideways fires at its threshold and not just under it', () => {
    const d = det();
    d.begin(kathakBody());
    const shift = (ll: number) => kathakBody({ leftSide: ll, rightSide: ll });
    expect(d.sideStep(shift(SIDE_STEP_LL - 0.01))).toBe(false);
    expect(d.sideStep(shift(SIDE_STEP_LL + 0.01))).toBe(true);
  });

  it('touched the support fires after a resting wrist out to the side for half a second, not before', () => {
    const at = (out: number) => {
      const lm = kathakBody();
      lm[IDX.R_WRIST] = { x: shoulderMidX(lm) - (out * SW0) / TEST_ASPECT, y: lm[IDX.R_HIP].y, z: 0, visibility: 0.9 };
      return lm;
    };
    const d = det();
    d.begin(at(0));
    let fired = -1;
    for (let t = 0; t <= 1000 && fired < 0; t += 25) if (d.support(t, at(SUPPORT_OUT_SW + 0.02))) fired = t;
    expect(fired).toBeGreaterThanOrEqual(SUPPORT_MS);
    expect(fired).toBeLessThan(SUPPORT_MS + 50);
    const under = det();
    under.begin(at(0));
    let any = false;
    for (let t = 0; t <= 1000; t += 25) any = under.support(t, at(SUPPORT_OUT_SW - 0.02)) || any;
    expect(any).toBe(false);
  });

  it('extra steps: a step inside the closing allowance is not one, after it is', () => {
    const st = new SettleTracker(0, TEST_LL, TEST_ASPECT);
    const lm = kathakBody();
    expect(st.step(1900, lm, true, false)[0].kind).toBe('closing-step');
    expect(st.step(2100, lm, true, false)[0].kind).toBe('extra-step');
    const late = new SettleTracker(0, TEST_LL, TEST_ASPECT);
    expect(late.step(2100, lm, true, false)[0].kind).toBe('extra-step');
  });

  it('stopped mid-turn comes from the turn tracker with its quarter', () => {
    const tr = new TurnTracker({ goAt: 0, called: 'left', quarters: 2, startFacing: 'front', LL: TEST_LL, SW0, aspect: TEST_ASPECT, leftDir: 1 });
    let q: number | null = null;
    for (let t = 0; t <= 6000; t += 33) {
      const angle = Math.min(90, Math.max(0, (t - 500) * 0.045));
      for (const e of tr.step(t, kathakBody({ angle }), 0)) if (e.kind === 'stall') q = e.quarters;
    }
    expect(q).toBe(1);
  });

  it('records each type once per turn, with its quarter', () => {
    const d = det();
    d.begin(kathakBody());
    expect(d.record('side-step', 12345, 2, 1)).toEqual({ type: 'side-step', atSec: 12.3, turn: 2, quarter: 1 });
    expect(d.record('side-step', 13000, 2, 2)).toBeNull();
    expect(d.record('extra-steps', 14000, 2, 'after-stop')?.quarter).toBe('after-stop');
    d.begin(kathakBody());
    expect(d.record('side-step', 20000, 3, 'return')?.quarter).toBe('return');
  });
});
