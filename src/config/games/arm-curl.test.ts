import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { activityParam } from '@/config/isotropy/five-activities';
import { FIVE_REPORT_ENTRIES, measuredRowsFor, practiceVerdictFor, resultVerdictFor } from '@/lib/isotropy/five-report-model';
import { needsCurlWeightScreen } from '@/lib/arm-curl/curl-weight-screen';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { buildDeckCards } from '@/lib/isotropy/deck-model';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
const ID = 'arm-curl-l1';

const DONE = {
  gameId: ID, level: 1, practice: true, elapsedSec: 52.4, cameraCheckPassed: 1, setCompleted: 1, pourSec: 30, armUsed: 'left',
  fullCurls: 13, halfLifts: 1, swungCurls: 0, lateCurlCounted: 0, shortBottoms: 0, deepestBendDeg: 41, straightestDeg: 169,
  elbowReadPct: 96, armLostSec: 0.2, restAngleDeg: 167, straightDeg: 150, pauseCount: 0, baseScore: 0, bonusScore: 0, events: [],
};

describe('Arm Curl · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, seated activity', () => {
    const c = getGameConfig(ID);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.basicInfo?.posture).toBe('seated');
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID)).toBe(true);
    expect(c?.detailedInstructions?.title).toBe('Arm Curl · Level 1 — Learning the Pour');
  });

  it('is shown under Strength on the Isotropy screens', () => {
    expect(activityParam(getGameConfig(ID)!)).toBe('Strength');
    const card = buildDeckCards([getGameConfig(ID)!])[0];
    expect(card.param).toBe('Strength');
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'curl')).toBe(true);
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
    expect(card.levelName).toBe('Learning the Pour');
    expect(card.levelLabel).toBe('Level 1 of 3');
  });

  it('has its own chai palette', () => {
    expect(getGamePalette(ID).accent).toBe('#E0A15E');
  });

  it('is in the registry and on the landing page, and skips the poster like the other levels', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
    // Every activity now opens on the Ayu setup (no poster screen).
    expect(read('src/components/games/isotropy-flow/isotropy-flow-shell.tsx')).toContain("useState<IsotropyFlowStep>('setup')");
  });

  it('is practice: no score card, "Practice done." in place of a score, rows marked practice', () => {
    expect(FIVE_REPORT_ENTRIES[ID].practice).toBe(true);
    expect(scoreCardInputsFor(getGameConfig(ID)!, DONE, 68)).toBeNull();
    const verdict = practiceVerdictFor(ID, DONE);
    expect(verdict?.headline).toBe('Practice done.');
    expect(verdict?.band).toBe('Practice · not scored');
    const rows = measuredRowsFor(ID, DONE);
    expect(rows.find(r => r.label === 'Full curls')?.value).toBe('13 · practice, not scored');
    expect(rows.find(r => r.label === 'Elbow read')?.value).toBe('96% of the 30 s');
  });
});

const ID2 = 'arm-curl-l2';
const ARM = (side: string, order: number, curls: number, partial: number) => ({
  side, order, completed: 1, fullCurls: curls, partialCurls: partial, halfLifts: partial, swungCurls: 0, lateCurlCounted: 0,
  shortBottoms: 0, elbowReadPct: 97, armLostSec: 0, restAngleDeg: 168, straightDeg: 150,
});
const DONE2 = {
  gameId: ID2, level: 2, elapsedSec: 118.2, cameraCheckPassed: 1, setCompleted: 1, armsRead: 2, pourSec: 30, firstArm: 'right',
  armData: [ARM('right', 1, 17, 1), ARM('left', 2, 15, 0)], normSex: 'M', sexGiven: 1, curlWeightKg: 3.6, ageAtTest: 72,
  meanCurls: 16, partialPerSet: 1, symmetryPct: 88, curlBand: 3, partialBand: 4, symmetryBand: 4, preConditioned: 68, ageFactor: 1.74,
  conditioned: 100, musculage: 60, strengthOpen: 0, pauseCount: 0, baseScore: 100, bonusScore: 0, events: [],
};

