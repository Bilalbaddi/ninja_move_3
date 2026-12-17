import { describe, expect, it } from 'vitest';
import { NOT_MEASURED, kathakMeasuredRows, kathakTakeaway } from './kathak-report';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { getGameConfig } from '@/config/games';

const base = {
  gameId: 'kathak-chakkar-l1', level: 1, turnSize: 'half', elapsedSec: 214.3, turnsPlanned: 6,
  turnsStarted: 6, turnsFinished: 6, steadyFinishes: 0, leftSteady: 0, rightSteady: 0, settledLate: 0, notSteady: 0,
  stumbles: 0, stumbleExtraSteps: 0, stumbleSideStep: 0, stumbleStoppedMidTurn: 0, stumbleSupport: 0,
  returnSupportTouches: 0, wrongWayTurns: 0, voidTurns: 0, dizzinessPauses: 0, safetyPauses: 0, cleanRun: 0,
  pauseCount: 0, pausedTotalMs: 0, baseScore: 0, bonusScore: 0, turnLog: [], stumbleLog: [],
};

/** Six steady finishes. */
const STEADY: Record<string, unknown> = {
  ...base, steadyFinishes: 6, leftSteady: 3, rightSteady: 3, cleanRun: 1, baseScore: 120,
  leftTurnSec: 3.2, rightTurnSec: 3.3, leftSteps: 7, rightSteps: 7, leftSettleSec: 0.6, rightSettleSec: 0.7,
};

/** A clear left-right gap in turn time, and two stumbles (one extra step, one sideways step). */
const GAP: Record<string, unknown> = {
  ...base, steadyFinishes: 3, leftSteady: 3, rightSteady: 0, notSteady: 1, stumbles: 2,
  stumbleExtraSteps: 1, stumbleSideStep: 1, firstStumbleAt: 'quarter-1', baseScore: 60 + 8 + 2 + 2,
  leftTurnSec: 3.2, rightTurnSec: 4.4, leftSteps: 6, rightSteps: 9, leftSettleSec: 0.8, rightSettleSec: 2.4,
  returnSupportTouches: 1,
};

/** No finish settled. */
const UNSETTLED: Record<string, unknown> = {
  ...base, notSteady: 6, baseScore: 48, leftTurnSec: 3.5, rightTurnSec: 3.6, leftSteps: 8, rightSteps: 8,
};

/** No turn started. */
const NONE: Record<string, unknown> = { ...base, turnsStarted: 0, turnsFinished: 0, elapsedSec: 480 };

describe('kathak takeaway', () => {
  it('six steady finishes: even both ways, and the next level as the tip', () => {
    const t = kathakTakeaway(1, STEADY);
    expect(t.headline).toBe('6 of 6 steady finishes');
    expect(t.stat).toEqual({ value: '0.7 s', label: 'Settling time', note: 'Even both ways', tone: 'good' });
    expect(t.tip).toBe('Level 2 is the full turn.');
  });

  it('a gap and two stumbles: the slower side is named, and a tie goes to the first stumble type', () => {
    const t = kathakTakeaway(1, GAP);
    expect(t.headline).toBe('3 of 6 steady finishes');
    expect(t.stat).toEqual({ value: '2.4 s', label: 'Settling time', note: 'Slower after right turns', tone: 'watch' });
    expect(t.tip).toBe('Feet together, then stay planted.');
  });

  it('no settled finish: no stat, and the stillness tip', () => {
    const t = kathakTakeaway(1, UNSETTLED);
    expect(t.stat).toBeNull();
    expect(t.tip).toBe('Join your hands, then let the body go quiet.');
  });

  it('one side measured', () => {
    const t = kathakTakeaway(1, { ...STEADY, rightSettleSec: undefined });
    expect(t.stat?.note).toBe('One side measured');
    expect(t.stat?.value).toBe('0.6 s');
  });

  it('the most frequent stumble type wins over the order', () => {
    const t = kathakTakeaway(1, { ...GAP, stumbleSupport: 2 });
    expect(t.tip).toBe('Turn a little slower, with the chair close.');
  });
});

