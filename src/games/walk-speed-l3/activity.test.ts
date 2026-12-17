import { describe, expect, it } from 'vitest';
import { existsSync } from 'fs';
import path from 'path';
import { createActivityEngine, fastestIndex, type WalkPlayer } from './activity';
import { computeWalkL3Score } from './scoring';
import type { RawGameData } from './types';
import { createWalkCalibrationEngine, type WalkCalibration, type WalkFrameCallback, type Station } from '@/lib/walk-speed/walk-calibration';
import { DEMO_STATURE_CM, createWalkPerformer, type WalkPerformerOptions } from '@/lib/walk-speed/walk-test-body';
import {
  FAIL_LINE, FAST_RUN_MPS, LEVEL2_SCRIPT, LEVEL3_SCRIPT, paceOf, type WalkHudState, type WalkStage,
} from '@/lib/walk-speed/walk-round';
import type { Lm } from '@/lib/walk-speed/walk-geometry';
import {
  fastSpeedBand, gaitReserve, preConditioned2D, reserveBand, scoreWalkL3, walkL3AgeFactor, type Band,
} from '@/lib/walk-speed/walk-scoring';
import { walkL3MeasuredRows, walkL3Takeaway, NOT_MEASURED } from '@/lib/walk-speed/walk-report';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { measuredRowsFor, practiceVerdictFor } from '@/lib/isotropy/five-report-model';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { getGamePalette } from '@/config/games/palette';
import { aartiFires, aartiLampFlames, ghatGeo, umbrellaTop, UMBRELLAS } from '@/lib/walk-speed/ghat-paint';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { seededRandom } from '@/lib/testing/noise';

const ID = 'walk-speed-l3';
const root = path.resolve(__dirname, '../../..');

type Source = (cue: { mode: 'calib' | 'play'; station: Station | null; stage: WalkStage | null; now: number }) => Lm[] | null;

interface DriveResult {
  raw: RawGameData | null;
  cal: WalkCalibration | null;
  stages: WalkStage[];
  messages: string[];
  hud: WalkHudState | null;
  /** The pace the HUD showed at the start of each walk. */
  walkPaces: string[];
}

function drive(source: Source, opts: { fps?: number; maxMs?: number; player?: WalkPlayer; onTick?: (t: number, hud: WalkHudState | null) => void } = {}): DriveResult {
  const fps = opts.fps ?? 30;
  let t = 1000;
  const now = () => t;
  const ctx = createFakeCanvasContext();
  let loop: WalkFrameCallback | null = null;
  let hud: WalkHudState | null = null;
  let station: Station | null = 1;
  const res: DriveResult = { raw: null, cal: null, stages: [], messages: [], hud: null, walkPaces: [] };

  const act = createActivityEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onHUDUpdate: h => {
      if (h.stage === 'walking' && res.stages[res.stages.length - 1] !== 'walking') res.walkPaces.push(h.pace);
      hud = h;
      res.hud = h;
      if (res.stages[res.stages.length - 1] !== h.stage) res.stages.push(h.stage);
      if (res.messages[res.messages.length - 1] !== h.message) res.messages.push(h.message);
    },
    onComplete: r => { res.raw = r; },
  }, { now }, opts.player ?? { age: 45, gender: 'male' });

  const calib = createWalkCalibrationEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onChecklistUpdate: () => {},
    onProgressUpdate: () => {},
    onMessageUpdate: () => {},
    onStationChange: s => { station = s; },
    onPostPlanted: () => {},
    onTimeout: () => {},
    onComplete: c => { res.cal = c; station = null; act.startGame(c); },
  }, { now, statureCm: () => DEMO_STATURE_CM });
  calib.start();

  const maxMs = opts.maxMs ?? 300000;
  const dt = 1000 / fps;
  while (t < maxMs && !res.raw) {
    t += dt;
    opts.onTick?.(t, hud);
    const lm = source({ mode: res.cal ? 'play' : 'calib', station, stage: hud ? (hud as WalkHudState).stage : null, now: t });
    const cb = loop as WalkFrameCallback | null;
    cb?.(lm, ctx, 1280, 720);
  }
  return res;
}

