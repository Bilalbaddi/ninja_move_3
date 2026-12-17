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
  sfxTakeoff: vi.fn(),
  playTempleBells: vi.fn(),
  playCompleteChime: vi.fn(),
  startRiver: vi.fn(),
  stopRiver: vi.fn(),
  setHampiAmbience: vi.fn(),
}));

import { createActivityEngine, SCRIPT } from './activity';
import { computeHampiL2Score } from './scoring';
import type { RawGameData } from './types';
import { driveHampi, type HampiDriveOptions } from '@/lib/hampi/hampi-test-driver';
import { createPerformer, type Performer, type PerformerOptions } from '@/lib/hampi/hampi-test-body';
import { LEVEL1_SCRIPT, crossingPoints } from '@/lib/hampi/hampi-round';
import { HampiLandingMachine, LANDING, type LandFrame } from '@/lib/hampi/hampi-landing';
import { NOT_MEASURED, hampiMeasuredRows, hampiTakeaway } from '@/lib/hampi/hampi-report';
import { hampiCueText } from '@/lib/hampi/hampi-hud';
import { seededRandom } from '@/lib/testing/noise';

/** The performer seen through a real camera: every landmark jitters (Gaussian, `sigma` of frame height). */
function jittery(p: Performer, sigma: number, seed: number): Performer {
  const r = seededRandom(seed);
  const g = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
  return { frame(i) { const f = p.frame(i); return f && f.map(l => ({ ...l, x: l.x + g() * sigma * (1280 / 720), y: l.y + g() * sigma })); } };
}

/** The performer with one ankle's visibility dropped (tucked behind the other leg) on chosen play times. */
function hiddenAnkle(p: Performer, index: 27 | 28, when: (now: number) => boolean): Performer {
  return { frame(i) { const f = p.frame(i); return f && (i.phase === 'play' && when(i.now) ? f.map((l, k) => (k === index ? { ...l, visibility: 0.1 } : l)) : f); } };
}