describe('kathak measured rows', () => {
  for (const [name, raw] of Object.entries({ STEADY, GAP, UNSETTLED, NONE })) {
    it(`${name}: sixteen rows, unique labels, no degree sign and no ms`, () => {
      const rows = kathakMeasuredRows(1, raw);
      expect(rows).toHaveLength(16);
      expect(new Set(rows.map(r => r.label)).size).toBe(16);
      for (const r of rows) {
        expect(r.value).not.toMatch(/°/);
        expect(r.value).not.toMatch(/\bms\b/);
        expect(r.label).not.toMatch(/°/);
      }
    });
  }

  it('the gap row names the slower side; the support row adds the return', () => {
    const rows = Object.fromEntries(kathakMeasuredRows(1, GAP).map(r => [r.label, r.value]));
    expect(rows['Left and right']).toBe('Turning right took 1.2 s longer');
    expect(rows['Turn size']).toBe('Half turn');
    expect(rows['Steps per turn · to the right']).toBe('9 steps');
    expect(rows['Touched the support']).toBe('0, and 1 on the way back');
    expect(rows['First stumble']).toBe('Half turn, a quarter of the way round');
  });

  it('close turn times read as within; a side with no settled finish reads not measured', () => {
    const steady = Object.fromEntries(kathakMeasuredRows(1, STEADY).map(r => [r.label, r.value]));
    expect(steady['Left and right']).toBe('Within 0.1 s of each other');
    expect(steady['First stumble']).toBe('None');
    const unsettled = Object.fromEntries(kathakMeasuredRows(1, UNSETTLED).map(r => [r.label, r.value]));
    expect(unsettled['Settling time · after left turns']).toBe(NOT_MEASURED);
    expect(unsettled['Settling time · after right turns']).toBe(NOT_MEASURED);
    const none = Object.fromEntries(kathakMeasuredRows(1, NONE).map(r => [r.label, r.value]));
    expect(none['Turn time · to the left']).toBe(NOT_MEASURED);
    expect(none['Left and right']).toBe(NOT_MEASURED);
    expect(none['Steady finishes']).toBe('0 of 6');
  });

  it('the report model routes the level to these rows', () => {
    expect(measuredRowsFor('kathak-chakkar-l1', STEADY)).toEqual(kathakMeasuredRows(1, STEADY));
  });
});

describe('kathak score card inputs', () => {
  const config = getGameConfig('kathak-chakkar-l1');

  it('a steady run has a score and a Muscle Age; a run with no turn started has neither', () => {
    expect(config).toBeDefined();
    const steady = scoreCardInputsFor(config!, STEADY, 45);
    expect(steady?.score).not.toBeNull();
    expect(steady?.muscleAge).not.toBeNull();
    expect(steady?.takeaway?.headline).toBe('6 of 6 steady finishes');
    const none = scoreCardInputsFor(config!, NONE, 45);
    expect(none?.score).toBeNull();
    expect(none?.muscleAge).toBeNull();
    expect(none?.shortfall?.eventNoun).toBe('turns');
  });
});

// ---------------------------------------------------------------------------
// Level 2 (Dress Rehearsal)
// ---------------------------------------------------------------------------

const base2 = {
  gameId: 'kathak-chakkar-l2', level: 2, turnSize: 'full', elapsedSec: 176.4, turnsPlanned: 6,
  turnsStarted: 6, turnsFinished: 6, steadyFinishes: 0, leftSteady: 0, rightSteady: 0, settledLate: 0, notSteady: 0,
  stumbles: 0, stumbleExtraSteps: 0, stumbleSideStep: 0, stumbleStoppedMidTurn: 0, stumbleSupport: 0,
  handsJoined: 0, handsNotJoined: 0, handsNotChecked: 0,
  wrongWayTurns: 0, voidTurns: 0, dizzinessPauses: 0, safetyPauses: 0, cleanRun: 0,
  pauseCount: 0, pausedTotalMs: 0, baseScore: 0, bonusScore: 0, turnLog: [], stumbleLog: [],
};

