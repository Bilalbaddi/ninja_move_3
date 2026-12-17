import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GameEventBus } from '../event-bus';
import { ParticlePool } from '../particles';
import { createWorldRuntime, type WorldOptions } from './world-runtime';
import { fixtureScene, installFakePath2D, makeFakeCtx } from './test-utils';

beforeEach(() => { installFakePath2D(); });

function setup(over: Partial<WorldOptions> = {}, reduced = false) {
  const bus = new GameEventBus();
  const particles = new ParticlePool(48);
  const spawn = vi.spyOn(particles, 'spawn');
  const update = vi.spyOn(particles, 'update');
  const captions: Array<string | null> = [];
  const arrivals: number[] = [];
  const world = createWorldRuntime({
    bus, scene: fixtureScene(), particles, reducedMotion: () => reduced, sceneEnabled: true,
    getJoint: () => ({ x: 0.4, y: 0.5 }),
    onCaption: (t) => captions.push(t), onCollectArrive: (n) => arrivals.push(n),
    ...over,
  });
  const { ctx } = makeFakeCtx();
  return { bus, particles, spawn, update, world, ctx, captions, arrivals };
}

describe('world runtime — the world reacts to the engine events', () => {
  it('spawns particles on EVERY repScored (the test that would have caught the last failure)', () => {
    const { bus, spawn, world, ctx } = setup();
    world.frame(ctx, 375, 812, 0);
    for (let i = 0; i < 10; i++) {
      const before = spawn.mock.calls.length;
      bus.emit('repScored', { cueId: `c${i}` });
      expect(spawn.mock.calls.length).toBeGreaterThan(before);
      world.frame(ctx, 375, 812, 100 + i * 500);
    }
  });

  it('spawns on repScored under reduced motion too — a fade, not nothing', () => {
    const { bus, spawn, world, ctx, particles } = setup({}, true);
    world.frame(ctx, 375, 812, 0);
    bus.emit('repScored', { cueId: 'a' });
    expect(spawn).toHaveBeenCalled();
    for (const call of spawn.mock.calls) { expect(call[0].vx).toBe(0); expect(call[0].vy).toBe(0); }
    expect(particles.activeCount).toBeGreaterThan(0);
  });

  it('fewer particles when the quality governor has stepped down', () => {
    const a = setup(); a.world.frame(a.ctx, 375, 812, 0);
    a.bus.emit('repScored', { cueId: 'a' });
    const full = a.spawn.mock.calls.length;
    const b = setup(); b.world.frame(b.ctx, 375, 812, 0);
    for (let i = 0; i < 400; i++) b.world.frame(b.ctx, 375, 812, i * 45); // ~22 fps
    expect(b.world.governor.level).toBeLessThan(3);
    const before = b.spawn.mock.calls.length;
    b.bus.emit('repScored', { cueId: 'a' });
    expect(b.spawn.mock.calls.length - before).toBeLessThan(full);
    expect(b.spawn.mock.calls.length - before).toBeGreaterThanOrEqual(3);
  });

  it('passes the REAL frame delta to particles.update, not a fixed 16 ms', () => {
    const { world, ctx, update } = setup();
    world.frame(ctx, 375, 812, 1000);
    world.frame(ctx, 375, 812, 1033);
    world.frame(ctx, 375, 812, 1100);
    expect(update.mock.calls.map((c) => c[0])).toEqual([16, 33, 67]);
  });

  it('a miss is gentle: a caption, no red, and it never repeats more than once per 2.2 s', () => {
    const { bus, captions, world, ctx } = setup();
    world.frame(ctx, 375, 812, 5000);
    bus.emit('repMissed', { cueId: 'a' });
    world.frame(ctx, 375, 812, 5500);
    bus.emit('repMissed', { cueId: 'b' });
    expect(captions.filter((c) => c === 'Almost!')).toHaveLength(1);
    world.frame(ctx, 375, 812, 8000);
    bus.emit('repMissed', { cueId: 'c' });
    expect(captions.filter((c) => c === 'Almost!')).toHaveLength(2);
    expect(JSON.stringify(fixtureScene().captions)).not.toMatch(/wrong|fail|out\b|miss(ed)?!/i);
  });

  it('a decoy that was ignored gets "Steady!"', () => {
    const { bus, captions, world, ctx } = setup();
    world.frame(ctx, 375, 812, 0);
    bus.emit('decoyIgnored', { cueId: 'decoy-1' });
    expect(captions).toContain('Steady!');
  });

  it('collectibleEarned flies to the tally, then pops it; reduced motion pops at once', () => {
    const a = setup(); a.world.frame(a.ctx, 375, 812, 0);
    a.bus.emit('collectibleEarned', { collectibleId: 'x', count: 1, max: 6 });
    expect(a.arrivals).toEqual([]);
    a.world.frame(a.ctx, 375, 812, 300);
    expect(a.arrivals).toEqual([]);
    a.world.frame(a.ctx, 375, 812, 900);
    expect(a.arrivals).toEqual([1]);

    const b = setup({}, true); b.world.frame(b.ctx, 375, 812, 0);
    b.bus.emit('collectibleEarned', { collectibleId: 'x', count: 2, max: 6 });
    expect(b.arrivals).toEqual([2]);
  });

  it('the finale crossfades to the finale palette and back at specialEnd', () => {
    const { bus, world, ctx } = setup();
    world.frame(ctx, 375, 812, 0);
    bus.emit('phaseChanged', { phaseIndex: 1 });
    expect(world.renderer.targetPalette).toBe(1);
    bus.emit('specialStart', { specialId: 's', durationMs: 5000 });
    expect(world.renderer.targetPalette).toBe(3);
    bus.emit('phaseChanged', { phaseIndex: 2 });
    expect(world.renderer.targetPalette).toBe(3); // the finale holds while the special runs
    bus.emit('specialEnd', { specialId: 's' });
    expect(world.renderer.targetPalette).toBe(2);
  });

  it('cosmetics start only between cue windows and never in the special moment', () => {
    const started: number[] = [];
    const bus = new GameEventBus();
    const particles = new ParticlePool(8);
    const world = createWorldRuntime({
      bus, scene: fixtureScene(), particles, reducedMotion: () => false, sceneEnabled: true,
      getJoint: () => null, cosmeticSeed: 42, cosmeticCount: 3,
    });
    const orig = world.renderer.startCosmetic.bind(world.renderer);
    world.renderer.startCosmetic = (id: string, t: number) => { started.push(t); return orig(id, t); };
    const { ctx } = makeFakeCtx();
    world.start(0);
    // A cue window is open for the whole first act, then a special moment runs 20 s–30 s.
    bus.emit('cue', { cueId: 'c', windowMs: 9000 });
    for (let t = 0; t <= 10000; t += 100) world.frame(ctx, 375, 812, t);
    expect(started.every((t) => t >= 9000 + 350)).toBe(true);
    bus.emit('specialStart', { specialId: 's', durationMs: 10000 });
    const before = started.length;
    for (let t = 10100; t <= 30000; t += 100) world.frame(ctx, 375, 812, t);
    expect(started.length).toBe(before);
  });

  it('scene=0 draws no backdrop but the reactions still run', () => {
    const { bus, spawn, world, ctx } = setup({ sceneEnabled: false });
    world.frame(ctx, 375, 812, 0);
    bus.emit('repScored', { cueId: 'a' });
    expect(spawn).toHaveBeenCalled();
  });

  it('dispose unsubscribes: no more particles after it', () => {
    const { bus, spawn, world, ctx } = setup();
    world.frame(ctx, 375, 812, 0);
    world.dispose();
    bus.emit('repScored', { cueId: 'a' });
    expect(spawn).not.toHaveBeenCalled();
  });

  it('stats report the measured frame cost', () => {
    const { world, ctx } = setup();
    for (let i = 0; i < 5; i++) world.frame(ctx, 375, 812, i * 16);
    expect(world.stats().frames).toBe(5);
  });
});

