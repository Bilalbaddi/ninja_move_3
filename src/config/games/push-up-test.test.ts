import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { activityParam, PARAM_COLOUR } from '@/config/isotropy/five-activities';
import { FIVE_REPORT_ENTRIES, measuredRowsFor, practiceVerdictFor, resultVerdictFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { buildDeckCards } from '@/lib/isotropy/deck-model';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
const ID = 'push-up-test-l1';

const DONE = {
  gameId: ID, level: 1, elapsedSec: 74.2, cameraCheckPassed: 1, setCompleted: 1, endedBy: 'rest', setSec: 41.5, armUsed: 'left',
  wallPushUps: 14, allPushUps: 16, reached90: 15, shallowPushUps: 1, bentPushUps: 1, formBreaks: 2, shortTops: 0, depthPct: 94,
  deepestBendDeg: 78, straightestDeg: 168, elbowReadPct: 97, bodyReadPct: 95, bodyReadTo: 'ankle', armLostSec: 0, restAngleDeg: 166,
  straightDeg: 151, ageAtTest: 78, countBand: 3, depthBand: 5, preConditioned: 72, ageFactor: 1.81, conditioned: 100, musculage: 60,
  tvtWeight: 0.5, enduranceOpen: 0, pauseCount: 0, baseScore: 100, bonusScore: 0, events: [],
};

describe('Push-up Test · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, standing activity', () => {
    const c = getGameConfig(ID);
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.basicInfo?.posture).toBe('standing');
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID)).toBe(true);
    expect(c?.detailedInstructions?.title).toBe('Push-up Test · Level 1 — Warm-Up at the Akhada Wall');
  });

  it('is shown under Endurance, in its own colour', () => {
    const c = getGameConfig(ID)!;
    expect(activityParam(c)).toBe('Endurance');
    const card = buildDeckCards([c])[0];
    expect(card.param).toBe('Endurance');
    expect(card.colour).toBe(PARAM_COLOUR.Endurance);
    expect(card.levelName).toBe('Warm-Up at the Akhada Wall');
    expect(card.levelLabel).toBe('Level 1 of 3');
  });

  it('builds a six-card deck with the wall push-up, and no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'wallPush')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has no films yet: a black placeholder that exists stands in', () => {
    const media = introMediaFor(ID);
    expect(media?.video).toBeUndefined();
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGameConfig(ID)?.isotropySetup?.poster.heroImage).toBe(media?.poster);
  });

  it('has its own akhada palette, a registry entry, a place on the landing page, and skips the poster', () => {
    expect(getGamePalette(ID).accent).toBe('#F07A1A');
    expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
    // Every activity now opens on the Ayu setup (no poster screen).
    expect(read('src/components/games/isotropy-flow/isotropy-flow-shell.tsx')).toContain("useState<IsotropyFlowStep>('setup')");
  });

  it('Endurance is coming soon: no score card, no number; the result in plain units with its band', () => {
    expect(FIVE_REPORT_ENTRIES[ID].practice).toBeUndefined();
    expect(scoreCardInputsFor(getGameConfig(ID)!, DONE, 78)).toBeNull();
    expect(practiceVerdictFor(ID, DONE)).toBeNull();
    const v = resultVerdictFor(ID, DONE)!;
    expect(v.headline).toBe('14 wall push-ups.');
    expect(v.line).toContain('right angle in 15 of 16 push-ups (94%)');
    expect(v.line).toContain('band 3 of 5 against the Isotropy target of 20');
    expect(v.band).toBe('Endurance score · coming soon');
    expect(v.range).toBeNull();
    const rows = measuredRowsFor(ID, DONE);
    expect(rows.find(r => r.label === 'Endurance score')?.value).toBe('Coming soon');
    expect(rows.find(r => r.label === 'Depth')?.value).toContain('94%');
    expect(rows.map(r => r.value).join(' ')).not.toContain('100');
  });

  it('a run with no push-up reads "Not measured", never 0', () => {
    const none = { ...DONE, wallPushUps: 0, allPushUps: 0, reached90: 0, depthPct: undefined, countBand: undefined, depthBand: undefined, baseScore: 0 };
    const v = resultVerdictFor(ID, none)!;
    expect(v.headline).toBe('Not measured this time.');
    expect(v.figure).toBeNull();
    expect(measuredRowsFor(ID, none).find(r => r.label === 'Wall push-ups')?.value).toBe('Not measured this run');
  });
});