/** Six steady finishes, hands joined each time. */
const STEADY2: Record<string, unknown> = {
  ...base2, steadyFinishes: 6, leftSteady: 3, rightSteady: 3, cleanRun: 1, baseScore: 120, handsJoined: 6,
  leftTurnSec: 7.2, rightTurnSec: 7.3, leftSteps: 15, rightSteps: 16, leftSettleSec: 0.6, rightSettleSec: 0.7,
};

/** Six steady finishes, one with the hands at the sides. */
const HANDS2: Record<string, unknown> = { ...STEADY2, handsJoined: 5, handsNotJoined: 1 };

/** A stall with the back to the camera on the first turn. */
const STALL2: Record<string, unknown> = {
  ...STEADY2, steadyFinishes: 5, leftSteady: 2, notSteady: 1, stumbles: 1, stumbleStoppedMidTurn: 1, cleanRun: 0,
  firstStumbleAt: 'quarter-2', baseScore: 102, handsJoined: 6,
};

/** No turn started. */
const NONE2: Record<string, unknown> = { ...base2, turnsStarted: 0, turnsFinished: 0, elapsedSec: 480 };

describe('kathak takeaway · Level 2', () => {
  it('six steady finishes: the next level as the tip', () => {
    const t = kathakTakeaway(2, STEADY2);
    expect(t.headline).toBe('6 of 6 steady finishes');
    expect(t.stat?.note).toBe('Even both ways');
    expect(t.tip).toBe('Level 3 is the full chakkar, both ways.');
  });

  it('a finish with the hands not joined: the hands tip, ahead of the six-lamps tip', () => {
    expect(kathakTakeaway(2, HANDS2).tip).toBe('Join your hands at your chest as you stop.');
  });

  it('a stumble tip and the settling tip come before the hands tip', () => {
    expect(kathakTakeaway(2, { ...STALL2, handsNotJoined: 1 }).tip).toBe('Keep the small steps going until the tabla stops.');
    expect(kathakTakeaway(2, { ...HANDS2, steadyFinishes: 5, notSteady: 1 }).tip).toBe('Join your hands, then let the body go quiet.');
  });

  it('Level 1 keeps its own tip', () => {
    expect(kathakTakeaway(1, STEADY).tip).toBe('Level 2 is the full turn.');
  });
});

describe('kathak measured rows · Level 2', () => {
  for (const [name, raw] of Object.entries({ STEADY2, HANDS2, STALL2, NONE2 })) {
    it(`${name}: seventeen rows, unique labels, no degree sign and no ms`, () => {
      const rows = kathakMeasuredRows(2, raw);
      expect(rows).toHaveLength(17);
      expect(new Set(rows.map(r => r.label)).size).toBe(17);
      for (const r of rows) {
        expect(r.value).not.toMatch(/°/);
        expect(r.value).not.toMatch(/\bms\b/);
        expect(r.label).not.toMatch(/°/);
      }
    });
  }

  it('reads a full turn, the halfway stumble and the hands', () => {
    const rows = kathakMeasuredRows(2, STALL2);
    const by = Object.fromEntries(rows.map(r => [r.label, r.value]));
    expect(by['Turn size']).toBe('Full turn');
    expect(by['First stumble']).toBe('Full turn, half way round');
    expect(by['Touched the support']).toBe('0');
    expect(by['Hands joined at the finish']).toBe('6 of 6');
    const labels = rows.map(r => r.label);
    expect(labels.indexOf('Hands joined at the finish')).toBe(labels.indexOf('Settling time · after right turns') + 1);
    expect(Object.fromEntries(kathakMeasuredRows(2, HANDS2).map(r => [r.label, r.value]))['Hands joined at the finish']).toBe('5 of 6');
  });

  it('every place round a full turn has its words', () => {
    const at = (where: string) => Object.fromEntries(
      kathakMeasuredRows(2, { ...STALL2, firstStumbleAt: where }).map(r => [r.label, r.value]),
    )['First stumble'];
    expect(at('start')).toBe('Full turn, at the start');
    expect(at('quarter-1')).toBe('Full turn, a quarter of the way round');
    expect(at('quarter-3')).toBe('Full turn, three quarters of the way round');
    expect(at('quarter-4')).toBe('Full turn, at the end');
    expect(at('after-stop')).toBe('Full turn, after the stop');
  });

  it('no finish whose hands could be checked: the hands row is not measured', () => {
    const none = Object.fromEntries(kathakMeasuredRows(2, NONE2).map(r => [r.label, r.value]));
    expect(none['Hands joined at the finish']).toBe(NOT_MEASURED);
    const hidden = Object.fromEntries(
      kathakMeasuredRows(2, { ...STEADY2, handsJoined: 0, handsNotChecked: 6 }).map(r => [r.label, r.value]),
    );
    expect(hidden['Hands joined at the finish']).toBe(NOT_MEASURED);
  });

  it('the report model routes Level 2 to these rows', () => {
    expect(measuredRowsFor('kathak-chakkar-l2', STEADY2)).toEqual(kathakMeasuredRows(2, STEADY2));
  });
});