function runWith(performer: Performer, drive: HampiDriveOptions = {}) {
  const res = driveHampi<RawGameData>(cb => createActivityEngine(cb), performer, drive);
  if (!res.raw) throw new Error(`round did not complete; calib: ${res.calibMessages.slice(-4).join(' | ')}; stages: ${res.stages.slice(-12).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds, cal: res.cal };
}

function run(opts: PerformerOptions = {}, drive: HampiDriveOptions = {}) {
  return runWith(createPerformer({ mode: 'leap', ...opts }), drive);
}

function finiteEverywhere(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteEverywhere);
  if (v && typeof v === 'object') return Object.values(v).every(finiteEverywhere);
  return true;
}

describe('Boulders of Hampi · Level 2 — the script', () => {
  it('is the River Bank with one change: the leap', () => {
    expect(SCRIPT.level).toBe(2);
    expect(SCRIPT.mode).toBe('leap');
    expect(LEVEL1_SCRIPT.mode).toBe('step');
    expect(SCRIPT.gapLL).toBe(LEVEL1_SCRIPT.gapLL);
    expect(SCRIPT.perLeg).toBe(LEVEL1_SCRIPT.perLeg);
    expect(SCRIPT.holdMs).toBe(LEVEL1_SCRIPT.holdMs);
    expect(SCRIPT.look).toBe('boulderfield');
  });

  it('asks for a leap, in words and in the cue', () => {
    expect(hampiCueText('step', { landLeg: 'right', msgFoot: null, n: 1, total: 10, restSecs: 0, mode: 'leap' }).text).toBe('Leap right');
    expect(hampiCueText('step', { landLeg: 'right', msgFoot: null, n: 1, total: 10, restSecs: 0, mode: 'step' }).text).toBe('Step right');
  });
});

describe('Boulders of Hampi · Level 2 — a clean crossing of the boulder field', () => {
  const { raw, stages, huds } = run();

  it('files ten leaps, five landings on each leg, every one still', () => {
    expect(raw.gameId).toBe('boulders-hampi-l2');
    expect(raw.level).toBe(2);
    expect(raw.mode).toBe('leap');
    expect(raw.crossings).toBe(10);
    expect(raw.leftCrossings).toBe(5);
    expect(raw.rightCrossings).toBe(5);
    expect(raw.stillLandings).toBe(10);
    expect(raw.slides).toBe(0);
    expect(raw.missed).toBe(0);
    expect(raw.leaps).toBe(10);
    expect(raw.leftLeaps).toBe(5);
    expect(raw.rightLeaps).toBe(5);
    expect(raw.steppedLandings).toBe(0);
    expect(raw.crossingLog.every(c => c.leapt === true)).toBe(true);
    expect(raw.cleanRun).toBe(1);
  });

  it('sees the take-off of every leap', () => {
    const last = huds[huds.length - 1];
    expect(last.takeoffKey).toBe(10);
    expect(last.mode).toBe('leap');
  });

  it('alternates legs, right first (the first rock is on the left)', () => {
    expect(raw.crossingLog.map(c => c.leg).join(',')).toBe('right,left,right,left,right,left,right,left,right,left');
  });

  it('measures the time to steady on each leg, well inside the hold', () => {
    expect(raw.leftSettleSec as number).toBeLessThan(2.5);
    expect(raw.rightSettleSec as number).toBeLessThan(2.5);
    expect(raw.firstHalfSettleSec).toBeDefined();
    expect(raw.secondHalfSettleSec).toBeDefined();
    expect(raw.leftKneeInPct).toBeDefined();
    expect(raw.rightTrunkLeanDeg).toBeDefined();
  });

  it('takes the halfway breather after five crossings', () => {
    expect(raw.restBreaks).toBe(1);
    expect(stages.find(s => s.startsWith('rest:'))).toBe('rest:5');
  });

  it('scores the full 120 and never a non-finite number', () => {
    expect(raw.baseScore).toBe(120);
    expect(finiteEverywhere(raw)).toBe(true);
    expect(Number.isFinite(computeHampiL2Score(raw, 40).displayScore)).toBe(true);
  });

  it('reports it in rows, leaps on each leg included', () => {
    const rows = hampiMeasuredRows(2, raw as unknown as Record<string, unknown>);
    const by = Object.fromEntries(rows.map(r => [r.label, r.value]));
    expect(by['Still landings · left leg']).toBe('5 of 5');
    expect(by['Leaps, both feet in the air (left · right)']).toBe('5 of 5 · 5 of 5');
    expect(by['Landed from a step instead']).toBe('0');
    expect(by['Gap between the rocks']).toBe('55% of leg length · a small leap');
    expect(by['First slide']).toBe('No slides');
    const tk = hampiTakeaway(2, raw as unknown as Record<string, unknown>);
    expect(tk.headline).toBe('10 of 10 still landings');
    expect(tk.tip).toBe('The temple climb is next: the widest gaps.');
  });
});

describe('Boulders of Hampi · Level 2 — the leap itself', () => {
  it('files a crossing stepped instead of leapt as a step: still landed, 2 points less, not a clean run', () => {
    const { raw } = run({ stepAt: [3] });
    expect(raw.crossings).toBe(10);
    expect(raw.stillLandings).toBe(10);
    expect(raw.crossingLog[2].leapt).toBe(false);
    expect(raw.crossingLog[2].points).toBeLessThanOrEqual(10);
    expect(raw.crossingLog[3].points).toBeGreaterThan(raw.crossingLog[2].points);
    expect(raw.steppedLandings).toBe(1);
    expect(raw.leaps).toBe(9);
    expect(raw.cleanRun).toBe(0);
    expect(raw.baseScore).toBeLessThan(120);
    const tk = hampiTakeaway(2, raw as unknown as Record<string, unknown>);
    expect(tk.tip).toBe('Make each crossing a small leap: both feet off the rock.');
  });

  it('counts a low leap (both feet only a few centimetres up) as a leap', () => {
    const { raw } = run({ leapLiftLL: 0.05 });
    expect(raw.leaps).toBe(10);
    expect(raw.stillLandings).toBe(10);
  });

  it('gives a leap the benefit of the doubt when the trailing ankle is hidden at the touch-down', () => {
    // The left ankle (27) drops out of view for a moment mid-round: no landing is turned into a step by it.
    const tucked = runWith(hiddenAnkle(createPerformer({ mode: 'leap' }), 27, now => now > 9000 && now < 9600));
    expect(tucked.raw.crossings).toBe(10);
    expect(tucked.raw.steppedLandings).toBe(0);
  });

  it('never lands a player still in the air (the landing foot must be back at the floor)', () => {
    const m = new HampiLandingMachine({ attempts: 2, gapLL: 0.55, firstU: 0.275, mode: 'leap', groundY: 3 });
    // Standing on the left leg on rock A (u 0.275), right foot up: the first rock settles and B lights.
    let t = 0;
    const frame = (o: Partial<LandFrame>): LandFrame => ({
      t, uL: 0.275, uR: 0.11, liftL: -0.13, liftR: 0.13, seenL: true, seenR: true, yL: 3, yR: 2.87, hipU: 0.25, shoulderU: 0.25, handsOnHips: true, ...o,
    });
    for (; t < 1500; t += 33) m.step(frame({}));
    expect(m.phase).toBe('lit');
    expect(m.target).toBe('B');
    // Hovering over rock B: the right foot the lower one, the left tucked up, both well above the floor, perfectly still.
    for (let i = 0; i < 40; i++, t += 33) {
      m.step(frame({ uR: -0.275, uL: -0.1, yR: 2.85, yL: 2.75, liftR: -0.1, liftL: 0.1, hipU: -0.2, shoulderU: -0.2 }));
    }
    expect(m.phase).toBe('lit');
    expect(m.airborne).toBe(true);
    // Down onto the rock: now it lands, a leap.
    for (let i = 0; i < 20; i++, t += 33) {
      m.step(frame({ uR: -0.275, uL: -0.1, yR: 3, yL: 2.87, liftR: -0.13, liftL: 0.13, hipU: -0.25, shoulderU: -0.25 }));
    }
    expect(m.phase).toBe('hold');
    expect(m.leaptNow).toBe(true);
  });

  it('weighs a stepped landing 2 points below a leap, and nothing else changes', () => {
    expect(crossingPoints('clean', 400, true)).toBe(12);
    expect(crossingPoints('clean', 400, false)).toBe(10);
    expect(crossingPoints('clean', 400, null)).toBe(12);
    expect(crossingPoints('unsettled', null, false)).toBe(4);
    expect(crossingPoints('slid', null, false)).toBe(2);
    expect(crossingPoints('missed', null, false)).toBe(0);
    expect(LANDING.FLIGHT_LL).toBeGreaterThan(LANDING.TRAIL_DOWN_LL);
  });
});

describe('Boulders of Hampi · Level 2 — what goes wrong', () => {
  it('files a free foot put down in the hold as a slide on that leg, and moves on', () => {
    const { raw } = run({ footDownAt: [3] });
    expect(raw.crossings).toBe(10);
    expect(raw.slides).toBe(1);
    expect(raw.slideFootDown).toBe(1);
    expect(raw.crossingLog[2].outcome).toBe('slid');
    expect(raw.crossingLog[2].leapt).toBe(true);
    expect(raw.firstSlideCrossing).toBe(3);
    expect(raw.cleanRun).toBe(0);
  });

  it('files a hand off the hip, and an extra hop, as slides', () => {
    expect(run({ handsAt: [2] }).raw.slideHandsOff).toBe(1);
    expect(run({ hopAt: [4] }).raw.slideHop).toBe(1);
  });

  it('files a landing that never goes still as not steady in time', () => {
    const { raw } = run({ wobbleAt: [5] });
    expect(raw.unsettledLandings).toBe(1);
    expect(raw.crossingLog[4].outcome).toBe('unsettled');
    expect(raw.crossingLog[4].settleSec).toBeUndefined();
  });

  it('files a crossing never made as missed, with no leap or step against it, and asks for it again', () => {
    const { raw } = run({ missAt: [2] });
    expect(raw.missed).toBe(1);
    expect(raw.crossingLog[1].outcome).toBe('missed');
    expect(raw.crossingLog[1].leapt).toBeUndefined();
    expect(raw.crossingLog[2].leg).toBe(raw.crossingLog[1].leg);
    expect(raw.crossings).toBe(10);
    expect(raw.steppedLandings).toBe(0);
  });

  it('three slides in a row bring a breather, and the round still completes', () => {
    const { raw } = run({ footDownAt: [6, 7, 8] });
    expect(raw.slides).toBe(3);
    expect(raw.restBreaks).toBe(2);
    expect(raw.crossings).toBe(10);
  });

  it('holds the round through a gap in tracking and still completes', () => {
    const { raw } = run({ gap: { from: 20000, to: 23000 } });
    expect(raw.crossings).toBe(10);
    expect(raw.heldMs).toBeGreaterThan(2000);
  });
});

describe('Boulders of Hampi · Level 2 — through a real camera', () => {
  for (const sigma of [0.002, 0.004]) {
    it(`a clean leaper stays clean, every leap a leap, with landmark jitter σ=${sigma}`, () => {
      const { raw } = runWith(jittery(createPerformer({ mode: 'leap' }), sigma, 11));
      expect(raw.crossings).toBe(10);
      expect(raw.slides).toBe(0);
      expect(raw.leaps).toBe(10);
      expect(raw.stillLandings).toBeGreaterThanOrEqual(9);
    });
  }

  it('at 15 frames a second', () => {
    const { raw } = run({}, { frameMs: 66 });
    expect(raw.crossings).toBe(10);
    expect(raw.leaps).toBe(10);
    expect(raw.stillLandings).toBe(10);
  });

  it('a slow, careful leaper is never rushed', () => {
    const { raw } = run({ reactMs: 2500, stepMs: 900, shiftMs: 600 });
    expect(raw.crossings).toBe(10);
    expect(raw.missed).toBe(0);
    expect(raw.leaps).toBe(10);
  });
});

describe('Boulders of Hampi · Level 2 — steps under camera noise', () => {
  it('a player who steps across is reported as stepping, through ordinary camera jitter', () => {
    for (const sigma of [0, 0.004]) {
      const { raw } = runWith(jittery(createPerformer({ mode: 'leap', stepAt: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }), sigma, 5));
      expect(raw.steppedLandings as number).toBeGreaterThanOrEqual(9);
      expect(raw.stillLandings).toBe(10);
    }
  });

  it('a player who leaps is never reported as stepping, even through heavy jitter', () => {
    const { raw } = runWith(jittery(createPerformer({ mode: 'leap' }), 0.008, 5));
    expect(raw.leaps).toBe(10);
    expect(raw.steppedLandings).toBe(0);
  });
});

describe('Boulders of Hampi · Level 2 — the report', () => {
  it('a run with no landings reads "Not measured" for the leaps, never a made-up number', () => {
    const rows = hampiMeasuredRows(2, { crossings: 0 });
    const by = Object.fromEntries(rows.map(r => [r.label, r.value]));
    expect(by['Leaps, both feet in the air (left · right)']).toBe(NOT_MEASURED);
    expect(by['Landed from a step instead']).toBe(NOT_MEASURED);
  });

  it('Level 1 rows carry no leap rows', () => {
    const rows = hampiMeasuredRows(1, {});
    expect(rows.some(r => /leap/i.test(r.label))).toBe(false);
  });
});
