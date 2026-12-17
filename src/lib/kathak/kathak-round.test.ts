import { describe, expect, it } from 'vitest';
import {
  FULL_TURN_TIMEOUT_MS, KathakRound, LEVEL1_PLAN, LEVEL1_SCRIPT, LEVEL2_PLAN, LEVEL2_SCRIPT, LEVEL3_PLAN, LEVEL3_SCRIPT,
  LEVEL3_ROUND_CAP_MS, STAGE_ENDING_MS, STAGE_TURN_TIMEOUT_MS,
  type KathakRoundOptions, type RoundEffect,
} from './kathak-round';
import { TEST_ASPECT, createPerformer, testCalibration, type PerformerOptions } from './kathak-test-body';

const FRAME = 33;

type Level = 1 | 2 | 3;

const LEVEL_OPTS: Record<Level, Omit<KathakRoundOptions, 'cal' | 'aspect'>> = {
  1: { plan: LEVEL1_PLAN, script: LEVEL1_SCRIPT },
  2: { plan: LEVEL2_PLAN, script: LEVEL2_SCRIPT, turnTimeoutMs: FULL_TURN_TIMEOUT_MS, recordHands: true },
  3: {
    plan: LEVEL3_PLAN, script: LEVEL3_SCRIPT, turnTimeoutMs: STAGE_TURN_TIMEOUT_MS, recordHands: true,
    roundCapMs: LEVEL3_ROUND_CAP_MS, endingMs: STAGE_ENDING_MS,
  },
};

const PERFORMER: Record<Level, PerformerOptions> = {
  1: {},
  2: { turnDeg: 360 },
  3: { turnDeg: 360, thenBack: true },
};

/** Steps the round directly with the scripted performer, which reads the round's own HUD. */
function runRound(level: Level, opts: PerformerOptions = {}) {
  const round = new KathakRound({ ...LEVEL_OPTS[level], cal: testCalibration(), aspect: TEST_ASPECT });
  const performer = createPerformer({ extraStepTurn: null, ...PERFORMER[level], ...opts });
  const effects: (RoundEffect & { t: number })[] = round.start(0).map(e => ({ ...e, t: 0 }));
  const stages: string[] = [];
  let key = '';
  let since = 0;
  for (let t = FRAME; t < 700000 && !round.done; t += FRAME) {
    const h = round.hud();
    const k = `${h.stage}:${h.turn}`;
    if (k !== key) {
      key = k;
      since = t;
      stages.push(k);
    }
    for (const e of round.step(t, performer.frame(h, t - since))) effects.push({ ...e, t });
  }
  if (!round.done) throw new Error(`round did not complete; last stages: ${stages.slice(-6).join(' ')}`);
  return { s: round.summary(), effects, stages };
}

describe('kathak round: a turn that reverses (Level 3)', () => {
  it('a full turn left then a full turn right: eight quarters, a turning point after four, two timed segments', () => {
    const { s, effects } = runRound(3);
    const e = s.turnLog[0];
    expect(e.called).toBe('left');
    expect(e.quarters).toBe(8);
    expect(e.finish).toBe('steady');
    expect(e.segments?.map(g => g.dir)).toEqual(['left', 'right']);
    expect(e.noChange).toBe(false);
    for (const g of e.segments ?? []) {
      // 45 degrees a second, 18 degrees past square to 18 degrees short of it.
      expect(Math.abs((g.turnSec ?? 0) - 7.2)).toBeLessThanOrEqual(0.3);
      expect(g.steps).toBeGreaterThanOrEqual(14);
      expect(g.steps).toBeLessThanOrEqual(16);
    }
    expect(e.turningPointSec).toBeDefined();
    expect(e.changePauseSec).toBeGreaterThan(0);
    expect(e.changePauseSec).toBeLessThan(2.5);
    // The turning point falls between the turn start and the stop.
    expect(e.turningPointSec ?? 0).toBeGreaterThan(e.startSec ?? Infinity);
    expect(s.turningPoints).toBe(6);
    expect(s.changedTurns).toBe(6);
    expect(s.noChangeTurns).toBe(0);
    // The roll and "And back." at every turning point, before that turn's closing stroke.
    expect(effects.filter(x => x.kind === 'change-roll')).toHaveLength(6);
    expect(effects.filter(x => x.kind === 'speak' && x.text === 'And back.')).toHaveLength(6);
  });

  it('a second turn the same way still completes, flagged as not changing direction', () => {
    const { s } = runRound(3, { noChangeTurn: 2 });
    const e = s.turnLog[1];
    expect(e.called).toBe('right');
    expect(['steady', 'settled-late', 'not-steady']).toContain(e.finish);
    expect(e.segments?.map(g => g.dir)).toEqual(['right', 'right']);
    expect(e.noChange).toBe(true);
    expect(s.noChangeTurns).toBe(1);
    expect(s.changedTurns).toBe(5);
  });

  it('standing facing the camera at the turning point for 3 seconds is stopped mid-turn, at the change', () => {
    const { s } = runRound(3, { changeStallTurn: 1 });
    const stall = s.stumbleLog.find(x => x.type === 'stopped-mid-turn');
    expect(stall?.quarter).toBe('change');
    expect(stall?.turn).toBe(1);
    expect(s.firstStumbleAt).toBe('change');
    expect(s.stumbleStoppedMidTurn).toBe(1);
    expect(s.turnLog[0].finish).not.toBe('steady');
  });
});

describe('kathak round: Levels 1 and 2 are unchanged', () => {
  for (const level of [1, 2] as const) {
    it(`Level ${level}: no change stage, no segments, no change counts, the same clean run`, () => {
      const { s, stages, effects } = runRound(level);
      expect(s.steadyFinishes).toBe(6);
      expect(s.baseScore).toBe(120);
      expect(s.cleanRun).toBe(1);
      expect(stages.some(x => x.startsWith('change'))).toBe(false);
      expect(effects.some(x => x.kind === 'change-roll')).toBe(false);
      expect(s.turnLog.some(e => 'segments' in e || 'noChange' in e || 'turningPointSec' in e)).toBe(false);
      expect('turningPoints' in s || 'noChangeTurns' in s || 'changedTurns' in s).toBe(false);
      expect(s.turnLog.map(e => e.quarters)).toEqual(Array(6).fill(level === 1 ? 2 : 4));
      expect(Math.abs((s.leftTurnSec ?? 0) - (level === 1 ? 3.2 : 7.2))).toBeLessThanOrEqual(0.3);
    });
  }
});
