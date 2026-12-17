import { describe, it, expect } from 'vitest';
import { NOT_MEASURED, legGapText, stapuMeasuredRows, stapuTakeaway } from './stapu-report';
import { initialStapuHud, stapuMessages } from './stapu-hud';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { FIVE_REPORT_ENTRIES, measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { getGamePalette } from '@/config/games/palette';
import { getGameConfig, VISIBLE_GAME_CONFIGS } from '@/config/games';
import { GAME_COMPONENTS } from '@/components/games/registry';

function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    gameId: 'stapu-champion-l1', level: 1, elapsedSec: 95.3, attempts: 20, missed: 1,
    cleanTaps: 16, standRightClean: 9, standLeftClean: 7, slips: 3, standRightSlips: 1, standLeftSlips: 2,
    slipFootDown: 2, slipHop: 0, slipStandMoved: 1, slipHandsOff: 0, supportTouches: 1,
    standRightKneeWobblePct: 9, standLeftKneeWobblePct: 6, standRightHipDropPct: 7, standLeftHipDropPct: 4,
    standRightTrunkLeanPct: 5, standLeftTrunkLeanPct: 5,
    legsCompleted: 2, cleanRun: 0, heldMs: 0, pauseCount: 0, pausedTotalMs: 0,
    baseScore: 96, bonusScore: 0, slipLog: [],
    ...over,
  };
}

describe('stapuTakeaway (Level 1)', () => {
  it('names the clean taps and the most frequent slip', () => {
    const t = stapuTakeaway(1, raw());
    expect(t.headline).toBe('16 of 20 clean taps');
    expect(t.stat).toEqual({ value: '3', label: 'Slips', note: 'Foot put down', tone: 'watch' });
    expect(t.tip).toBe('Tap lightly. Keep your weight back.');
  });

  it('picks the tip from the slip type', () => {
    expect(stapuTakeaway(1, raw({ slipFootDown: 0, slipHop: 2 })).tip).toBe('Keep your standing foot planted.');
    expect(stapuTakeaway(1, raw({ slipFootDown: 0, slipStandMoved: 0, slipHandsOff: 3 })).stat?.note).toBe('Hands left hips');
    expect(stapuTakeaway(1, raw({ slipFootDown: 0, slipStandMoved: 0, slipHandsOff: 3 })).tip).toBe('Keep your hands on your hips.');
  });

  it('praises a steady run and points to Level 2 after a full clean round', () => {
    const none = { slips: 0, slipFootDown: 0, slipStandMoved: 0 };
    expect(stapuTakeaway(1, raw(none)).stat).toEqual({ value: '0', label: 'Slips', note: 'Steady all through', tone: 'good' });
    expect(stapuTakeaway(1, raw(none)).tip).toBe('Reach a little further each tap.');
    expect(stapuTakeaway(1, raw({ ...none, cleanTaps: 20 })).tip).toBe('Level 2 draws a bigger court.');
  });
});

describe('stapuMeasuredRows (Level 1)', () => {
  it('prints the rows in order, with unique labels and no degree sign', () => {
    const rows = stapuMeasuredRows(1, raw());
    expect(rows.map(r => r.label)).toEqual([
      'Clean taps · left leg', 'Clean taps · right leg', 'Left and right', 'Boxes missed', 'Foot put down',
      'Hopped', 'Standing foot moved', 'Hands left hips', 'Reached for support',
      'Knee wobble (left · right)', 'Hip drop (left · right)', 'Trunk lean (left · right)',
    ]);
    expect(new Set(rows.map(r => r.label)).size).toBe(rows.length);
    const v = Object.fromEntries(rows.map(r => [r.label, r.value]));
    expect(v['Clean taps · left leg']).toBe('7 of 10');
    expect(v['Clean taps · right leg']).toBe('9 of 10');
    expect(v['Left and right']).toBe('22% fewer on the left leg');
    expect(v['Hopped']).toBe('0');
    expect(v['Knee wobble (left · right)']).toBe('6% · 9% of leg length');
    expect(v['Hip drop (left · right)']).toBe('4% · 7% of hip width');
    expect(v['Trunk lean (left · right)']).toBe('5% · 5% of trunk length');
    expect(rows.some(r => r.value.includes('°') || /ms\b/.test(r.value))).toBe(false);
  });

  it('tells absent from zero', () => {
    const r = raw();
    delete r.standLeftKneeWobblePct;
    delete r.standLeftHipDropPct;
    delete r.standRightHipDropPct;
    const v = Object.fromEntries(stapuMeasuredRows(1, r).map(x => [x.label, x.value]));
    expect(v['Knee wobble (left · right)']).toBe('– · 9% of leg length');
    expect(v['Hip drop (left · right)']).toBe(NOT_MEASURED);
  });

  it('describes the gap between legs', () => {
    expect(legGapText(10, 9)).toBe('Within 10% of each other (10%)');
    expect(legGapText(0, 0)).toBe(NOT_MEASURED);
    expect(legGapText(10, 5)).toBe('50% fewer on the right leg');
  });

  it('is reached through measuredRowsFor and has a report entry', () => {
    expect(measuredRowsFor('stapu-champion-l1', raw())).toHaveLength(12);
    expect(FIVE_REPORT_ENTRIES['stapu-champion-l1'].ht).toContain('Thigh');
  });
});

