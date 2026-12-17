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
  lampLight: vi.fn(),
  applauseSoft: vi.fn(),
  stumbleKnock: vi.fn(),
  playCalibrationBeep: vi.fn(),
  playCountdownTick: vi.fn(),
  playCountdownGo: vi.fn(),
  TABLA_BPM: 72,
}));

import { createActivityEngine } from './activity';
import { speak } from './audio';
import type { CalibrationData, RawGameData } from './types';
import { driveKathak, type DriveOptions } from '@/lib/kathak/kathak-test-driver';
import {
  PERFORMER_STEPS_PER_HALF, TEST_ASPECT, TEST_LL, createPerformer, testCalibration, type PerformerOptions,
} from '@/lib/kathak/kathak-test-body';

function run(opts: PerformerOptions = {}, drive: DriveOptions<CalibrationData> = {}) {
  const res = driveKathak<CalibrationData, RawGameData>(
    cb => createActivityEngine(cb),
    testCalibration(),
    createPerformer({ extraStepTurn: null, ...opts }),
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

describe('kathak-chakkar-l1 engine', () => {
  it('1. six calm, correct turns: six steady finishes, a clean run and 120 points', () => {
    const { raw } = run();
    expect(raw.steadyFinishes).toBe(6);
    expect(raw.leftSteady).toBe(3);
    expect(raw.rightSteady).toBe(3);
    expect(raw.stumbles).toBe(0);
    expect(raw.cleanRun).toBe(1);
    expect(raw.baseScore).toBe(120);
    expect(raw.bonusScore).toBe(0);
    expect(Math.abs((raw.leftTurnSec ?? 0) - 3.2)).toBeLessThanOrEqual(0.3);
    expect(Math.abs((raw.rightTurnSec ?? 0) - 3.2)).toBeLessThanOrEqual(0.3);
    for (const steps of [raw.leftSteps, raw.rightSteps]) {
      expect(steps).toBeGreaterThanOrEqual(PERFORMER_STEPS_PER_HALF - 2);
      expect(steps).toBeLessThanOrEqual(PERFORMER_STEPS_PER_HALF);
    }
    expect(raw.leftSettleSec).toBeLessThan(1);
    expect(raw.rightSettleSec).toBeLessThan(1);
    expect(raw.elapsedSec).toBeLessThanOrEqual(480);
  });

  it('2. the turns alternate starting to the left, each followed by a return half turn', () => {
    const { raw, stages } = run();
    expect(raw.turnLog.map(e => e.called)).toEqual(['left', 'right', 'left', 'right', 'left', 'right']);
    expect(raw.turnLog.map(e => e.actual)).toEqual(['left', 'right', 'left', 'right', 'left', 'right']);
    for (let n = 1; n <= 6; n++) {
      const i = stages.indexOf(`turning:${n}`);
      expect(stages.slice(i, i + 3)).toEqual([`turning:${n}`, `hold:${n}`, `return:${n}`]);
    }
  });

  it('3. an extra step after the stop is a stumble: no lamp, and only the stumbled-turn points', () => {
    const { raw } = run({ extraStepTurn: 4 });
    expect(raw.stumbleExtraSteps).toBe(1);
    expect(raw.turnLog[3].finish).not.toBe('steady');
    expect(raw.turnLog[3].points).toBe(2);
    expect(raw.steadyFinishes).toBe(5);
    expect(raw.firstStumbleAt).toBe('after-stop');
  });

  it('4. a step of 0.45 LL sideways during the turn is a sideways step', () => {
    const { raw } = run({ sideStepTurn: 2 });
    expect(raw.stumbleSideStep).toBe(1);
    expect(raw.turnLog[1].stumbles.map(s => s.type)).toEqual(['side-step']);
  });

  it('5. stopping side-on for three seconds is stopped mid-turn, at one quarter', () => {
    const { raw } = run({ stallTurn: 1 });
    expect(raw.stumbleStoppedMidTurn).toBe(1);
    const e = raw.stumbleLog.find(s => s.type === 'stopped-mid-turn');
    expect(e?.quarter).toBe(1);
    expect(raw.firstStumbleAt).toBe('quarter-1');
  });

  it('6. a hand out to the side on the way back counts apart and leaves the finish alone', () => {
    const { raw } = run({ chairTurn: 3, chairDuring: 'return' });
    expect(raw.returnSupportTouches).toBe(1);
    expect(raw.stumbleLog.filter(s => s.quarter === 'return')).toHaveLength(1);
    expect(raw.stumbleSupport).toBe(0);
    expect(raw.turnLog[2].finish).toBe('steady');
    expect(raw.turnLog[2].points).toBe(20);
    expect(raw.baseScore).toBe(120);
    expect(raw.cleanRun).toBe(0);
  });

  it('7. settling at 3.8 s is settled late (8 points, no lamp); at 2.5 s it is still steady', () => {
    const late = run({ settleAt: { turn: 1, ms: 3800 } }).raw;
    expect(late.turnLog[0].finish).toBe('settled-late');
    expect(late.turnLog[0].points).toBe(8);
    expect(late.steadyFinishes).toBe(5);
    const ok = run({ settleAt: { turn: 1, ms: 2500 } }).raw;
    expect(ok.turnLog[0].finish).toBe('steady');
    expect(ok.turnLog[0].settleSec).toBeLessThanOrEqual(3);
  });

  it('8. turning the wrong way counts under the side actually turned', () => {
    const { raw } = run({ wrongWayTurn: 2 });
    expect(raw.turnLog[1].called).toBe('right');
    expect(raw.turnLog[1].actual).toBe('left');
    expect(raw.wrongWayTurns).toBe(1);
    expect(raw.leftSteady).toBe(4);
    expect(raw.rightSteady).toBe(2);
  });

  it('9. tracking lost for two seconds mid-turn voids that turn; it is offered again', () => {
    const { raw } = run({ gapTurn: 2 });
    expect(raw.turnLog[1].offers).toBe(2);
    expect(raw.steadyFinishes).toBe(6);
    expect(raw.baseScore).toBe(120);
    expect(raw.stumbles).toBe(0);
    expect(raw.voidTurns).toBe(0);
  });

  it('10. a raised hand in a rest pauses for dizziness; lower then raise resumes; a second report ends kindly', () => {
    let firstDone = false;
    let stillDizzyAfterHoldingUp = false;
    const { raw } = run(
      {
        override: (cue, ms, p) => {
          if (cue.stage === 'rest' && cue.turn === 2 && !firstDone && ms >= 2000) return { ...p, arms: 'raised' };
          if (cue.stage === 'dizzy') {
            firstDone = true;
            if (ms < 3000 || (ms >= 4500 && ms < 6000)) return { ...p, arms: 'raised' };
            return p;
          }
          if (cue.stage === 'rest' && cue.turn === 4 && ms >= 2000) return { ...p, arms: 'raised' };
          return undefined;
        },
      },
      {
        hook: ({ hud, ms }) => {
          if (hud.stage === 'dizzy' && ms >= 2800 && ms < 2900) stillDizzyAfterHoldingUp = true;
        },
      },
    );
    expect(stillDizzyAfterHoldingUp).toBe(true);
    expect(raw.dizzinessPauses).toBe(2);
    expect(raw.cleanRun).toBe(0);
    // The resume raise was not a report: turns 2 and 3 were played before the second report.
    expect(raw.turnsFinished).toBe(3);
    expect(raw.turnLog).toHaveLength(3);
  });

  it('11. no movement after a call: the call repeats at 8 s and the turn is filed "not started" at 15 s', () => {
    const times: number[] = [];
    let enter = -1;
    let leave = -1;
    vi.mocked(speak).mockClear();
    const { raw } = run(
      { stillTurn: 1 },
      {
        hook: ({ hud, t }) => {
          if (hud.stage === 'turning' && hud.turn === 1 && enter < 0) enter = t;
          if (enter >= 0 && leave < 0 && hud.stage !== 'turning') leave = t;
          const calls = vi.mocked(speak).mock.calls.filter(c => c[0] === 'Turn to your left.').length;
          if (calls > times.length) times.push(t);
        },
      },
    );
    expect(raw.turnLog[0].finish).toBe('not-started');
    expect(raw.turnsStarted).toBe(5);
    expect(times.length).toBeGreaterThanOrEqual(2);
    expect(times[1] - enter).toBeGreaterThanOrEqual(8000);
    expect(times[1] - enter).toBeLessThan(8200);
    expect(leave - enter).toBeGreaterThanOrEqual(15000);
    expect(leave - enter).toBeLessThan(15200);
  });

  it('12. the 480-second cap files what was done', () => {
    const away = 0.5 + (0.6 * TEST_LL) / TEST_ASPECT;
    const { raw } = run(
      { override: (cue, _ms, p) => (cue.stage === 'ready' ? { ...p, hipX: away } : undefined) },
      { maxMs: 500000 },
    );
    expect(raw.elapsedSec).toBe(480);
    expect(raw.turnsStarted).toBe(0);
    expect(raw.baseScore).toBe(0);
  });

  it('13. every number is finite; with no settled finish to one side, that side has no settling key', () => {
    const { raw } = run({
      override: (cue, ms, p) => (cue.stage === 'hold' && cue.direction === 'right'
        ? { ...p, sway: 0.1 * Math.sin(2 * Math.PI * 1.5 * (ms / 1000)) } : undefined),
    });
    expect(allFinite(raw)).toBe(true);
    expect('rightSettleSec' in raw).toBe(false);
    expect(raw.leftSettleSec).toBeDefined();
    expect(raw.notSteady).toBe(3);
  });

  it('14. a pause through the shell in the middle of a hold voids that turn, which is repeated', () => {
    let pausedAt = -1;
    const { raw } = run({}, {
      hook: ({ hud, ms, t, engine }) => {
        if (pausedAt < 0 && hud.stage === 'hold' && hud.turn === 2 && ms >= 1500) {
          pausedAt = t;
          engine.pause();
        }
        if (pausedAt >= 0 && engine.isPaused() && t - pausedAt >= 2000) engine.resume();
      },
    });
    expect(pausedAt).toBeGreaterThan(0);
    expect(raw.turnLog[1].offers).toBe(2);
    expect(raw.steadyFinishes).toBe(6);
    expect(raw.pauseCount).toBe(1);
  });

  it('15. two different stumbles in one turn bring a safety pause', () => {
    const { raw } = run({ sideStepTurn: 2, chairTurn: 2 });
    expect(raw.safetyPauses).toBe(1);
    expect(raw.cleanRun).toBe(0);
  });

  it('16. a turn voided by a tracking gap keeps its stumble in the log and its type total', () => {
    const { raw } = run({
      chairTurn: 2,
      override: (() => {
        let holds = 0;
        let lastMs = Infinity;
        return (cue, ms) => {
          if (cue.stage !== 'hold' || cue.turn !== 2) return undefined;
          if (ms < lastMs) holds += 1;
          lastMs = ms;
          return holds === 1 && ms >= 1500 && ms < 3500 ? null : undefined;
        };
      })(),
    });
    expect(raw.turnLog[1].offers).toBe(2);
    expect(raw.safetyPauses).toBe(0);
    const turn2 = raw.stumbleLog.filter(s => s.turn === 2 && s.type === 'support');
    expect(turn2.length).toBe(2);
    expect(raw.stumbleSupport).toBe(2);
  });

  it('17. feet closed only after standing still for a second: settled from the moment they are together', () => {
    const { raw } = run({ feetLateTurn: 1 });
    const s = raw.turnLog[0].settleSec ?? 0;
    expect(s).toBeGreaterThanOrEqual(1.3);
    expect(s).toBeLessThanOrEqual(1.8);
    expect(raw.turnLog[0].finish).toBe('steady');
  });
});
