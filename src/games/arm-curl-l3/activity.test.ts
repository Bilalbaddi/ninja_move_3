import { describe, expect, it } from 'vitest';
import { buildRawL3, createActivityEngine, SCRIPT } from './activity';
import { computeArmCurlL3Score } from './scoring';
import type { RawGameData } from './types';
import { createCurlCalibrationEngine, type CurlCalibration, type CurlFrameCallback } from '@/lib/arm-curl/curl-calibration';
import { createCurlPerformer, DEMO_FRAME, type CurlPerformerOptions, type PerformerInput } from '@/lib/arm-curl/curl-test-body';
import { SWITCH_GIVE_UP_MS, type CurlHud, type CurlRoundSummary, type CurlStage } from '@/lib/arm-curl/curl-round';
import type { Lm } from '@/lib/arm-curl/curl-geometry';
import {
  CURL_L3_AGE_FACTORS, HEAVY_LOAD_KG, STRENGTH_ISOTROPY_OPEN, curlBandL3, meanCurls, partialPerSet, preConditioned3D, scoreCurlL3,
} from '@/lib/arm-curl/curl-scoring';
import { curlHeavierSentence, curlResultVerdict, curlScoredMeasuredRows, NOT_MEASURED } from '@/lib/arm-curl/curl-report';
import { getPausableActivity } from '@/lib/game/pause-contract';
import { createFakeCanvasContext } from '@/lib/testing/fake-canvas';

type Source = (cue: PerformerInput) => Lm[] | null;

interface DriveResult {
  raw: RawGameData | null;
  cal: CurlCalibration | null;
  armCals: CurlCalibration[];
  stages: CurlStage[];
  hud: CurlHud | null;
  messages: string[];
}

function drive(
  source: Source,
  opts: { fps?: number; maxMs?: number; age?: number; gender?: string; onTick?: (t: number, hud: CurlHud | null) => void } = {},
): DriveResult {
  const fps = opts.fps ?? 30;
  let t = 1000;
  const now = () => t;
  const ctx = createFakeCanvasContext();
  let loop: CurlFrameCallback | null = null;
  let hud: CurlHud | null = null;
  const res: DriveResult = { raw: null, cal: null, armCals: [], stages: [], hud: null, messages: [] };
  const act = createActivityEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onHUDUpdate: h => {
      hud = h;
      res.hud = h;
      if (res.stages[res.stages.length - 1] !== h.stage) res.stages.push(h.stage);
      if (res.messages[res.messages.length - 1] !== h.message) res.messages.push(h.message);
    },
    onArm: c => { res.armCals.push(c); },
    onComplete: r => { res.raw = r; },
  }, { now, voice: false }, { age: opts.age ?? 55, gender: opts.gender ?? 'male' });
  const calib = createCurlCalibrationEngine({
    startDetectionLoop: cb => { loop = cb; },
    stopDetectionLoop: () => { loop = null; },
    onChecklistUpdate: () => {},
    onProgressUpdate: () => {},
    onMessageUpdate: () => {},
    onTimeout: () => {},
    onLocked: () => {},
    onComplete: c => { res.cal = c; act.startGame(c); },
  }, { now, voice: false });
  calib.start();
  const maxMs = opts.maxMs ?? 400000;
  const dt = 1000 / fps;
  while (t < maxMs && !res.raw) {
    t += dt;
    opts.onTick?.(t, hud);
    const h = hud as CurlHud | null;
    const lm = source({ mode: res.cal ? 'play' : 'calib', stage: h ? h.stage : null, now: t });
    const cb = loop as CurlFrameCallback | null;
    cb?.(lm, ctx, DEMO_FRAME.w, DEMO_FRAME.h);
  }
  return res;
}

function performer(opts: CurlPerformerOptions = {}): Source {
  const p = createCurlPerformer(opts);
  return cue => p.frame(cue);
}

const R = (raw: RawGameData) => raw as unknown as Record<string, unknown>;

