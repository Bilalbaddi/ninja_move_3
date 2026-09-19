/**
 * orbs.test.ts — The Zanskar Ice Crossing's green march orb / hip line.
 *
 * The orb is a picture of the engine's decisions, so every claim is checked
 * against the REAL activity engine driven through a full round on every
 * behaviour profile: one burst per credited march, the line red only on the
 * engine's hip-drop display signal, a frozen target, patient-scaled placement.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { OrbController, wireOrbs, toScreenX, ORB_TIMING, type OrbRender } from '@/lib/joint-focus/orbs';
import { createZanskarOrbRules, zanskarOrbScale } from '@/config/games/zanskar-ice-crossing.orbs';
import {
  scriptedSlowMarcherPerformer, naturalTiltPerformer, realisticFrozenCrossingPerformer, slowWholeRoundPerformer,
  cleanPerformerFrame, halfLiftPose, footSlidePose, saggedHipsPose, bridgePose,
  staticBridgePose, scriptedPelvisRockPerformer, scriptedOppositeSidePerformer, makeActivityHarness,
  fixtureCalibrationData, FROZEN_START_MS, TEST_HIP_Y, TEST_THIGH_LEN,
} from './test-helpers';
import type { RawGameData, CalibrationData } from './types';

const PROFILES: { name: string; make: () => (t: number) => RawLandmark[] | null }[] = [
  { name: 'perfect', make: () => (t) => cleanPerformerFrame(t) },
  { name: 'half-lift', make: () => (t) => (t < FROZEN_START_MS ? halfLiftPose('left') : staticBridgePose()) },
  { name: 'foot-slide', make: () => (t) => (t < FROZEN_START_MS ? footSlidePose(Math.abs(Math.sin(t / 90))) : staticBridgePose()) },
  { name: 'pelvis-rock', make: () => scriptedPelvisRockPerformer() },
  { name: 'does-nothing', make: () => () => staticBridgePose() },
  { name: 'opposite-side-every-time', make: () => scriptedOppositeSidePerformer() },
  { name: 'slow-marcher', make: () => scriptedSlowMarcherPerformer() },
  { name: 'slow-whole-round', make: () => slowWholeRoundPerformer() },
  { name: 'natural-tilt', make: () => naturalTiltPerformer() },
  { name: 'realistic-frozen-crossing', make: () => realisticFrozenCrossingPerformer() },
  { name: 'perfect + heavy jitter', make: () => { const r = seededRandom(5); return (t) => applyJitter(cleanPerformerFrame(t), 'heavy', r); } },
  { name: 'perfect + light jitter', make: () => { const r = seededRandom(9); return (t) => applyJitter(cleanPerformerFrame(t), 'light', r); } },
  { name: 'perfect with 30% dropout', make: () => { const r = seededRandom(3); return (t) => (r() < 0.3 ? null : cleanPerformerFrame(t)); } },
  { name: 'hips-sagging', make: () => (t) => (t < FROZEN_START_MS ? saggedHipsPose(0.15) : staticBridgePose()) },
  { name: 'hips-sag-mid-round', make: () => (t) => (t > 4000 && t < 9000 ? saggedHipsPose(0.12) : cleanPerformerFrame(t)) },
];

interface RoundResult {
  raw: RawGameData;
  orbs: OrbController;
  frames: OrbRender[];
  cueIds: (string | null)[];
  signalEdges: { kind: string; active: boolean }[];
  signalRises: number;
  redLitFrames: boolean[];
  signalFrames: boolean[];
}

let clock: FakeClock;
afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

function playRound(poseAt: (t: number) => RawLandmark[] | null, cal: CalibrationData = fixtureCalibrationData()): RoundResult {
  clock = installFakeClock(0);
  const bus = new GameEventBus();
  const orbs = new OrbController({ rules: createZanskarOrbRules(cal), scale: zanskarOrbScale(cal) });
  wireOrbs(bus, orbs);
  let currentCue: string | null = null;
  bus.on('cue', (p) => { currentCue = p.cueId; });
  const signalEdges: { kind: string; active: boolean }[] = [];
  let active = false;
  bus.on('compensation', (p) => { signalEdges.push(p); active = p.active; });
  const h = makeActivityHarness(bus);
  const frames: OrbRender[] = [];
  const cueIds: (string | null)[] = [];
  const redLitFrames: boolean[] = [];
  const signalFrames: boolean[] = [];
  h.engine.startGame(cal);
  for (let t = 0; t <= 35000; t += 20) {
    if (h.onComplete.mock.calls.length > 0) break;
    clock.advance(20);
    const pose = poseAt(t);
    h.feed(pose);
    const now = clock.now();
    orbs.ingest(now, pose ? { lm: pose, atMs: now } : null, 1);
    frames.push(orbs.render(now));
    cueIds.push(currentCue);
    redLitFrames.push(orbs.isRedLit(now));
    signalFrames.push(active);
  }
  const raw = h.onComplete.mock.calls[0][0] as RawGameData;
  return {
    raw, orbs, frames, cueIds, signalEdges,
    signalRises: signalEdges.filter((e) => e.active).length,
    redLitFrames, signalFrames,
  };
}

describe('Zanskar orbs — burst count equals the engine clean-march count, on every profile', () => {
  for (const p of PROFILES) {
    it(`${p.name}: bursts === clean marches credited (log, tally and score agree)`, () => {
      const r = playRound(p.make());
      const cleanInLog = r.raw.repLog.filter((e) => e.result === 'clean').length;
      expect(r.orbs.stats.bursts).toBe(cleanInLog);
      expect(r.orbs.stats.bursts).toBe(r.raw.cleanMarchesCompleted + r.raw.frozenCrossingMarchesCompleted);
      expect(r.orbs.stats.misses).toBe(r.raw.repLog.filter((e) => e.result === 'fault').length);
    });
  }
});

describe('Zanskar orbs — the line goes red only from the engine hip-drop signal', () => {
  for (const p of PROFILES) {
    it(`${p.name}: red activations === engine signal rises; red lit only when the signal fired`, () => {
      const r = playRound(p.make());
      expect(r.signalEdges.every((e) => e.kind === 'hip-drop')).toBe(true);
      expect(r.orbs.stats.redActivations).toBe(r.signalRises);
      r.redLitFrames.forEach((lit, i) => {
        if (!lit) return;
        const from = Math.max(0, i - 18); // 350 ms hold = 17-18 frames of 20 ms
        expect(r.signalFrames.slice(from, i + 1).some(Boolean)).toBe(true);
      });
    });
  }

  it('a perfect round never lights red; a hips-dropping round does, then goes blue again', () => {
    expect(playRound((t) => cleanPerformerFrame(t)).orbs.stats.redActivations).toBe(0);
    const sag = playRound((t) => (t > 4000 && t < 9000 ? saggedHipsPose(0.12) : cleanPerformerFrame(t)));
    expect(sag.orbs.stats.redActivations).toBeGreaterThan(0);
    expect(sag.signalEdges.some((e) => e.kind === 'hip-drop' && e.active)).toBe(true);
    expect(sag.redLitFrames.some(Boolean)).toBe(true);
    expect(sag.redLitFrames[sag.redLitFrames.length - 1]).toBe(false);
  });

  it('the line is drawn blue and solid when fine, and carries the hip word when lit', () => {
    const r = playRound((t) => (t > 4000 && t < 9000 ? saggedHipsPose(0.12) : cleanPerformerFrame(t)));
    const lines = r.frames.map((f) => f.red).filter((x) => x && x.alpha > 0.5);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.some((l) => l!.shape === 'line' && !l!.lit)).toBe(true);
    const lit = lines.find((l) => l!.lit);
    expect(lit?.label).toMatch(/lift your hips back to the line/i);
  });
});

describe('Zanskar orbs — the target is placed once per march and never moves', () => {
  for (const name of ['perfect', 'perfect + heavy jitter', 'natural-tilt']) {
    it(`${name}: every target orb keeps the same position for the whole march`, () => {
      const p = PROFILES.find((x) => x.name === name)!;
      const r = playRound(p.make());
      const byCue = new Map<string, Set<string>>();
      r.frames.forEach((f, i) => {
        const cue = r.cueIds[i];
        if (!cue) return;
        const g = f.greens.find((o) => o.kind === 'target');
        if (!g) return;
        (byCue.get(cue) ?? byCue.set(cue, new Set()).get(cue)!).add(`${g.x}|${g.y}|${g.radius}`);
      });
      expect(byCue.size).toBeGreaterThan(5);
      // A previous march's orb may still be fading out (150 ms) under the new cue id; anything
      // that is not the previous march's own position must be a single, unmoving position.
      const order = Array.from(byCue.keys());
      order.forEach((cue, k) => {
        const prev = k > 0 ? byCue.get(order[k - 1])! : new Set<string>();
        const own = Array.from(byCue.get(cue)!).filter((pos) => !prev.has(pos));
        expect(own.length).toBeLessThanOrEqual(1);
      });
      expect(r.orbs.stats.placements).toBeLessThanOrEqual(r.orbs.stats.cues);
      for (const f of r.frames) expect(f.greens.length).toBeLessThanOrEqual(1); // one green group at a time
    });
  }
});

describe('Zanskar orbs — no green orb is drawn while the line is red', () => {
  for (const name of ['hips-sagging', 'hips-sag-mid-round', 'perfect + heavy jitter']) {
    it(`${name}: every frame while the line is held red has no green orb`, () => {
      const r = playRound(PROFILES.find((x) => x.name === name)!.make());
      let litFrames = 0;
      // redLitFrames = the controller's held-red state (the 150 ms visual fade-out after it is not "red").
      r.frames.forEach((f, i) => {
        if (r.redLitFrames[i]) { litFrames++; expect(f.greens.length).toBe(0); }
      });
      if (name !== 'perfect + heavy jitter') expect(litFrames).toBeGreaterThan(0);
    });
  }
});

describe('Zanskar orbs — the hip line does not flicker at the threshold', () => {
  function litTogglesPerSec(frames: OrbRender[], stepMs: number): number {
    let toggles = 0;
    let prev: boolean | null = null;
    for (const f of frames) {
      const lit = !!f.red?.lit;
      if (prev !== null && lit !== prev) toggles++;
      prev = lit;
    }
    return toggles / ((frames.length * stepMs) / 1000);
  }

  it('the engine signal toggling every frame moves the display at most 3 times a second', () => {
    const cal = fixtureCalibrationData();
    const orbs = new OrbController({ rules: createZanskarOrbRules(cal), scale: zanskarOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    const pose = bridgePose();
    bus.emit('cue', { cueId: 'c', calledSide: 'LEFT', windowMs: 1 });
    const frames: OrbRender[] = [];
    let t = 0;
    for (let i = 0; i < 300; i++) {
      t += 20;
      orbs.ingest(t, { lm: pose, atMs: t }, 1);
      if (i > 5) bus.emit('compensation', { kind: 'hip-drop', active: i % 2 === 0 });
      frames.push(orbs.render(t));
    }
    expect(litTogglesPerSec(frames.slice(10), 20)).toBeLessThanOrEqual(3);
  });

  it('a real engine with hips hovering at the line: the display toggles at most 3 times a second', () => {
    const cal = fixtureCalibrationData();
    const down = cal.targetHipY + cal.lineTol;
    const r = playRound((t) => (t < 3000 ? staticBridgePose() : bridgePose({ hipY: down + (Math.round(t / 20) % 2 === 0 ? 0.002 : -0.002) })));
    const hover = r.frames.slice(3000 / 20 + 10, 3000 / 20 + 10 + 500);
    expect(litTogglesPerSec(hover, 20)).toBeLessThanOrEqual(3);
  });
});

describe('Zanskar orbs — placement scales with the patient, same behaviour', () => {
  function place(scale: number) {
    const cal = fixtureCalibrationData({ torsoLen: 0.2 * scale, shoulderW: 0.05 * scale });
    const orbs = new OrbController({ rules: createZanskarOrbRules(cal), scale: zanskarOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    const lm = bridgePose({ hipY: 0.5, thighLen: 0.15 * scale });
    bus.emit('cue', { cueId: 'base-0', calledSide: 'LEFT', windowMs: 2000 });
    orbs.ingest(100, { lm, atMs: 100 }, 1);
    const g = orbs.render(100).greens[0];
    bus.emit('repScored', { cueId: 'base-0' });
    return { g, kneeY: lm[25].y, bursts: orbs.stats.bursts };
  }
  it('a body half the size gets half the lift height and half the radius; both burst once', () => {
    const big = place(1), small = place(0.5);
    expect(big.g.radius).toBeCloseTo(small.g.radius * 2, 6);
    expect(big.kneeY - big.g.y).toBeCloseTo((small.kneeY - small.g.y) * 2, 6);
    expect(big.bursts).toBe(1);
    expect(small.bursts).toBe(1);
  });
});

describe('Zanskar orbs — side, mirroring, visibility', () => {
  function withPose(visKnee = 1) {
    const cal = fixtureCalibrationData();
    const orbs = new OrbController({ rules: createZanskarOrbRules(cal), scale: zanskarOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    const pose = (): { x: number; y: number; visibility: number }[] => {
      const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
      lm[23] = { x: 0.42, y: TEST_HIP_Y, visibility: 1 };
      lm[24] = { x: 0.58, y: TEST_HIP_Y, visibility: 1 };
      lm[25] = { x: 0.40, y: TEST_HIP_Y + TEST_THIGH_LEN, visibility: visKnee };
      lm[26] = { x: 0.60, y: TEST_HIP_Y + TEST_THIGH_LEN, visibility: visKnee };
      return lm;
    };
    return { orbs, bus, pose };
  }

  it('the orb sits above the CALLED knee, on the right side after mirroring, and the label names it', () => {
    for (const side of ['LEFT', 'RIGHT'] as const) {
      const { orbs, bus, pose } = withPose(1);
      bus.emit('cue', { cueId: 'c', calledSide: side, windowMs: 1 });
      orbs.ingest(100, { lm: pose(), atMs: 100 }, 1);
      const g = orbs.render(100).greens[0];
      const kneeX = side === 'RIGHT' ? 0.60 : 0.40;
      const otherX = side === 'RIGHT' ? 0.40 : 0.60;
      expect(g.x).toBeCloseTo(kneeX, 2);
      expect(g.y).toBeLessThan(TEST_HIP_Y + TEST_THIGH_LEN); // above the knee
      expect(g.label.toLowerCase()).toContain(side.toLowerCase());
      const sameSide = Math.sign(toScreenX(g.x) - toScreenX(otherX)) === Math.sign(toScreenX(kneeX) - toScreenX(otherX));
      expect(sameSide).toBe(true);
    }
  });

  it('the orb fades on low visibility and is not drawn once its anchor is > 500 ms stale', () => {
    const { orbs, bus, pose } = withPose(1);
    bus.emit('cue', { cueId: 'c', calledSide: 'LEFT', windowMs: 1 });
    let t = 0;
    for (let i = 0; i < 5; i++) { t += 33; orbs.ingest(t, { lm: pose(), atMs: t }, 1); }
    expect(orbs.render(t).greens[0].alpha).toBeGreaterThan(0.9);
    const hidden = withPose(0).pose();
    let sawFade = false;
    for (let i = 0; i < 20; i++) {
      t += 33; orbs.ingest(t, { lm: hidden, atMs: t }, 1);
      const a = orbs.render(t).greens[0]?.alpha ?? 0;
      if (a > 0.05 && a < 0.9) sawFade = true;
    }
    expect(sawFade).toBe(true);
    expect(orbs.render(t).greens.length).toBe(0);
    // stale beyond 500 ms with no new samples: nothing drawn
    const stale = withPose(1);
    stale.bus.emit('cue', { cueId: 'c', calledSide: 'LEFT', windowMs: 1 });
    stale.orbs.ingest(100, { lm: stale.pose(), atMs: 100 }, 1);
    expect(stale.orbs.render(200).greens.length).toBe(1);
    expect(stale.orbs.render(100 + ORB_TIMING.maxStaleMs + 50).greens.length).toBe(0);
    // never guess: a hidden knee at cue time places nothing
    const fresh = withPose(0);
    fresh.bus.emit('cue', { cueId: 'd', calledSide: 'LEFT', windowMs: 1 });
    fresh.orbs.ingest(50, { lm: fresh.pose(), atMs: 50 }, 1);
    expect(fresh.orbs.render(50).greens.length).toBe(0);
    expect(fresh.orbs.stats.placements).toBe(0);
  });
});

describe('Zanskar orbs — do not change the game', () => {
  it('a round with the orb layer listening returns byte-identical RawGameData to one with no bus at all', () => {
    for (const p of PROFILES) {
      clock = installFakeClock(0);
      const off = makeActivityHarness();
      off.engine.startGame(fixtureCalibrationData());
      const pose = p.make();
      for (let t = 0; t <= 35000 && off.onComplete.mock.calls.length === 0; t += 20) { clock.advance(20); off.feed(pose(t)); }
      const rawOff = off.onComplete.mock.calls[0][0] as RawGameData;
      clock.restore();
      expect(playRound(p.make()).raw).toEqual(rawOff);
    }
  }, 60000);
});
