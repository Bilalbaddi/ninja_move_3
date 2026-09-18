/**
 * prng.ts — a tiny, fast, deterministic PRNG (mulberry32) for the fun
 * layer's cosmetic scheduler. Same seed => same sequence, always — the
 * seed is logged in `?debug=1` diagnostics (Section 8.7) so a run can be
 * reproduced exactly.
 *
 * Deliberately separate from `src/lib/testing/noise.ts`'s copy: that one is
 * test-only harness code and never ships; this one is shipped runtime code
 * for actual gameplay. The two solve different problems and must not
 * import from one another.
 */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