describe('kathak score card inputs · Level 2', () => {
  const config = getGameConfig('kathak-chakkar-l2');

  it('a clean run has a score; a run with no turn started has none', () => {
    expect(config).toBeDefined();
    const clean = scoreCardInputsFor(config!, STEADY2, 45);
    expect(clean?.score).not.toBeNull();
    expect(clean?.muscleAge).not.toBeNull();
    expect(clean?.takeaway?.headline).toBe('6 of 6 steady finishes');
    const none = scoreCardInputsFor(config!, NONE2, 45);
    expect(none?.score).toBeNull();
    expect(none?.shortfall?.eventNoun).toBe('turns');
  });
});

// ---------------------------------------------------------------------------
// Level 3 (Stage Night)
// ---------------------------------------------------------------------------

const base3 = {
  ...base2, gameId: 'kathak-chakkar-l3', level: 3, turnSize: 'double', elapsedSec: 241.6,
  turningPoints: 6, changedTurns: 6, noChangeTurns: 0,
};

/** Six steady finishes, both ways, hands joined each time. */
const STEADY3: Record<string, unknown> = {
  ...base3, steadyFinishes: 6, leftSteady: 3, rightSteady: 3, cleanRun: 1, baseScore: 120, handsJoined: 6,
  leftTurnSec: 7.2, rightTurnSec: 7.3, leftSteps: 15, rightSteps: 16, leftSettleSec: 0.6, rightSettleSec: 0.7,
};

/** One stage turn whose second full turn went the same way. */
const NOCHANGE3: Record<string, unknown> = { ...STEADY3, steadyFinishes: 5, notSteady: 1, changedTurns: 5, noChangeTurns: 1 };

/** A stall at the turning point on the first stage turn. */
const STALL3: Record<string, unknown> = {
  ...STEADY3, steadyFinishes: 5, leftSteady: 2, notSteady: 1, stumbles: 1, stumbleStoppedMidTurn: 1, cleanRun: 0,
  firstStumbleAt: 'change', baseScore: 102,
};

/** No turn started. */
const NONE3: Record<string, unknown> = { ...base3, turnsStarted: 0, turnsFinished: 0, elapsedSec: 600, turningPoints: 0, changedTurns: 0 };

describe('kathak takeaway · Level 3', () => {
  it('six steady finishes: Level 2 headline and stat, and the stage tip', () => {
    const t = kathakTakeaway(3, STEADY3);
    expect(t.headline).toBe('6 of 6 steady finishes');
    expect(t.stat?.note).toBe('Even both ways');
    expect(t.tip).toBe('That is stage standard.');
  });

  it('a stage turn that did not change direction: the change tip, right after the stumble tips', () => {
    expect(kathakTakeaway(3, NOCHANGE3).tip).toBe('At the front, change direction and turn back.');
    expect(kathakTakeaway(3, { ...NOCHANGE3, ...STALL3, noChangeTurns: 1 }).tip).toBe('Keep the small steps going until the tabla stops.');
    expect(kathakTakeaway(3, { ...STEADY3, handsJoined: 5, handsNotJoined: 1 }).tip).toBe('Join your hands at your chest as you stop.');
  });

  it('Level 2 keeps its own tips', () => {
    expect(kathakTakeaway(2, STEADY2).tip).toBe('Level 3 is the full chakkar, both ways.');
  });
});