describe('Arm Curl · Level 2 wiring', () => {
  it('the config exists, is visible and seated, with its own palette, deck, placeholder film and registry entry', () => {
    const c = getGameConfig(ID2);
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.basicInfo?.posture).toBe('seated');
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID2)).toBe(true);
    expect(activityParam(c!)).toBe('Strength');
    expect(getGamePalette(ID2).accent).toBe('#E6B04F');
    const deck = buildActivityDeck(ID2);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
    const media = introMediaFor(ID2);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    const card = buildDeckCards([c!])[0];
    expect(card.levelName).toBe('The Morning Train');
    expect(card.levelLabel).toBe('Level 2 of 3');
    expect(read('src/components/games/registry.ts')).toContain(`'${ID2}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID2}'`);
  });

  it('asks for the curl weight first (a missing item skips the level)', () => {
    expect(needsCurlWeightScreen(ID2)).toBe(true);
    expect(needsCurlWeightScreen(ID)).toBe(false);
    expect(read('src/app/app/games/[gameId]/page.tsx')).toContain('ChaiWeightScreen');
  });

  it('Strength is coming soon: no score card, no number; the result in plain units with the range', () => {
    expect(FIVE_REPORT_ENTRIES[ID2].practice).toBeUndefined();
    expect(scoreCardInputsFor(getGameConfig(ID2)!, DONE2, 72)).toBeNull();
    expect(practiceVerdictFor(ID2, DONE2)).toBeNull();
    const v = resultVerdictFor(ID2, DONE2)!;
    expect(v.headline).toBe('16 curls.');
    expect(v.line).toBe('Typical for men 70–74 is 14–21. Your left arm did 12% fewer curls than your right.');
    expect(v.band).toBe('Strength score · coming soon');
    const rows = measuredRowsFor(ID2, DONE2);
    expect(rows.find(r => r.label === 'Strength score')?.value).toBe('Coming soon');
    expect(rows.map(r => r.value).join(' ')).not.toContain('100');
    expect(resultVerdictFor(ID, DONE)).toBeNull();
  });
});

const ID3 = 'arm-curl-l3';
const DONE3 = {
  gameId: ID3, level: 3, elapsedSec: 121.4, cameraCheckPassed: 1, setCompleted: 1, armsRead: 2, pourSec: 30, firstArm: 'right',
  armData: [ARM('right', 1, 18, 1), ARM('left', 2, 16, 0)], normSex: 'M', sexGiven: 1, curlWeightKg: 5.4, ageAtTest: 52,
  meanCurls: 17, partialPerSet: 1, symmetryPct: 88, curlBand: 4, partialBand: 4, symmetryBand: 4, preConditioned: 80, ageFactor: 1.41,
  conditioned: 100, musculage: 40, strengthOpen: 0, pauseCount: 0, baseScore: 100, bonusScore: 0, events: [],
};

describe('Arm Curl · Level 3 wiring', () => {
  it('the config exists, is visible and seated, with its own palette, deck, placeholder film and registry entry', () => {
    const c = getGameConfig(ID3);
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.basicInfo?.posture).toBe('seated');
    expect(c?.detailedInstructions?.title).toBe('Arm Curl · Level 3 — The Onam Rush');
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID3)).toBe(true);
    expect(activityParam(c!)).toBe('Strength');
    expect(getGamePalette(ID3).accent).toBe('#F28A1B');
    const deck = buildActivityDeck(ID3);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
    const media = introMediaFor(ID3);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(c?.isotropySetup?.poster.heroImage).toBe(media?.poster);
    const card = buildDeckCards([c!])[0];
    expect(card.levelName).toBe('The Onam Rush');
    expect(card.levelLabel).toBe('Level 3 of 3');
    expect(read('src/components/games/registry.ts')).toContain(`'${ID3}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID3}'`);
  });

  it('asks for the heavier weight first, offering Level 2 or Level 1 when it is missing', async () => {
    expect(needsCurlWeightScreen(ID3)).toBe(true);
    const { curlWeightScreenCopy } = await import('@/lib/arm-curl/curl-weight-screen');
    const copy = curlWeightScreenCopy(ID3);
    expect(copy.weights.map(w => w.kg)).toEqual(['3.4 kg', '5.4 kg']);
    expect(copy.vessel).toBe('kettle');
    expect(copy.fallbacks.map(f => f.href)).toEqual(['/app/games/arm-curl-l2', '/app/games/arm-curl-l1']);
    expect(curlWeightScreenCopy(ID2).weights.map(w => w.kg)).toEqual(['2.3 kg', '3.6 kg']);
  });

  it('Strength is coming soon: no score card, no number; the spec\'s sentence and the band against the target', () => {
    expect(FIVE_REPORT_ENTRIES[ID3].practice).toBeUndefined();
    expect(scoreCardInputsFor(getGameConfig(ID3)!, DONE3, 52)).toBeNull();
    expect(practiceVerdictFor(ID3, DONE3)).toBeNull();
    const v = resultVerdictFor(ID3, DONE3)!;
    expect(v.headline).toBe('17 curls.');
    expect(v.line.startsWith('18 right, 16 left with the heavier load. That is band 4 of 5 against the Isotropy target of 20.')).toBe(true);
    expect(v.band).toBe('Strength score · coming soon');
    expect(v.range).toBeNull();
    const rows = measuredRowsFor(ID3, DONE3);
    expect(rows.find(r => r.label === 'Curl weight')?.value).toContain('5.4 kg · 1.5 × the standard');
    expect(rows.find(r => r.label === 'Strength score')?.value).toBe('Coming soon');
    expect(rows.map(r => r.value).join(' ')).not.toContain('100');
  });
});
