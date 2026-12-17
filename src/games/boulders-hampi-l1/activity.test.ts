import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hampi/hampi-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  sfxLit: vi.fn(),
  sfxLand: vi.fn(),
  sfxGold: vi.fn(),
  sfxSlide: vi.fn(),
  sfxCue: vi.fn(),
  sfxCheer: vi.fn(),
  sfxRest: vi.fn(),
  playTempleBells: vi.fn(),
  playCompleteChime: vi.fn(),
  startRiver: vi.fn(),
  stopRiver: vi.fn(),
  setHampiAmbience: vi.fn(),
  sfxTakeoff: vi.fn(),
}));

import { createActivityEngine } from './activity';
import { computeHampiL1Score } from './scoring';
import type { RawGameData } from './types';
import { driveHampi, type HampiDriveOptions } from '@/lib/hampi/hampi-test-driver';
import { bodyFrame, createPerformer, type Performer, type PerformerOptions } from '@/lib/hampi/hampi-test-body';
import { evaluateGate, roomHalfFor } from '@/lib/hampi/hampi-calibration';
import { FULL_FRAME } from '@/lib/hampi/hampi-geometry';
import { crossingPoints } from '@/lib/hampi/hampi-round';
import { NOT_MEASURED, hampiMeasuredRows, hampiTakeaway } from '@/lib/hampi/hampi-report';
import { seededRandom } from '@/lib/testing/noise';

/** The performer seen through a real camera: every landmark jitters (Gaussian, `sigma` of frame height). */
function jittery(p: Performer, sigma: number, seed: number): Performer {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return { frame(i) { const f = p.frame(i); return f && f.map(l => ({ ...l, x: l.x + g() * sigma * (1280 / 720), y: l.y + g() * sigma })); } };
}

function runWith(performer: Performer, drive: HampiDriveOptions = {}) {
  const res = driveHampi<RawGameData>(cb => createActivityEngine(cb), performer, drive);
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-12).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

