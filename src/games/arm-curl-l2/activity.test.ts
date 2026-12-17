import { describe, expect, it } from 'vitest';
import { buildRawL2, createActivityEngine, SCRIPT } from './activity';
import { computeArmCurlL2Score } from './scoring';
import type { RawGameData } from './types';
import { createCurlCalibrationEngine, evaluateGate, MSG_OTHER_SIDE, type CurlCalibration, type CurlFrameCallback } from '@/lib/arm-curl/curl-calibration';
import { createCurlPerformer, DEMO_FRAME, seatedLandmarks, type CurlPerformerOptions, type PerformerInput } from '@/lib/arm-curl/curl-test-body';
import { SWITCH_GIVE_UP_MS, type CurlHud, type CurlRoundSummary, type CurlStage } from '@/lib/arm-curl/curl-round';
import { FULL_FRAME, type Lm } from '@/lib/arm-curl/curl-geometry';
import {
  CURL_L2_AGE_FACTORS, STRENGTH_ISOTROPY_OPEN, curlBandL2, curlRangeFor, curlSexOf, meanCurls, partialPerSet, preConditioned3D, scoreCurlL2,
} from '@/lib/arm-curl/curl-scoring';
import { curlResultVerdict, curlScoredMeasuredRows, NOT_MEASURED } from '@/lib/arm-curl/curl-report';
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
  }, { now, voice: false }, { age: opts.age ?? 72, gender: opts.gender ?? 'male' });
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

const A = DEMO_FRAME.w / DEMO_FRAME.h;
const R = (raw: RawGameData) => raw as unknown as Record<string, unknown>;