function performer(opts: WalkPerformerOptions = {}): Source {
  const p = createWalkPerformer(opts);
  return cue => p.frame(cue);
}

function jittery(src: Source, sigma: number, seed: number): Source {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return cue => {
    const f = src(cue);
    return f && f.map(l => ({ ...l, x: l.x + (g() * sigma) / (16 / 9), y: l.y + g() * sigma }));
  };
}

// ───────────────────────────────────────────────────────────────────────────

describe('Walk Speed · Level 3 · the scoring tables (Build Spec A2, B1 L3)', () => {
  it('bands fast gait speed on the Isotropy target edges (Code X p.101), read to two decimals', () => {
    expect(fastSpeedBand(2.0)).toBe(5);
    expect(fastSpeedBand(1.995)).toBe(5); // shown as 2.00
    expect(fastSpeedBand(1.99)).toBe(4);
    expect(fastSpeedBand(1.6)).toBe(4);
    expect(fastSpeedBand(1.59)).toBe(3);
    expect(fastSpeedBand(1.2)).toBe(3);
    expect(fastSpeedBand(1.19)).toBe(2);
    expect(fastSpeedBand(0.8)).toBe(2);
    expect(fastSpeedBand(0.79)).toBe(1);
  });

  it('bands the gait speed reserve: ≥0.60 / 0.45–0.59 / 0.30–0.44 / 0.15–0.29 / <0.15', () => {
    expect(reserveBand(0.6)).toBe(5);
    expect(reserveBand(0.59)).toBe(4);
    expect(reserveBand(0.45)).toBe(4);
    expect(reserveBand(0.44)).toBe(3);
    expect(reserveBand(0.3)).toBe(3);
    expect(reserveBand(0.29)).toBe(2);
    expect(reserveBand(0.15)).toBe(2);
    expect(reserveBand(0.14)).toBe(1);
    expect(reserveBand(-0.2)).toBe(1);
  });

  it('reads the reserve from the speeds as shown, with no floating-point slip', () => {
    expect(gaitReserve(1.85, 1.3)).toBe(0.55);
    expect(gaitReserve(1.75, 1.3)).toBe(0.45);
    expect(reserveBand(gaitReserve(1.75, 1.3))).toBe(4);
    expect(gaitReserve(1.2, 1.3)).toBe(-0.1);
  });

  it('uses the Timing table of the Isotropy Age Standard, the same for men and women', () => {
    expect([25, 45, 55, 65, 75].map(walkL3AgeFactor)).toEqual([1.0, 1.08, 1.11, 1.21, 1.47]);
  });

  it('the Build Spec example: fast 1.85, usual 1.30, a reserve of 0.55', () => {
    const sc = scoreWalkL3(1.85, 1.3, 30);
    expect(sc.reserveMps).toBe(0.55);
    expect(sc.speedBand).toBe(4);
    expect(sc.reserveBand).toBe(4);
    expect(sc.preConditioned).toBe(preConditioned2D(4 as Band, 4 as Band));
    expect(sc.preConditioned).toBe(80);
    expect(sc.conditioned).toBe(80);
    // 45: × 1.08 = 86.4 → 86. 75: × 1.47 = 117.6 → capped at 100.
    expect(scoreWalkL3(1.85, 1.3, 45).conditioned).toBe(86);
    expect(scoreWalkL3(1.85, 1.3, 75).conditioned).toBe(100);
    // Every completed walk earns at least 20.
    expect(scoreWalkL3(0.5, 0.6, 30).preConditioned).toBe(20);
  });

  it('takes the faster fast walk (the earlier on a tie)', () => {
    expect(fastestIndex([{ speedMps: 1.8 }, { speedMps: 1.9 }])).toBe(1);
    expect(fastestIndex([{ speedMps: 1.9 }, { speedMps: 1.9 }])).toBe(0);
    expect(fastestIndex([])).toBe(-1);
  });
});