describe('kathak measured rows · Level 3', () => {
  for (const [name, raw] of Object.entries({ STEADY3, NOCHANGE3, STALL3, NONE3 })) {
    it(`${name}: eighteen rows, unique labels, no degree sign and no ms`, () => {
      const rows = kathakMeasuredRows(3, raw);
      expect(rows).toHaveLength(18);
      expect(new Set(rows.map(r => r.label)).size).toBe(18);
      for (const r of rows) {
        expect(r.value).not.toMatch(/°/);
        expect(r.value).not.toMatch(/\bms\b/);
        expect(r.label).not.toMatch(/°/);
      }
    });
  }

  it('reads a full turn each way, the change of direction, and the segment medians', () => {
    const rows = kathakMeasuredRows(3, STALL3);
    const by = Object.fromEntries(rows.map(r => [r.label, r.value]));
    expect(by['Turn size']).toBe('Full turn each way');
    expect(by['First stumble']).toBe('Full turn each way, at the change of direction');
    expect(by['Turn time · to the left']).toBe('7.2 s');
    expect(by['Turn time · to the right']).toBe('7.3 s');
    expect(by['Changed direction']).toBe('6 of 6');
    const labels = rows.map(r => r.label);
    expect(labels.indexOf('Changed direction')).toBe(labels.indexOf('Left and right') + 1);
    expect(Object.fromEntries(kathakMeasuredRows(3, NOCHANGE3).map(r => [r.label, r.value]))['Changed direction']).toBe('5 of 6');
    expect(Object.fromEntries(kathakMeasuredRows(3, NONE3).map(r => [r.label, r.value]))['Changed direction']).toBe(NOT_MEASURED);
  });

  it('every place round a stage turn has its words', () => {
    const at = (where: string) => Object.fromEntries(
      kathakMeasuredRows(3, { ...STALL3, firstStumbleAt: where }).map(r => [r.label, r.value]),
    )['First stumble'];
    expect(at('start')).toBe('Full turn each way, at the start');
    expect(at('quarter-1')).toBe('Full turn each way, a quarter into the first turn');
    expect(at('quarter-2')).toBe('Full turn each way, half way through the first turn');
    expect(at('quarter-3')).toBe('Full turn each way, three quarters into the first turn');
    expect(at('quarter-4')).toBe('Full turn each way, at the end of the first turn');
    expect(at('quarter-5')).toBe('Full turn each way, a quarter into the turn back');
    expect(at('quarter-6')).toBe('Full turn each way, half way through the turn back');
    expect(at('quarter-7')).toBe('Full turn each way, three quarters into the turn back');
    expect(at('quarter-8')).toBe('Full turn each way, at the end of the turn back');
    expect(at('after-stop')).toBe('Full turn each way, after the stop');
    expect(Object.fromEntries(kathakMeasuredRows(3, STEADY3).map(r => [r.label, r.value]))['First stumble']).toBe('None');
  });

  it('Level 2 rows are unchanged by Level 3', () => {
    const by = Object.fromEntries(kathakMeasuredRows(2, STALL2).map(r => [r.label, r.value]));
    expect(by['Turn size']).toBe('Full turn');
    expect('Changed direction' in by).toBe(false);
  });

  it('the report model routes Level 3 to these rows', () => {
    expect(measuredRowsFor('kathak-chakkar-l3', STEADY3)).toEqual(kathakMeasuredRows(3, STEADY3));
  });
});

describe('kathak score card inputs · Level 3', () => {
  const config = getGameConfig('kathak-chakkar-l3');

  it('a clean run has a score; a run with no turn started has none', () => {
    expect(config).toBeDefined();
    const clean = scoreCardInputsFor(config!, STEADY3, 45);
    expect(clean?.score).not.toBeNull();
    expect(clean?.muscleAge).not.toBeNull();
    expect(clean?.takeaway?.tip).toBe('That is stage standard.');
    const none = scoreCardInputsFor(config!, NONE3, 45);
    expect(none?.score).toBeNull();
    expect(none?.shortfall?.eventNoun).toBe('turns');
  });
});