function run(opts: PerformerOptions = {}, drive: HampiDriveOptions = {}) {
  return runWith(createPerformer(opts), drive);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

describe('Boulders of Hampi · Level 1 — the camera check', () => {
  it('passes a player standing tall, feet under the hips, hands on hips, in the middle', () => {
    const g = evaluateGate(bodyFrame(), 720 / 1280, FULL_FRAME, roomHalfFor(0.55));
    expect(g.checks).toEqual([true, true, true, true, true]);
  });

  it('asks for hands on hips when a hand hangs loose', () => {
    const g = evaluateGate(bodyFrame({ handOut: 1 }), 720 / 1280, FULL_FRAME, roomHalfFor(0.55));
    expect(g.checks[4]).toBe(false);
    expect(g.message).toMatch(/hands on your hips/i);
  });

  it('asks the player to the middle when the rocks would not fit to one side', () => {
    const lm = bodyFrame({}, { cx: 0.25, hipY: 0.5, LL: 0.3, SW: 0.115, HW: 0.08, TRv: 0.17, aspect: 720 / 1280 });
    const g = evaluateGate(lm, 720 / 1280, FULL_FRAME, roomHalfFor(0.55));
    expect(g.checks[2]).toBe(false);
  });
});

describe('Boulders of Hampi · Level 1 — a clean crossing of the river bank', () => {
  const { raw, stages } = run();

  it('files ten crossings, five landings on each leg, every one still', () => {
    expect(raw.gameId).toBe('boulders-hampi-l1');
    expect(raw.level).toBe(1);
    expect(raw.mode).toBe('step');
    expect(raw.crossings).toBe(10);
    expect(raw.leftCrossings).toBe(5);
    expect(raw.rightCrossings).toBe(5);
    expect(raw.stillLandings).toBe(10);
    expect(raw.leftStill).toBe(5);
    expect(raw.rightStill).toBe(5);
    expect(raw.slides).toBe(0);
    expect(raw.missed).toBe(0);
    expect(raw.cleanRun).toBe(1);
  });

  it('alternates legs, right first (the first rock is on the left)', () => {
    expect(raw.crossingLog.map(c => c.leg).join(',')).toBe('right,left,right,left,right,left,right,left,right,left');
  });

  it('measures the time to steady on each leg, well under the hold', () => {
    expect(raw.leftSettleSec).toBeDefined();
    expect(raw.rightSettleSec).toBeDefined();
    expect(raw.leftSettleSec as number).toBeLessThan(2);
    expect(raw.rightSettleSec as number).toBeLessThan(2);
    expect(raw.firstHalfSettleSec).toBeDefined();
    expect(raw.secondHalfSettleSec).toBeDefined();
  });

  it('reads knee and trunk control on landing', () => {
    expect(raw.leftKneeInPct).toBeDefined();
    expect(raw.rightTrunkLeanDeg).toBeDefined();
    expect(raw.leftKneeInPct as number).toBeLessThan(5);
  });

  it('takes the halfway breather after five crossings', () => {
    expect(raw.restBreaks).toBe(1);
    const restAt = stages.findIndex(s => s.startsWith('rest:'));
    expect(restAt).toBeGreaterThan(0);
    expect(stages[restAt]).toBe('rest:5');
  });

  it('scores the full 120 and never a non-finite number', () => {
    expect(raw.baseScore).toBe(120);
    expect(finiteEverywhere(raw)).toBe(true);
    const s = computeHampiL1Score(raw, 40);
    expect(Number.isFinite(s.displayScore)).toBe(true);
  });

  it('reports it in rows, with no measure missing', () => {
    const rows = hampiMeasuredRows(1, raw as unknown as Record<string, unknown>);
    const byLabel = Object.fromEntries(rows.map(r => [r.label, r.value]));
    expect(byLabel['Still landings · left leg']).toBe('5 of 5');
    expect(byLabel['Still landings · right leg']).toBe('5 of 5');
    expect(byLabel['First slide']).toBe('No slides');
    expect(rows.every(r => r.value !== NOT_MEASURED || /support/i.test(r.label) === false)).toBe(true);
    const tk = hampiTakeaway(1, raw as unknown as Record<string, unknown>);
    expect(tk.headline).toBe('10 of 10 still landings');
  });
});

describe('Boulders of Hampi · Level 1 — what goes wrong', () => {
  it('files a free foot put down in the hold as a slide on that leg, and moves on', () => {
    const { raw } = run({ footDownAt: [3] });
    expect(raw.crossings).toBe(10);
    expect(raw.slides).toBe(1);
    expect(raw.slideFootDown).toBe(1);
    expect(raw.crossingLog[2].outcome).toBe('slid');
    expect(raw.crossingLog[2].leg).toBe('right');
    expect(raw.rightSlides).toBe(1);
    expect(raw.firstSlideCrossing).toBe(3);
    expect(raw.firstSlideGapPct).toBe(55);
    expect(raw.cleanRun).toBe(0);
    expect(raw.slideLog[0].type).toBe('footDown');
  });

  it('files a hand off the hip in the hold as a slide', () => {
    const { raw } = run({ handsAt: [2] });
    expect(raw.slideHandsOff).toBe(1);
    expect(raw.crossingLog[1].outcome).toBe('slid');
  });

  it('files an extra hop on the standing foot as a slide', () => {
    const { raw } = run({ hopAt: [4] });
    expect(raw.slideHop).toBe(1);
    expect(raw.crossingLog[3].outcome).toBe('slid');
  });

  it('files a landing that never goes still as not steady in time, with no time to steady', () => {
    const { raw } = run({ wobbleAt: [5] });
    expect(raw.unsettledLandings).toBe(1);
    expect(raw.crossingLog[4].outcome).toBe('unsettled');
    expect(raw.crossingLog[4].settleSec).toBeUndefined();
    expect(raw.stillLandings).toBe(9);
  });

  it('files a crossing never made as missed and asks for the same crossing again', () => {
    const { raw } = run({ missAt: [2] });
    expect(raw.missed).toBe(1);
    expect(raw.crossingLog[1].outcome).toBe('missed');
    // The player never left the right rock, so the next lit rock is the left one again: the same leg as the missed one.
    expect(raw.crossingLog[2].leg).toBe(raw.crossingLog[1].leg);
    expect(raw.crossings).toBe(10);
  });

  it('three slides in a row bring a breather, and the round still completes', () => {
    const { raw } = run({ footDownAt: [6, 7, 8] });
    expect(raw.slides).toBe(3);
    expect(raw.restBreaks).toBe(2);
    expect(raw.crossings).toBe(10);
  });

  it('measures a knee that caves in on landing', () => {
    const { raw } = run({ kneeInAt: { 1: 0.2, 3: 0.2, 5: 0.2, 7: 0.2, 9: 0.2 } });
    expect(raw.rightKneeInPct as number).toBeGreaterThanOrEqual(8);
    expect(raw.leftKneeInPct as number).toBeLessThan(5);
  });

  it('holds the round through a gap in tracking and still completes', () => {
    const { raw } = run({ gap: { from: 20000, to: 23000 } });
    expect(raw.crossings).toBe(10);
    expect(raw.heldMs).toBeGreaterThan(2000);
  });
});

describe('Boulders of Hampi · Level 1 — through a real camera', () => {
  for (const sigma of [0.002, 0.004]) {
    it(`a clean player stays clean with landmark jitter σ=${sigma}`, () => {
      const { raw } = runWith(jittery(createPerformer(), sigma, 7));
      expect(raw.crossings).toBe(10);
      expect(raw.slides).toBe(0);
      expect(raw.stillLandings).toBeGreaterThanOrEqual(9);
    });
  }

  it('at 15 frames a second', () => {
    const { raw } = run({}, { frameMs: 66 });
    expect(raw.crossings).toBe(10);
    expect(raw.stillLandings).toBe(10);
  });
});

describe('Boulders of Hampi · Level 1 — points', () => {
  it('weighs stillness, never speed of movement', () => {
    expect(crossingPoints('clean', 400)).toBe(12);
    expect(crossingPoints('clean', 1500)).toBe(11);
    expect(crossingPoints('clean', 3000)).toBe(9);
    expect(crossingPoints('clean', 5000)).toBe(7);
    expect(crossingPoints('unsettled', null)).toBe(6);
    expect(crossingPoints('slid', null)).toBe(4);
    expect(crossingPoints('missed', null)).toBe(0);
  });
});
