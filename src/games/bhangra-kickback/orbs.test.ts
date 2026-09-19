/**
 * orbs.test.ts — The Bhangra Kickback's green orb / red band.
 *
 * The orb is a picture of the engine's decisions, so every claim is checked
 * against the REAL activity engine driven through a full round on every
 * behaviour profile: one burst per credited rep, red only on the engine's
 * compensation signal, a frozen target, patient-scaled placement.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { OrbController, wireOrbs, toScreenX, type OrbRender } from '@/lib/joint-focus/orbs';
import { createBhangraOrbRules, bhangraOrbScale } from '@/config/games/bhangra-kickback.orbs';
import {
  cleanPerformerFrame, halfRangePose, sidewaysLiftPose, staticPose, scriptedTorsoLeanPerformer,
  scriptedOppositeLegPerformer, scriptedSlowKickerPerformer, scriptedRealisticSpecialMomentPerformer,
  scriptedSmallCompensationPerformer, makeActivityHarness, fixtureCalibrationData, BAISAKHI_BEAT_START_MS,
  TEST_HIP_X, TEST_HIP_Y, TEST_THIGH_LEN,
} from './test-helpers';
import type { RawGameData, CalibrationData } from './types';

const PROFILES: { name: string; make: () => (t: number) => RawLandmark[] | null }[] = [
  { name: 'perfect', make: () => (t) => cleanPerformerFrame(t) },
  { name: 'half-range', make: () => (t) => (t < BAISAKHI_BEAT_START_MS ? halfRangePose() : staticPose()) },
  { name: 'sideways-lift', make: () => (t) => (t < BAISAKHI_BEAT_START_MS ? sidewaysLiftPose(Math.abs(Math.sin(t / 90))) : staticPose()) },
  { name: 'torso-lean', make: () => scriptedTorsoLeanPerformer() },
  { name: 'does-nothing', make: () => () => staticPose() },
  { name: 'opposite-leg-every-time', make: () => scriptedOppositeLegPerformer() },
  { name: 'slow-kicker', make: () => scriptedSlowKickerPerformer() },
  { name: 'realistic-special-moment', make: () => scriptedRealisticSpecialMomentPerformer(800) },
  { name: 'natural-small-compensation', make: () => scriptedSmallCompensationPerformer() },
  { name: 'perfect + heavy jitter', make: () => { const r = seededRandom(5); return (t) => applyJitter(cleanPerformerFrame(t), 'heavy', r); } },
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
  const orbs = new OrbController({ rules: createBhangraOrbRules(cal), scale: bhangraOrbScale(cal) });
  wireOrbs(bus, orbs);
  let currentCue: string | null = null;
  bus.on('cue', (p) => { currentCue = p.cueId; });
  const signalEdges: { kind: string; active: boolean }[] = [];
  const active = new Set<string>();
  bus.on('compensation', (p) => {
    signalEdges.push(p);
    if (p.active) active.add(p.kind); else active.delete(p.kind);
  });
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
    signalFrames.push(active.size > 0);
  }
  const raw = h.onComplete.mock.calls[0][0] as RawGameData;
  return {
    raw, orbs, frames, cueIds, signalEdges,
    signalRises: signalEdges.filter((e) => e.active).length,
    redLitFrames, signalFrames,
  };
}

describe('Bhangra orbs — burst count equals the engine clean-rep count, on every profile', () => {
  for (const p of PROFILES) {
    it(`${p.name}: bursts === clean reps credited (log, tally and score agree)`, () => {
      const r = playRound(p.make());
      const cleanInLog = r.raw.repLog.filter((e) => e.result === 'clean').length;
      expect(r.orbs.stats.bursts).toBe(cleanInLog);
      expect(r.orbs.stats.bursts).toBe(r.raw.cleanKicksCompleted + r.raw.baisakhiBeatKicksCompleted);
      // and never a burst for a rep the engine faulted
      expect(r.orbs.stats.misses).toBe(r.raw.repLog.filter((e) => e.result === 'fault').length);
    });
  }
});

describe('Bhangra orbs — red fires exactly with the engine compensation signal, never independently', () => {
  for (const p of PROFILES) {
    it(`${p.name}: red activations === engine signal rises; red lit only when a signal has fired`, () => {
      const r = playRound(p.make());
      expect(r.orbs.stats.redActivations).toBe(r.signalRises);
      // red lit => the signal is on now or was on within the 350 ms hold (17 frames of 20 ms)
      r.redLitFrames.forEach((lit, i) => {
        if (!lit) return;
        const from = Math.max(0, i - 18);
        expect(r.signalFrames.slice(from, i + 1).some(Boolean)).toBe(true);
      });
    });
  }

  it('a perfect round never lights red; a torso-lean round does', () => {
    expect(playRound((t) => cleanPerformerFrame(t)).orbs.stats.redActivations).toBe(0);
    const lean = playRound(scriptedTorsoLeanPerformer());
    expect(lean.orbs.stats.redActivations).toBeGreaterThan(0);
    expect(lean.signalEdges.some((e) => e.kind === 'lean' && e.active)).toBe(true);
    expect(lean.redLitFrames.some(Boolean)).toBe(true);
  });

  it('the wrong leg moving instead lights red (kind wrong-leg) — and only then', () => {
    const r = playRound(scriptedOppositeLegPerformer());
    expect(r.signalEdges.some((e) => e.kind === 'wrong-leg' && e.active)).toBe(true);
    expect(r.orbs.stats.redActivations).toBe(r.signalRises);
  });
});

describe('Bhangra orbs — the target is placed once per rep and never moves', () => {
  for (const name of ['perfect', 'perfect + heavy jitter', 'torso-lean']) {
    it(`${name}: every target orb keeps the same position for the whole rep`, () => {
      const p = PROFILES.find((x) => x.name === name)!;
      const r = playRound(p.make());
      // The orb never moves within a rep: its position may only change in the few frames
      // right after a NEW cue (the cues now come faster than the previous rep's orb finishes
      // fading, so the old one is still drawn for a moment as the new one is placed).
      let lastPos: string | null = null;
      let prevCue: string | null = null;
      let cueChangedAt = 0;
      let cuesSeen = 0;
      r.frames.forEach((f, i) => {
        const cue = r.cueIds[i];
        if (cue !== prevCue) { prevCue = cue; cueChangedAt = i; cuesSeen++; }
        const g = f.greens.find((o) => o.kind === 'target');
        if (!g) return;
        const pos = `${g.x}|${g.y}|${g.radius}`;
        if (lastPos !== null && pos !== lastPos) expect(i - cueChangedAt).toBeLessThan(15);
        lastPos = pos;
      });
      expect(cuesSeen).toBeGreaterThan(3);
      expect(r.orbs.stats.placements).toBeLessThanOrEqual(r.orbs.stats.cues); // once per rep, never per frame
      // one green group on screen at a time
      for (const f of r.frames) expect(f.greens.length).toBeLessThanOrEqual(1);
    });
  }
});

describe('Bhangra orbs — placement scales with the patient, same behaviour', () => {
  function place(thigh: number) {
    const cal = fixtureCalibrationData({
      thighLen: thigh, leftKneeRestOffsetY: thigh, rightKneeRestOffsetY: thigh, markRadius: thigh * 0.5,
    });
    const orbs = new OrbController({ rules: createBhangraOrbRules(cal), scale: bhangraOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    const pose = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0 }));
    pose[24] = { x: 0.5, y: 0.5, z: 0, visibility: 1 };
    pose[26] = { x: 0.5, y: 0.5 + thigh, z: 0, visibility: 1 };
    bus.emit('cue', { cueId: 'base-0', calledSide: 'RIGHT', windowMs: 2000 });
    orbs.ingest(100, { lm: pose, atMs: 100 }, 1);
    const g = orbs.render(100).greens[0];
    bus.emit('repScored', { cueId: 'base-0' });
    return { g, bursts: orbs.stats.bursts };
  }
  it('a body half the size gets half the reach offset and half the radius; both burst once', () => {
    const big = place(0.2), small = place(0.1);
    expect(big.g.radius).toBeCloseTo(small.g.radius * 2, 6);
    expect(0.5 - big.g.x).toBeCloseTo((0.5 - small.g.x) * 2, 6); // reach offset (x)
    expect(big.g.y - 0.5).toBeCloseTo((small.g.y - 0.5) * 2, 6); // drop to knee height (y)
    expect(big.bursts).toBe(1);
    expect(small.bursts).toBe(1);
  });
});

describe('Bhangra orbs — side, mirroring, visibility', () => {
  function withHips(visR: number, visL = 1) {
    const cal = fixtureCalibrationData();
    const orbs = new OrbController({ rules: createBhangraOrbRules(cal), scale: bhangraOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    const pose = (): { x: number; y: number; visibility: number }[] => {
      const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
      lm[23] = { x: 0.42, y: TEST_HIP_Y, visibility: visL };
      lm[24] = { x: 0.58, y: TEST_HIP_Y, visibility: visR };
      lm[25] = { x: 0.42, y: TEST_HIP_Y + TEST_THIGH_LEN, visibility: visL };
      lm[26] = { x: 0.58, y: TEST_HIP_Y + TEST_THIGH_LEN, visibility: visR };
      return lm;
    };
    return { orbs, bus, pose };
  }

  it('the orb hangs off the CALLED (patient-own) side and the label names that side', () => {
    for (const side of ['LEFT', 'RIGHT'] as const) {
      const { orbs, bus, pose } = withHips(1);
      bus.emit('cue', { cueId: 'c', calledSide: side, windowMs: 1 });
      orbs.ingest(100, { lm: pose(), atMs: 100 }, 1);
      const g = orbs.render(100).greens[0];
      const hipX = side === 'RIGHT' ? 0.58 : 0.42;
      // hangs behind the called hip (facingSign +1 -> back is -x in raw space)
      expect(g.x).toBeLessThan(hipX);
      expect(g.x).toBeGreaterThan(hipX - 0.2);
      expect(g.label.toLowerCase()).toContain(side.toLowerCase());
      // mirrored preview: the orb stays on the same side of the screen as its own hip
      const other = side === 'RIGHT' ? 0.42 : 0.58;
      const sameSide = Math.sign(toScreenX(g.x) - toScreenX(other)) === Math.sign(toScreenX(hipX) - toScreenX(other));
      expect(sameSide).toBe(true);
    }
  });

  it('the orb fades on low visibility and is not drawn once its anchor is > 500 ms stale', () => {
    const { orbs, bus, pose } = withHips(1);
    bus.emit('cue', { cueId: 'c', calledSide: 'RIGHT', windowMs: 1 });
    let t = 0;
    for (let i = 0; i < 5; i++) { t += 33; orbs.ingest(t, { lm: pose(), atMs: t }, 1); }
    expect(orbs.render(t).greens[0].alpha).toBeGreaterThan(0.9);
    const hidden = withHips(0).pose();
    let sawFade = false;
    for (let i = 0; i < 20; i++) {
      t += 33; orbs.ingest(t, { lm: hidden, atMs: t }, 1);
      const a = orbs.render(t).greens[0]?.alpha ?? 0;
      if (a > 0.05 && a < 0.9) sawFade = true;
    }
    expect(sawFade).toBe(true);
    expect(orbs.render(t).greens.length).toBe(0);
    // never guess: a hidden joint at cue time places nothing
    const fresh = withHips(0);
    fresh.bus.emit('cue', { cueId: 'd', calledSide: 'RIGHT', windowMs: 1 });
    fresh.orbs.ingest(50, { lm: fresh.pose(), atMs: 50 }, 1);
    expect(fresh.orbs.render(50).greens.length).toBe(0);
  });

  it('the green orb dims while the red band is lit', () => {
    const { orbs, bus, pose } = withHips(1);
    bus.emit('cue', { cueId: 'c', calledSide: 'RIGHT', windowMs: 1 });
    let t = 0;
    for (let i = 0; i < 8; i++) { t += 33; orbs.ingest(t, { lm: pose(), atMs: t }, 1); }
    const before = orbs.render(t).greens[0].alpha;
    bus.emit('compensation', { kind: 'lean', active: true });
    t += 33; orbs.ingest(t, { lm: pose(), atMs: t }, 1);
    const r = orbs.render(t);
    expect(r.greens[0].alpha).toBeLessThan(before * 0.5);
    expect(r.red?.lit).toBe(true);
    expect(r.red?.label).toMatch(/hips steady/i);
  });
});

describe('Bhangra orbs — do not change the game', () => {
  it('a round with the orb layer listening returns byte-identical RawGameData to one with no bus at all', () => {
    for (const p of PROFILES.slice(0, 6)) {
      clock = installFakeClock(0);
      const off = makeActivityHarness();
      off.engine.startGame(fixtureCalibrationData());
      const pose = p.make();
      for (let t = 0; t <= 35000 && off.onComplete.mock.calls.length === 0; t += 20) { clock.advance(20); off.feed(pose(t)); }
      const rawOff = off.onComplete.mock.calls[0][0] as RawGameData;
      clock.restore();
      const rawOn = playRound(p.make()).raw;
      expect(rawOn).toEqual(rawOff);
    }
    void TEST_HIP_X;
  });
});