describe('Arm Curl · Level 3 round (the heavier load, each arm)', () => {
  it('pours thirty seconds with each arm, switching sides between them, and scores both on the heavier load', () => {
    const res = drive(performer());
    expect(res.stages).toEqual([
      'intro', 'show', 'ready', 'count', 'pour', 'time', 'switch', 'ready', 'count', 'pour', 'time', 'ending',
    ]);
    expect(res.armCals).toHaveLength(1);
    expect(res.armCals[0].side).not.toBe(res.cal?.side);
    const raw = res.raw!;
    expect(raw.gameId).toBe('arm-curl-l3');
    expect(raw.level).toBe(3);
    expect(raw.setCompleted).toBe(1);
    expect(raw.armsRead).toBe(2);
    for (const a of raw.armData) {
      expect(a.completed).toBe(1);
      expect(a.fullCurls).toBeGreaterThanOrEqual(13);
      expect(a.fullCurls).toBeLessThanOrEqual(15);
      expect(a.partialCurls).toBe(0);
    }
    expect(raw.meanCurls).toBe(meanCurls(raw.armData[0].fullCurls, raw.armData[1].fullCurls));
    // 13–15 curls against the target of 20: band 3 (12–15).
    expect(raw.curlBand).toBe(3);
    expect(raw.normSex).toBe('M');
    expect(raw.curlWeightKg).toBe(5.4);
    expect(raw.ageFactor).toBe(1.41);
    expect(raw.baseScore).toBe(raw.conditioned);
    expect(raw.strengthOpen).toBe(STRENGTH_ISOTROPY_OPEN ? 1 : 0);
    expect(getPausableActivity()).toBeNull();
    expect(computeArmCurlL3Score(raw, 55)?.conditioned).toBe(raw.conditioned);
  });

  it('the script is Level 3\'s: the festival kettle, both arms, thirty seconds each', () => {
    expect(SCRIPT.level).toBe(3);
    expect(SCRIPT.arms).toBe(2);
    expect(SCRIPT.pourSec).toBe(30);
    expect(SCRIPT.welcome).toContain('Onam');
    expect(SCRIPT.switchLine).toContain('other side');
  });

  it('two uneven arms: the spec\'s sentence, then the side sentence', () => {
    const raw = drive(performer({ period: 2.0, period2: 3.2 })).raw!;
    const [a, b] = raw.armData;
    expect(a.fullCurls).toBeGreaterThan(b.fullCurls);
    const v = curlResultVerdict(R(raw), 3);
    expect(v.line).toMatch(/^\d+ right, \d+ left with the heavier load\. That is band \d of 5 against the Isotropy target of 20\./);
    expect(v.line).toMatch(/arm did \d+% fewer curls than your/);
    expect(v.range).toBeNull();
  });

  it('half lifts and swung curls count as partial curls, per arm', () => {
    const raw = drive(performer({ halfEvery: 4, swingEvery: 5 })).raw!;
    for (const a of raw.armData) {
      expect(a.partialCurls).toBe(a.halfLifts + a.swungCurls);
      expect(a.partialCurls).toBeGreaterThanOrEqual(3);
    }
    expect(raw.partialPerSet).toBe(partialPerSet(raw.armData[0].partialCurls, raw.armData[1].partialCurls));
  });

  it('the phone never moved: one arm read and no score, said plainly', () => {
    const raw = drive(performer({ neverSwitch: true })).raw!;
    expect(raw.endedEarly).toBe('noSecondArm');
    expect(raw.armsRead).toBe(1);
    expect(raw.meanCurls).toBeUndefined();
    expect(raw.conditioned).toBeUndefined();
    expect(raw.baseScore).toBe(0);
    expect(raw.elapsedSec).toBeGreaterThan(SWITCH_GIVE_UP_MS / 1000);
    const v = curlResultVerdict(R(raw), 3);
    expect(v.headline).toBe('Not measured this time.');
    expect(v.figure).toBeNull();
    const rows = curlScoredMeasuredRows(R(raw), 3);
    expect(rows.find(r => r.label === 'Curls in 30 s')?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label === 'Band')?.value).toBe(NOT_MEASURED);
  });

  it('a woman holds 3.4 kg; the age factor is the Tissue table\'s', () => {
    const w = drive(performer(), { gender: 'female', age: 74 }).raw!;
    expect(w.normSex).toBe('W');
    expect(w.curlWeightKg).toBe(3.4);
    expect(w.ageFactor).toBe(1.81);
    expect(HEAVY_LOAD_KG).toEqual({ W: 3.4, M: 5.4 });
  });
});