describe('Arm Curl · Level 2 round (each arm)', () => {
  it('pours thirty seconds with each arm, switching sides between them, and scores both', () => {
    const res = drive(performer());
    expect(res.stages).toEqual([
      'intro', 'show', 'ready', 'count', 'pour', 'time', 'switch', 'ready', 'count', 'pour', 'time', 'ending',
    ]);
    expect(res.cal?.side).toBe('left');
    // The other arm's camera check locked on the other side, facing the other way.
    expect(res.armCals).toHaveLength(1);
    expect(res.armCals[0].side).toBe('right');
    expect(res.armCals[0].facing).toBe(1);
    const raw = res.raw!;
    expect(raw.gameId).toBe('arm-curl-l2');
    expect(raw.setCompleted).toBe(1);
    expect(raw.armsRead).toBe(2);
    expect(raw.firstArm).toBe('left');
    expect(raw.armData.map(a => a.side)).toEqual(['left', 'right']);
    for (const a of raw.armData) {
      expect(a.completed).toBe(1);
      expect(a.fullCurls).toBeGreaterThanOrEqual(13);
      expect(a.fullCurls).toBeLessThanOrEqual(15);
      expect(a.partialCurls).toBe(0);
      expect(a.elbowReadPct).toBeGreaterThanOrEqual(95);
    }
    expect(raw.meanCurls).toBe(meanCurls(raw.armData[0].fullCurls, raw.armData[1].fullCurls));
    expect(raw.symmetryPct).toBeGreaterThanOrEqual(90);
    expect(raw.partialPerSet).toBe(0);
    expect(raw.normSex).toBe('M');
    expect(raw.curlWeightKg).toBe(3.6);
    expect(raw.ageFactor).toBe(1.74);
    expect(raw.conditioned).toBeGreaterThan(0);
    expect(raw.baseScore).toBe(raw.conditioned);
    expect(raw.strengthOpen).toBe(STRENGTH_ISOTROPY_OPEN ? 1 : 0);
    expect(raw.events.every(e => e.arm === 1 || e.arm === 2)).toBe(true);
    expect(getPausableActivity()).toBeNull();
    // The scorer agrees with what the raw data recorded.
    expect(computeArmCurlL2Score(raw, 72)?.conditioned).toBe(raw.conditioned);
  });

  it('reads two uneven arms as uneven: the symmetry index and the sentence on the report', () => {
    const res = drive(performer({ period: 2.0, period2: 3.2 }));
    const raw = res.raw!;
    const [a, b] = raw.armData;
    expect(a.fullCurls).toBeGreaterThan(b.fullCurls);
    expect(raw.symmetryPct).toBeLessThan(80);
    const v = curlResultVerdict(R(raw), 2);
    expect(v.line).toContain('Typical for men 70–74 is 14–21.');
    expect(v.line).toMatch(/Your right arm did \d+% fewer curls than your left\./);
    expect(v.sides.map(s => s.label)).toEqual(['Left arm', 'Right arm']);
  });

  it('half lifts and swung curls count as partial curls, per arm', () => {
    const res = drive(performer({ halfEvery: 4, swingEvery: 5 }));
    const raw = res.raw!;
    for (const a of raw.armData) {
      expect(a.partialCurls).toBe(a.halfLifts + a.swungCurls);
      expect(a.partialCurls).toBeGreaterThanOrEqual(3);
    }
    expect(raw.partialPerSet).toBe(partialPerSet(raw.armData[0].partialCurls, raw.armData[1].partialCurls));
    expect(raw.partialBand).toBeLessThanOrEqual(2);
  });

  it('while the phone is moved between arms nobody is in the picture: no "nobody in frame" pause', () => {
    let seen = false;
    drive(performer({ awayMs: 9000 }), {
      onTick: (_t, hud) => {
        if (hud?.stage === 'switch') {
          expect(getPausableActivity()?.framing?.()).toBe('unknown');
          seen = true;
        }
      },
    });
    expect(seen).toBe(true);
  });

  it('a pause between arms starts the other arm\'s check again, and the round still finishes', () => {
    let paused = false;
    let resumed = false;
    let at = 0;
    const res = drive(performer(), {
      onTick: (t, hud) => {
        const eng = getPausableActivity();
        if (!paused && hud?.stage === 'switch') { eng?.pause(); paused = true; at = t; }
        else if (paused && !resumed && t - at > 4000) { eng?.resume(); resumed = true; }
      },
    });
    expect(res.raw?.setCompleted).toBe(1);
    expect(res.raw?.pauseCount).toBe(1);
  });

  it('the phone never moved: the same arm stays nearer, the round waits, then ends with one arm read and no score', () => {
    const res = drive(performer({ neverSwitch: true }), { maxMs: 400000 });
    const raw = res.raw!;
    expect(res.messages).toContain(SCRIPT.switchLine);
    expect(raw.endedEarly).toBe('noSecondArm');
    expect(raw.armsRead).toBe(1);
    expect(raw.setCompleted).toBe(0);
    expect(raw.meanCurls).toBeUndefined();
    expect(raw.conditioned).toBeUndefined();
    expect(raw.baseScore).toBe(0);
    expect(raw.elapsedSec).toBeGreaterThan(SWITCH_GIVE_UP_MS / 1000);
    const v = curlResultVerdict(R(raw), 2);
    expect(v.headline).toBe('Not measured this time.');
    expect(v.line).toMatch(/^Only your left arm was read: \d+ curls\./);
    const rows = curlScoredMeasuredRows(R(raw), 2);
    expect(rows.find(r => r.label === 'Curls in 30 s')?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label === 'Right arm')?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label === 'Left arm')?.value).toMatch(/^\d+ full curls · 0 partial$/);
  });

  it('the other arm\'s check asks for the phone on the other side while the same arm is nearer', () => {
    const lm = seatedLandmarks({ hipX: 0.54, hipY: 0.76, TR: 0.32, aspect: A, facing: -1, near: 'left', elbowDeg: 168, upperArmDeg: 3 });
    const g = evaluateGate(lm, A, FULL_FRAME, 'right');
    expect(g.checks[2]).toBe(false);
    expect(g.message).toBe(MSG_OTHER_SIDE);
    expect(evaluateGate(lm, A, FULL_FRAME, 'left').checks.every(Boolean)).toBe(true);
  });

  it('a woman is read on the women\'s row with the 2.3 kg weight; no sex given is read on the men\'s row', () => {
    const w = drive(performer(), { gender: 'female', age: 66 }).raw!;
    expect(w.normSex).toBe('W');
    expect(w.curlWeightKg).toBe(2.3);
    expect(w.sexGiven).toBe(1);
    expect(w.ageFactor).toBe(1.48);
    expect(curlSexOf(undefined)).toBe('M');
    expect(curlSexOf('other')).toBe('M');
  });
});

