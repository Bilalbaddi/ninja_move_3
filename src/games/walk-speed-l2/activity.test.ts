import { describe, expect, it } from 'vitest';
import { existsSync } from 'fs';
import path from 'path';
import { bestWalkIndex, createActivityEngine, type WalkPlayer } from './activity';
import { computeWalkL2Score } from './scoring';
import type { RawGameData } from './types';
import { createWalkCalibrationEngine, type WalkCalibration, type WalkFrameCallback, type Station } from '@/lib/walk-speed/walk-calibration';
import { DEMO_STATURE_CM, createWalkPerformer, walkerLandmarks, xAt, type WalkPerformerOptions } from '@/lib/walk-speed/walk-test-body';
import { LEVEL2_SCRIPT, LINE_WRONG_END, type WalkHudState, type WalkStage } from '@/lib/walk-speed/walk-round';
import { TIMED_METRES, type Lm } from '@/lib/walk-speed/walk-geometry';
import {
  cohortOf, faultBand, preConditioned2D, scoreWalkL2, typicalUsualSpeed, usualSpeedBand, walkL2AgeFactor, type Band,
} from '@/lib/walk-speed/walk-scoring';
import { walkL2MeasuredRows, walkL2Takeaway, NOT_MEASURED } from '@/lib/walk-speed/walk-report';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { measuredRowsFor, practiceVerdictFor } from '@/lib/isotropy/five-report-model';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { getGamePalette } from '@/config/games/palette';
import { ghatGeo, aartiFires } from '@/lib/walk-speed/ghat-paint';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';
import { seededRandom } from '@/lib/testing/noise';

const ID = 'walk-speed-l2';
const root = path.resolve(__dirname, '../../..');

type Source = (cue: { mode: 'calib' | 'play'; station: Station | null; stage: WalkStage | null; now: number }) => Lm[] | null;

interface DriveResult {
  raw: RawGameData | null;
  cal: WalkCalibration | null;
  stages: WalkStage[];
  messages: string[];
  hud: WalkHudState | null;
}

function drive(source: Source, opts: { fps?: number; maxMs?: number; player?: WalkPlayer; onTick?: (t: number, hud: WalkHudState | null) => void } = {}): DriveResult {
  const fps = opts.fps ?? 30;
  let t = 1000;
  const now = () => t;
  const ctx = createFakeCanvasContext();
  let loop: WalkFrameCallback | null = null;
  let hud: WalkHudState | null = null;
  let station: Station | null = 1;
  const res: DriveResult = { raw: null, cal: null, stages: [], messages: [], hud: null };

  const act = createActivityEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onHUDUpdate: h => {
      hud = h;
      res.hud = h;
      if (res.stages[res.stages.length - 1] !== h.stage) res.stages.push(h.stage);
      if (res.messages[res.messages.length - 1] !== h.message) res.messages.push(h.message);
    },
    onComplete: r => { res.raw = r; },
  }, { now }, opts.player ?? { age: 72, gender: 'female' });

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

  const maxMs = opts.maxMs ?? 200000;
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