describe('score card wiring', () => {
  const config = getGameConfig('stapu-champion-l1');

  it('scores a run with clean taps', () => {
    expect(config).toBeDefined();
    const inputs = scoreCardInputsFor(config!, raw(), 40);
    expect(inputs?.parameter).toBe('Balance');
    expect(inputs?.score).toBeGreaterThan(0);
    expect(inputs?.takeaway?.headline).toBe('16 of 20 clean taps');
  });

  it('shows no reading for a run with no clean tap', () => {
    const inputs = scoreCardInputsFor(config!, raw({ cleanTaps: 0, baseScore: 0 }), 40);
    expect(inputs?.score).toBeNull();
    expect(inputs?.shortfall?.eventNoun).toBe('taps');
  });
});

describe('pre-game wiring', () => {
  it('builds a six-card deck that matches the config length', () => {
    const deck = buildActivityDeck('stapu-champion-l1');
    expect(deck).toHaveLength(6);
    expect(deck?.[1].headline).toBe('Three metres back');
    for (const card of deck ?? []) {
      expect(`${card.headline} ${card.detail}`.replace('120', '')).not.toMatch(/\d/);
    }
  });

  it('has its own intro film over the black placeholder, the palette, a registry entry and a visible config', () => {
    expect(introMediaFor('stapu-champion-l1')).toEqual({
      video: '/games/stapu-champion/stapu-champion-l1.mp4',
      poster: '/games/stapu-champion/placeholder-black.svg',
      posterAlt: 'A plain dark screen while the Stapu Champion film loads.',
    });
    expect(getGamePalette('stapu-champion-l1').accent).toBe('#F5B93A');
    expect(GAME_COMPONENTS['stapu-champion-l1']).toBeDefined();
    expect(VISIBLE_GAME_CONFIGS.some(c => c.id === 'stapu-champion-l1')).toBe(true);
  });
});

