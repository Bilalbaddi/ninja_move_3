import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/kathak/kathak-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  tablaStroke: vi.fn(),
  tablaClosingStroke: vi.fn(),
  tablaChangeRoll: vi.fn(),
  startTablaRhythm: vi.fn(),
  stopTablaRhythm: vi.fn(),
  tablaRhythmPlaying: vi.fn(() => false),
  bellsRingClean: vi.fn(),
  bellsJangle: vi.fn(),
  bellsStep: vi.fn(),
  ghungrooRingClean: vi.fn(),
  ghungrooJangle: vi.fn(),
  ghungrooStep: vi.fn(),
  bellsTyingOn: vi.fn(),
  startHarmoniumDrone: vi.fn(),
  stopHarmoniumDrone: vi.fn(),
  lampLight: vi.fn(),
  applauseSoft: vi.fn(),
  applauseWarm: vi.fn(),
  applauseRipple: vi.fn(),
  applauseHall: vi.fn(),
  applauseOvation: vi.fn(),
  hallMurmurFade: vi.fn(),
  setHallEcho: vi.fn(),
  stumbleKnock: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  TABLA_BPM: 72,
}));

import { createActivityEngine } from './activity';
import { applauseOvation, speak, tablaChangeRoll, tablaClosingStroke } from './audio';
import type { CalibrationData, RawGameData } from './types';
import { median } from '@/lib/kathak/kathak-geometry';
import { driveKathak, type DriveOptions } from '@/lib/kathak/kathak-test-driver';
import {
  PERFORMER_STEPS_PER_HALF, createPerformer, testCalibration, type PerformerOptions,
} from '@/lib/kathak/kathak-test-body';

function run(opts: PerformerOptions = {}, drive: DriveOptions<CalibrationData> = {}) {
  const res = driveKathak<CalibrationData, RawGameData>(
    cb => createActivityEngine(cb),
    testCalibration(),
    createPerformer({ extraStepTurn: null, turnDeg: 360, thenBack: true, ...opts }),
    drive,
  );
  if (!res.raw) throw new Error(`round did not complete; last stages: ${res.stages.slice(-6).join(' ')}`);
  return { raw: res.raw, stages: res.stages, huds: res.huds };
}

function allFinite(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(allFinite);
  if (v && typeof v === 'object') return Object.values(v).every(allFinite);
  return true;
}