describe('Walk Speed · Level 2 · the scoring tables (Build Spec A2, A3, B1 L2)', () => {
  it('reproduces the 2D matrix of A2, cell for cell', () => {
    const A2: number[][] = [
      // y = 5 … 1 down, x = 5 … 1 across
      [100, 86, 72, 58, 44],
      [94, 80, 66, 52, 38],
      [88, 74, 60, 46, 32],
      [82, 68, 54, 40, 26],
      [76, 62, 48, 34, 20],
    ];
    for (let yi = 0; yi < 5; yi++) {
      for (let xi = 0; xi < 5; xi++) {
        expect(preConditioned2D((5 - xi) as Band, (5 - yi) as Band)).toBe(A2[yi][xi]);
      }
    }
  });

  it('bands usual gait speed on the published edges (Code X p.101), read to two decimals', () => {
    expect(usualSpeedBand(1.3)).toBe(5);
    expect(usualSpeedBand(1.295)).toBe(5); // shown as 1.30
    expect(usualSpeedBand(1.29)).toBe(4);
    expect(usualSpeedBand(1.15)).toBe(4);
    expect(usualSpeedBand(1.14)).toBe(3);
    expect(usualSpeedBand(1.0)).toBe(3);
    expect(usualSpeedBand(0.99)).toBe(2);
    expect(usualSpeedBand(0.8)).toBe(2);
    expect(usualSpeedBand(0.79)).toBe(1);
    expect(usualSpeedBand(0.2)).toBe(1);
  });

  it('bands stops as the standard fault count: 0 / 1 / 2 / 3 / 4 or more', () => {
    expect([0, 1, 2, 3, 4, 9].map(faultBand)).toEqual([5, 4, 3, 2, 1, 1]);
  });

  it('uses the published age factors by sex (Charter Table 3.3)', () => {
    expect(walkL2AgeFactor(30, 'M')).toBe(1);
    expect(walkL2AgeFactor(55, 'W')).toBe(1);
    expect(walkL2AgeFactor(64, 'M')).toBe(1);
    expect(walkL2AgeFactor(64, 'W')).toBe(1.18);
    expect(walkL2AgeFactor(70, 'M')).toBe(1.18);
    expect(walkL2AgeFactor(85, 'W')).toBe(1.42);
    // No sex given: the smaller row, so a guess never raises the score.
    expect(walkL2AgeFactor(75, null)).toBe(1.18);
    expect(cohortOf(69)).toBe('60–69');
    expect(cohortOf(70)).toBe('70+');
  });

  it('conditions and caps at 100; every completed walk earns at least 20', () => {
    // 1.20 m/s, no stops: band 4 and 5 → 86. Woman 72: × 1.42 = 122 → 100.
    expect(scoreWalkL2(1.2, 0, 72, 'W').conditioned).toBe(100);
    // 86 × 1.18 = 101.5 → 100. 1.05 m/s: band 3 and 5 → 72 × 1.18 = 84.96 → 85.
    expect(scoreWalkL2(1.2, 0, 72, 'M').conditioned).toBe(100);
    expect(scoreWalkL2(1.05, 0, 72, 'M').conditioned).toBe(85);
    expect(scoreWalkL2(1.05, 0, 72, 'M').preConditioned).toBe(72);
    expect(scoreWalkL2(1.2, 0, 45, 'M').conditioned).toBe(86);
    expect(scoreWalkL2(0.3, 6, 30, 'M').preConditioned).toBe(20);
  });

  it('reads the typical speed for an age and sex (Code X p.99, Bohannon 2011)', () => {
    expect(typicalUsualSpeed(74, 'W')?.text).toBe('1.13');
    expect(typicalUsualSpeed(65, 'M')?.text).toBe('1.34');
    expect(typicalUsualSpeed(85, 'W')?.lowCut).toBe(0.8);
    expect(typicalUsualSpeed(65, null)).toBeNull();
  });

  it('takes the faster walk (the earlier on a tie)', () => {
    expect(bestWalkIndex([{ speedMps: 1.1 }, { speedMps: 1.2 }])).toBe(1);
    expect(bestWalkIndex([{ speedMps: 1.2 }, { speedMps: 1.2 }])).toBe(0);
    expect(bestWalkIndex([])).toBe(-1);
  });
});

