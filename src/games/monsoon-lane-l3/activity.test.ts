import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/monsoon-lane/monsoon-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  sfxAppear: vi.fn(),
  sfxDrum: vi.fn(),
  sfxStep: vi.fn(),
  sfxDry: vi.fn(),
  sfxSplash: vi.fn(),
  sfxLamp: vi.fn(),
  sfxFinale: vi.fn(),
  sfxWave: vi.fn(),
  sfxPassed: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  startLane: vi.fn(),
  stopLane: vi.fn(),
  setRainLevel: vi.fn(),
  setFlood: vi.fn(),
  setTide: vi.fn(),
}));

import { TIDE_RAIN, createActivityEngine } from './activity';
import { setRainLevel, setTide, sfxPassed, sfxWave, speak } from './audio';
import type { RawGameData } from './types';
import { computeMonsoonLaneL3Score } from './scoring';
import { driveMonsoon, type MonsoonDriveOptions } from '@/lib/monsoon-lane/monsoon-test-driver';
import { createMarchPerformer, type MarchPerformerOptions } from '@/lib/monsoon-lane/monsoon-march-body';
import { bodyFrame, type Performer } from '@/lib/monsoon-lane/monsoon-test-body';
import {
  MARCH_LEVEL2_SCRIPT, MARCH_LEVEL3_SCRIPT, MARCH_LINES, MARCH_SCORE_CEILING, WAVE_POINTS,
} from '@/lib/monsoon-lane/monsoon-march-round';
import { WAVE, WaveHold, type WaveEvent } from '@/lib/monsoon-lane/monsoon-march-wave';
import { marchTakeaway } from '@/lib/monsoon-lane/monsoon-march-report';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { getGameConfig } from '@/config/games';
import { seededRandom } from '@/lib/testing/noise';

/** A steady adult's step-test knee: well over the halfway line. */
const HIGH_KNEE = 0.7;

/** The performer seen through a real camera: every landmark jitters (Gaussian, `sigma` of frame height). */
function jittery(p: Performer, sigma: number, seed: number): Performer {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return { frame(i) { const f = p.frame(i); return f && f.map(l => ({ ...l, x: l.x + g() * sigma * (1280 / 720), y: l.y + g() * sigma })); } };
}

function drive(p: Performer, opts: MonsoonDriveOptions = {}) {
  const res = driveMonsoon<RawGameData>(cb => createActivityEngine(cb), p, opts);
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-10).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

