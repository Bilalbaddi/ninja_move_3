import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { FIVE_REPORT_ENTRIES, measuredRowsFor, practiceVerdictFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { buildDeckCards } from '@/lib/isotropy/deck-model';
import { NOT_MEASURED } from '@/lib/four-stage/fsb-report';
import { FSB_ACTIVITY_SCREEN_COPY, needsFsbActivityScreen } from '@/lib/four-stage/fsb-activity-screen';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
const ID = 'four-stage-balance-l1';

const HELD_BOTH = {
  gameId: ID, level: 1, elapsedSec: 48, stancesAttempted: 2, stancesHeld: 2, stageReached: 2,
  sideBySideSec: 10, sideBySideEnd: 'held', halfForwardSec: 10, halfForwardEnd: 'held',
  totalHeldSec: 20, swayExcursions: 1, swayPer10s: 0.5, secondsBand: 5, swayBand: 5, preConditionedScore: 100,
  sppbPoints: 2, ageAtPlay: 78, cohort: '70+', ageFactor: 1.21, completed: 1, settleResets: 0, lostResets: 0,
  pauseCount: 0, baseScore: 100, bonusScore: 0, results: [],
};

describe('Four-Stage Balance · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, standing balance activity', () => {
    const c = getGameConfig(ID);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.basicInfo?.posture).toBe('standing');
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID)).toBe(true);
    expect(c?.detailedInstructions?.title).toBe('Four-Stage Balance · Level 1 — Lesson on the Sand');
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has no films yet: a black placeholder that exists stands in on the card and behind the instructions', () => {
    const media = introMediaFor(ID);
    expect(media?.video).toBeUndefined();
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGameConfig(ID)?.isotropySetup?.poster.heroImage).toBe(media?.poster);
    const card = buildDeckCards([getGameConfig(ID)!])[0];
    expect(card.art?.poster).toBe(media?.poster);
    expect(card.levelName).toBe('Lesson on the Sand');
    expect(card.levelLabel).toBe('Level 1 of 3');
  });

  it('has its own marigold palette', () => {
    expect(getGamePalette(ID).accent).toBe('#F6A21E');
  });

  it('is in the registry and on the landing page, and skips the poster like the other levels', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
    // Every activity now opens on the Ayu setup (no poster screen).
    expect(read('src/components/games/isotropy-flow/isotropy-flow-shell.tsx')).toContain("useState<IsotropyFlowStep>('setup')");
  });

  it('is scored (not practice): the score card reads Balance, the conditioned score and the spec\'s takeaway', () => {
    expect(practiceVerdictFor(ID, HELD_BOTH)).toBeNull();
    expect(FIVE_REPORT_ENTRIES[ID].practice).toBeUndefined();
    const inputs = scoreCardInputsFor(getGameConfig(ID)!, HELD_BOTH, 78);
    expect(inputs?.parameter).toBe('Balance');
    expect(inputs?.score).toBe(100);
    expect(inputs?.muscleAge).toBeGreaterThan(0);
    expect(inputs?.takeaway?.tip).toBe('You held both stages for 10 s. Next, try the heel-to-toe stage in Level 2.');
  });

  it('a run that read nothing shows no score and no Muscle Age, never a 0', () => {
    const raw = { ...HELD_BOTH, baseScore: 0, sideBySideSec: 0, sideBySideEnd: 'notSet', halfForwardSec: undefined, halfForwardEnd: undefined, swayPer10s: undefined, secondsBand: undefined, swayBand: undefined, completed: 0 };
    const inputs = scoreCardInputsFor(getGameConfig(ID)!, raw, 78);
    expect(inputs?.score).toBeNull();
    expect(inputs?.muscleAge).toBeNull();
    const rows = measuredRowsFor(ID, raw);
    expect(rows.find(r => r.label.startsWith('Seconds held'))?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label.startsWith('Sway'))?.value).toBe(NOT_MEASURED);
  });

  it('the report rows say what was held, in plain units', () => {
    const rows = measuredRowsFor(ID, HELD_BOTH);
    expect(rows[0].value).toBe('10.0 s · held the full 10 s');
    expect(rows.find(r => r.label.startsWith('Seconds held'))?.value).toContain('20.0 of 20 s');
    expect(rows.find(r => r.label.startsWith('Sway'))?.value).toContain('0.5 per 10 s');
    const broke = measuredRowsFor(ID, { ...HELD_BOTH, sideBySideSec: 6.2, sideBySideEnd: 'foot', halfForwardSec: undefined, halfForwardEnd: undefined });
    expect(broke[0].value).toBe('6.2 s · a foot moved');
    expect(broke[1].value).toBe('Not tried: stance 1 was not held 10 s');
  });
});

// ── Level 2, Up on the Low Rope ────────────────────────────────────────────

const ID2 = 'four-stage-balance-l2';