describe('kathak-chakkar-l3 engine', () => {
  it('1. six calm, correct stage turns: six steady finishes, a clean run, 120 points, six segments each way', () => {
    const { raw } = run();
    expect(raw.gameId).toBe('kathak-chakkar-l3');
    expect(raw.level).toBe(3);
    expect(raw.turnSize).toBe('double');
    expect(raw.steadyFinishes).toBe(6);
    expect(raw.stumbles).toBe(0);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.bonusScore).toBe(0);
    expect(raw.handsJoined).toBe(6);
    expect(raw.turningPoints).toBe(6);
    expect(raw.changedTurns).toBe(6);
    expect(raw.noChangeTurns).toBe(0);
    const segs = raw.turnLog.flatMap(e => e.segments ?? []);
    expect(segs.filter(s => s.dir === 'left')).toHaveLength(6);
    expect(segs.filter(s => s.dir === 'right')).toHaveLength(6);
    // 45 degrees a second, from 18 degrees past square to 18 degrees short of it: 324 / 45.
    for (const s of segs) expect(Math.abs((s.turnSec ?? 0) - 7.2)).toBeLessThanOrEqual(0.3);
    expect(Math.abs((raw.leftTurnSec ?? 0) - 7.2)).toBeLessThanOrEqual(0.3);
    expect(Math.abs((raw.rightTurnSec ?? 0) - 7.2)).toBeLessThanOrEqual(0.3);
    for (const steps of [raw.leftSteps, raw.rightSteps]) {
      expect(steps).toBeGreaterThanOrEqual(2 * PERFORMER_STEPS_PER_HALF - 2);
      expect(steps).toBeLessThanOrEqual(2 * PERFORMER_STEPS_PER_HALF);
    }
    expect(raw.turnLog.every(e => e.quarters === 8 && e.changePauseSec !== undefined)).toBe(true);
    expect(raw.elapsedSec).toBeLessThanOrEqual(600);
    expect('returnSupportTouches' in raw).toBe(false);
    // Six lamps: the standing ovation.
    expect(vi.mocked(applauseOvation)).toHaveBeenCalled();
  });

  it('2. stage turns alternate from the left; the roll and "And back." at every turning point; the tabla stops only after the turn back', () => {
    vi.mocked(tablaChangeRoll).mockClear();
    vi.mocked(tablaClosingStroke).mockClear();
    vi.mocked(speak).mockClear();
    const { raw, stages } = run();
    expect(raw.turnLog.map(e => e.called)).toEqual(['left', 'right', 'left', 'right', 'left', 'right']);
    expect(raw.turnLog.map(e => e.segments?.map(s => s.dir))).toEqual([
      ['left', 'right'], ['right', 'left'], ['left', 'right'], ['right', 'left'], ['left', 'right'], ['right', 'left'],
    ]);
    expect(vi.mocked(tablaChangeRoll)).toHaveBeenCalledTimes(6);
    expect(vi.mocked(speak).mock.calls.filter(c => c[0] === 'And back.')).toHaveLength(6);
    expect(vi.mocked(speak).mock.calls.filter(c => c[0] === 'Turn to your left, then back.')).toHaveLength(3);
    expect(vi.mocked(tablaClosingStroke)).toHaveBeenCalledTimes(6);
    // Each roll comes before that turn's closing stroke, and after the previous one.
    const rolls = vi.mocked(tablaChangeRoll).mock.invocationCallOrder;
    const strokes = vi.mocked(tablaClosingStroke).mock.invocationCallOrder;
    for (let i = 0; i < 6; i++) {
      expect(rolls[i]).toBeLessThan(strokes[i]);
      if (i > 0) expect(rolls[i]).toBeGreaterThan(strokes[i - 1]);
    }
    for (let n = 1; n <= 6; n++) {
      const i = stages.indexOf(`turning:${n}`);
      expect(stages.slice(i, i + 4)).toEqual([`turning:${n}`, `change:${n}`, `turning:${n}`, `hold:${n}`]);
    }
  });

  it('3. a stage turn whose second full turn goes the same way is counted, and filed under the direction turned', () => {
    const { raw } = run({ noChangeTurn: 2 });
    expect(raw.noChangeTurns).toBe(1);
    expect(raw.changedTurns).toBe(5);
    expect(raw.turnLog[1].noChange).toBe(true);
    expect(raw.turnLog[1].segments?.map(s => s.dir)).toEqual(['right', 'right']);
    const segs = raw.turnLog.flatMap(e => e.segments ?? []);
    expect(segs.filter(s => s.dir === 'right')).toHaveLength(7);
    expect(segs.filter(s => s.dir === 'left')).toHaveLength(5);
    expect(raw.turnsFinished).toBe(6);
  });

  it('4. standing at the turning point is stopped mid-turn, at the change', () => {
    const { raw } = run({ changeStallTurn: 1 });
    expect(raw.stumbleStoppedMidTurn).toBe(1);
    expect(raw.firstStumbleAt).toBe('change');
    expect(raw.stumbleLog[0].quarter).toBe('change');
    expect(raw.turnLog[0].finish).not.toBe('steady');
    expect(raw.cleanRun).toBe(0);
  });

  it('5. an extra step after the stop: one extra-steps stumble and no lamp for that turn', () => {
    const { raw } = run({ extraStepTurn: 4 });
    expect(raw.stumbleExtraSteps).toBe(1);
    expect(raw.turnLog[3].stumbles.map(s => s.type)).toEqual(['extra-steps']);
    expect(raw.turnLog[3].finish).not.toBe('steady');
    expect(raw.turnLog[3].points).toBe(2);
    expect(raw.steadyFinishes).toBe(5);
    expect(raw.firstStumbleAt).toBe('after-stop');
  });

  it('6. a stage turn not come round within 90 seconds is filed not finished, with the stumble', () => {
    let enter = -1;
    let leave = -1;
    const { raw } = run(
      {
        override: (cue, ms, p) => {
          if (cue.stage !== 'turning' || cue.turn !== 1) return undefined;
          const e = ms - 1500;
          if (e < 0) return p;
          // Up to 115 degrees, then rocking slowly between 100 and 130: moving, but never coming round.
          const reach = (115 / 45) * 1000;
          const angle = e < reach ? (e / 1000) * 45 : 115 + 15 * Math.sin(((e - reach) / 3000) * 2 * Math.PI);
          return { ...p, angle };
        },
      },
      {
        hook: ({ hud, t }) => {
          if (hud.stage === 'turning' && hud.turn === 1 && enter < 0) enter = t;
          if (enter >= 0 && leave < 0 && hud.stage !== 'turning') leave = t;
        },
      },
    );
    expect(raw.turnLog[0].finish).toBe('not-finished');
    expect(raw.turnLog[0].points).toBe(0);
    expect(raw.turnLog[0].stumbles.map(s => s.type)).toContain('stopped-mid-turn');
    expect(raw.stumbleStoppedMidTurn).toBe(1);
    expect(leave - enter).toBeGreaterThanOrEqual(90000);
    expect(leave - enter).toBeLessThan(93000);
    expect(raw.turnsFinished).toBe(5);
    expect(raw.turningPoints).toBe(5);
  });

  it('7. settling is grouped by the direction of the last segment', () => {
    // Turns 1 and 3 start left and end right; both settle late.
    const { raw } = run({
      override: (cue, ms, p) => (cue.stage === 'hold' && (cue.turn === 1 || cue.turn === 3) && ms < 2300
        ? { ...p, sway: 0.1 * Math.sin(2 * Math.PI * 1.5 * (ms / 1000)) } : undefined),
    });
    const lastDir = (i: number) => raw.turnLog[i].segments?.at(-1)?.dir;
    const settles = (d: 'left' | 'right') => raw.turnLog.flatMap((e, i) =>
      lastDir(i) === d && e.settleSec !== undefined ? [e.settleSec] : []);
    expect(settles('right')).toHaveLength(3);
    expect(settles('left')).toHaveLength(3);
    expect(raw.rightSettleSec).toBeCloseTo(median(settles('right')) ?? NaN, 1);
    expect(raw.leftSettleSec).toBeCloseTo(median(settles('left')) ?? NaN, 1);
    expect((raw.rightSettleSec ?? 0) - (raw.leftSettleSec ?? 0)).toBeGreaterThan(1);
  });

  it('8. a raised hand in a rest pauses for dizziness; lower then raise resumes the performance', () => {
    let reported = false;
    const { raw } = run({
      override: (cue, ms, p) => {
        if (cue.stage === 'rest' && cue.turn === 2 && !reported && ms >= 2000) return { ...p, arms: 'raised' };
        if (cue.stage === 'dizzy') {
          reported = true;
          if (ms < 3000 || (ms >= 4500 && ms < 6000)) return { ...p, arms: 'raised' };
          return p;
        }
        return undefined;
      },
    });
    expect(reported).toBe(true);
    expect(raw.dizzinessPauses).toBe(1);
    expect(raw.turnsFinished).toBe(6);
    expect(raw.cleanRun).toBe(0);
  });

  it('9. every number in the raw data is finite', () => {
    const { raw } = run({ extraStepTurn: 5, handsAtSidesTurn: 1, noChangeTurn: 3 });
    expect(allFinite(raw)).toBe(true);
  });
});
