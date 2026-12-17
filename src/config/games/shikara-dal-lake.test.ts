import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import {
  hasShikaraCleanRun, isShikaraGated, recordShikaraCleanRun, resolveShikaraLock, shikaraLockCopy,
} from '@/lib/shikara/shikara-lock';
import { LEVEL1_SCRIPT, LEVEL2_SCRIPT, LEVEL3_SCRIPT } from '@/lib/shikara/shikara-round';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
const ID = 'shikara-dal-lake-l1';

describe('Shikara on Dal Lake · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, seated balance activity after Monsoon Lane', () => {
    const c = getGameConfig(ID);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.basicInfo?.posture).toBe('seated');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID)).toBe(ids.indexOf('monsoon-lane-l3') + 1);
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'paddle')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film is its own and its poster is the black placeholder, both of which exist', () => {
    const media = introMediaFor(ID);
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    const c = getGameConfig(ID);
    expect(c?.isotropySetup?.poster.heroImage).toBe(media?.poster);
  });

  it('has its own dawn-gold palette', () => {
    expect(getGamePalette(ID).accent).toBe('#F0C25A');
  });

  it('is in the registry and the launcher, and Level 1 is not gated', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
    expect(isShikaraGated(ID)).toBe(false);
  });

  it('the report reads its rows and score card', () => {
    const raw = {
      baseScore: 110, bonusScore: 0, strokesPlanned: 18, strokesMade: 17, strokesLeftMade: 9, strokesLeftPlanned: 9,
      strokesRightMade: 8, strokesRightPlanned: 9, tipDeg: 7.5, missedStrokes: 1, steadyStrokes: 16,
    };
    const c = getGameConfig(ID);
    expect(c && scoreCardInputsFor(c, raw, 40)).not.toBeNull();
    const rows = measuredRowsFor(ID, raw);
    expect(rows.length).toBeGreaterThan(12);
    expect(rows.find(r => r.label === 'Strokes made')?.value).toBe('17 of 18');
    expect(rows.find(r => r.label === 'Strokes made · left, then right')?.value).toBe('9 of 9, then 8 of 9');
    expect(rows.find(r => r.label === 'Trunk tip during strokes')?.value).toBe('Steady (8°)');
  });

  it('a run with nothing banked shows no score, never a 0', () => {
    const c = getGameConfig(ID);
    const inputs = c && scoreCardInputsFor(c, { baseScore: 0, bonusScore: 0, strokesPlanned: 18 }, 40);
    expect(inputs?.score).toBeNull();
  });

  it('a clean run is recorded on this device for the next level', () => {
    recordShikaraCleanRun(ID);
    expect(hasShikaraCleanRun(ID)).toBe(true);
  });
});

describe('Shikara on Dal Lake · Level 2 wiring', () => {
  const ID2 = 'shikara-dal-lake-l2';

  it('the config exists, uses the isotropy flow, is a visible, seated balance activity right after Level 1', () => {
    const c = getGameConfig(ID2);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.basicInfo?.posture).toBe('seated');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID2)).toBe(ids.indexOf(ID) + 1);
  });

  it('builds a deck whose length matches the config, teaching the feet, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID2);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'feetUp')).toBe(true);
    expect(deck?.some(c => c.motion === 'paddle')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film is its own and its poster is the black placeholder, both of which exist', () => {
    const media = introMediaFor(ID2);
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGameConfig(ID2)?.isotropySetup?.poster.heroImage).toBe(media?.poster);
  });

  it('is in the registry, the launcher and the dev preview, with its own palette', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID2}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID2}'`);
    expect(read('src/app/dev/shikara/preview.tsx')).toContain('shikara-dal-lake-l2');
    expect(getGamePalette(ID2).accent).toBe('#F0C25A');
  });

  it('is gated behind a clean Level 1, through the game route', () => {
    expect(isShikaraGated(ID2)).toBe(true);
    expect(read('src/app/app/games/[gameId]/page.tsx')).toContain('ShikaraLevelGate');
    expect(resolveShikaraLock(ID2, () => false, null, true)).toBe('locked');
    expect(resolveShikaraLock(ID2, id => id === ID, null, true)).toBe('open');
    expect(resolveShikaraLock(ID2, () => false, '1', false)).toBe('open');
    expect(resolveShikaraLock(ID2, () => false, '1', true)).toBe('locked');
    expect(resolveShikaraLock(ID, () => false, null, true)).toBe('open');
    const copy = shikaraLockCopy(ID2);
    expect(copy.level).toBe(2);
    expect(copy.ctaHref).toBe(`/app/games/${ID}`);
  });

  it('the report reads its feet rows and score card', () => {
    const raw = {
      baseScore: 104, bonusScore: 0, strokesPlanned: 18, strokesMade: 18, tipDeg: 6, missedStrokes: 0, steadyStrokes: 18,
      footDowns: 2, footDownLeftFoot: 1, footDownRightFoot: 1, footDownBothFeet: 0, feetUpPct: 91, strokesFeetUp: 16, rocks: 2,
    };
    const c = getGameConfig(ID2);
    expect(c && scoreCardInputsFor(c, raw, 62)).not.toBeNull();
    const rows = measuredRowsFor(ID2, raw);
    expect(rows.find(r => r.label === 'Support')?.value).toBe('Chair only, feet lifted');
    expect(rows.find(r => r.label === 'Feet held off the floor')?.value).toBe('91% of each stretch');
    expect(rows.find(r => r.label === 'Rocks · foot put down')?.value).toBe('2');
    expect(rows.find(r => r.label === 'Strokes made with both feet up')?.value).toBe('16 of 18');
  });

  it('a run with nothing banked shows no score, never a 0', () => {
    const c = getGameConfig(ID2);
    const inputs = c && scoreCardInputsFor(c, { baseScore: 0, bonusScore: 0, strokesPlanned: 18 }, 40);
    expect(inputs?.score).toBeNull();
  });
});