const HELD_ALL = {
  gameId: ID2, level: 2, elapsedSec: 96, stancesAttempted: 4, stancesHeld: 4, stageReached: 4,
  sideBySideSec: 10, sideBySideEnd: 'held', halfForwardSec: 10, halfForwardEnd: 'held',
  heelToToeSec: 10, heelToToeEnd: 'held', oneLegSec: 10, oneLegEnd: 'held',
  totalHeldSec: 40, swayExcursions: 2, swayPer10s: 0.5, secondsBand: 5, swayBand: 5, preConditionedScore: 100,
  sppbPoints: 4, ageAtPlay: 68, cohort: '60–69', ageFactor: 1.21, completed: 1, settleResets: 0, lostResets: 0,
  pauseCount: 0, baseScore: 100, bonusScore: 0, results: [],
};

describe('Four-Stage Balance · Level 2 wiring', () => {
  it('the config exists, uses the isotropy flow, follows Level 1, and its deck length matches', () => {
    const c = getGameConfig(ID2);
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.sortOrder).toBe((getGameConfig(ID)?.sortOrder ?? 0) + 1);
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID2)).toBe(true);
    expect(c?.detailedInstructions?.title).toBe('Four-Stage Balance · Level 2 — Up on the Low Rope');
    const deck = buildActivityDeck(ID2);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has a black placeholder for its films, its own palette, and is registered and on the landing page', () => {
    const media = introMediaFor(ID2);
    expect(media?.video).toBeUndefined();
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    const card = buildDeckCards([getGameConfig(ID2)!])[0];
    expect(card.levelName).toBe('Up on the Low Rope');
    expect(card.levelLabel).toBe('Level 2 of 3');
    expect(getGamePalette(ID2).accent).not.toBe(getGamePalette(ID).accent);
    expect(read('src/components/games/registry.ts')).toContain(`'${ID2}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID2}'`);
  });

  it('shows the activity screen first (the one-leg stage), from the game route', () => {
    expect(needsFsbActivityScreen(ID2)).toBe(true);
    expect(needsFsbActivityScreen(ID)).toBe(false);
    expect(FSB_ACTIVITY_SCREEN_COPY.checks).toHaveLength(4);
    expect(read('src/app/app/games/[gameId]/page.tsx')).toContain('needsFsbActivityScreen(config.id)');
  });

  it('is scored on Balance with the conditioned score; stages 1–3 held gives the spec\'s labelled example', () => {
    const inputs = scoreCardInputsFor(getGameConfig(ID2)!, HELD_ALL, 68);
    expect(inputs?.parameter).toBe('Balance');
    expect(inputs?.score).toBe(100);
    const three = { ...HELD_ALL, oneLegSec: 4.1, oneLegEnd: 'down', stageReached: 3, stancesHeld: 3, totalHeldSec: 34.1, secondsBand: 3, completed: 0, preConditionedScore: 72, baseScore: 72 };
    const t = scoreCardInputsFor(getGameConfig(ID2)!, three, 68);
    expect(t?.score).toBe(Math.min(100, Math.round(72 * 1.21)));
    expect(t?.takeaway?.tip).toBe('You held stages 1–3 but not the one-leg stage. Holding heel to toe for 10 s means you are not in the higher fall-risk group on this test.');
  });

  it('the report rows list all four stances in plain units, and a stance not reached is said so', () => {
    const rows = measuredRowsFor(ID2, HELD_ALL);
    expect(rows[3]).toEqual({ label: 'Stance 4 · one leg', value: '10.0 s · held the full 10 s' });
    expect(rows.find(r => r.label.startsWith('Seconds held'))?.value).toContain('40.0 of 40 s');
    expect(rows.find(r => r.label.startsWith('SPPB'))?.value).toContain('4 of 4');
    const broke = measuredRowsFor(ID2, { ...HELD_ALL, heelToToeSec: 5.5, heelToToeEnd: 'foot', oneLegSec: undefined, oneLegEnd: undefined, stageReached: 2 });
    expect(broke[2].value).toBe('5.5 s · a foot moved');
    expect(broke[3].value).toBe('Not tried: stance 3 was not held 10 s');
    const down = measuredRowsFor(ID2, { ...HELD_ALL, oneLegSec: 6.2, oneLegEnd: 'down' });
    expect(down[3].value).toBe('6.2 s · the raised foot came down');
  });

  it('a run that read nothing shows no score, never a 0', () => {
    const raw = { ...HELD_ALL, baseScore: 0, sideBySideSec: 0, sideBySideEnd: 'notSet', halfForwardSec: undefined, halfForwardEnd: undefined, heelToToeSec: undefined, heelToToeEnd: undefined, oneLegSec: undefined, oneLegEnd: undefined, swayPer10s: undefined, secondsBand: undefined, swayBand: undefined, completed: 0 };
    expect(scoreCardInputsFor(getGameConfig(ID2)!, raw, 68)?.score).toBeNull();
    expect(measuredRowsFor(ID2, raw).find(r => r.label.startsWith('Seconds held'))?.value).toBe(NOT_MEASURED);
  });
});

// ── Level 3, The Night Show ────────────────────────────────────────────────

const ID3 = 'four-stage-balance-l3';