describe('Arm Curl · Level 3 scoring (Code X p.131)', () => {
  it('curl bands on the Isotropy target of 20, reached at the lower edge, the same for men and women', () => {
    expect([20, 19.5, 16, 15.5, 12, 11.5, 8, 7.5, 7].map(curlBandL3)).toEqual([5, 4, 4, 3, 3, 2, 2, 1, 1]);
  });

  it('the Tissue table with 70+ = 1.81, the 3D matrix, capped at 100', () => {
    expect(CURL_L3_AGE_FACTORS).toEqual({ '18–39': 1.0, '40–49': 1.19, '50–59': 1.41, '60–69': 1.48, '70+': 1.81 });
    // 16 and 17 curls, no partials: x band 4 (16–19), y 5, z 5 (94%) → 73 + 15 = 88.
    expect(preConditioned3D(4, 5, 5)).toBe(88);
    const old = scoreCurlL3(16, 17, 0, 0, 72)!;
    expect([old.curlBand, old.partialBand, old.symmetryBand]).toEqual([4, 5, 5]);
    expect(old.conditioned).toBe(100);
    expect(scoreCurlL3(16, 17, 0, 0, 30)!.conditioned).toBe(88);
    // 10 and 14 curls, 2 and 3 partials, at 45: x 3 (12), y 2 (3 per set), z 3 (71%) → 46 + 9 = 55 → × 1.19 = 65.
    const mid = scoreCurlL3(10, 14, 2, 3, 45)!;
    expect([mid.curlBand, mid.partialBand, mid.symmetryBand]).toEqual([3, 2, 3]);
    expect(mid.preConditioned).toBe(55);
    expect(mid.conditioned).toBe(65);
    expect(scoreCurlL3(0, 0, 0, 0, 45)).toBeNull();
  });

  it('the verdict is the spec\'s sentence and the band; the rows show the heavier load and no Strength number', () => {
    const summary: CurlRoundSummary = {
      side: 'right', facing: 1, pourSec: 30, completed: true, endedEarly: null, elapsedSec: 120, pours: 34, dribbles: 1, splashes: 0, late: 0,
      shortBottoms: 0, deepestDeg: 40, straightestDeg: 170, elbowReadShare: 0.96, lostSec: 0, restAngle: 168, downDeg: 150, pauseCount: 0,
      events: [], arms: 2,
      armResults: [
        { side: 'right', facing: 1, completed: true, pours: 18, dribbles: 1, splashes: 0, late: 0, shortBottoms: 0, deepestDeg: 40, straightestDeg: 170, elbowReadShare: 0.97, lostSec: 0, restAngle: 168, downDeg: 150, events: [] },
        { side: 'left', facing: -1, completed: true, pours: 16, dribbles: 0, splashes: 0, late: 0, shortBottoms: 0, deepestDeg: 41, straightestDeg: 169, elbowReadShare: 0.95, lostSec: 0, restAngle: 167, downDeg: 150, events: [] },
      ],
    };
    const raw = buildRawL3(summary, { age: 45, gender: 'male' });
    expect(raw.meanCurls).toBe(17);
    expect(raw.curlWeightKg).toBe(5.4);
    const v = curlResultVerdict(R(raw), 3);
    expect(v.headline).toBe('17 curls.');
    // 16 ÷ 18 is under 90%, so the side difference is named too (Build Spec A9: performance, not disease).
    expect(v.line).toBe('18 right, 16 left with the heavier load. That is band 4 of 5 against the Isotropy target of 20. Your left arm did 11% fewer curls than your right.');
    const even = curlResultVerdict(R(buildRawL3({ ...summary, armResults: [summary.armResults[0], { ...summary.armResults[1], pours: 17 }] }, { age: 45 })), 3);
    expect(even.line).toBe('18 right, 17 left with the heavier load. That is band 4 of 5 against the Isotropy target of 20.');
    expect(v.band).toBe('Strength score · coming soon');
    expect(v.range).toBeNull();
    expect(v.sides).toEqual([{ label: 'Right arm', value: 18 }, { label: 'Left arm', value: 16 }]);
    const rows = curlScoredMeasuredRows(R(raw), 3);
    expect(rows.find(r => r.label === 'Band')?.value).toBe('4 of 5 · Isotropy target 20 curls');
    expect(rows.find(r => r.label === 'Curl weight')?.value).toBe('5.4 kg · 1.5 × the standard for men (declared, not seen by the camera)');
    expect(rows.some(r => r.label === 'Typical for your age')).toBe(false);
    expect(rows.find(r => r.label === 'Strength score')?.value).toBe('Coming soon');
    expect(rows.some(r => /\b100\b/.test(r.value))).toBe(false);
    expect(curlHeavierSentence([])).toBeNull();
  });
});