describe('Shikara on Dal Lake · Level 3 wiring', () => {
  const ID2 = 'shikara-dal-lake-l2';
  const ID3 = 'shikara-dal-lake-l3';

  it('the config exists, uses the isotropy flow, is a visible balance activity taken standing, right after Level 2', () => {
    const c = getGameConfig(ID3);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.difficulty).toBe(3);
    expect(c?.basicInfo?.posture).toBe('standing');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID3)).toBe(ids.indexOf(ID2) + 1);
  });

  it('builds a deck whose length matches the config, teaching the held sit, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID3);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'sitHold')).toBe(true);
    expect(deck?.some(c => c.motion === 'paddle')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film is its own and its poster is the black placeholder, both of which exist', () => {
    const media = introMediaFor(ID3);
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGameConfig(ID3)?.isotropySetup?.poster.heroImage).toBe(media?.poster);
  });

  it('is in the registry, the launcher and the dev preview, with its own palette', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID3}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID3}'`);
    expect(read('src/app/dev/shikara/preview.tsx')).toContain('shikara-dal-lake-l3');
    expect(getGamePalette(ID3).accent).toBe('#F0C25A');
  });

  it('is gated behind a clean Level 2, through the game route', () => {
    expect(isShikaraGated(ID3)).toBe(true);
    expect(resolveShikaraLock(ID3, () => false, null, true)).toBe('locked');
    expect(resolveShikaraLock(ID3, id => id === ID, null, true)).toBe('locked');
    expect(resolveShikaraLock(ID3, id => id === ID2, null, true)).toBe('open');
    expect(resolveShikaraLock(ID3, () => false, '1', false)).toBe('open');
    expect(resolveShikaraLock(ID3, () => false, '1', true)).toBe('locked');
    const copy = shikaraLockCopy(ID3);
    expect(copy.level).toBe(3);
    expect(copy.ctaHref).toBe(`/app/games/${ID2}`);
    expect(copy.safety).toMatch(/knee/);
  });

  it('a clean Level 2 is recorded on this device for Level 3', () => {
    recordShikaraCleanRun(ID2);
    expect(hasShikaraCleanRun(ID2)).toBe(true);
  });

  it('the report reads its sit rows and score card', () => {
    const raw = {
      baseScore: 101, bonusScore: 0, strokesPlanned: 18, strokesMade: 18, tipDeg: 8, missedStrokes: 0, steadyStrokes: 17,
      standUps: 1, standUpPaddlingLeft: 1, standUpPaddlingRight: 0, handsOnThighs: 1, sitPct: 88, sitDepthPct: 54, strokesSitHeld: 15, rocks: 2,
    };
    const c = getGameConfig(ID3);
    expect(c && scoreCardInputsFor(c, raw, 55)).not.toBeNull();
    const rows = measuredRowsFor(ID3, raw);
    expect(rows.find(r => r.label === 'Support')?.value).toBe('No chair, held sitting position');
    expect(rows.find(r => r.label === 'Hips held low')?.value).toBe('88% of each stretch');
    expect(rows.find(r => r.label === 'Depth of the sit')?.value).toBe('54% of the way to knee height');
    expect(rows.find(r => r.label === 'Rocks · stood up')?.value).toBe('1');
    expect(rows.find(r => r.label === 'Rocks · hands on the thighs')?.value).toBe('1');
    expect(rows.find(r => r.label === 'Strokes made with the sit held')?.value).toBe('15 of 18');
    expect(rows.find(r => r.label === 'Rocks · all')?.value).toBe('2');
  });

  it('a run with nothing banked shows no score, never a 0', () => {
    const c = getGameConfig(ID3);
    const inputs = c && scoreCardInputsFor(c, { baseScore: 0, bonusScore: 0, strokesPlanned: 18 }, 40);
    expect(inputs?.score).toBeNull();
  });
});

