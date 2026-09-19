/**
 * orbs.test.ts — the shared orb layer's own contract, against a tiny synthetic
 * rule set (each game's real rules are tested in that game's orbs.test.ts).
 */
import { describe, it, expect } from 'vitest';
import { GameEventBus } from '@/lib/fun/event-bus';
import {
  OrbController, wireOrbs, toScreenX, ORB_TIMING,
  type OrbRules, type OrbSample, type OrbScale,
} from './orbs';

const HIP = 24; // patient's RIGHT hip
const KNEE = 26;
const L_HIP = 23;

const rules: OrbRules = {
  gameId: 't',
  landmarks: [L_HIP, HIP, KNEE],
  initialStage: 'reach',
  sounds: { reach: true, pull: true, burst: true, red: true },
  dimGreenWhileRed: true,
  plan(stage, ctx) {
    const hipI = ctx.side === 'LEFT' ? L_HIP : HIP;
    const hip = ctx.lm(hipI);
    if (!hip) return null;
    const red = { shape: 'zone' as const, x: hip.x + 0.1, y: hip.y, w: 0.1, h: 0.1, label: 'Steady' };
    if (stage === 'lower') return { orbs: [], anchors: [hipI], keep: true, keepLabel: 'Lower' };
    if (stage === 'pull') {
      return { orbs: [
        { id: 'p1', kind: 'pull', x: hip.x - 0.05, y: hip.y + ctx.scale.thighLen, radius: ctx.scale.unit * 0.4, label: 'Pull' },
        { id: 'p2', kind: 'pull', x: hip.x + 0.05, y: hip.y + ctx.scale.thighLen, radius: ctx.scale.unit * 0.4, label: 'Pull' },
      ], anchors: [hipI], red };
    }
    return {
      orbs: [{ id: 'o', kind: 'reach', x: hip.x - ctx.scale.thighLen / ctx.aspect, y: hip.y + ctx.scale.thighLen, radius: ctx.scale.unit * 0.5, label: 'Reach' }],
      anchors: [hipI], red,
    };
  },
};

const SCALE: OrbScale = { unit: 0.15, thighLen: 0.15, armLen: 0.2, shoulderWidth: 0.2 };

function frame(hipX = 0.6, hipY = 0.5, vis = 1): OrbSample['lm'] {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  lm[HIP] = { x: hipX, y: hipY, visibility: vis };
  lm[L_HIP] = { x: hipX - 0.1, y: hipY, visibility: vis };
  lm[KNEE] = { x: hipX, y: hipY + 0.15, visibility: vis };
  return lm;
}

function make(reduced = false, scale = SCALE) {
  const bus = new GameEventBus();
  const sounds: string[] = [];
  const bursts: [number, number][] = [];
  const c = new OrbController({ rules, scale, reducedMotion: reduced, onSound: (k) => sounds.push(k), onBurst: (x, y) => bursts.push([x, y]) });
  wireOrbs(bus, c);
  return { bus, c, sounds, bursts };
}

let t = 0;
function tick(c: OrbController, lm: OrbSample['lm'] | null, dt = 33) {
  t += dt;
  c.ingest(t, lm ? { lm, atMs: t } : null, 1);
  return c.render(t);
}