describe('Walk Speed · Level 3 · the script', () => {
  it('one usual walk, then two fast walks; Level 2 stays usual-pace only', () => {
    expect(LEVEL3_SCRIPT.walks).toBe(3);
    expect(LEVEL3_SCRIPT.plan).toEqual(['usual', 'fast', 'fast']);
    expect([0, 1, 2].map(i => paceOf(LEVEL3_SCRIPT, i))).toEqual(['usual', 'fast', 'fast']);
    expect([0, 1].map(i => paceOf(LEVEL2_SCRIPT, i))).toEqual(['usual', 'usual']);
    expect(LEVEL3_SCRIPT.startBehindS).toBe(LEVEL2_SCRIPT.startBehindS);
  });

  it('every fast-walk line says no running; no line says race or run fast', () => {
    const fast = LEVEL3_SCRIPT.paceLines!.fast!;
    expect(fast.walk).toMatch(/No running/);
    expect(fast.ready).toMatch(/No running/);
    const all = JSON.stringify(LEVEL3_SCRIPT);
    expect(all).not.toMatch(/\b(race|hurry|run fast|sprint)\b/i);
    expect(FAIL_LINE.ran).toMatch(/no running/i);
  });
});

describe('Walk Speed · Level 3 · the three timed walks', () => {
  it('reads the usual walk, then two fast walks; the faster fast walk and the reserve are scored', () => {
    const res = drive(performer({ paces: [1.25, 1.75, 1.92] }));
    const raw = res.raw!;
    expect(raw).not.toBeNull();
    expect(res.walkPaces).toEqual(['usual', 'fast', 'fast']);
    expect(raw.walksRead).toBe(3);
    expect(raw.fastWalksRead).toBe(2);
    expect(raw.attempts).toBe(3);
    expect(raw.walks.map(w => w.pace)).toEqual(['usual', 'fast', 'fast']);
    expect(raw.usualSpeedMps!).toBeGreaterThan(1.15);
    expect(raw.usualSpeedMps!).toBeLessThan(1.35);
    expect(raw.walks[1].speedMps).toBeGreaterThan(1.62);
    expect(raw.walks[1].speedMps).toBeLessThan(1.88);
    expect(raw.walks[2].speedMps).toBeGreaterThan(1.78);
    expect(raw.walks[2].speedMps).toBeLessThan(2.06);
    expect(raw.bestFastWalk).toBe(2);
    expect(raw.fastSpeedMps).toBe(raw.walks[2].speedMps);
    expect(raw.reserveMps).toBe(gaitReserve(raw.fastSpeedMps!, raw.usualSpeedMps!));
    expect(raw.speedBand).toBe(fastSpeedBand(raw.fastSpeedMps!));
    expect(raw.reserveBand).toBe(reserveBand(raw.reserveMps!));
    expect(raw.ageFactor).toBe(1.08);
    expect(raw.baseScore).toBe(raw.preConditionedScore);
    expect(raw.walkCompleted).toBe(1);
    expect(raw.cameraCheckPassed).toBe(1);
    expect(raw.failReasons).toEqual([]);
    // The level's own lines: the fast walk asked for after the everyday one.
    expect(res.messages).toContain(LEVEL3_SCRIPT.nextWalkLines![0]);
    expect(res.messages).toContain(LEVEL3_SCRIPT.nextWalkLines![1]);
    expect(res.messages).toContain(LEVEL3_SCRIPT.paceLines!.fast!.walk);
    expect(res.hud!.completed).toBe(true);
    expect(res.hud!.results.map(r => r.pace)).toEqual(['usual', 'fast', 'fast']);
  });

  it('times a fast walk (2.2 m/s) right at 15 frames a second with a noisy camera', () => {
    const res = drive(jittery(performer({ paces: [1.3, 2.2, 2.15] }), 0.004, 23), { fps: 15, maxMs: 400000 });
    const raw = res.raw!;
    expect(raw.fastWalksRead).toBe(2);
    expect(raw.fastSpeedMps!).toBeGreaterThan(2.0);
    expect(raw.fastSpeedMps!).toBeLessThan(2.4);
    expect(raw.speedBand).toBe(5);
    expect(raw.reserveBand).toBe(5);
  });

  it('a fast walk at a running speed is not read: "no running", the try is walked again', () => {
    const res = drive(performer({ paces: [1.3, FAST_RUN_MPS + 0.6, 1.8, 1.85] }), { maxMs: 500000 });
    const raw = res.raw!;
    expect(raw.failReasons).toEqual(['ran']);
    expect(res.messages).toContain(FAIL_LINE.ran);
    expect(raw.fastWalksRead).toBe(2);
    expect(raw.attempts).toBe(4);
    expect(raw.walks.every(w => w.speedMps <= FAST_RUN_MPS)).toBe(true);
  });

  it('the usual walk alone is not a result: out of tries before a fast walk, nothing is scored, never 0', () => {
    const base = createWalkPerformer({ paces: [1.2] });
    let walks = 0;
    let last: WalkStage | null = null;
    const src: Source = cue => {
      if (cue.stage === 'walking' && last !== 'walking') walks++;
      last = cue.stage;
      if (cue.mode === 'play' && walks >= 2) return null;
      return base.frame(cue);
    };
    const res = drive(src, { maxMs: 900000 });
    const raw = res.raw!;
    expect(raw.walksRead).toBe(1);
    expect(raw.walks[0].pace).toBe('usual');
    expect(raw.fastWalksRead).toBe(0);
    expect(raw.walkCompleted).toBe(0);
    expect(raw.usualSpeedMps).toBeGreaterThan(1);
    expect(raw.fastSpeedMps).toBeUndefined();
    expect(raw.reserveMps).toBeUndefined();
    expect(raw.baseScore).toBe(0);
    expect(raw.attempts).toBe(LEVEL3_SCRIPT.maxAttempts);
    expect(res.hud!.completed).toBe(false);
    expect(res.hud!.message).toBe('The camera could not read a fast walk this time.');
    const inputs = scoreCardInputsFor(getGameConfig(ID)!, raw as unknown as Record<string, unknown>, 45);
    expect(inputs?.score).toBeNull();
    expect(inputs?.muscleAge).toBeNull();
  });

  it('one fast walk read, then walks that cannot be read: that fast walk is scored', () => {
    const base = createWalkPerformer({ paces: [1.2, 1.7] });
    let walks = 0;
    let last: WalkStage | null = null;
    const src: Source = cue => {
      if (cue.stage === 'walking' && last !== 'walking') walks++;
      last = cue.stage;
      if (cue.mode === 'play' && walks >= 3) return null;
      return base.frame(cue);
    };
    const res = drive(src, { maxMs: 900000 });
    const raw = res.raw!;
    expect(raw.fastWalksRead).toBe(1);
    expect(raw.walkCompleted).toBe(1);
    expect(raw.bestFastWalk).toBe(1);
    expect(raw.baseScore).toBeGreaterThan(0);
    expect(res.hud!.completed).toBe(true);
  });

  it('a walk not read is walked again at the same pace', () => {
    // The first fast walk is lost between the lines; the next walk is still a fast one.
    const base = createWalkPerformer({ paces: [1.2, 1.8, 1.85, 1.9] });
    let walks = 0;
    let last: WalkStage | null = null;
    let hid = false;
    const src: Source = cue => {
      if (cue.stage === 'walking' && last !== 'walking') walks++;
      last = cue.stage;
      const f = base.frame(cue);
      if (cue.mode === 'play' && walks === 2 && cue.stage === 'walking' && f && f[23].x < 0.5) { hid = true; return null; }
      return f;
    };
    const res = drive(src, { maxMs: 600000 });
    expect(hid).toBe(true);
    expect(res.raw!.failReasons).toEqual(['lost']);
    expect(res.walkPaces).toEqual(['usual', 'fast', 'fast', 'fast']);
    expect(res.raw!.fastWalksRead).toBe(2);
  });

  it('a pause in the middle of a fast walk cancels only that walk', () => {
    let paused = false;
    let resumed = false;
    const res = drive(performer({ paces: [1.2, 1.8, 1.9] }), {
      onTick: (_t, hud) => {
        const act = getPausableActivity();
        if (!paused && hud?.stage === 'walking' && hud.pace === 'fast' && hud.lamp1Lit && act) { act.pause(); paused = true; }
        else if (paused && !resumed && act) { act.resume(); resumed = true; }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(res.raw!.walksRead).toBe(3);
    expect(res.raw!.attempts).toBe(3);
    expect(res.raw!.walks.map(w => w.pace)).toEqual(['usual', 'fast', 'fast']);
  });
});

describe('Walk Speed · Level 3 · score card and report', () => {
  const raw = (over: Partial<RawGameData> = {}): RawGameData => ({
    gameId: 'walk-speed-l3', level: 3, practice: false, attempts: 3, walksRead: 3, fastWalksRead: 2, walkCompleted: 1,
    walks: [
      { pace: 'usual', timeSec: 3.08, speedMps: 1.3, stops: 0, line1Seen: 1, line2Seen: 1, trackedThrough: 1, feetInView: 1 },
      { pace: 'fast', timeSec: 2.29, speedMps: 1.75, stops: 0, line1Seen: 1, line2Seen: 1, trackedThrough: 1, feetInView: 1 },
      { pace: 'fast', timeSec: 2.16, speedMps: 1.85, stops: 0, line1Seen: 1, line2Seen: 1, trackedThrough: 1, feetInView: 1 },
    ],
    usualSpeedMps: 1.3, usualTimeSec: 3.08, bestFastWalk: 2, fastSpeedMps: 1.85, fastTimeSec: 2.16, reserveMps: 0.55, stops: 0,
    cameraCheckPassed: 1, speedBand: 4, reserveBand: 4, preConditionedScore: 80, ageFactor: 1.0, conditionedScore: 80,
    ageAtPlay: 34, cohort: '18–39', sex: 'W', heightRatio: 1, floorTilt: 0, failReasons: [],
    elapsedSec: 110, pauseCount: 0, pausedTotalMs: 0, baseScore: 80, bonusScore: 0, ...over,
  });

  it('the score card shows the conditioned score and a Muscle Age, from the same scorer', () => {
    const r = raw();
    const inputs = scoreCardInputsFor(getGameConfig(ID)!, r as unknown as Record<string, unknown>, 34)!;
    expect(inputs.parameter).toBe('Mobility');
    expect(inputs.score).toBe(computeWalkL3Score(r, 34).displayScore);
    expect(inputs.score).toBe(80);
    expect(inputs.muscleAge).not.toBeNull();
    expect(inputs.takeaway?.headline).toBe('1.85 m/s, as fast as is safe');
    // The Build Spec's own example, word for word.
    expect(inputs.takeaway?.tip).toBe('Fast 1.85 m/s, usual 1.30 m/s: a reserve of 0.55 m/s.');
    expect(inputs.takeaway?.stat?.value).toBe('+0.55');
  });

  it('lists all three walks, the bands, the factor, and the reserve', () => {
    const rows = measuredRowsFor(ID, raw() as unknown as Record<string, unknown>);
    const v = (label: string) => rows.find(x => x.label === label)?.value;
    expect(v('Fast walking speed')).toBe('1.85 m/s · the better of 2 fast walks');
    expect(v('Everyday walking speed')).toBe('1.30 m/s · the walk at your usual pace');
    expect(v('Gait speed reserve')).toMatch(/^\+0\.55 m\/s/);
    expect(v('Everyday walk')).toBe('3.08 s · 1.30 m/s · no stops');
    expect(v('Fast walk 1')).toBe('2.29 s · 1.75 m/s · no stops');
    expect(v('Fast walk 2')).toBe('2.16 s · 1.85 m/s · no stops · counts');
    expect(v('How much · fast speed band')).toBe('4 of 5 · 1.60–1.99 m/s');
    expect(v('How steady · reserve band')).toBe('4 of 5 · 0.45–0.59 m/s');
    expect(v('Age factor')).toMatch(/^× 1\.00 · 18–39 · Isotropy Age Standard/);
    expect(practiceVerdictFor(ID, raw() as unknown as Record<string, unknown>)).toBeNull();
  });

  it('a run with no fast walk says "Not measured", never 0, and what to change', () => {
    const rows = walkL3MeasuredRows({
      walkCompleted: 0, walksRead: 1, walks: [{ pace: 'usual', timeSec: 3.3, speedMps: 1.21, stops: 0 }],
      usualSpeedMps: 1.21, attempts: 6, ageAtPlay: 50, sex: 'M', failReasons: ['ran', 'lost'],
    });
    const v = (label: string) => rows.find(x => x.label === label)?.value;
    expect(v('Fast walking speed')).toBe(NOT_MEASURED);
    expect(v('Gait speed reserve')).toBe(NOT_MEASURED);
    expect(v('Everyday walking speed')).toBe('1.21 m/s · the walk at your usual pace');
    expect(v('Fast walk 1')).toBe('Not read this time');
    expect(v('How much · fast speed band')).toBe(NOT_MEASURED);
    expect(v('What to change')).toMatch(/Light the room from the front/);
  });

  it('a fast walk slower than the everyday one: a reserve below zero, said plainly', () => {
    const t = walkL3Takeaway({ fastSpeedMps: 1.2, usualSpeedMps: 1.3, reserveMps: -0.1 });
    expect(t.stat?.value).toBe('−0.10');
    expect(t.stat?.tone).toBe('watch');
    expect(t.tip).toBe('Fast 1.20 m/s, usual 1.30 m/s: the fast walk was 0.10 m/s slower.');
  });
});

describe('Walk Speed · Level 3 · wiring', () => {
  it('is a visible, scored mobility activity in the isotropy flow, after Level 2', () => {
    const c = getGameConfig(ID)!;
    expect(c.usesIsotropySetup).toBe(true);
    expect(c.category).toBe('mobility');
    expect(c.sortOrder).toBeGreaterThan(getGameConfig('walk-speed-l2')!.sortOrder);
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID)).toBe(true);
    expect(c.detailedInstructions?.title).toBe('Walk Speed · Level 3 — Before the Bells Ring');
  });

  it('builds a six-card deck with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID)!;
    expect(deck).toHaveLength(6);
    for (const card of deck) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has a black placeholder for the films that exists, and its own blue-hour palette', () => {
    const media = introMediaFor(ID);
    expect(media?.video).toBeUndefined();
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGamePalette(ID).accent).toBe('#FF9548');
  });

  it('paints the blue hour in order, top to bottom: the moon over the far bank, the garland under it', () => {
    for (const [w, h] of [[844, 390], [1440, 810], [667, 375], [932, 430]]) {
      const g = ghatGeo(w, h, { floorY: h * 0.86, bodyH: h * 0.48, post1X: w * 0.8, post2X: w * 0.2 }, 'conch');
      expect(g.mood).toBe('conch');
      expect(g.moonY + g.moonR).toBeLessThan(g.horizonY);
      expect(g.moonY - g.moonR).toBeGreaterThan(0);
      expect(g.horizonY).toBeLessThan(g.waterNearY);
      expect(g.waterNearY).toBeLessThan(g.pathBackY);
      expect(g.pathBackY).toBeLessThan(g.floorY);
      // Nine great lamps on the far steps, all on screen.
      expect(aartiFires(g).big).toHaveLength(9);
      // The garland hangs from the umbrellas, above the far skyline.
      for (const u of UMBRELLAS) {
        const top = umbrellaTop(g, w * u.at, u.scale);
        expect(top.rimY).toBeLessThan(g.horizonY);
        expect(top.apexY).toBeGreaterThan(0);
      }
      const near = aartiLampFlames(g);
      expect(near.flames.length).toBe(13);
      expect(near.flames.every(f => f.y < h && f.y > g.horizonY)).toBe(true);
    }
  });
});