describe('Shikara on Dal Lake · Level 3 script', () => {
  it('one change from Level 2, the support: no chair, the same stretches, rests and stroke timing', () => {
    expect(LEVEL3_SCRIPT.support).toBe('none');
    expect(LEVEL3_SCRIPT.look).toBe('market');
    expect(LEVEL3_SCRIPT.stretchMs).toBe(LEVEL2_SCRIPT.stretchMs);
    expect(LEVEL3_SCRIPT.restMs).toBe(LEVEL2_SCRIPT.restMs);
    expect(LEVEL3_SCRIPT.cueGapMs).toBe(LEVEL2_SCRIPT.cueGapMs);
    expect(LEVEL3_SCRIPT.firstCueMs).toBe(LEVEL2_SCRIPT.firstCueMs);
    expect(LEVEL3_SCRIPT.plan.flat()).toHaveLength(18);
  });

  it('three stretches of six, three each way, never more than two the same way running, nine baskets', () => {
    for (const st of LEVEL3_SCRIPT.plan) {
      expect(st).toHaveLength(6);
      expect(st.filter(c => c.side === 'left')).toHaveLength(3);
      for (let i = 2; i < st.length; i++) expect(st[i].side === st[i - 1].side && st[i].side === st[i - 2].side).toBe(false);
    }
    expect(LEVEL3_SCRIPT.plan.flat().filter(c => c.kind === 'basket')).toHaveLength(9);
  });

  it('every ready line asks for the sit, standing up is never punished, and no line rewards speed', () => {
    expect(LEVEL3_SCRIPT.readyLines.every(l => /sit|low/i.test(l))).toBe(true);
    expect(LEVEL3_SCRIPT.introLine).toMatch(/never punished/);
    expect(LEVEL3_SCRIPT.standUpLine).toMatch(/That is fine/);
    expect(JSON.stringify(LEVEL3_SCRIPT)).not.toMatch(/\b(fast|faster|quick|quickly|hurry|race)\b/i);
  });

  it('the market comes into view at sunrise at the end', () => {
    expect(LEVEL3_SCRIPT.endingCaptionAll.line).toMatch(/[Ss]unrise/);
    expect(LEVEL3_SCRIPT.endingCaptionSome.line).toMatch(/[Ss]unrise/);
  });
});

describe('Shikara on Dal Lake · Level 2 script', () => {
  it('one change from Level 1, the support: the seat only, the same stretches, rests and stroke timing', () => {
    expect(LEVEL2_SCRIPT.support).toBe('seat');
    expect(LEVEL2_SCRIPT.look).toBe('open');
    expect(LEVEL2_SCRIPT.stretchMs).toBe(LEVEL1_SCRIPT.stretchMs);
    expect(LEVEL2_SCRIPT.restMs).toBe(LEVEL1_SCRIPT.restMs);
    expect(LEVEL2_SCRIPT.cueGapMs).toBe(LEVEL1_SCRIPT.cueGapMs);
    expect(LEVEL2_SCRIPT.plan.flat()).toHaveLength(18);
  });

  it('three stretches of six, three each way, never more than two the same way running, nine baskets', () => {
    for (const st of LEVEL2_SCRIPT.plan) {
      expect(st).toHaveLength(6);
      expect(st.filter(c => c.side === 'left')).toHaveLength(3);
      for (let i = 2; i < st.length; i++) expect(st[i].side === st[i - 1].side && st[i].side === st[i - 2].side).toBe(false);
    }
    expect(LEVEL2_SCRIPT.plan.flat().filter(c => c.kind === 'basket')).toHaveLength(9);
  });

  it('every line that asks for the feet asks for them up, and no line rewards speed', () => {
    expect(LEVEL2_SCRIPT.readyLines.every(l => /feet/i.test(l))).toBe(true);
    expect(JSON.stringify(LEVEL2_SCRIPT)).not.toMatch(/\b(fast|faster|quick|quickly|hurry|race)\b/i);
  });
});

describe('Shikara on Dal Lake · Level 1 script', () => {
  it('three stretches of six strokes, three each way per stretch, never more than two the same way running', () => {
    expect(LEVEL1_SCRIPT.plan).toHaveLength(3);
    for (const s of LEVEL1_SCRIPT.plan) {
      expect(s).toHaveLength(6);
      expect(s.filter(c => c.side === 'left')).toHaveLength(3);
      for (let i = 2; i < s.length; i++) expect(s[i].side === s[i - 1].side && s[i].side === s[i - 2].side).toBe(false);
    }
  });

  it('twenty-second stretches and rests (the source), each stroke window inside its stretch', () => {
    expect(LEVEL1_SCRIPT.stretchMs).toBe(20000);
    expect(LEVEL1_SCRIPT.restMs).toBe(20000);
    const last = LEVEL1_SCRIPT.firstCueMs + 5 * LEVEL1_SCRIPT.cueGapMs;
    expect(last + LEVEL1_SCRIPT.cueGapMs).toBeLessThanOrEqual(LEVEL1_SCRIPT.stretchMs);
  });

  it('no line rewards speed', () => {
    const text = JSON.stringify(LEVEL1_SCRIPT);
    expect(text).not.toMatch(/\b(fast|faster|quick|quickly|hurry|race)\b/i);
  });
});