describe('OrbController', () => {
  it('places an orb once, then holds it exactly still while the body jitters', () => {
    t = 0;
    const { bus, c } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'c1', calledSide: 'RIGHT', windowMs: 2000 });
    const first = tick(c, frame()).greens[0];
    expect(first).toBeTruthy();
    for (let i = 0; i < 60; i++) {
      const jitter = frame(0.6 + Math.sin(i) * 0.03, 0.5 + Math.cos(i * 1.7) * 0.03);
      const g = tick(c, jitter).greens[0];
      expect(g.x).toBe(first.x);
      expect(g.y).toBe(first.y);
    }
    expect(c.stats.placements).toBe(1);
  });

  it('scales with the body: half-size body -> half-size offset and radius, same behaviour', () => {
    t = 0;
    const big = make(false, SCALE);
    const small = make(false, { unit: 0.075, thighLen: 0.075, armLen: 0.1, shoulderWidth: 0.1 });
    for (const m of [big, small]) {
      tick(m.c, frame());
      m.bus.emit('cue', { cueId: 'c', calledSide: 'RIGHT', windowMs: 1 });
    }
    const gb = tick(big.c, frame()).greens[0];
    const gs = tick(small.c, frame()).greens[0];
    expect(gb.radius).toBeCloseTo(gs.radius * 2, 6);
    expect(0.6 - gb.x).toBeCloseTo((0.6 - gs.x) * 2, 3);
    big.bus.emit('repScored', { cueId: 'c' });
    small.bus.emit('repScored', { cueId: 'c' });
    expect(big.c.stats.bursts).toBe(1);
    expect(small.c.stats.bursts).toBe(1);
  });

  it('bursts exactly once per repScored — including a trailing rep whose orb was replaced', () => {
    t = 0;
    const { bus, c, bursts } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 }); tick(c, frame());
    bus.emit('cue', { cueId: 'b', calledSide: 'RIGHT', windowMs: 1 }); tick(c, frame());
    bus.emit('repScored', { cueId: 'a' }); // a scores AFTER b's cue
    bus.emit('repMissed', { cueId: 'b', reason: 'x' });
    expect(c.stats.bursts).toBe(1);
    expect(bursts.length).toBe(1);
    bus.emit('repScored', { cueId: 'zzz' }); // unknown cue still counts (no position to draw)
    expect(c.stats.bursts).toBe(2);
  });

  it('a miss never bursts', () => {
    t = 0;
    const { bus, c, sounds } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 }); tick(c, frame());
    bus.emit('repMissed', { cueId: 'a', reason: 'x' });
    expect(c.stats.bursts).toBe(0);
    expect(sounds).not.toContain('burst');
  });

  it('places the orb on the CALLED side and names it; mirrored preview puts it on that side of the screen', () => {
    t = 0;
    const { bus, c } = make();
    tick(c, frame(0.7)); // patient's right hip is at raw x 0.7, left at 0.6
    bus.emit('cue', { cueId: 'a', calledSide: 'LEFT', windowMs: 1 });
    const left = tick(c, frame(0.7)).greens[0];
    // anchored on the LEFT hip (raw 0.6): orb sits left-of-hip in raw space
    expect(left.x).toBeLessThan(0.6);
    // mirrored: raw 0.6 -> screen 0.4, which is the LEFT half of the screen for a patient standing right-of-centre
    expect(toScreenX(0.6)).toBeCloseTo(0.4, 6);
    expect(toScreenX(left.x)).toBeGreaterThan(toScreenX(0.6));
  });

  it('holds off while the anchor is hidden and never guesses a position', () => {
    t = 0;
    const { bus, c } = make();
    tick(c, frame(0.6, 0.5, 0));
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 });
    expect(tick(c, frame(0.6, 0.5, 0)).greens.length).toBe(0);
    expect(c.stats.placements).toBe(0);
    expect(tick(c, frame(0.6, 0.5, 1)).greens.length).toBe(1);
  });

  it('fades on low visibility and is never drawn once the anchor sample is > 500 ms old', () => {
    t = 0;
    const { bus, c } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 });
    for (let i = 0; i < 10; i++) tick(c, frame());
    const full = tick(c, frame()).greens[0].alpha;
    expect(full).toBeGreaterThan(0.95);
    // hide the joint: no fade for the first fadeAfterMs, then a ramp, then gone
    let sawPartial = false;
    for (let i = 0; i < 12; i++) {
      const r = tick(c, frame(0.6, 0.5, 0), 40);
      const a = r.greens[0]?.alpha ?? 0;
      if (a > 0.05 && a < 0.95) sawPartial = true;
    }
    expect(sawPartial).toBe(true);
    expect(tick(c, frame(0.6, 0.5, 0), 40).greens.length).toBe(0); // > 500 ms stale
    // camera silent (no sample at all) is also stale
    tick(c, frame()); // visible again
    expect(tick(c, null, 700).greens.length).toBe(0);
  });

  it('animates at render rate between pose samples without moving', () => {
    t = 0;
    const { bus, c } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 });
    const a = tick(c, frame()).greens[0];
    // 5 render frames with NO new pose sample (same atMs)
    const sample: OrbSample = { lm: frame(), atMs: t };
    const alphas: number[] = [];
    for (let i = 0; i < 5; i++) {
      t += 16;
      c.ingest(t, sample, 1);
      const g = c.render(t).greens[0];
      expect(g.x).toBe(a.x);
      alphas.push(g.pulse);
    }
    expect(new Set(alphas).size).toBeGreaterThan(1); // pulse advances with the render clock
  });

  it('reduced motion: no pulse', () => {
    t = 0;
    const { bus, c } = make(true);
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 });
    tick(c, frame());
    for (let i = 0; i < 5; i++) expect(tick(c, frame(), 50).greens[0].pulse).toBe(0);
  });

  it('red lights only from the engine signal, counts rising edges, and dims the green', () => {
    t = 0;
    const { bus, c, sounds } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 });
    for (let i = 0; i < 5; i++) tick(c, frame());
    expect(tick(c, frame()).red?.lit ?? false).toBe(false);
    expect(c.stats.redActivations).toBe(0);
    bus.emit('compensation', { kind: 'lean', active: true });
    const r = tick(c, frame(), 100);
    expect(r.red?.lit).toBe(true);
    expect(r.greens[0].dim).toBe(true);
    expect(c.stats.redActivations).toBe(1);
    bus.emit('compensation', { kind: 'lean', active: true }); // already active: not a new edge
    expect(c.stats.redActivations).toBe(1);
    expect(sounds.filter((s) => s === 'red').length).toBe(1);
  });

  it('red cannot flash more than 3 times a second even if the signal chatters every frame', () => {
    t = 0;
    const { bus, c } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 });
    tick(c, frame());
    let onset = 0; let wasLit = false; const start = t;
    for (let i = 0; i < 90; i++) { // 3 s at 30 fps, signal toggles every frame
      bus.emit('compensation', { kind: 'lean', active: i % 2 === 0 });
      const lit = tick(c, frame()).red?.lit ?? false;
      if (lit && !wasLit) onset++;
      wasLit = lit;
    }
    expect((t - start) / 1000).toBeGreaterThan(2.9);
    expect(onset).toBeLessThanOrEqual(3);
  });

  it('stages run reach -> pull in order, one group at a time; an abandoned rep resets to reach', () => {
    t = 0;
    const { bus, c, sounds } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 });
    expect(tick(c, frame()).greens.map((g) => g.kind)).toEqual(['reach']);
    bus.emit('repStage', { cueId: 'a', stage: 'pull' });
    let maxGroups = 0;
    let sawPull = false;
    for (let i = 0; i < 15; i++) {
      const r = tick(c, frame(), 33);
      maxGroups = Math.max(maxGroups, new Set(r.greens.map((g) => g.kind)).size);
      if (r.greens.some((g) => g.kind === 'pull')) sawPull = true;
    }
    expect(sawPull).toBe(true);
    expect(maxGroups).toBe(1); // never reach and pull orbs together
    const last = tick(c, frame(), 33);
    expect(last.greens.map((g) => g.kind)).toEqual(['pull', 'pull']);
    expect(sounds.filter((s) => s === 'reach' || s === 'pull')).toEqual(['reach', 'pull']);
    // abandon halfway
    bus.emit('repMissed', { cueId: 'a', reason: 'x' });
    for (let i = 0; i < 12; i++) tick(c, frame(), 33);
    bus.emit('cue', { cueId: 'b', calledSide: 'RIGHT', windowMs: 1 });
    const next = tick(c, frame(), 33);
    expect(next.greens.every((g) => g.kind === 'reach')).toBe(true);
    expect(c.stats.stages.slice(-1)[0]).toBe('b:reach');
  });

  it('a stale rep\'s stage event never touches the live rep', () => {
    t = 0;
    const { bus, c } = make();
    tick(c, frame());
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 }); tick(c, frame());
    bus.emit('cue', { cueId: 'b', calledSide: 'RIGHT', windowMs: 1 }); tick(c, frame());
    bus.emit('repStage', { cueId: 'a', stage: 'pull' });
    for (let i = 0; i < 12; i++) tick(c, frame());
    expect(tick(c, frame()).greens.every((g) => g.kind === 'reach')).toBe(true);
  });

  it('keeps every orb centre inside the safe box (not under the HUD band)', () => {
    t = 0;
    const { bus, c } = make();
    tick(c, frame(0.6, 0.05));
    bus.emit('cue', { cueId: 'a', calledSide: 'RIGHT', windowMs: 1 });
    const g = tick(c, frame(0.6, 0.05)).greens[0];
    expect(g.y).toBeGreaterThanOrEqual(ORB_TIMING.safeMinY);
    expect(g.y).toBeLessThanOrEqual(ORB_TIMING.safeMaxY);
  });
});
