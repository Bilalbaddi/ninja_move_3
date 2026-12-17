import { describe, expect, it } from 'vitest';
import { IDX, type Lm } from './kathak-geometry';
import { StepCounter } from './kathak-steps';
import { TEST_LL, kathakBody } from './kathak-test-body';

function swapLabels(lm: Lm[]): Lm[] {
  const out = lm.map(l => ({ ...l }));
  for (const [a, b] of [[IDX.L_ANKLE, IDX.R_ANKLE], [IDX.L_KNEE, IDX.R_KNEE], [IDX.L_HIP, IDX.R_HIP]]) {
    out[a] = { ...lm[b] };
    out[b] = { ...lm[a] };
  }
  return out;
}

describe('kathak step counter', () => {
  it('counts one step for a lift of 120 ms then down', () => {
    const c = new StepCounter(TEST_LL);
    for (let t = 0; t <= 600; t += 20) c.step(t, kathakBody({ leftLift: t >= 100 && t < 220 ? 0.1 : 0 }));
    expect(c.steps).toBe(1);
  });

  it('counts nothing for a lift of 0.04 LL', () => {
    const c = new StepCounter(TEST_LL);
    for (let t = 0; t <= 600; t += 20) c.step(t, kathakBody({ leftLift: t >= 100 && t < 400 ? 0.04 : 0 }));
    expect(c.steps).toBe(0);
  });

  it('does not add a step when the ankle labels swap mid-lift', () => {
    const c = new StepCounter(TEST_LL);
    for (let t = 0; t <= 600; t += 20) {
      const lm = kathakBody({ leftLift: t >= 100 && t < 300 ? 0.1 : 0 });
      c.step(t, t >= 200 ? swapLabels(lm) : lm);
    }
    expect(c.steps).toBe(1);
  });
});