describe('Arm Curl · Level 2 scoring (Code X p.131)', () => {
  it('curl bands by sex, reached at the lower edge', () => {
    expect([22, 21.5, 18, 17.5, 14, 13.5, 11, 10.5, 10].map(v => curlBandL2(v, 'M'))).toEqual([5, 4, 4, 3, 3, 2, 2, 1, 1]);
    expect([19, 18.5, 16, 15.5, 13, 12.5, 10, 9.5, 9].map(v => curlBandL2(v, 'W'))).toEqual([5, 4, 4, 3, 3, 2, 2, 1, 1]);
  });

  it('partial curls per set are the mean of both arms, rounded half up', () => {
    expect(partialPerSet(0, 0)).toBe(0);
    expect(partialPerSet(0, 1)).toBe(1);
    expect(partialPerSet(1, 2)).toBe(2);
    expect(partialPerSet(4, 4)).toBe(4);
  });

  it('the 3D matrix 60 / 25 / 15 and the Tissue factors with 70+ = 1.74, capped at 100', () => {
    expect(preConditioned3D(5, 5, 5)).toBe(100);
    expect(preConditioned3D(4, 4, 5)).toBe(83);
    expect(preConditioned3D(1, 1, 1)).toBe(20);
    expect(CURL_L2_AGE_FACTORS).toEqual({ '18–39': 1.0, '40–49': 1.19, '50–59': 1.41, '60–69': 1.48, '70+': 1.74 });
    // 16 and 17 curls, no partials, a man of 72: x band 3 (14–17), y 5, z 5 (94%) → 0.6·60 + 25 + 15 = 76 → × 1.74 = 132 → 100.
    const sc = scoreCurlL2(16, 17, 0, 0, 72, 'M')!;
    expect([sc.curlBand, sc.partialBand, sc.symmetryBand]).toEqual([3, 5, 5]);
    expect(sc.preConditioned).toBe(76);
    expect(sc.conditioned).toBe(100);
    // The same at 30: factor 1.00.
    expect(scoreCurlL2(16, 17, 0, 0, 30, 'M')!.conditioned).toBe(76);
    // Neither arm curled at all: nothing to compare, not measured.
    expect(scoreCurlL2(0, 0, 0, 0, 72, 'M')).toBeNull();
  });

  it('the published ranges are only the rows Code X gives', () => {
    expect(curlRangeFor(72)?.M).toEqual([14, 21]);
    expect(curlRangeFor(62)?.W).toEqual([13, 19]);
    expect(curlRangeFor(67)).toBeNull();
    expect(curlRangeFor(45)).toBeNull();
  });

  it('the verdict names the range for a covered age and the band otherwise; the rows show no Strength number', () => {
    const summary: CurlRoundSummary = {
      side: 'right', facing: 1, pourSec: 30, completed: true, endedEarly: null, elapsedSec: 120, pours: 33, dribbles: 1, splashes: 0, late: 0,
      shortBottoms: 0, deepestDeg: 40, straightestDeg: 170, elbowReadShare: 0.96, lostSec: 0, restAngle: 168, downDeg: 150, pauseCount: 0,
      events: [], arms: 2,
      armResults: [
        { side: 'right', facing: 1, completed: true, pours: 17, dribbles: 1, splashes: 0, late: 0, shortBottoms: 0, deepestDeg: 40, straightestDeg: 170, elbowReadShare: 0.97, lostSec: 0, restAngle: 168, downDeg: 150, events: [] },
        { side: 'left', facing: -1, completed: true, pours: 16, dribbles: 0, splashes: 0, late: 0, shortBottoms: 0, deepestDeg: 41, straightestDeg: 169, elbowReadShare: 0.95, lostSec: 0, restAngle: 167, downDeg: 150, events: [] },
      ],
    };
    const r72 = buildRawL2(summary, { age: 72, gender: 'male' });
    expect(r72.meanCurls).toBe(16.5);
    const v = curlResultVerdict(R(r72), 2);
    expect(v.headline).toBe('16.5 curls.');
    expect(v.line).toBe('Typical for men 70–74 is 14–21.');
    expect(v.band).toBe('Strength score · coming soon');
    expect(v.range).toEqual({ lo: 14, hi: 21, label: 'Typical, men 70–74' });
    const r67 = buildRawL2(summary, { age: 67, gender: 'male' });
    expect(curlResultVerdict(R(r67), 2).line).toBe('That is band 3 of 5: 14–17 curls for men.');
    const rows = curlScoredMeasuredRows(R(r72), 2);
    expect(rows.find(r => r.label === 'Right arm')?.value).toBe('17 full curls · 1 partial');
    expect(rows.find(r => r.label === 'Even between arms')?.value).toBe('94% · weaker ÷ stronger · band 5 of 5');
    expect(rows.find(r => r.label === 'Partial curls')?.value).toBe('1 per set · band 4 of 5');
    expect(rows.find(r => r.label === 'Strength score')?.value).toBe('Coming soon');
    expect(rows.some(r => /\b100\b/.test(r.value))).toBe(false);
  });
});