describe('stapu-hud', () => {
  it('shows praise only when nothing more important is up', () => {
    const hud = { ...initialStapuHud(20), cue: 'nice' as const };
    expect(stapuMessages(hud, false)).toMatchObject({ text: 'Nice tap!', tone: 'nudge' });
    expect(stapuMessages({ ...hud, held: true, heldReason: 'courtRoom' }, false)?.text).toBe('Step back to the middle.');
    expect(stapuMessages({ ...hud, stage: 'switch' }, false)).toBeNull();
  });

  it('puts tracking first, then framing, then the cue', () => {
    const hud = { ...initialStapuHud(20), cue: 'tap' as const };
    expect(stapuMessages(hud, false)?.text).toBe('Tap the glowing box.');
    expect(stapuMessages({ ...hud, held: true, heldReason: 'courtRoom' }, false)?.text).toBe('Step back to the middle.');
    expect(stapuMessages({ ...hud, held: true, heldReason: 'tooFar' }, false)?.text).toBe('Come a little closer.');
    expect(stapuMessages({ ...hud, held: true, heldReason: 'tracking' }, true)?.text).toBe('Step back into frame');
    expect(stapuMessages({ ...hud, cue: null }, false)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Level 2
// ---------------------------------------------------------------------------

function raw2(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    gameId: 'stapu-champion-l2', level: 2, elapsedSec: 160.4, attempts: 24, missed: 8,
    reachSteps: 16, standRightSideSteps: 5, standRightCrossSteps: 3, standLeftSideSteps: 5, standLeftCrossSteps: 3,
    standRightSideReachPct: 85, standRightCrossReachPct: 65, standLeftSideReachPct: 82, standLeftCrossReachPct: 66,
    reachCapSidePct: 120, reachCapCrossPct: 100, cappedByFrame: 0, clearedFrameCap: 0,
    slips: 0, standRightSlips: 0, standLeftSlips: 0,
    slipFootDown: 0, slipHop: 0, slipStandMoved: 0, slipHandsOff: 0, supportTouches: 0,
    standRightKneeWobblePct: 9, standLeftKneeWobblePct: 6, standRightHipDropPct: 7, standLeftHipDropPct: 4,
    standRightTrunkLeanPct: 5, standLeftTrunkLeanPct: 5,
    legsCompleted: 2, cleanRun: 1, heldMs: 0, pauseCount: 0, pausedTotalMs: 0,
    baseScore: 96, bonusScore: 0, slipLog: [],
    ...over,
  };
}

/** A full clean run. */
const FULL = raw2();
/** A 20% gap to the side: the left leg reached less. */
const GAP = raw2({ standLeftSideReachPct: 68, cleanRun: 0, supportTouches: 0 });
/** One cross box never reached. */
const UNREACHED = (() => {
  const r = raw2({ standRightCrossSteps: 0, reachSteps: 13, baseScore: 78 });
  delete r.standRightCrossReachPct;
  return r;
})();
/** The camera lowered the tops, and the player cleared them. */
const CAPPED = raw2({ cappedByFrame: 1, clearedFrameCap: 1, reachCapSidePct: 70, reachCapCrossPct: 50 });

describe('stapuTakeaway (Level 2)', () => {
  it('a full clean run: boxes cleared, farthest side reach, Level 3 next', () => {
    const t = stapuTakeaway(2, FULL);
    expect(t.headline).toBe('16 boxes cleared');
    expect(t.stat).toEqual({ value: '85%', label: 'Farthest reach', note: 'Of leg length, to the side', tone: 'good' });
    expect(t.tip).toBe('Level 3 is the real stapu: you hop.');
  });

  it('names the leg that reached less', () => {
    expect(stapuTakeaway(2, GAP).tip).toBe('Your left leg reached less. Start on it next time.');
  });

  it('puts a slip first, then the chair', () => {
    expect(stapuTakeaway(2, raw2({ slips: 2, slipHop: 2, cleanRun: 0 })).tip).toBe('Keep your standing foot planted.');
    expect(stapuTakeaway(2, raw2({ slips: 2, slipHop: 2 })).stat?.tone).toBe('watch');
    expect(stapuTakeaway(2, raw2({ supportTouches: 1, cleanRun: 0 })).tip).toBe('Next time, try it without the chair.');
    expect(stapuTakeaway(2, UNREACHED).tip).toBe('Level 3 is the real stapu: you hop.');
    expect(stapuTakeaway(2, CAPPED).headline).toBe('16 boxes cleared');
  });

  it('has no stat when no side reach was measured', () => {
    const r = raw2({ cleanRun: 0 });
    delete r.standLeftSideReachPct;
    delete r.standRightSideReachPct;
    expect(stapuTakeaway(2, r).stat).toBeNull();
    expect(stapuTakeaway(2, r).tip).toBe('Reach a little further each tap.');
  });
});

describe('stapuMeasuredRows (Level 2)', () => {
  const labels = [
    'Side reach · left leg', 'Side reach · right leg', 'Cross reach · left leg', 'Cross reach · right leg',
    'Left and right', 'Boxes cleared', 'Court', 'Foot put down', 'Hopped', 'Standing foot moved',
    'Hands left hips', 'Reached for support', 'Knee wobble (left · right)', 'Hip drop (left · right)',
    'Trunk lean (left · right)',
  ];
  const values = (r: Record<string, unknown>) => Object.fromEntries(stapuMeasuredRows(2, r).map(x => [x.label, x.value]));

  it('prints fifteen rows in order, every label unique', () => {
    for (const r of [FULL, GAP, UNREACHED, CAPPED]) {
      const rows = stapuMeasuredRows(2, r);
      expect(rows.map(x => x.label)).toEqual(labels);
      expect(new Set(rows.map(x => x.label)).size).toBe(15);
      expect(rows.some(x => x.value.includes('°') || /ms\b/.test(x.value))).toBe(false);
    }
    const v = values(FULL);
    expect(v['Side reach · left leg']).toBe('82% of leg length');
    expect(v['Cross reach · right leg']).toBe('65% of leg length');
    expect(v['Left and right']).toBe('Within 4% of each other');
    expect(v['Boxes cleared']).toBe('16');
    expect(v['Court']).toBe('Full court');
  });

  it('names the leg that reached less, to the side or across the front', () => {
    expect(values(GAP)['Left and right']).toBe('20% less to the side on the left leg');
    expect(values(raw2({ standRightCrossReachPct: 50 }))['Left and right']).toBe('24% less across the front on the right leg');
  });

  it('reads an unreached box as not measured, never 0%', () => {
    const v = values(UNREACHED);
    expect(v['Cross reach · right leg']).toBe(NOT_MEASURED);
    expect(Object.values(v).some(x => x.startsWith('0%'))).toBe(false);
  });

  it('describes the court the camera allowed', () => {
    expect(values(CAPPED)['Court']).toBe('You cleared every box the camera could fit.');
    expect(values(raw2({ cappedByFrame: 1, clearedFrameCap: 0 }))['Court']).toBe('Limited by the camera view');
  });

  it('is reached through measuredRowsFor and has a report entry', () => {
    expect(measuredRowsFor('stapu-champion-l2', FULL)).toHaveLength(15);
    expect(FIVE_REPORT_ENTRIES['stapu-champion-l2'].reads).toContain('across the front');
  });
});

describe('score card wiring (Level 2)', () => {
  const config = getGameConfig('stapu-champion-l2');

  it('scores a clean run and shows no reading with no reach step', () => {
    expect(config).toBeDefined();
    const inputs = scoreCardInputsFor(config!, FULL, 40);
    expect(inputs?.score).toBeGreaterThan(0);
    expect(inputs?.takeaway?.headline).toBe('16 boxes cleared');
    const none = scoreCardInputsFor(config!, raw2({ reachSteps: 0, baseScore: 0 }), 40);
    expect(none?.score).toBeNull();
    expect(none?.shortfall?.eventNoun).toBe('reaches');
  });
});

// ---------------------------------------------------------------------------
// Level 3 (The Final)
// ---------------------------------------------------------------------------

function raw3(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    gameId: 'stapu-champion-l3', level: 3, elapsedSec: 104.2, attempts: 20, missed: 0, landings: 20,
    cleanLandings: 20, standRightClean: 10, standLeftClean: 10, unsettledLandings: 0,
    standRightSettleSec: 0.5, standLeftSettleSec: 0.6,
    slips: 0, standRightSlips: 0, standLeftSlips: 0, slipFootDown: 0, slipHop: 0, slipHandsOff: 0, supportTouches: 0,
    standRightKneeWobblePct: 5, standLeftKneeWobblePct: 6, standRightHipDropPct: 4, standLeftHipDropPct: 4,
    standRightTrunkLeanPct: 3, standLeftTrunkLeanPct: 3,
    legsCompleted: 2, restBreaks: 0, cleanRun: 1, heldMs: 0, pauseCount: 0, pausedTotalMs: 0,
    baseScore: 120, bonusScore: 0, slipLog: [],
    ...over,
  };
}

/** The four fixtures: a full clean run; the left leg 0.5 s slower; a leg that never steadied; no clean landing. */
const L3_CLEAN = raw3();
const L3_SLOWER_LEFT = raw3({ standLeftSettleSec: 1.0, standRightSettleSec: 0.5, cleanLandings: 17, standLeftClean: 8, standRightClean: 9, unsettledLandings: 3, baseScore: 102 });
const L3_NEVER_STEADY = (() => {
  const r = raw3({ cleanLandings: 10, standLeftClean: 0, unsettledLandings: 10, baseScore: 60, cleanRun: 1 });
  delete r.standLeftSettleSec;
  return r;
})();
const L3_NO_CLEAN = (() => {
  const r = raw3({
    cleanLandings: 0, standRightClean: 0, standLeftClean: 0, landings: 4, missed: 6, attempts: 20, slips: 10,
    standRightSlips: 5, standLeftSlips: 5, slipFootDown: 7, slipHop: 2, slipHandsOff: 1, baseScore: 0, cleanRun: 0,
  });
  delete r.standLeftSettleSec;
  delete r.standRightSettleSec;
  return r;
})();

describe('stapuTakeaway (Level 3)', () => {
  it('a full clean run: alike legs, champion standard', () => {
    const t = stapuTakeaway(3, L3_CLEAN);
    expect(t.headline).toBe('20 of 20 clean landings');
    expect(t.stat).toEqual({ value: '0.6 s', label: 'Time to steady', note: 'Both legs alike', tone: 'good' });
    expect(t.tip).toBe('That is champion standard.');
  });

  it('names the slower leg when the legs are more than 0.3 s apart', () => {
    const t = stapuTakeaway(3, L3_SLOWER_LEFT);
    expect(t.headline).toBe('17 of 20 clean landings');
    expect(t.stat).toEqual({ value: '1.0 s', label: 'Time to steady', note: 'Slower on your left leg', tone: 'watch' });
    expect(t.tip).toBe('Land soft. Hold still.');
  });

  it('one leg measured', () => {
    const t = stapuTakeaway(3, L3_NEVER_STEADY);
    expect(t.stat?.note).toBe('One leg measured');
    expect(t.stat?.value).toBe('0.5 s');
  });

  it('no time to steady: no stat; the tip follows the most frequent slip', () => {
    const t = stapuTakeaway(3, L3_NO_CLEAN);
    expect(t.stat).toBeNull();
    expect(t.tip).toBe('Keep your free foot up.');
    expect(stapuTakeaway(3, raw3({ slips: 2, slipHop: 2 })).tip).toBe('One hop in. Then hold still.');
    expect(stapuTakeaway(3, raw3({ slips: 2, slipHandsOff: 2 })).tip).toBe('Keep your hands on your hips.');
    expect(stapuTakeaway(3, raw3({ cleanLandings: 19 })).tip).toBe('Aim for the middle of the box.');
  });
});

describe('stapuMeasuredRows (Level 3)', () => {
  it('has fifteen rows with unique labels, in order', () => {
    const rows = stapuMeasuredRows(3, L3_CLEAN);
    expect(rows).toHaveLength(15);
    expect(new Set(rows.map(r => r.label)).size).toBe(15);
    expect(rows.map(r => r.label)).toEqual([
      'Clean landings · left leg', 'Clean landings · right leg', 'Left and right',
      'Time to steady · left leg', 'Time to steady · right leg', 'Steadying',
      'Not steady in time', 'Hops missed', 'Free foot touched down', 'Extra hop', 'Hands left hips',
      'Reached for support', 'Knee wobble (left · right)', 'Hip drop (left · right)', 'Trunk lean (left · right)',
    ]);
    expect(rows[0].value).toBe('10 of 10');
    expect(rows[3].value).toBe('0.6 s');
    expect(rows[5].value).toBe('Both legs alike');
  });

  it('names the slower leg and its gap', () => {
    const rows = stapuMeasuredRows(3, L3_SLOWER_LEFT);
    expect(rows.find(r => r.label === 'Steadying')?.value).toBe('0.5 s slower on the left leg');
    expect(rows.find(r => r.label === 'Not steady in time')?.value).toBe('3');
  });

  it('reads Not measured this run for a leg that never steadied', () => {
    const rows = stapuMeasuredRows(3, L3_NEVER_STEADY);
    expect(rows.find(r => r.label === 'Time to steady · left leg')?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label === 'Steadying')?.value).toBe(NOT_MEASURED);
  });

  it('never shows a degree sign or milliseconds', () => {
    for (const r of [L3_CLEAN, L3_SLOWER_LEFT, L3_NEVER_STEADY, L3_NO_CLEAN]) {
      for (const row of stapuMeasuredRows(3, r)) {
        expect(row.value).not.toMatch(/°|\bms\b/);
      }
    }
  });

  it('is what the report model shows for Level 3', () => {
    expect(measuredRowsFor('stapu-champion-l3', L3_CLEAN)).toEqual(stapuMeasuredRows(3, L3_CLEAN));
    expect(FIVE_REPORT_ENTRIES['stapu-champion-l3']?.reads).toBe('How cleanly you land a one-leg hop, and how quickly each leg becomes still after it.');
  });
});

describe('Level 3 score card', () => {
  it('scores a clean run and gives no score with no clean landing', () => {
    const config = getGameConfig('stapu-champion-l3');
    expect(config).toBeDefined();
    if (!config) return;
    const clean = scoreCardInputsFor(config, L3_CLEAN, 35);
    expect(clean?.score).toBeGreaterThan(0);
    expect(clean?.takeaway?.headline).toBe('20 of 20 clean landings');
    expect(scoreCardInputsFor(config, L3_NO_CLEAN, 35)?.score).toBeNull();
  });
});