const BOTH_HELD = {
  gameId: ID3, level: 3, elapsedSec: 110, holdsPlayed: 2, holdsHeld: 2,
  leftFrontSec: 30, leftFrontEnd: 'held', rightFrontSec: 30, rightFrontEnd: 'held',
  leftFrontTry1Sec: 30, leftFrontTry1End: 'held', rightFrontTry1Sec: 30, rightFrontTry1End: 'held',
  meanHoldSec: 30, symmetryPct: 100, totalHeldSec: 60, swayExcursions: 2, swayPer10s: 0.3,
  holdBand: 5, swayBand: 5, symmetryBand: 5, preConditionedScore: 100,
  ageAtPlay: 66, cohort: '60–69', ageFactor: 1.21, completed: 1, settleResets: 0, lostResets: 0,
  pauseCount: 0, baseScore: 100, bonusScore: 0, results: [],
};

describe('Four-Stage Balance · Level 3 wiring', () => {
  it('the config exists, uses the isotropy flow, follows Level 2, and its deck length matches', () => {
    const c = getGameConfig(ID3);
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.sortOrder).toBe((getGameConfig(ID2)?.sortOrder ?? 0) + 1);
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID3)).toBe(true);
    expect(c?.detailedInstructions?.title).toBe('Four-Stage Balance · Level 3 — The Night Show');
    const deck = buildActivityDeck(ID3);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has a black placeholder for its films, its own palette, and is registered and on the landing page', () => {
    const media = introMediaFor(ID3);
    expect(media?.video).toBeUndefined();
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    const card = buildDeckCards([getGameConfig(ID3)!])[0];
    expect(card.levelName).toBe('The Night Show');
    expect(card.levelLabel).toBe('Level 3 of 3');
    expect(getGamePalette(ID3).accent).not.toBe(getGamePalette(ID2).accent);
    expect(read('src/components/games/registry.ts')).toContain(`'${ID3}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID3}'`);
  });

  it('no activity screen: heel to toe is not a one-leg stand (Build Spec A7 names Level 2 only)', () => {
    expect(needsFsbActivityScreen(ID3)).toBe(false);
  });

  it('is scored on Balance with the conditioned score; the takeaway is the labelled example of the spec', () => {
    expect(practiceVerdictFor(ID3, BOTH_HELD)).toBeNull();
    const inputs = scoreCardInputsFor(getGameConfig(ID3)!, BOTH_HELD, 66);
    expect(inputs?.parameter).toBe('Balance');
    expect(inputs?.score).toBe(100);
    const uneven = {
      ...BOTH_HELD, rightFrontSec: 18, rightFrontEnd: 'arms', rightFrontTry2Sec: 18, rightFrontTry2End: 'arms', rightFrontTry1Sec: 11.2, rightFrontTry1End: 'foot',
      meanHoldSec: 24, symmetryPct: 60, shorterFront: 'right', holdBand: 4, symmetryBand: 2, preConditionedScore: 79, baseScore: 79, completed: 0,
    };
    const t = scoreCardInputsFor(getGameConfig(ID3)!, uneven, 66);
    expect(t?.score).toBe(Math.min(100, Math.round(79 * 1.21)));
    expect(t?.takeaway?.tip).toBe('30 s heel to toe with your left foot in front; 18 s with the right in front.');
    expect(t?.takeaway?.stat?.value).toBe('60%');
    const rows = measuredRowsFor(ID3, uneven);
    expect(rows[1]).toEqual({ label: 'Right foot in front (better try)', value: '18.0 s · your arms uncrossed (tries 11.2 s, 18.0 s)' });
    expect(rows.find(r => r.label.startsWith('Left–right'))?.value).toBe('60% · 60–69% · the right foot in front held 40% less time');
  });

  it('the report rows say what was held, in plain units', () => {
    const rows = measuredRowsFor(ID3, BOTH_HELD);
    expect(rows[0]).toEqual({ label: 'Left foot in front (better try)', value: '30.0 s · held the full 30 s' });
    expect(rows.find(r => r.label.startsWith('Heel to toe'))?.value).toBe('30.0 of 30 s · 30 s, both feet');
    expect(rows.find(r => r.label === 'Age factor')?.value).toBe('1.21 · 60–69');
  });

  it('a run that read nothing shows no score, never a 0', () => {
    const raw = { ...BOTH_HELD, baseScore: 0, leftFrontSec: 0, leftFrontEnd: 'notSet', rightFrontSec: 0, rightFrontEnd: 'notSet', meanHoldSec: undefined, symmetryPct: undefined, swayPer10s: undefined, holdBand: undefined, swayBand: undefined, symmetryBand: undefined, completed: 0 };
    expect(scoreCardInputsFor(getGameConfig(ID3)!, raw, 66)?.score).toBeNull();
    const rows = measuredRowsFor(ID3, raw);
    expect(rows.find(r => r.label.startsWith('Heel to toe'))?.value).toBe(NOT_MEASURED);
    expect(rows.find(r => r.label.startsWith('Left–right'))?.value).toBe(NOT_MEASURED);
    expect(rows[0].value).toBe('Feet not placed in time');
  });
});