const ID2 = 'push-up-test-l2';
const DONE2 = {
  gameId: ID2, level: 2, elapsedSec: 96.4, cameraCheckPassed: 1, setCompleted: 1, endedBy: 'bodyLine', breakKind: 'sag', setSec: 33.1, armUsed: 'left',
  kneePushUps: 12, allPushUps: 13, reached90: 12, shallowPushUps: 1, formBreaks: 2, shortTops: 0, depthPct: 92, deepestBendDeg: 82,
  straightestDeg: 168, elbowReadPct: 96, bodyReadPct: 94, bodyReadTo: 'knee', armLostSec: 0, restAngleDeg: 166, straightDeg: 151,
  restBodyDeg: 176, ageAtTest: 44, normSex: 'W', countBand: 3, depthBand: 5, preConditioned: 72, ageFactor: 1.21, conditioned: 87,
  musculage: 40, tvtWeight: 1, enduranceOpen: 0, pauseCount: 0, baseScore: 87, bonusScore: 0, events: [],
};

describe('Push-up Test · Level 2 wiring', () => {
  it('the config exists, uses the isotropy flow, and is visible', () => {
    const c = getGameConfig(ID2);
    expect(c?.usesIsotropySetup).toBe(true);
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID2)).toBe(true);
    expect(c?.detailedInstructions?.title).toBe('Push-up Test · Level 2 — Kneeling Dands');
  });

  it('is shown under Endurance as Level 2 of 3', () => {
    const c = getGameConfig(ID2)!;
    expect(activityParam(c)).toBe('Endurance');
    const card = buildDeckCards([c])[0];
    expect(card.levelName).toBe('Kneeling Dands');
    expect(card.levelLabel).toBe('Level 2 of 3');
  });

  it('builds a six-card deck with the knee push-up, and no digit outside the length card', () => {
    const deck = buildActivityDeck(ID2);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'kneePush')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has a black placeholder film, a palette, a registry entry and a landing place', () => {
    const media = introMediaFor(ID2);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGamePalette(ID2).accent).toBe('#F07A1A');
    expect(read('src/components/games/registry.ts')).toContain(`'${ID2}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID2}'`);
  });

  it('Endurance is coming soon: no score card; the count, the women\'s range and why the set ended', () => {
    expect(scoreCardInputsFor(getGameConfig(ID2)!, DONE2, 44)).toBeNull();
    const v = resultVerdictFor(ID2, DONE2)!;
    expect(v.headline).toBe('12 push-ups.');
    expect(v.line).toContain('Typical for women 40–49 is 5–14.');
    expect(v.line).toContain('right angle in 12 of 13 push-ups (92%)');
    expect(v.line).toContain('hips dropped');
    expect(v.range).toEqual({ lo: 5, hi: 14, label: 'Typical, women 40–49' });
    const rows = measuredRowsFor(ID2, DONE2);
    expect(rows.find(r => r.label === 'Endurance score')?.value).toBe('Coming soon');
    expect(rows.map(r => r.value).join(' ')).not.toContain('87');
  });

  it('a man gets his count and band, never a women\'s range', () => {
    const v = resultVerdictFor(ID2, { ...DONE2, normSex: 'M' })!;
    expect(v.range).toBeNull();
    expect(v.line).toContain('band 3 of 5');
    expect(measuredRowsFor(ID2, { ...DONE2, normSex: 'M' }).find(r => r.label === 'Typical range')?.value).toContain('women only');
  });

  it('a set that ended at the first push-up reads "Not measured", never 0', () => {
    const none = { ...DONE2, kneePushUps: 0, allPushUps: 0, reached90: 0, depthPct: undefined, countBand: undefined, depthBand: undefined, baseScore: 0 };
    const v = resultVerdictFor(ID2, none)!;
    expect(v.headline).toBe('Not measured this time.');
    expect(v.line).toContain('body line broke');
    expect(measuredRowsFor(ID2, none).find(r => r.label === 'Knee push-ups')?.value).toBe('Not measured this run');
  });
});

