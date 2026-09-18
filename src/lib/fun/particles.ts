/**
 * particles.ts — a fixed-capacity, pooled particle system for "juice"
 * (colour bursts, confetti, petals, sparks) and finale effects.
 *
 * Game-agnostic: a particle only has generic x/y/vx/vy/life/maxLife/kind
 * fields; what `kind` means (a phulkari swirl vs a marigold petal) is a
 * per-game theme concern, not this file's. No allocation happens after
 * construction — `spawn()` reuses a dead slot (or the oldest live one once
 * the pool is full, so a burst can never grow unbounded memory), and
 * `update()`/`forEachActive()` never create new objects.
 */

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number;
  kind: string;
  active: boolean;
}

export interface SpawnOptions {
  x: number; y: number; vx: number; vy: number; lifeMs: number; kind: string;
}

export class ParticlePool {
  private readonly slots: Particle[];
  private readonly capacity: number;
  /** Round-robin cursor for "steal the oldest slot" when the pool is full —
   *  O(1), no scan, so a burst under load never costs more than a normal one. */
  private nextStealIndex = 0;

  constructor(capacity: number) {
    this.capacity = Math.max(1, capacity);
    this.slots = Array.from({ length: this.capacity }, () => ({
      x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, kind: '', active: false,
    }));
  }

  /** Number of currently-active particles — for tests/diagnostics only. */
  get activeCount(): number {
    let n = 0;
    for (const p of this.slots) if (p.active) n++;
    return n;
  }

  get capacityLimit(): number {
    return this.capacity;
  }

  /** Reuses a free slot, or steals the next round-robin slot if the pool is
   *  full — never allocates a new particle object. */
  spawn(opts: SpawnOptions): Particle {
    let slot = this.slots.find((p) => !p.active);
    if (!slot) {
      slot = this.slots[this.nextStealIndex];
      this.nextStealIndex = (this.nextStealIndex + 1) % this.capacity;
    }
    slot.x = opts.x; slot.y = opts.y; slot.vx = opts.vx; slot.vy = opts.vy;
    slot.life = opts.lifeMs; slot.maxLife = opts.lifeMs; slot.kind = opts.kind;
    slot.active = true;
    return slot;
  }

  /** Advances every active particle by `dtMs`, deactivating any whose life
   *  has run out. No allocation. */
  update(dtMs: number): void {
    for (const p of this.slots) {
      if (!p.active) continue;
      p.life -= dtMs;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * (dtMs / 1000);
      p.y += p.vy * (dtMs / 1000);
    }
  }

  /** Read-only iteration for a renderer — never mutate `p` here. */
  forEachActive(cb: (p: Readonly<Particle>) => void): void {
    for (const p of this.slots) if (p.active) cb(p);
  }

  /** Deactivates every particle — call between rounds. */
  clear(): void {
    for (const p of this.slots) p.active = false;
  }
}
