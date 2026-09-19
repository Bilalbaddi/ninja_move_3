/**
 * orbs.test.ts — The Bihu Boat Race's two-stage green orbs + red chest zone.
 *
 * The orbs are a picture of the engine's decisions, so every claim is checked
 * against the REAL activity engine driven through a full round on the game's
 * behaviour profiles: one burst per credited stroke (base and final stretch),
 * a frozen target per stage, reach -> pull in order, patient-scaled placement.
 *
 * NOTE (red zone): the Bihu engine has no chest-lift decision of its own — it
 * reads only the elbow angle, by design (see activity.test.ts "CHEST LIFT
 * ONLY"). The orb layer must not invent one, so on the engine's real signals
 * red never lights; the red-zone rendering itself is tested by putting the
 * engine's would-be `compensation` event on the bus.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('./audio', () => ({
  sfxTargetAppear: vi.fn(), sfxStrokeScored: vi.fn(), sfxRhythmBreak: vi.fn(),
  sfxReedCollected: vi.fn(), sfxFinalStretchStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { applyJitter, createDropoutSchedule, seededRandom } from '@/lib/testing/noise';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import type { RawLandmark } from '@/lib/testing/pose-landmarks';
import { GameEventBus } from '@/lib/fun/event-bus';
import { ParticlePool } from '@/lib/fun/particles';
import { OrbController, wireOrbs, toScreenX, type OrbRender, type OrbSoundKey } from '@/lib/joint-focus/orbs';
import { createOrbRuntime } from '@/lib/joint-focus/orb-runtime';
import { createBihuOrbRules, bihuOrbScale } from '@/config/games/bihu-boat-race.orbs';
import {
  cleanPerformerFrame, staticPronePose, pronePose, scriptedPartialReachPerformer, scriptedOffRhythmPerformer,
  scriptedChestLiftOnlyPerformer, scriptedOneArmOnlyPerformer, scriptedNinetyPercentReachPerformer,
  scriptedSlowPerformer, scriptedFinalStretchOnlyPerformer, scriptedStrokeWithNaturalChestLiftPerformer,
  scriptedReachOnlyPerformer, scriptedPullOnlyPerformer, makeActivityHarness, fixtureCalibrationData,
  TEST_SHOULDER, TEST_ELBOW_OFFSET, TEST_FOREARM_LEN,
} from './test-helpers';
import type { RawGameData, CalibrationData } from './types';

function stopsAt15s(t: number): RawLandmark[] {
  return t < 15000 ? cleanPerformerFrame(t) : staticPronePose();
}

const PROFILES: { name: string; make: () => (t: number) => RawLandmark[] | null }[] = [
  { name: 'perfect', make: () => (t) => cleanPerformerFrame(t) },
  { name: 'short reach', make: () => scriptedPartialReachPerformer(0.6) },
  { name: '90% reach', make: () => scriptedNinetyPercentReachPerformer() },
  { name: 'off-rhythm', make: () => scriptedOffRhythmPerformer() },
  { name: 'chest lift only', make: () => scriptedChestLiftOnlyPerformer() },
  { name: 'one arm only', make: () => scriptedOneArmOnlyPerformer() },
  { name: 'does nothing', make: () => () => staticPronePose() },
  { name: 'stops at 15s', make: () => stopsAt15s },
  { name: 'slow performer', make: () => scriptedSlowPerformer() },
  { name: 'final-stretch only', make: () => scriptedFinalStretchOnlyPerformer() },
  { name: 'stroke + natural chest lift', make: () => scriptedStrokeWithNaturalChestLiftPerformer() },
  { name: 'reach only (abandoned)', make: () => scriptedReachOnlyPerformer() },
  { name: 'pull only', make: () => scriptedPullOnlyPerformer() },
  { name: 'perfect + heavy jitter', make: () => { const r = seededRandom(5); return (t) => applyJitter(cleanPerformerFrame(t), 'heavy', r); } },
  { name: 'perfect + 800 ms dropout', make: () => { const g = createDropoutSchedule([{ startMs: 5000, durationMs: 800 }]); return (t) => g(t, cleanPerformerFrame(t)); } },
];

interface RoundResult {
  raw: RawGameData;
  orbs: OrbController;
  frames: OrbRender[];
  times: number[];
  cueIds: (string | null)[];
  cueStartAt: Map<string, number>;
  stageOfCue: (string | null)[];
  sounds: OrbSoundKey[];
  signalEdges: { kind: string; active: boolean }[];
}

let clock: FakeClock;
afterEach(() => { clock?.restore(); vi.restoreAllMocks(); });

function playRound(poseAt: (t: number) => RawLandmark[] | null, cal: CalibrationData = fixtureCalibrationData()): RoundResult {
  clock = installFakeClock(0);
  const bus = new GameEventBus();
  const sounds: OrbSoundKey[] = [];
  const orbs = new OrbController({
    rules: createBihuOrbRules(cal), scale: bihuOrbScale(cal), onSound: (k) => sounds.push(k),
  });
  wireOrbs(bus, orbs);
  let currentCue: string | null = null;
  let stage: string | null = null;
  const cueStartAt = new Map<string, number>();
  bus.on('cue', (p) => { currentCue = p.cueId; stage = 'reach'; cueStartAt.set(p.cueId, clock.now()); });
  bus.on('repStage', (p) => { if (p.cueId === currentCue) stage = p.stage; });
  const signalEdges: { kind: string; active: boolean }[] = [];
  bus.on('compensation', (p) => signalEdges.push(p));
  const h = makeActivityHarness(bus);
  const frames: OrbRender[] = [];
  const times: number[] = [];
  const cueIds: (string | null)[] = [];
  const stageOfCue: (string | null)[] = [];
  h.engine.startGame(cal);
  for (let t = 0; t <= 35000; t += 20) {
    if (h.onComplete.mock.calls.length > 0) break;
    clock.advance(20);
    const pose = poseAt(t);
    h.feed(pose);
    const now = clock.now();
    orbs.ingest(now, pose ? { lm: pose, atMs: now } : null, 1);
    frames.push(orbs.render(now));
    times.push(now);
    cueIds.push(currentCue);
    stageOfCue.push(stage);
  }
  const raw = h.onComplete.mock.calls[0][0] as RawGameData;
  return { raw, orbs, frames, times, cueIds, cueStartAt, stageOfCue, sounds, signalEdges };
}

describe('Bihu orbs — burst count equals the engine clean-stroke count (base and final stretch), on every profile', () => {
  for (const p of PROFILES) {
    it(`${p.name}: bursts === clean strokes credited (log, tally and score agree)`, () => {
      const r = playRound(p.make());
      const cleanInLog = r.raw.repLog.filter((e) => e.result === 'clean').length;
      expect(r.orbs.stats.bursts).toBe(cleanInLog);
      expect(r.orbs.stats.bursts).toBe(r.raw.cleanStrokesCompleted + r.raw.finalStretchStrokesCompleted);
      // never a burst for a stroke the engine faulted
      expect(r.orbs.stats.misses).toBe(r.raw.repLog.filter((e) => e.result === 'fault').length);
    });
  }

  it('a perfect round bursts on both base and final-stretch strokes', () => {
    const r = playRound((t) => cleanPerformerFrame(t));
    expect(r.raw.cleanStrokesCompleted).toBe(15);
    expect(r.raw.finalStretchStrokesCompleted).toBe(6);
    expect(r.orbs.stats.bursts).toBe(21);
  });
});

describe('Bihu orbs — red comes only from the engine chest-lift signal (which the engine does not make)', () => {
  for (const p of PROFILES) {
    it(`${p.name}: red activations === engine compensation rises`, () => {
      const r = playRound(p.make());
      expect(r.orbs.stats.redActivations).toBe(r.signalEdges.filter((e) => e.active).length);
    });
  }

  it('a perfect round never lights red; a chest-lifting round has no engine decision to picture, so it stays dark and scores 0', () => {
    expect(playRound((t) => cleanPerformerFrame(t)).orbs.stats.redActivations).toBe(0);
    const lift = playRound(scriptedChestLiftOnlyPerformer());
    expect(lift.raw.cleanStrokesCompleted).toBe(0);
    expect(lift.orbs.stats.redActivations).toBe(0); // no invented detector: red mirrors the engine, which is silent here
  });

  it('when the engine does emit a chest-lift compensation, the zone lights above the chest with encouraging words', () => {
    const cal = fixtureCalibrationData();
    const bus = new GameEventBus();
    const sounds: OrbSoundKey[] = [];
    const orbs = new OrbController({ rules: createBihuOrbRules(cal), scale: bihuOrbScale(cal), onSound: (k) => sounds.push(k) });
    wireOrbs(bus, orbs);
    bus.emit('cue', { cueId: 'base-0', windowMs: 2000 });
    const pose = pronePose();
    let t = 0;
    for (let i = 0; i < 6; i++) { t += 33; orbs.ingest(t, { lm: pose, atMs: t }, 1); }
    expect(orbs.render(t).red).toBeNull(); // nothing lit until the engine says so
    bus.emit('compensation', { kind: 'chest-lift', active: true });
    t += 33; orbs.ingest(t, { lm: pose, atMs: t }, 1);
    const r = orbs.render(t);
    expect(r.red?.lit).toBe(true);
    expect(r.red!.label).toBe('Keep your chest down');
    expect(r.red!.label).not.toMatch(/fail|wrong|bad/i);
    expect(r.red!.y).toBeLessThan(TEST_SHOULDER.y);          // above the chest
    expect(r.red!.x).toBeLessThan(TEST_SHOULDER.x);          // behind the shoulder (rest elbow is behind, forward is +x)
    expect(r.greens.length).toBe(1);                          // the green orb stays
    expect(sounds).toContain('red');
    expect(sounds.filter((k) => k === 'red').length).toBe(1);
  });
});

describe('Bihu orbs — the target is placed once per stage per stroke and never moves', () => {
  for (const name of ['perfect', 'perfect + heavy jitter', 'perfect + 800 ms dropout', 'slow performer']) {
    it(`${name}: every orb keeps the same position within a stage; one green group at a time`, () => {
      const p = PROFILES.find((x) => x.name === name)!;
      const r = playRound(p.make());
      const byKey = new Map<string, Set<string>>();
      r.frames.forEach((f, i) => {
        const cue = r.cueIds[i];
        if (!cue) return;
        if (r.times[i] - r.cueStartAt.get(cue)! < 200) return; // the previous stroke's orbs may still be fading out
        for (const g of f.greens) {
          const key = `${cue}|${g.kind}|${g.id}`;
          (byKey.get(key) ?? byKey.set(key, new Set()).get(key)!).add(`${g.x}|${g.y}|${g.radius}`);
        }
      });
      expect(byKey.size).toBeGreaterThan(10);
      for (const positions of Array.from(byKey.values())) expect(positions.size).toBe(1);
      // once per stage: at most 2 placements (reach, pull) per cue
      expect(r.orbs.stats.placements).toBeLessThanOrEqual(r.orbs.stats.cues * 2);
      // one green group on screen at a time: never a reach orb and a pull orb together
      for (const f of r.frames) {
        const kinds = new Set(f.greens.map((g) => g.kind));
        expect(kinds.size).toBeLessThanOrEqual(1);
        expect(f.greens.length).toBeLessThanOrEqual(2);
      }
    });
  }
});

describe('Bihu orbs — stages run reach -> pull in order and reset after an abandoned stroke', () => {
  it('a perfect round: every cue plans reach then pull, in that order', () => {
    const r = playRound((t) => cleanPerformerFrame(t));
    const byCue = new Map<string, string[]>();
    for (const s of r.orbs.stats.stages) {
      const [cue, stage] = [s.slice(0, s.lastIndexOf(':')), s.slice(s.lastIndexOf(':') + 1)];
      const list = byCue.get(cue) ?? byCue.set(cue, []).get(cue)!;
      if (list[list.length - 1] !== stage) list.push(stage); // the log notes the cue and then the placement
    }
    expect(byCue.size).toBe(21);
    for (const stages of Array.from(byCue.values())) expect(stages.slice(0, 2)).toEqual(['reach', 'pull']);
  });

  it('reach shows one orb, pull shows two orbs below/behind it (at the hips)', () => {
    const r = playRound((t) => cleanPerformerFrame(t));
    const reach = r.frames.find((f) => f.greens.some((g) => g.kind === 'reach'))!;
    const pull = r.frames.find((f) => f.greens.some((g) => g.kind === 'pull'))!;
    expect(reach.greens.length).toBe(1);
    expect(pull.greens.length).toBe(2);
    expect(reach.greens[0].x).toBeGreaterThan(TEST_SHOULDER.x);
    for (const g of pull.greens) expect(g.x).toBeLessThan(TEST_SHOULDER.x);
  });

  it('reach-only (stroke abandoned at the pull): the next stroke starts at reach with no leftover pull orbs', () => {
    const r = playRound(scriptedReachOnlyPerformer());
    expect(r.raw.cleanStrokesCompleted).toBe(0);
    expect(r.orbs.stats.bursts).toBe(r.raw.repLog.filter((e) => e.result === 'clean').length); // only what the engine credits
    let checked = 0;
    r.frames.forEach((f, i) => {
      const cue = r.cueIds[i];
      if (!cue) return;
      const sinceCue = r.times[i] - r.cueStartAt.get(cue)!;
      if (r.stageOfCue[i] !== 'pull' && sinceCue > 200) {
        checked++;
        expect(f.greens.some((g) => g.kind === 'pull')).toBe(false);
      }
    });
    expect(checked).toBeGreaterThan(50);
    // every cue restarts at reach
    const firstStage = new Map<string, string>();
    for (const s of r.orbs.stats.stages) {
      const cue = s.slice(0, s.lastIndexOf(':'));
      if (!firstStage.has(cue)) firstStage.set(cue, s.slice(s.lastIndexOf(':') + 1));
    }
    for (const v of Array.from(firstStage.values())) expect(v).toBe('reach');
  });

  it('pull-only performer never reaches: the orb stays at reach, never advances to pull', () => {
    const r = playRound(scriptedPullOnlyPerformer());
    expect(r.orbs.stats.stages.some((s) => s.endsWith(':pull'))).toBe(false);
  });
});

describe('Bihu orbs — sounds: each state has its own tone; mute silences them', () => {
  it('fire in order reach, pull (burst is the engine\'s own chime, so it is not doubled)', () => {
    const r = playRound((t) => cleanPerformerFrame(t));
    expect(r.sounds.slice(0, 4)).toEqual(['reach', 'pull', 'reach', 'pull']);
    expect(r.sounds).not.toContain('burst');
    expect(r.sounds.filter((k) => k === 'reach').length).toBe(21);
    expect(r.sounds.filter((k) => k === 'pull').length).toBe(21);
  });

  it('the rules flag every state that is not already covered by an engine sound', () => {
    const rules = createBihuOrbRules(fixtureCalibrationData());
    expect(rules.sounds).toEqual({ reach: true, pull: true, burst: false, red: true });
  });

  it('through the runtime: tones play unmuted, and nothing plays while muted', () => {
    for (const muted of [false, true]) {
      const bus = new GameEventBus();
      const played: OrbSoundKey[] = [];
      const cal = fixtureCalibrationData();
      const rt = createOrbRuntime({
        bus, rules: createBihuOrbRules(cal), scale: bihuOrbScale(cal),
        reducedMotion: () => false, isMuted: () => muted, particles: new ParticlePool(16),
        playTone: (k) => played.push(k),
      });
      const ctx = createFakeCanvasContext();
      bus.emit('cue', { cueId: 'base-0', windowMs: 2000 });
      rt.frame(ctx, 100, 100, 100, { lm: pronePose(), atMs: 100 });
      bus.emit('repStage', { cueId: 'base-0', stage: 'pull' });
      rt.frame(ctx, 100, 100, 133, { lm: pronePose(), atMs: 133 });
      bus.emit('compensation', { kind: 'chest-lift', active: true });
      rt.frame(ctx, 100, 100, 166, { lm: pronePose(), atMs: 166 });
      expect(played).toEqual(muted ? [] : ['reach', 'pull', 'red']);
      rt.dispose();
    }
  });
});

describe('Bihu orbs — placement scales with the patient, same behaviour', () => {
  function place(k: number) {
    const cal = fixtureCalibrationData();
    const orbs = new OrbController({ rules: createBihuOrbRules(cal), scale: bihuOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    const pose = pronePose({
      elbowOffset: { x: TEST_ELBOW_OFFSET.x * k, y: TEST_ELBOW_OFFSET.y * k }, forearmLen: TEST_FOREARM_LEN * k,
    });
    bus.emit('cue', { cueId: 'base-0', windowMs: 2000 });
    orbs.ingest(100, { lm: pose, atMs: 100 }, 1);
    const reach = orbs.render(100).greens[0];
    bus.emit('repStage', { cueId: 'base-0', stage: 'pull' });
    orbs.ingest(140, { lm: pose, atMs: 140 }, 1);
    const pull = orbs.render(400).greens;
    bus.emit('repScored', { cueId: 'base-0' });
    return { reach, pull, bursts: orbs.stats.bursts };
  }
  it('a smaller patient gets proportionally smaller offsets and radius; both burst once', () => {
    const big = place(1), small = place(0.8);
    expect(big.reach.radius).toBeCloseTo(small.reach.radius / 0.8, 6);
    expect(big.reach.x - TEST_SHOULDER.x).toBeCloseTo((small.reach.x - TEST_SHOULDER.x) / 0.8, 6);
    expect(big.pull.length).toBe(2);
    expect(TEST_SHOULDER.x - big.pull[1].x).toBeCloseTo((TEST_SHOULDER.x - small.pull[1].x) / 0.8, 6);
    expect(big.bursts).toBe(1);
    expect(small.bursts).toBe(1);
  });
});

describe('Bihu orbs — side, mirroring, visibility', () => {
  function mirror(lm: RawLandmark[]): RawLandmark[] { return lm.map((p) => ({ ...p, x: 1 - p.x })); }
  function make() {
    const cal = fixtureCalibrationData();
    const orbs = new OrbController({ rules: createBihuOrbRules(cal), scale: bihuOrbScale(cal) });
    const bus = new GameEventBus();
    wireOrbs(bus, orbs);
    return { orbs, bus };
  }

  it('the reach orb sits ahead of the hands whichever way the patient faces (and stays on the same screen side in the mirrored preview)', () => {
    for (const flip of [false, true]) {
      const { orbs, bus } = make();
      const pose = flip ? mirror(pronePose()) : pronePose();
      bus.emit('cue', { cueId: 'c', windowMs: 1 });
      orbs.ingest(100, { lm: pose, atMs: 100 }, 1);
      const g = orbs.render(100).greens[0];
      const shoulderX = pose[11].x, wristX = pose[15].x;
      expect(Math.sign(g.x - shoulderX)).toBe(Math.sign(wristX - shoulderX)); // same side of the shoulder as the resting hands' direction
      expect(Math.sign(toScreenX(g.x) - toScreenX(shoulderX))).toBe(Math.sign(toScreenX(wristX) - toScreenX(shoulderX)));
      expect(g.label.toLowerCase()).toContain('reach');
    }
  });

  it('pull orbs sit on the hip side (behind the shoulder), mirrored correctly', () => {
    for (const flip of [false, true]) {
      const { orbs, bus } = make();
      const pose = flip ? mirror(pronePose()) : pronePose();
      bus.emit('cue', { cueId: 'c', windowMs: 1 });
      orbs.ingest(100, { lm: pose, atMs: 100 }, 1);
      bus.emit('repStage', { cueId: 'c', stage: 'pull' });
      orbs.ingest(140, { lm: pose, atMs: 140 }, 1);
      const pulls = orbs.render(400).greens;
      expect(pulls.length).toBe(2);
      const elbowSide = Math.sign(pose[13].x - pose[11].x); // resting elbow is tucked toward the hips
      for (const g of pulls) expect(Math.sign(g.x - pose[11].x)).toBe(elbowSide);
    }
  });

  it('fades on low visibility, is not drawn once its anchor is > 500 ms stale, and a hidden joint places nothing', () => {
    const { orbs, bus } = make();
    bus.emit('cue', { cueId: 'c', windowMs: 1 });
    let t = 0;
    for (let i = 0; i < 5; i++) { t += 33; orbs.ingest(t, { lm: pronePose(), atMs: t }, 1); }
    expect(orbs.render(t).greens[0].alpha).toBeGreaterThan(0.9);
    const hidden = pronePose({ visibility: 0 });
    let sawFade = false;
    for (let i = 0; i < 20; i++) {
      t += 33; orbs.ingest(t, { lm: hidden, atMs: t }, 1);
      const a = orbs.render(t).greens[0]?.alpha ?? 0;
      if (a > 0.05 && a < 0.9) sawFade = true;
    }
    expect(sawFade).toBe(true);
    expect(orbs.render(t).greens.length).toBe(0);
    // stale: no new samples at all for > 500 ms
    const s = make();
    s.bus.emit('cue', { cueId: 'c', windowMs: 1 });
    s.orbs.ingest(100, { lm: pronePose(), atMs: 100 }, 1);
    expect(s.orbs.render(200).greens.length).toBe(1);
    expect(s.orbs.render(700).greens.length).toBe(0);
    // never guess: hidden anchor at cue time places nothing
    const f = make();
    f.bus.emit('cue', { cueId: 'd', windowMs: 1 });
    f.orbs.ingest(50, { lm: pronePose({ visibility: 0 }), atMs: 50 }, 1);
    expect(f.orbs.render(50).greens.length).toBe(0);
    expect(f.orbs.stats.placements).toBe(0);
  });
});

describe('Bihu orbs — do not change the game', () => {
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