function run(opts: MarchPerformerOptions = {}, d: MonsoonDriveOptions = {}) {
  return drive(createMarchPerformer({ kneeFrac: HIGH_KNEE, ...opts }), d);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

describe('Monsoon Lane · Level 3 script', () => {
  const s = MARCH_LEVEL3_SCRIPT;

  it('keeps Level 2’s water line, pace and two minutes; adds four waves, two on each leg, each a three-second hold', () => {
    expect(s.level).toBe(3);
    expect(s.levelName).toBe('High Tide');
    expect(s.lineFrac).toBe(MARCH_LEVEL2_SCRIPT.lineFrac);
    expect(s.lineFrac).toBe(0.5);
    expect(s.marchMs).toBe(120000);
    expect(s.stretchMs).toBe(MARCH_LEVEL2_SCRIPT.stretchMs);
    expect(s.holdMs).toBe(3000);
    expect(s.waves).toHaveLength(4);
    expect(s.waves?.filter(w => w.foot === 'left')).toHaveLength(2);
    expect(s.waves?.filter(w => w.foot === 'right')).toHaveLength(2);
    expect(s.waveLines).toHaveLength(4);
    // Every wave has time to pass inside the two minutes, and the next never comes before it can have passed.
    const calls = s.waves ?? [];
    for (let i = 0; i < calls.length; i++) {
      expect(calls[i].atSec * 1000 + WAVE.GIVE_UP_MS).toBeLessThan(s.marchMs);
      if (i > 0) expect(calls[i].atSec - calls[i - 1].atSec).toBeGreaterThanOrEqual(20);
    }
  });

  it('shares the 120 of Levels 1 and 2 between the stretches and the waves', () => {
    const stretches = s.marchMs / s.stretchMs;
    const perWave = WAVE_POINTS.held + WAVE_POINTS.steady;
    expect(stretches * ((s.kneePoints ?? 0) + (s.steadyPoints ?? 0)) + (s.waves?.length ?? 0) * perWave).toBe(MARCH_SCORE_CEILING);
  });

  it('tells the High Tide story, and no line promises speed', () => {
    expect(s.introCaption.line).toBe('A scooter passes and sends a wave.');
    const lines = [s.introLine, s.startLine, s.endingLineAll, s.endingLineSome, ...s.storyLines.map(l => l.text), ...(s.waveLines ?? [])];
    for (const l of lines) expect(l).not.toMatch(/\b(fast|faster|quick|quickly|hurry|race)\b/i);
    for (const l of s.waveLines ?? []) expect(l).toContain('{knee}');
    for (const l of s.storyLines) expect(l.atSec).toBeLessThan(120);
  });
});

describe('Monsoon Lane · Level 3 engine (march on the spot, four waves)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('two minutes of high-knee marching with every wave held: four holds, twelve dry stretches, a clean run worth 120, labelled Level 3', () => {
    const { raw, cal, stages } = run();
    expect(cal).not.toBeNull();
    expect(stages.map(st => st.split(':')[0]).filter((st, i, a) => st !== a[i - 1])).toEqual(['intro', 'ready', 'march', 'ending']);
    expect(raw.gameId).toBe('monsoon-lane-l3');
    expect(raw.level).toBe(3);
    expect(raw.linePct).toBe(50);
    expect(raw.marchSec).toBe(120);
    expect(raw.steps).toBeGreaterThan(150);
    expect(raw.stepsCleared).toBe(raw.steps);
    expect(raw.splashes).toBe(0);
    expect(raw.stretchesFiled).toBe(12);
    expect(raw.dryStretches).toBe(12);
    expect(raw.restedStretches).toBe(0);
    expect(raw.holdAskedSec).toBe(3);
    expect(raw.wavesPlanned).toBe(4);
    expect(raw.wavesFiled).toBe(4);
    expect(raw.holdsOk).toBe(4);
    expect(raw.holdsOkStandLeft).toBe(2);
    expect(raw.holdsOkStandRight).toBe(2);
    expect(raw.wavesStandLeft).toBe(2);
    expect(raw.wavesStandRight).toBe(2);
    expect(raw.holdSecStandLeft).toBe(3);
    expect(raw.holdSecStandRight).toBe(3);
    expect(raw.settleSecStandLeft).toBeLessThanOrEqual(WAVE_POINTS.steadyBySec);
    expect(raw.settleSecStandRight).toBeLessThanOrEqual(WAVE_POINTS.steadyBySec);
    expect(raw.footDowns).toBe(0);
    expect(raw.waveLog?.map(w => w.foot)).toEqual(['left', 'right', 'left', 'right']);
    expect(raw.waveLog?.map(w => w.standLeg)).toEqual(['right', 'left', 'right', 'left']);
    expect(raw.waveLog?.every(w => w.held && !w.footDown && w.points === 6)).toBe(true);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.dryMeter).toBe(100);
    // The held knees are left out of the rhythm: the march itself stays even.
    expect(raw.rhythmCvPct).toBeLessThan(10);
    expect(finiteEverywhere(raw)).toBe(true);
  });

  it('a scooter and its wave for each of the four waves, the wave passing for each hold, and the tide sounds on, then back', () => {
    const { huds } = run();
    expect(sfxWave).toHaveBeenCalledTimes(4);
    expect(sfxPassed).toHaveBeenCalledTimes(4);
    expect(Math.max(...huds.map(h => h.waveKey))).toBe(4);
    expect(setTide).toHaveBeenCalledWith(true);
    expect(setRainLevel).toHaveBeenCalledWith(TIDE_RAIN);
    expect(vi.mocked(setTide).mock.calls.at(-1)).toEqual([false]);
    expect(vi.mocked(setRainLevel).mock.calls.at(-1)).toEqual([0.45]);
  });

  it('each wave names its knee on the card and in words, then says the wave has passed', () => {
    const { huds } = run();
    const said = vi.mocked(speak).mock.calls.map(([text]) => text);
    expect(said).toContain(MARCH_LEVEL3_SCRIPT.introLine);
    expect(said).toContain(MARCH_LEVEL3_SCRIPT.startLine);
    (MARCH_LEVEL3_SCRIPT.waves ?? []).forEach((w, i) => {
      expect(said).toContain((MARCH_LEVEL3_SCRIPT.waveLines ?? [])[i].replace('{knee}', w.foot));
    });
    expect(said.filter(t => t === MARCH_LINES.wavePassed)).toHaveLength(4);
    for (const l of MARCH_LEVEL3_SCRIPT.storyLines) expect(said).toContain(l.text);
    expect(said).toContain(MARCH_LEVEL3_SCRIPT.endingLineAll);
    // The call is on the card with its knee: left for the first wave, right for the second.
    const first = huds.find(h => h.waveKey === 1 && h.cue === 'lift');
    const second = huds.find(h => h.waveKey === 2 && h.cue === 'lift');
    expect(first?.leadFoot).toBe('left');
    expect(second?.leadFoot).toBe('right');
    expect(huds.some(h => h.cue === 'waitHold')).toBe(true);
    expect(huds.some(h => h.cue === 'wavePassed')).toBe(true);
  });

  it('a foot put down before the wave has passed is one splash, counted for that wave, and the hold time is what was held', () => {
    const { raw } = run({ waveHoldMs: [3600, 2000] });
    expect(raw.footDowns).toBe(1);
    expect(raw.splashes).toBe(1);
    expect(raw.splashLog[0].type).toBe('footDown');
    expect(raw.splashLog[0].foot).toBe('right');
    expect(raw.holdsOk).toBe(3);
    expect(raw.holdsOkStandLeft).toBe(1);
    const w2 = raw.waveLog?.[1];
    expect(w2?.held).toBe(false);
    expect(w2?.footDown).toBe(true);
    expect(w2?.heldSec).toBeGreaterThanOrEqual(WAVE.COMMIT_MS / 1000);
    expect(w2?.heldSec).toBeLessThan(3);
    expect(w2?.points).toBe(0);
    expect(w2?.settleSec).toBeUndefined();
    expect(raw.cleanRun).toBe(0);
    expect(raw.dryStretches).toBe(11);
    expect(raw.dryMeter).toBe(98);
    expect(raw.baseScore).toBe(114);
    expect(speak).toHaveBeenCalledWith(MARCH_LINES.waveFootDown('right'), 'high');
  });

  it('a wave that goes by with no knee held up is a splash too, so not lifting never pays', () => {
    const { raw } = run({ skipWaves: [3] });
    expect(raw.footDowns).toBe(1);
    expect(raw.splashes).toBe(1);
    expect(raw.waveLog?.[2]).toMatchObject({ held: false, heldSec: 0, footDown: false, points: 0 });
    expect(raw.holdsOk).toBe(3);
    expect(raw.cleanRun).toBe(0);
    expect(speak).toHaveBeenCalledWith(MARCH_LINES.waveMissed, 'high');
  });

  it('a knee under the water line between waves is still a splash, as at Level 2', () => {
    const { raw } = run({ lowSteps: [5, 6], lowFrac: 0.3 });
    expect(raw.lowKnee).toBe(2);
    expect(raw.holdsOk).toBe(4);
    expect(raw.splashes).toBe(2);
    expect(raw.cleanRun).toBe(0);
  });

  it('resting is never a splash, feet wandering off the spot are one, and a lurch is a stumble', () => {
    const rest = run({ rest: [30, 40] }).raw;
    expect(rest.splashes).toBe(0);
    expect(rest.restedStretches).toBeGreaterThanOrEqual(1);
    const wander = run({ wander: { ll: 0.45, from: 30, to: 36 } }).raw;
    expect(wander.offSpot).toBe(1);
    const lurch = run({ lurchAt: [60] }).raw;
    expect(lurch.stumbles).toBe(1);
    expect(lurch.offSpot).toBe(0);
  });

  it('a camera gap and a pause freeze the two minutes and keep every wave', () => {
    const gap = run({ gap: { at: 35, ms: 3000 } }).raw;
    expect(gap.marchSec).toBe(120);
    expect(gap.splashes).toBe(0);
    expect(gap.holdsOk).toBe(4);
    expect(gap.heldMs).toBeGreaterThan(2500);

    let paused = false;
    let resumed = false;
    let pausedAt = 0;
    const { raw } = run({}, {
      hook: ({ hud, t, engine }) => {
        if (!paused && hud.stage === 'march' && hud.crossing === 4) {
          paused = true;
          pausedAt = t;
          engine.pause();
        } else if (paused && !resumed && t - pausedAt > 5000) {
          resumed = true;
          engine.resume();
        }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(raw.marchSec).toBe(120);
    expect(raw.stretchesFiled).toBe(12);
    expect(raw.wavesFiled).toBe(4);
    expect(raw.holdsOk).toBe(4);
    expect(raw.pauseCount).toBe(1);
    expect(raw.splashes).toBe(0);
  });

  it('camera jitter at 15 and 30 frames a second: no false splash, every hold seen', () => {
    for (const [seed, frameMs] of [[7, 66], [8, 33], [9, 66]] as const) {
      const res = drive(jittery(createMarchPerformer({ kneeFrac: HIGH_KNEE }), 0.004, seed), { frameMs });
      expect(res.raw.splashes, `seed ${seed} at ${frameMs} ms`).toBe(0);
      expect(res.raw.holdsOk, `seed ${seed}`).toBe(4);
      expect(res.raw.cleanRun).toBe(1);
    }
  });

  it('scores through the shared spine, and the report reads its wave rows as Level 3', () => {
    const { raw } = run({ waveHoldMs: [3600, 2000] });
    const s = computeMonsoonLaneL3Score(raw, 40);
    expect(s.displayScore).toBeGreaterThan(0);
    const rec = raw as unknown as Record<string, unknown>;
    const rows = measuredRowsFor('monsoon-lane-l3', rec);
    expect(rows.find(r => r.label === 'Water line')?.value).toBe('Halfway from kneecap to hip, the clinic step-test height');
    expect(rows.find(r => r.label === 'Waves held through, knee up')?.value).toBe('3 of 4');
    expect(rows.find(r => r.label === 'Held through · standing on the left leg, then the right')?.value).toBe('1 of 2, then 2 of 2');
    expect(rows.find(r => r.label === 'Foot down before the wave passed')?.value).toBe('1');
    expect(rows.find(r => r.label === 'Time on one leg · standing on the left, then the right')?.value).toMatch(/^\d\.\d s of 3 s, then 3\.0 s of 3 s$/);
    expect(rows.find(r => r.label === 'Settling after the hold · standing on the left, then the right')?.value).toMatch(/^\d\.\d s, then \d\.\d s$/);
    const take = marchTakeaway(3, rec);
    expect(take.headline).toBe(`${raw.stepsCleared} of ${raw.steps} steps over the water line`);
    expect(take.tip).toBe('When a wave comes, keep your knee up until it has passed.');
    const c = getGameConfig('monsoon-lane-l3');
    expect(c && scoreCardInputsFor(c, rec, 40)?.score).not.toBeNull();
  });

  it('Levels 1 and 2 show no wave rows', () => {
    const { raw } = run();
    const rec = raw as unknown as Record<string, unknown>;
    expect(measuredRowsFor('monsoon-lane-l2', rec).some(r => /wave/i.test(r.label))).toBe(false);
    expect(measuredRowsFor('monsoon-lane-l1', rec).some(r => /wave/i.test(r.label))).toBe(false);
  });
});

describe('Monsoon Lane · Level 3 hold (WaveHold)', () => {
  const LL = 0.25;
  const base = { LL, aspect: 720 / 1280, relBase: 0, holdMs: 3000 };

  /** The left foot up `upMs` from `t0` (ankle half a leg up), then down; frames every 33 ms to `endMs`. */
  function play(hold: WaveHold, t0: number, upMs: number, endMs: number, from = 0): WaveEvent[] {
    const out: WaveEvent[] = [];
    for (let t = from; t <= endMs; t += 33) {
      const up = t >= t0 && t < t0 + upMs;
      out.push(...hold.step(t, bodyFrame({ liftL: up ? 0.35 : 0 })));
    }
    return out;
  }

  it('an ordinary marching step of the knee named is no hold and no foot down', () => {
    const h = new WaveHold('left', 0, base);
    const ev = play(h, 500, 450, 2000);
    expect(ev).toEqual([]);
    expect(h.phase).toBe('wait');
    expect(h.footDown).toBe(false);
  });

  it('down after a committed hold but before three seconds is a foot down; three seconds is held, then the hips settle', () => {
    const early = new WaveHold('left', 0, base);
    const e1 = play(early, 200, 2000, 3000);
    expect(e1.map(e => e.kind)).toEqual(['commit', 'footDown']);
    expect(early.longestMs).toBeGreaterThanOrEqual(1900);

    const full = new WaveHold('left', 0, base);
    const e2 = play(full, 200, 3600, 6000);
    expect(e2.map(e => e.kind)).toEqual(['commit', 'held', 'over']);
    expect(full.held).toBe(true);
    expect(full.settleSec).not.toBeNull();
    expect(full.settleSec as number).toBeLessThanOrEqual(0.5);
  });

  it('the other foot held up never counts for the knee named', () => {
    const h = new WaveHold('right', 0, base);
    expect(play(h, 200, 3600, 5000)).toEqual([]);
    expect(h.held).toBe(false);
  });

  it('with no knee lifted, the wave goes by after its time', () => {
    const h = new WaveHold('left', 0, base);
    const ev: WaveEvent[] = [];
    for (let t = 0; t <= WAVE.GIVE_UP_MS + 100; t += 33) ev.push(...h.step(t, bodyFrame()));
    expect(ev.map(e => e.kind)).toEqual(['over']);
    expect(h.held).toBe(false);
  });

  it('a hold cut by a camera gap is never judged as a foot down from the frames after it', () => {
    const h = new WaveHold('left', 0, base);
    play(h, 200, 5000, 1500);
    h.cancel(1500);
    // Seen again with the foot still up, then down 1.5 s later: not seen to start, so not a foot down.
    const ev = play(h, 0, 3000, 4500, 1500);
    expect(ev.filter(e => e.kind === 'footDown')).toEqual([]);
    expect(h.footDown).toBe(false);
  });
});
