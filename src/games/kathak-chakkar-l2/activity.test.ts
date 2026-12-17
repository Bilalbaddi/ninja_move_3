import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/kathak/kathak-audio', () => ({
  speak: vi.fn(() => true),
  cancelAllSpeech: vi.fn(),
  tablaStroke: vi.fn(),
  tablaClosingStroke: vi.fn(),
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
  stumbleKnock: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  TABLA_BPM: 72,
}));

import { createActivityEngine } from './activity';
import { speak } from './audio';
import type { CalibrationData, RawGameData } from './types';
import { createActivityEngine as createL1Engine } from '@/games/kathak-chakkar-l1/activity';
import type { RawGameData as L1Raw } from '@/games/kathak-chakkar-l1/types';
import { IDX } from '@/lib/kathak/kathak-geometry';
import { LINES } from '@/lib/kathak/kathak-round';
import { driveKathak, type DriveOptions } from '@/lib/kathak/kathak-test-driver';
import {
  PERFORMER_STEPS_PER_HALF, createPerformer, testCalibration, type PerformerOptions,
} from '@/lib/kathak/kathak-test-body';

function run(opts: PerformerOptions = {}, drive: DriveOptions<CalibrationData> = {}) {
  const res = driveKathak<CalibrationData, RawGameData>(
    cb => createActivityEngine(cb),
    testCalibration(),
    createPerformer({ extraStepTurn: null, turnDeg: 360, ...opts }),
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

describe('kathak-chakkar-l2 engine', () => {
  it('1. six calm, correct full turns: six steady finishes, hands joined, a clean run and 120 points', () => {
    const { raw } = run();
    expect(raw.gameId).toBe('kathak-chakkar-l2');
    expect(raw.level).toBe(2);
    expect(raw.turnSize).toBe('full');
    expect(raw.steadyFinishes).toBe(6);
    expect(raw.leftSteady).toBe(3);
    expect(raw.rightSteady).toBe(3);
    expect(raw.stumbles).toBe(0);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.bonusScore).toBe(0);
    expect(raw.handsJoined).toBe(6);
    expect(raw.handsNotJoined).toBe(0);
    expect(raw.handsNotChecked).toBe(0);
    // 45 degrees a second, from 18 degrees past square to 18 degrees short of it: 324 / 45.
    expect(Math.abs((raw.leftTurnSec ?? 0) - 7.2)).toBeLessThanOrEqual(0.3);
    expect(Math.abs((raw.rightTurnSec ?? 0) - 7.2)).toBeLessThanOrEqual(0.3);
    for (const steps of [raw.leftSteps, raw.rightSteps]) {
      expect(steps).toBeGreaterThanOrEqual(2 * PERFORMER_STEPS_PER_HALF - 2);
      expect(steps).toBeLessThanOrEqual(2 * PERFORMER_STEPS_PER_HALF);
    }
    expect(raw.turnLog.every(e => e.quarters === 4)).toBe(true);
    expect(raw.elapsedSec).toBeLessThanOrEqual(480);
    expect('returnSupportTouches' in raw).toBe(false);
  });

  it('2. the turns alternate starting to the left, and there is no return half turn', () => {
    const { raw, stages } = run();
    expect(raw.turnLog.map(e => e.called)).toEqual(['left', 'right', 'left', 'right', 'left', 'right']);
    expect(raw.turnLog.map(e => e.actual)).toEqual(['left', 'right', 'left', 'right', 'left', 'right']);
    expect(stages.some(s => s.startsWith('return'))).toBe(false);
    for (let n = 1; n <= 5; n++) {
      const i = stages.indexOf(`turning:${n}`);
      expect(stages.slice(i, i + 3)).toEqual([`turning:${n}`, `hold:${n}`, `rest:${n + 1}`]);
    }
  });

  it('3. hands left at the sides: still a steady finish and 20 points, recorded as not joined, with the kind reminder', () => {
    vi.mocked(speak).mockClear();
    const { raw } = run({ handsAtSidesTurn: 2 });
    expect(raw.turnLog[1].finish).toBe('steady');
    expect(raw.turnLog[1].points).toBe(20);
    expect(raw.turnLog[1].hands).toBe('not-joined');
    expect(raw.handsNotJoined).toBe(1);
    expect(raw.handsJoined).toBe(5);
    expect(raw.baseScore).toBe(120);
    expect(raw.cleanRun).toBe(1);
    const reminders = vi.mocked(speak).mock.calls.filter(c => c[0] === LINES.handsReminder);
    expect(reminders).toHaveLength(1);
  });

  it('3b. both wrists hidden at the finish: the hands are not checked, and the finish is the same', () => {
    const { raw } = run({
      override: (cue, _ms, p) => (cue.stage === 'hold' && cue.turn === 3
        ? { ...p, visibility: { [IDX.L_WRIST]: 0.2, [IDX.R_WRIST]: 0.2 } } : undefined),
    });
    expect(raw.turnLog[2].hands).toBe('not-checked');
    expect(raw.turnLog[2].finish).toBe('steady');
    expect(raw.handsNotChecked).toBe(1);
    expect(raw.handsJoined).toBe(5);
    expect(raw.baseScore).toBe(120);
  });

  it('4. a stall with the back to the camera, halfway round, is stopped mid-turn at quarter-2', () => {
    const { raw } = run({ stallTurn: 1, stallAtMs: 4000 });
    expect(raw.stumbleStoppedMidTurn).toBe(1);
    expect(raw.stumbleLog.find(s => s.type === 'stopped-mid-turn')?.quarter).toBe(2);
    expect(raw.firstStumbleAt).toBe('quarter-2');
    expect(raw.turnLog[0].finish).not.toBe('steady');
    expect(raw.cleanRun).toBe(0);
  });

  it('5. an extra step after the stop and a sideways step, each on its own turn: one of each', () => {
    const { raw } = run({ extraStepTurn: 4, sideStepTurn: 2 });
    expect(raw.stumbleExtraSteps).toBe(1);
    expect(raw.stumbleSideStep).toBe(1);
    expect(raw.turnLog[3].stumbles.map(s => s.type)).toEqual(['extra-steps']);
    expect(raw.turnLog[1].stumbles.map(s => s.type)).toEqual(['side-step']);
    expect(raw.stumbles).toBe(2);
    expect(raw.safetyPauses).toBe(0);
  });

  it('6. a turn that never comes round within 45 seconds is filed not finished, with the stumble', () => {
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
    // 45 seconds from the start of the turn (which comes about 1.5 s after "go").
    expect(leave - enter).toBeGreaterThanOrEqual(45000);
    expect(leave - enter).toBeLessThan(48000);
    expect(raw.turnsFinished).toBe(5);
  });

  it('7. a raised hand in a rest pauses for dizziness; lower then raise resumes the rehearsal', () => {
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

  it('8. every number in the raw data is finite', () => {
    const { raw } = run({ extraStepTurn: 5, handsAtSidesTurn: 1 });
    expect(allFinite(raw)).toBe(true);
  });
});

describe('kathak hands record is off for Level 1', () => {
  it('a Level 1 run carries no hands record and the same finishes as before', () => {
    const res = driveKathak<CalibrationData, L1Raw>(
      cb => createL1Engine(cb),
      testCalibration(),
      createPerformer({ extraStepTurn: null }),
    );
    const raw = res.raw;
    expect(raw).not.toBeNull();
    expect('handsJoined' in (raw ?? {})).toBe(false);
    expect(raw?.turnLog.some(e => 'hands' in e)).toBe(false);
    expect(raw?.steadyFinishes).toBe(6);
    expect(raw?.baseScore).toBe(120);
  });
});
