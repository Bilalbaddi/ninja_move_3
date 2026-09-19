import { describe, it, expect } from 'vitest';
import { PairIdentity, type Pt } from './pair-identity';
import { seededRandom } from '@/lib/testing/noise';

function gaussianOf(rand: () => number): number {
  return Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand());
}

const opts = { minSeparation: 0.03 };
const A: Pt = { x: 0.5, y: 0.7 };            // one knee, planted
const B = (back: number): Pt => ({ x: 0.5 - back, y: 0.7 }); // the other, kicked back by `back`

describe('PairIdentity', () => {
  it('while the limbs overlap it never proposes a swap (a swap changes nothing)', () => {
    const p = new PairIdentity(opts);
    for (let i = 0; i < 20; i++) {
      const r = p.resolve(A, { ...A, x: A.x + 0.001 });
      expect(r.swapped).toBe(false);
    }
  });

  it.each([1, 2, 3, 4, 5])('a %i-frame swap while the legs are apart is corrected, and the right knee keeps its position', (frames) => {
    const p = new PairIdentity(opts);
    // right knee kicks back to 0.06, left is planted.
    for (let i = 0; i < 10; i++) p.resolve(A, B(0.06));
    const seen: Pt[] = [];
    for (let i = 0; i < frames; i++) {
      const r = p.resolve(B(0.06), A); // labels swapped
      expect(r.swapped).toBe(true);
      seen.push(r.right);
    }
    for (const s of seen) expect(s.x).toBeCloseTo(0.44, 6); // the physical right knee, not the planted one
    const back = p.resolve(A, B(0.06));
    expect(back.swapped).toBe(false);
    expect(back.right.x).toBeCloseTo(0.44, 6);
  });

  it('a change that persists for 6+ frames is REAL and the labels are followed again', () => {
    const p = new PairIdentity(opts);
    for (let i = 0; i < 10; i++) p.resolve(A, B(0.06));
    const flags: boolean[] = [];
    for (let i = 0; i < 12; i++) flags.push(p.resolve(B(0.06), A).swapped);
    expect(flags.slice(0, 5)).toEqual([true, true, true, true, true]);
    expect(flags.slice(5)).toEqual(new Array(7).fill(false));
    // After accepting, the new configuration is the reference: a further short flip is corrected again.
    expect(p.resolve(A, B(0.06)).swapped).toBe(true);
  });

  it('smooth motion of one leg is never mistaken for a swap', () => {
    const p = new PairIdentity(opts);
    for (let i = 0; i < 10; i++) p.resolve(A, B(0.05));
    for (let back = 0.05; back <= 0.055 + 1e-9; back += 0.005) expect(p.resolve(A, B(back)).swapped).toBe(false);
  });

  it('on a stream so jittery the limbs’ separation is lost in it, no swap is proposed (a decision on noise adds noise)', () => {
    const p = new PairIdentity(opts);
    const rand = seededRandom(11);
    const jig = (pt: Pt, sd: number): Pt => ({ x: pt.x + sd * gaussianOf(rand), y: pt.y + sd * gaussianOf(rand) });
    let swaps = 0;
    for (let i = 0; i < 300; i++) swaps += p.resolve(jig(A, 0.05), jig(B(0.06), 0.05)).swapped ? 1 : 0;
    expect(swaps).toBe(0);
  });

  it('reset() forgets the reference', () => {
    const p = new PairIdentity(opts);
    for (let i = 0; i < 10; i++) p.resolve(A, B(0.06));
    p.reset();
    expect(p.resolve(B(0.06), A).swapped).toBe(false);
  });
});
