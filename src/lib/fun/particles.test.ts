import { describe, it, expect } from 'vitest';
import { ParticlePool } from './particles';

describe('ParticlePool', () => {
  it('spawn() reuses pre-allocated slots — object identity is stable across the pool\'s lifetime', () => {
    const pool = new ParticlePool(4);
    const identities = new Set<object>();
    for (let round = 0; round < 5; round++) {
      const p = pool.spawn({ x: 0, y: 0, vx: 0, vy: 0, lifeMs: 10, kind: 'spark' });
      identities.add(p);
      pool.update(20); // outlives lifeMs=10, frees the slot for reuse
    }
    // Never more distinct particle objects than the pool's capacity.
    expect(identities.size).toBeLessThanOrEqual(4);
  });

  it('never exceeds capacity active particles, even when spawn is called far more often than the cap', () => {
    const pool = new ParticlePool(3);
    for (let i = 0; i < 20; i++) pool.spawn({ x: i, y: i, vx: 0, vy: 0, lifeMs: 100000, kind: 'burst' });
    expect(pool.activeCount).toBeLessThanOrEqual(3);
    expect(pool.activeCount).toBe(3);
  });

  it('update() moves an active particle by velocity * dt and expires it at life <= 0', () => {
    const pool = new ParticlePool(2);
    pool.spawn({ x: 0, y: 0, vx: 100, vy: 0, lifeMs: 500, kind: 'spark' });
    pool.update(250);
    let seen: { x: number } | null = null;
    pool.forEachActive((p) => { seen = { x: p.x }; });
    expect(seen).not.toBeNull();
    expect(seen!.x).toBeCloseTo(25, 5); // 100 units/s * 0.25s
    pool.update(300); // total 550ms > 500ms lifeMs
    expect(pool.activeCount).toBe(0);
  });

  it('clear() deactivates every particle immediately', () => {
    const pool = new ParticlePool(3);
    pool.spawn({ x: 0, y: 0, vx: 0, vy: 0, lifeMs: 100000, kind: 'a' });
    pool.spawn({ x: 0, y: 0, vx: 0, vy: 0, lifeMs: 100000, kind: 'b' });
    pool.clear();
    expect(pool.activeCount).toBe(0);
  });

  it('forEachActive only visits active particles, never expired ones', () => {
    const pool = new ParticlePool(2);
    pool.spawn({ x: 1, y: 1, vx: 0, vy: 0, lifeMs: 10, kind: 'a' });
    pool.update(20);
    let count = 0;
    pool.forEachActive(() => { count++; });
    expect(count).toBe(0);
  });
});
