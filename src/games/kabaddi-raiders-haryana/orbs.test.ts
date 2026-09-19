/**
 * orbs.test.ts — The Kabaddi Raiders' green tuck orb, return orb and red shoulder zone.
 *
 * The orb is a picture of the engine's decisions, so every claim is checked
 * against the REAL activity engine driven through a full round on every
 * behaviour profile: one burst per credited rep, red only on the engine's
 * shoulder-lift signal, a frozen target, patient-scaled placement.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, seededRandom, createDropoutSchedule } from '@/lib/testing/noise';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { OrbController, wireOrbs, type OrbRender } from '@/lib/joint-focus/orbs';
import { createKabaddiOrbRules, kabaddiOrbScale } from '@/config/games/kabaddi-raiders-haryana.orbs';
import {
  cleanPerformerFrame, staticSupinePose, scriptedHalfRangePerformer, scriptedSlowPerformer,
  scriptedCrunchOnlyPerformer, scriptedHipCurlOnlyPerformer, scriptedTuckWithNaturalHeadLiftPerformer,
  scriptedTuckWithShoulderRockPerformer, kneesHeldUpBouncingFrame, momentumSwingFrame,
  makeActivityHarness, fixtureCalibrationData, calibrationDataFor, supinePose, restSupinePose,
} from './test-helpers';
import type { RawGameData, CalibrationData } from './types';

const PROFILES: { name: string; make: () => (t: number) => RawLandmark[] | null }[] = [
  { name: 'perfect', make: () => (t) => cleanPerformerFrame(t) },
  { name: 'half-range', make: () => scriptedHalfRangePerformer() },
  { name: 'slow tucks', make: () => scriptedSlowPerformer() },
  { name: 'tuck + natural head lift', make: () => scriptedTuckWithNaturalHeadLiftPerformer() },
  { name: 'crunch only', make: () => scriptedCrunchOnlyPerformer() },
  { name: 'hip curl only', make: () => scriptedHipCurlOnlyPerformer() },
  { name: 'tuck + shoulder rock', make: () => scriptedTuckWithShoulderRockPerformer() },
  { name: 'knees held up, bouncing', make: () => kneesHeldUpBouncingFrame },
  { name: 'swinging with momentum', make: () => momentumSwingFrame },
  { name: 'does nothing', make: () => () => staticSupinePose() },
  { name: 'perfect + heavy jitter', make: () => { const r = seededRandom(5); return (t) => applyJitter(cleanPerformerFrame(t), 'heavy', r); } },
  {
    name: 'perfect + dropouts',
    make: () => {
      const drop = createDropoutSchedule([{ startMs: 4000, durationMs: 700 }, { startMs: 12000, durationMs: 900 }, { startMs: 22000, durationMs: 500 }]);
      return (t) => drop(t, cleanPerformerFrame(t));
    },
  },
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
  const orbs = new OrbController({ rules: createKabaddiOrbRules(cal), scale: kabaddiOrbScale(cal) });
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

describe('Kabaddi orbs - burst count equals the engine clean-rep count, on every profile', () => {
  for (const p of PROFILES) {
    it(`${p.name}: bursts === clean reps credited (log, tally and score agree)`, () => {
      const r = playRound(p.make());
      const cleanInLog = r.raw.repLog.filter((e) => e.result === 'clean').length;
      expect(r.orbs.stats.bursts).toBe(cleanInLog);
      expect(r.orbs.stats.bursts).toBe(r.raw.cleanTucksCompleted + r.raw.finalRaidTucksCompleted);
    });
  }
});

describe('Kabaddi orbs - red fires exactly with the engine shoulder-lift signal, never independently', () => {
  for (const p of PROFILES) {
    it(`${p.name}: red activations === signal rises; red lit only when the signal has fired`, () => {
      const r = playRound(p.make());
      expect(r.orbs.stats.redActivations).toBe(r.signalRises);
      r.signalEdges.forEach((e) => expect(e.kind).toBe('shoulder-lift'));
      r.redLitFrames.forEach((lit, i) => {
        if (!lit) return;
        const from = Math.max(0, i - 18); // 350 ms hold = 17.5 frames of 20 ms
        expect(r.signalFrames.slice(from, i + 1).some(Boolean)).toBe(true);
      });
    });
  }

  it('a perfect round never lights red; a shoulder-rock round does', () => {
    expect(playRound((t) => cleanPerformerFrame(t)).orbs.stats.redActivations).toBe(0);
    const rock = playRound(scriptedTuckWithShoulderRockPerformer());
    expect(rock.orbs.stats.redActivations).toBeGreaterThan(0);
    expect(rock.redLitFrames.some(Boolean)).toBe(true);
    expect(rock.frames.some((f) => f.red?.lit && /shoulders down/i.test(f.red.label))).toBe(true);
    // ...and the engine faulted those reps for the same reason
    expect(rock.raw.repLog.some((e) => e.result === 'fault' && e.faultReason === 'shoulder-momentum')).toBe(true);
  });
});

describe('Kabaddi orbs - the target is placed once per rep and never moves', () => {
  for (const name of ['perfect', 'perfect + heavy jitter', 'tuck + shoulder rock', 'perfect + dropouts']) {
    it(`${name}: every tuck orb keeps the same position for the whole rep`, () => {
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
      for (const positions of Array.from(byCue.values())) expect(positions.size).toBe(1);
      // one green group on screen at a time (tuck orb, or return orb while lowering - never both)
      for (const f of r.frames) expect(f.greens.length).toBeLessThanOrEqual(1);
    });
  }
});

describe('Kabaddi orbs - the return orb and stage order', () => {
  it('a clean rep runs tuck then lower; the return orb sits at the resting knee', () => {
    const cal = fixtureCalibrationData();
    const r = playRound((t) => cleanPerformerFrame(t), cal);
    const perCue = new Map<string, string[]>();
    for (const s of r.orbs.stats.stages) {
      const [cue, stage] = s.split(':');
      (perCue.get(cue) ?? perCue.set(cue, []).get(cue)!).push(stage);
    }
    expect(perCue.size).toBeGreaterThan(5);
    // (the controller logs the initial stage at the cue and again at placement; collapse repeats)
    for (const stages of Array.from(perCue.values())) expect(stages.filter((x, i, arr) => x !== arr[i - 1])).toEqual(['tuck', 'lower']);
    const ret = r.frames.flatMap((f) => f.greens).filter((g) => g.kind === 'return');
    expect(ret.length).toBeGreaterThan(0);
    expect(ret[0].x).toBeCloseTo(cal.kneeMid.x, 2);
    expect(ret[0].y).toBeCloseTo(cal.kneeMid.y, 2);
    // the green tuck orb is the higher point
    const tuck = r.frames.flatMap((f) => f.greens).find((g) => g.kind === 'target')!;
    expect(tuck.y).toBeLessThan(cal.kneeMid.y);
  });

  it('a rep that never reaches the marker never shows the return orb; every cue starts at tuck', () => {
    const r = playRound(scriptedHalfRangePerformer());
    expect(r.frames.some((f) => f.greens.some((g) => g.kind === 'return'))).toBe(false);
    expect(r.orbs.stats.stages.every((s) => s.endsWith(':tuck'))).toBe(true);
    expect(r.orbs.stats.bursts).toBe(0);
  });

  it("a stale rep's stage never touches the live one; a new cue resets to tuck", () => {
    const cal = fixtureCalibrationData();
    const orbs = new OrbController({ rules: createKabaddiOrbRules(cal), scale: kabaddiOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    bus.emit('cue', { cueId: 'base-0', windowMs: 1000 });
    bus.emit('cue', { cueId: 'base-1', windowMs: 1000 });
    bus.emit('repStage', { cueId: 'base-0', stage: 'lower' });
    orbs.ingest(100, { lm: restSupinePose(), atMs: 100 }, 1);
    expect(orbs.stats.stages.some((s) => s.endsWith(':lower'))).toBe(false);
    expect(orbs.stats.stages.every((s) => s.endsWith(':tuck'))).toBe(true);
  });
});

describe('Kabaddi orbs - placement scales with the patient, same behaviour', () => {
  function place(thigh: number, torso: number) {
    const rest = supinePose({ thighLen: thigh, torsoLen: torso });
    const cal = calibrationDataFor(rest);
    const orbs = new OrbController({ rules: createKabaddiOrbRules(cal), scale: kabaddiOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    bus.emit('cue', { cueId: 'base-0', windowMs: 2000 });
    orbs.ingest(100, { lm: rest, atMs: 100 }, 1);
    const f = orbs.render(100);
    bus.emit('repScored', { cueId: 'base-0' });
    return { g: f.greens[0], hip: rest[23], bursts: orbs.stats.bursts };
  }
  it('a body half the size gets half the reach offset and half the radius; both burst once', () => {
    const big = place(0.2, 0.3), small = place(0.1, 0.15);
    expect(big.g.radius).toBeCloseTo(small.g.radius * 2, 6);
    expect(big.g.x - big.hip.x).toBeCloseTo((small.g.x - small.hip.x) * 2, 4);
    expect(big.hip.y - big.g.y).toBeCloseTo((small.hip.y - small.g.y) * 2, 4);
    expect(big.bursts).toBe(1);
    expect(small.bursts).toBe(1);
  });
});

describe('Kabaddi orbs - visibility, never guessing, dimming', () => {
  function setup() {
    const cal = fixtureCalibrationData();
    const orbs = new OrbController({ rules: createKabaddiOrbRules(cal), scale: kabaddiOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    return { orbs, bus, cal };
  }
  const hidden = () => restSupinePose(0);

  it('the orb fades on low visibility and is not drawn once its anchor is > 500 ms stale', () => {
    const { orbs, bus } = setup();
    bus.emit('cue', { cueId: 'c', windowMs: 1 });
    let t = 0;
    for (let i = 0; i < 5; i++) { t += 33; orbs.ingest(t, { lm: restSupinePose(), atMs: t }, 1); }
    expect(orbs.render(t).greens[0].alpha).toBeGreaterThan(0.9);
    let sawFade = false;
    for (let i = 0; i < 20; i++) {
      t += 33; orbs.ingest(t, { lm: hidden(), atMs: t }, 1);
      const a = orbs.render(t).greens[0]?.alpha ?? 0;
      if (a > 0.05 && a < 0.9) sawFade = true;
    }
    expect(sawFade).toBe(true);
    expect(orbs.render(t).greens.length).toBe(0);
  });

  it('a hidden hip at cue time places nothing (no guess), then places once the hip is seen', () => {
    const { orbs, bus } = setup();
    bus.emit('cue', { cueId: 'd', windowMs: 1 });
    orbs.ingest(50, { lm: hidden(), atMs: 50 }, 1);
    expect(orbs.render(50).greens.length).toBe(0);
    expect(orbs.stats.placements).toBe(0);
    orbs.ingest(83, { lm: restSupinePose(), atMs: 83 }, 1);
    expect(orbs.stats.placements).toBe(1);
  });

  it('the green orb dims while the red zone is lit', () => {
    const { orbs, bus } = setup();
    bus.emit('cue', { cueId: 'c', windowMs: 1 });
    let t = 0;
    for (let i = 0; i < 8; i++) { t += 33; orbs.ingest(t, { lm: restSupinePose(), atMs: t }, 1); }
    const before = orbs.render(t).greens[0].alpha;
    bus.emit('compensation', { kind: 'shoulder-lift', active: true });
    t += 33; orbs.ingest(t, { lm: restSupinePose(), atMs: t }, 1);
    const r = orbs.render(t);
    expect(r.greens[0].alpha).toBeLessThan(before * 0.5);
    expect(r.red?.lit).toBe(true);
    expect(r.red?.label).toMatch(/shoulders down/i);
  });

  it('the red zone sits over the head and shoulders, not the knees', () => {
    const { orbs, bus, cal } = setup();
    bus.emit('cue', { cueId: 'c', windowMs: 1 });
    orbs.ingest(33, { lm: restSupinePose(), atMs: 33 }, 1);
    bus.emit('compensation', { kind: 'shoulder-lift', active: true });
    orbs.ingest(66, { lm: restSupinePose(), atMs: 66 }, 1);
    const red = orbs.render(66).red!;
    expect(Math.abs(red.x - cal.shoulderMid.x)).toBeLessThan(cal.torsoLen * 0.5);
    expect(red.x).toBeLessThan(cal.hipMid.x);
  });
});

describe('Kabaddi orbs - do not change the game', () => {
  it('a round with the orb layer listening returns byte-identical RawGameData to one with no bus at all', () => {
    for (const p of PROFILES) {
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
  });
});