describe('Walk Speed · Level 2 · the two timed walks', () => {
  it('reads two usual-pace walks; the faster one is scored', () => {
    const res = drive(performer({ paces: [1.05, 1.22] }));
    const raw = res.raw!;
    expect(raw).not.toBeNull();
    expect(raw.walksRead).toBe(2);
    expect(raw.attempts).toBe(2);
    expect(raw.walks[0].speedMps).toBeGreaterThan(0.97);
    expect(raw.walks[0].speedMps).toBeLessThan(1.13);
    expect(raw.walks[1].speedMps).toBeGreaterThan(1.14);
    expect(raw.walks[1].speedMps).toBeLessThan(1.3);
    expect(raw.bestWalk).toBe(2);
    expect(raw.usualSpeedMps).toBe(raw.walks[1].speedMps);
    expect(raw.usualTimeSec).toBeCloseTo(TIMED_METRES / raw.walks[1].speedMps, 1);
    expect(raw.stops).toBe(0);
    expect(raw.steadyBand).toBe(5);
    expect(raw.speedBand).toBe(usualSpeedBand(raw.usualSpeedMps!));
    expect(raw.baseScore).toBe(raw.preConditionedScore);
    expect(raw.sex).toBe('W');
    expect(raw.cohort).toBe('70+');
    expect(raw.ageFactor).toBe(1.42);
    expect(raw.cameraCheckPassed).toBe(1);
    expect(raw.failReasons).toEqual([]);
    // Two walks, two diyas on the river; the round went back to the start between them.
    expect(res.hud!.diyas).toBe(2);
    expect(res.stages.filter(s => s === 'walking').length).toBe(2);
    expect(res.messages).toContain(LEVEL2_SCRIPT.lines!.nextWalk);
  });

  it('times a slow walk (0.6 m/s) right at 15 frames a second with a noisy camera', () => {
    const res = drive(jittery(performer({ paces: [0.6, 0.62] }), 0.004, 11), { fps: 15, maxMs: 300000 });
    const raw = res.raw!;
    expect(raw.walksRead).toBe(2);
    expect(raw.usualSpeedMps!).toBeGreaterThan(0.52);
    expect(raw.usualSpeedMps!).toBeLessThan(0.72);
    expect(raw.speedBand).toBe(1);
    expect(raw.stops).toBe(0);
  });

  it('the stops counted are the scored walk\'s: a stop in the slower walk does not count', () => {
    const res = drive(performer({ paces: [1.0, 1.2], stops: [1800, 0] }));
    const raw = res.raw!;
    expect(raw.walks[0].stops).toBe(1);
    expect(raw.walks[1].stops).toBe(0);
    expect(raw.bestWalk).toBe(2);
    expect(raw.stops).toBe(0);
    expect(res.hud!.diyas).toBe(1);
  });

  it('a stop inside the timed 4 m of the scored walk lowers how steady', () => {
    const res = drive(performer({ paces: [1.2, 1.1], stops: [1800, 1800] }));
    const raw = res.raw!;
    expect(raw.stops).toBe(1);
    expect(raw.steadyBand).toBe(4);
    expect(res.hud!.diya).toBe(false);
  });

  it('waits for the start a full step behind line 1, not just on it', () => {
    let readyWhileNear = false;
    const base = createWalkPerformer({ paces: [1.15] });
    // Back to the start, but only 20 cm behind line 1 for a while.
    let held = 0;
    const src: Source = cue => {
      if (cue.mode === 'play' && cue.stage === 'toStart' && held < 120) {
        held++;
        return walkerLandmarks(xAt(-0.05), 0, 0, -1);
      }
      return base.frame(cue);
    };
    drive(src, { onTick: (_t, hud) => { if (held > 0 && held < 120 && hud?.stage === 'ready') readyWhileNear = true; } });
    expect(readyWhileNear).toBe(false);
  });

  it('a walker who never walks: four tries, then no reading — never a score of 0', () => {
    const base = createWalkPerformer();
    const src: Source = cue => (cue.mode === 'calib' ? base.frame(cue) : null);
    const res = drive(src, { maxMs: 600000 });
    const raw = res.raw!;
    expect(raw.walkCompleted).toBe(0);
    expect(raw.walksRead).toBe(0);
    expect(raw.attempts).toBe(4);
    expect(raw.failReasons.length).toBe(4);
    expect(raw.baseScore).toBe(0);
    expect(raw.usualSpeedMps).toBeUndefined();
    const inputs = scoreCardInputsFor(getGameConfig(ID)!, raw as unknown as Record<string, unknown>, 72);
    expect(inputs?.score).toBeNull();
    expect(inputs?.muscleAge).toBeNull();
  });

  it('one walk read, then walks that cannot be read: the one walk is scored', () => {
    const base = createWalkPerformer({ paces: [1.1] });
    let walks = 0;
    let last: WalkStage | null = null;
    const src: Source = cue => {
      if (cue.stage === 'walking' && last !== 'walking') walks++;
      last = cue.stage;
      if (cue.mode === 'play' && walks >= 2) return null;
      return base.frame(cue);
    };
    const res = drive(src, { maxMs: 600000 });
    const raw = res.raw!;
    expect(raw.walksRead).toBe(1);
    expect(raw.walkCompleted).toBe(1);
    expect(raw.attempts).toBe(4);
    expect(raw.bestWalk).toBe(1);
    expect(raw.baseScore).toBeGreaterThan(0);
  });

  it('a bell rung with the walker at the far end is not a walk: back to the start, no try used', () => {
    const base = createWalkPerformer({ paces: [1.15] });
    let phase: 'hide' | 'far' | 'normal' = 'hide';
    const src: Source = cue => {
      if (cue.mode === 'calib') return base.frame(cue);
      if (phase === 'hide') {
        if (cue.stage === 'walking') phase = 'far';
        return null;
      }
      if (phase === 'far') {
        if (cue.stage === 'toStart') phase = 'normal';
        return walkerLandmarks(xAt(1.3), 0, 0, -1);
      }
      return base.frame(cue);
    };
    let sawWrongEnd = false;
    let attemptsAtWrongEnd = -1;
    const res = drive(src, {
      maxMs: 400000,
      onTick: (_t, hud) => { if (!sawWrongEnd && hud?.message === LINE_WRONG_END) { sawWrongEnd = true; attemptsAtWrongEnd = hud.attempt; } },
    });
    expect(sawWrongEnd).toBe(true);
    expect(attemptsAtWrongEnd).toBe(0);
    expect(res.raw!.walksRead).toBe(2);
    expect(res.raw!.attempts).toBe(2);
  });

  it('a pause in the middle of a walk cancels only that walk', () => {
    let paused = false;
    let resumed = false;
    const res = drive(performer({ paces: [1.1, 1.15] }), {
      onTick: (_t, hud) => {
        const act = getPausableActivity();
        if (!paused && hud?.stage === 'walking' && hud.walksRead === 1 && hud.lamp1Lit && act) { act.pause(); paused = true; }
        else if (paused && !resumed && act) { act.resume(); resumed = true; }
      },
    });
    expect(paused && resumed).toBe(true);
    expect(res.raw!.walksRead).toBe(2);
    expect(res.raw!.attempts).toBe(2);
  });
});