describe('world runtime — the optional painter / progress / collectBurst hooks', () => {
  it('calls painter.under before the scene and painter.over after the particles, with the game-clock progress', () => {
    const order: string[] = [];
    const seen: number[] = [];
    const { world, ctx } = setup({
      progress: () => 0.42,
      painter: {
        under: (_c, _w, _h, f) => { order.push('under'); seen.push(f.progress); expect(f.bandClip).not.toBeNull(); },
        over: () => { order.push('over'); },
      },
    });
    world.frame(ctx, 375, 812, 0);
    world.frame(ctx, 375, 812, 16);
    expect(order).toEqual(['under', 'over', 'under', 'over']);
    expect(seen).toEqual([0.42, 0.42]);
  });

  it('clamps a NaN / out-of-range progress to 0..1', () => {
    const seen: number[] = [];
    let p = NaN;
    const { world, ctx } = setup({ progress: () => p, painter: { under: (_c, _w, _h, f) => { seen.push(f.progress); } } });
    world.frame(ctx, 375, 812, 0); p = 7; world.frame(ctx, 375, 812, 16); p = -1; world.frame(ctx, 375, 812, 32);
    expect(seen).toEqual([0, 1, 0]);
  });

  it('collectBurst: false — no particle burst for a collectible, the flight to the tally still lands', () => {
    const { bus, spawn, world, ctx, arrivals } = setup({ collectBurst: false });
    world.frame(ctx, 375, 812, 0);
    const before = spawn.mock.calls.length;
    bus.emit('collectibleEarned', { collectibleId: 'x', count: 1, max: 4 });
    for (let t = 16; t < 1200; t += 16) world.frame(ctx, 375, 812, t);
    expect(spawn.mock.calls.length).toBe(before);
    expect(arrivals).toEqual([1]);
  });

  it('without the new options nothing changes: a collectible still bursts', () => {
    const { bus, spawn, world, ctx } = setup();
    world.frame(ctx, 375, 812, 0);
    const before = spawn.mock.calls.length;
    bus.emit('collectibleEarned', { collectibleId: 'x', count: 1, max: 4 });
    expect(spawn.mock.calls.length).toBeGreaterThan(before);
  });
});