const ID3 = 'push-up-test-l3';
const DONE3 = {
  gameId: ID3, level: 3, elapsedSec: 101.2, cameraCheckPassed: 1, setCompleted: 1, endedBy: 'bodyLine', breakKind: 'knees', setSec: 41.6, armUsed: 'left',
  fullPushUps: 22, allPushUps: 23, reached90: 22, shallowPushUps: 1, formBreaks: 2, shortTops: 0, depthPct: 96, deepestBendDeg: 80,
  straightestDeg: 169, elbowReadPct: 97, bodyReadPct: 95, bodyReadTo: 'knee', armLostSec: 0, restAngleDeg: 166, straightDeg: 151,
  restBodyDeg: 177, ageAtTest: 25, normSex: 'M', countBand: 4, depthBand: 5, preConditioned: 86, ageFactor: 1, conditioned: 86,
  musculage: 25, tvtWeight: 1, enduranceOpen: 0, pauseCount: 0, baseScore: 86, bonusScore: 0, events: [],
};

describe('Push-up Test · Level 3 wiring', () => {
  it('the config exists, uses the isotropy flow, and is visible', () => {
    const c = getGameConfig(ID3);
    expect(c?.usesIsotropySetup).toBe(true);
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID3)).toBe(true);
    expect(c?.detailedInstructions?.title).toBe('Push-up Test · Level 3 — Full Dands');
  });

  it('is shown under Endurance as Level 3 of 3', () => {
    const c = getGameConfig(ID3)!;
    expect(activityParam(c)).toBe('Endurance');
    const card = buildDeckCards([c])[0];
    expect(card.levelName).toBe('Full Dands');
    expect(card.levelLabel).toBe('Level 3 of 3');
  });

  it('builds a six-card deck with the full push-up, and no digit outside the length card', () => {
    const deck = buildActivityDeck(ID3);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'fullPush')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has a black placeholder film, a palette, a registry entry and a landing place', () => {
    const media = introMediaFor(ID3);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGamePalette(ID3).accent).toBe('#F07A1A');
    expect(read('src/components/games/registry.ts')).toContain(`'${ID3}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID3}'`);
  });

  it('Endurance is coming soon: no score card; the count, the men\'s range and why the set ended', () => {
    expect(scoreCardInputsFor(getGameConfig(ID3)!, DONE3, 25)).toBeNull();
    const v = resultVerdictFor(ID3, DONE3)!;
    expect(v.headline).toBe('22 push-ups.');
    expect(v.line).toContain('Typical for men 20–29 is 17–28.');
    expect(v.line).toContain('right angle in 22 of 23 push-ups (96%)');
    expect(v.line).toContain('knees came down');
    expect(v.range).toEqual({ lo: 17, hi: 28, label: 'Typical, men 20–29' });
    expect(v.figure?.unit).toBe('full push-ups');
    const rows = measuredRowsFor(ID3, DONE3);
    expect(rows.find(r => r.label === 'Full push-ups')?.value).toContain('22');
    expect(rows.find(r => r.label === 'Band')?.value).toContain('CSEP, men');
    expect(rows.find(r => r.label === 'Endurance score')?.value).toBe('Coming soon');
    expect(rows.map(r => r.value).join(' ')).not.toContain('86');
  });

  it('a woman gets her count and band, never a men\'s range', () => {
    const v = resultVerdictFor(ID3, { ...DONE3, normSex: 'W' })!;
    expect(v.range).toBeNull();
    expect(v.line).toContain('band 4 of 5 on the CSEP scale for full push-ups (men)');
    expect(measuredRowsFor(ID3, { ...DONE3, normSex: 'W' }).find(r => r.label === 'Typical range')?.value).toContain('men only');
  });

  it('a set that ended at the first push-up reads "Not measured", never 0', () => {
    const none = { ...DONE3, fullPushUps: 0, allPushUps: 0, reached90: 0, depthPct: undefined, countBand: undefined, depthBand: undefined, baseScore: 0 };
    const v = resultVerdictFor(ID3, none)!;
    expect(v.headline).toBe('Not measured this time.');
    expect(v.line).toContain('knees came down');
    expect(measuredRowsFor(ID3, none).find(r => r.label === 'Full push-ups')?.value).toBe('Not measured this run');
  });
});