describe('Walk Speed · Level 2 · score card and report', () => {
  const raw = (over: Partial<RawGameData> = {}): RawGameData => ({
    gameId: 'walk-speed-l2', level: 2, practice: false, attempts: 2, walksRead: 2, walkCompleted: 1,
    walks: [
      { timeSec: 3.64, speedMps: 1.1, stops: 0, line1Seen: 1, line2Seen: 1, trackedThrough: 1, feetInView: 1 },
      { timeSec: 3.39, speedMps: 1.18, stops: 0, line1Seen: 1, line2Seen: 1, trackedThrough: 1, feetInView: 1 },
    ],
    bestWalk: 2, usualSpeedMps: 1.18, usualTimeSec: 3.39, stops: 0, cameraCheckPassed: 1,
    speedBand: 4, steadyBand: 5, preConditionedScore: 86, ageFactor: 1.42, conditionedScore: 100,
    ageAtPlay: 74, cohort: '70+', sex: 'W', heightRatio: 1, floorTilt: 0, failReasons: [],
    elapsedSec: 80, pauseCount: 0, pausedTotalMs: 0, baseScore: 86, bonusScore: 0, ...over,
  });

  it('the score card shows the conditioned score and a Muscle Age, from the same scorer', () => {
    const r = raw();
    const inputs = scoreCardInputsFor(getGameConfig(ID)!, r as unknown as Record<string, unknown>, 74)!;
    expect(inputs.parameter).toBe('Mobility');
    expect(inputs.score).toBe(computeWalkL2Score(r, 74).displayScore);
    expect(inputs.score).toBe(100);
    expect(inputs.muscleAge).not.toBeNull();
    expect(inputs.takeaway?.headline).toBe('1.18 m/s, everyday pace');
    expect(inputs.takeaway?.tip).toBe('Typical for women 70–79 is 1.13 m/s. Under 1.0 m/s is low.');
  });

  it('a man of 45 at 1.18 m/s with no stop scores 86', () => {
    const r = raw({ sex: 'M', ageAtPlay: 45, cohort: '40–49' });
    expect(scoreCardInputsFor(getGameConfig(ID)!, r as unknown as Record<string, unknown>, 45)?.score).toBe(86);
  });

  it('lists both walks, the bands, the factor, and what the camera cannot read', () => {
    const rows = measuredRowsFor(ID, raw() as unknown as Record<string, unknown>);
    const v = (label: string) => rows.find(x => x.label === label)?.value;
    expect(v('Usual walking speed')).toBe('1.18 m/s · the better of 2 walks');
    expect(v('Walk 1')).toBe('3.64 s · 1.10 m/s · no stops');
    expect(v('Walk 2')).toBe('3.39 s · 1.18 m/s · no stops · counts');
    expect(v('How much · speed band')).toBe('4 of 5 · 1.15–1.29 m/s');
    expect(v('How steady · stops band')).toBe('5 of 5 · no stops');
    expect(v('Age factor')).toMatch(/^× 1\.42 · women 70\+/);
    expect(v('Hand on the wall')).toMatch(/^Not measured/);
    expect(practiceVerdictFor(ID, raw() as unknown as Record<string, unknown>)).toBeNull();
  });

  it('a run with nothing read says "Not measured", never 0, and what to change', () => {
    const rows = walkL2MeasuredRows({ walkCompleted: 0, walksRead: 0, walks: [], attempts: 4, ageAtPlay: 70, sex: 'M', failReasons: ['lost'] });
    const v = (label: string) => rows.find(x => x.label === label)?.value;
    expect(v('Usual walking speed')).toBe(NOT_MEASURED);
    expect(v('Walk 1')).toBe('Not read this time');
    expect(v('How much · speed band')).toBe(NOT_MEASURED);
    expect(v('What to change')).toMatch(/Light the room from the front/);
  });

  it('the takeaway flags stops in the scored walk', () => {
    const t = walkL2Takeaway({ usualSpeedMps: 0.92, stops: 2, ageAtPlay: 82, sex: null });
    expect(t.stat?.tone).toBe('watch');
    expect(t.tip).toBe('Typical at 80–99 is 0.97 m/s for men and 0.94 m/s for women. Under 0.8 m/s is low.');
  });
});

describe('Walk Speed · Level 2 · wiring', () => {
  it('is a visible, scored mobility activity in the isotropy flow, after Level 1', () => {
    const c = getGameConfig(ID)!;
    expect(c.usesIsotropySetup).toBe(true);
    expect(c.category).toBe('mobility');
    expect(c.sortOrder).toBeGreaterThan(getGameConfig('walk-speed-l1')!.sortOrder);
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID)).toBe(true);
    expect(c.detailedInstructions?.title).toBe("Walk Speed · Level 2 — The Lamp Lighter's Walk");
  });

  it('builds a six-card deck with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID)!;
    expect(deck).toHaveLength(6);
    for (const card of deck) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has a black placeholder for the films that exists, and its own marigold palette', () => {
    const media = introMediaFor(ID);
    expect(media?.video).toBeUndefined();
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGamePalette(ID).accent).toBe('#FFB627');
  });

  it('paints the aarti in order, top to bottom, with its fires on screen', () => {
    for (const [w, h] of [[844, 390], [1440, 810], [667, 375]]) {
      const g = ghatGeo(w, h, { floorY: h * 0.86, bodyH: h * 0.48, post1X: w * 0.8, post2X: w * 0.2 }, 'aarti');
      expect(g.mood).toBe('aarti');
      expect(g.horizonY).toBeLessThan(g.waterNearY);
      expect(g.waterNearY).toBeLessThan(g.pathBackY);
      expect(g.pathBackY).toBeLessThan(g.floorY);
      const f = aartiFires(g);
      expect(f.big.length).toBeGreaterThan(5);
      expect(f.big.every(b => b.x > -w * 0.05 && b.x < w * 1.05)).toBe(true);
    }
  });
});
