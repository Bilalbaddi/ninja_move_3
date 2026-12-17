import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { hasCleanRun, isMonsoonGated, monsoonLockCopy, recordCleanRun, resolveMonsoonLock } from '@/lib/monsoon-lane/monsoon-lock';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
const ID = 'monsoon-lane-l1';

describe('Monsoon Lane · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible balance activity after Mango Season', () => {
    const c = getGameConfig(ID);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID)).toBe(ids.indexOf('mango-season-l3') + 1);
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film is its own and its poster is the black placeholder, both of which exist', () => {
    const media = introMediaFor(ID);
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
  });

  it('has its own rain-blue palette', () => {
    expect(getGamePalette(ID).accent).toBe('#5DA9E9');
  });

  it('is in the registry and the launcher, and is not gated', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
  });

  it('the report reads its march rows and score card', () => {
    const raw = {
      baseScore: 110, bonusScore: 0, linePct: 25, marchSec: 120, marchTargetSec: 120, steps: 190, stepsCleared: 184,
      stepsLeft: 95, clearedLeft: 93, stepsRight: 95, clearedRight: 91, lowKnee: 6, dryStretches: 10, stretchesPlanned: 12, kneeLiftPct: 38,
    };
    const c = getGameConfig(ID);
    expect(c && scoreCardInputsFor(c, raw, 40)).not.toBeNull();
    const rows = measuredRowsFor(ID, raw);
    expect(rows.length).toBeGreaterThan(15);
    expect(rows.find(r => r.label === 'Water line')?.value).toBe('A quarter of the way from kneecap to hip');
    expect(rows.find(r => r.label === 'Steps over the water line')?.value).toBe('184 of 190');
    expect(rows.find(r => r.label === 'Over the line · left knee, then right')?.value).toBe('93 of 95, then 91 of 95');
    expect(rows.find(r => r.label === 'Dry stretches')?.value).toBe('10 of 12');
    expect(rows.some(r => /crossing|bar/i.test(r.label))).toBe(false);
  });

  it('a run with nothing banked shows no score, never a 0', () => {
    const c = getGameConfig(ID);
    const inputs = c && scoreCardInputsFor(c, { baseScore: 0, bonusScore: 0, steps: 0 }, 40);
    expect(inputs?.score).toBeNull();
  });
});

describe('Monsoon Lane · Level 2 wiring', () => {
  const ID2 = 'monsoon-lane-l2';

  it('the config exists, uses the isotropy flow, is a visible balance activity right after Level 1', () => {
    const c = getGameConfig(ID2);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID2)).toBe(ids.indexOf(ID) + 1);
    expect(c?.sortOrder).toBeGreaterThan(getGameConfig(ID)?.sortOrder ?? Infinity);
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID2);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film is its own and its poster is the black placeholder, both of which exist, and it shares the rain-blue palette', () => {
    const media = introMediaFor(ID2);
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGamePalette(ID2).accent).toBe('#5DA9E9');
  });

  it('is in the registry and the launcher, and its route mounts the Monsoon lock', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID2}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID2}'`);
    expect(read('src/app/app/games/[gameId]/page.tsx')).toContain('MonsoonLevelGate');
  });

  it('the report reads its march rows (the water line halfway to the hip) and score card', () => {
    const raw = {
      baseScore: 104, bonusScore: 0, linePct: 50, marchSec: 120, marchTargetSec: 120, steps: 180, stepsCleared: 172,
      stepsLeft: 90, clearedLeft: 87, stepsRight: 90, clearedRight: 85, lowKnee: 8, dryStretches: 9, stretchesPlanned: 12, kneeLiftPct: 61,
    };
    const c = getGameConfig(ID2);
    expect(c && scoreCardInputsFor(c, raw, 40)).not.toBeNull();
    const rows = measuredRowsFor(ID2, raw);
    expect(rows.length).toBeGreaterThan(15);
    expect(rows.find(r => r.label === 'Water line')?.value).toBe('Halfway from kneecap to hip, the clinic step-test height');
    expect(rows.find(r => r.label === 'Steps over the water line')?.value).toBe('172 of 180');
    expect(rows.find(r => r.label === 'Over the line · left knee, then right')?.value).toBe('87 of 90, then 85 of 90');
    expect(rows.find(r => r.label === 'Dry stretches')?.value).toBe('9 of 12');
    expect(rows.some(r => /crossing|bar/i.test(r.label))).toBe(false);
  });

  it('a run with nothing banked shows no score, never a 0', () => {
    const c = getGameConfig(ID2);
    const inputs = c && scoreCardInputsFor(c, { baseScore: 0, bonusScore: 0, steps: 0 }, 40);
    expect(inputs?.score).toBeNull();
  });

  it('its words are the march on the spot, not the old step-over', () => {
    const c = getGameConfig(ID2);
    const words = JSON.stringify(c?.isotropySetup) + JSON.stringify(c?.detailedInstructions) + (c?.description ?? '');
    expect(words).toMatch(/halfway/i);
    expect(words).toMatch(/2 minutes/);
    expect(words).not.toMatch(/crossing|barrier|step sideways/i);
    const deck = JSON.stringify(buildActivityDeck(ID2));
    expect(deck).toMatch(/halfway between your kneecap and your hip/);
    expect(deck).not.toMatch(/barrier|crossing/i);
  });
});

describe('Monsoon Lane · Level 3 wiring', () => {
  const ID2 = 'monsoon-lane-l2';
  const ID3 = 'monsoon-lane-l3';

  it('the config exists, uses the isotropy flow, is a visible balance activity right after Level 2', () => {
    const c = getGameConfig(ID3);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID3)).toBe(ids.indexOf(ID2) + 1);
    expect(c?.sortOrder).toBeGreaterThan(getGameConfig(ID2)?.sortOrder ?? Infinity);
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID3);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film is its own and its poster is the black placeholder, both of which exist, and it shares the rain-blue palette', () => {
    const media = introMediaFor(ID3);
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGamePalette(ID3).accent).toBe('#5DA9E9');
  });

  it('is in the registry, the launcher and the dev preview, and its route mounts the Monsoon lock', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID3}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID3}'`);
    expect(read('src/app/dev/monsoon/preview.tsx')).toContain('MonsoonL3Layer');
    expect(read('src/app/app/games/[gameId]/page.tsx')).toContain('MonsoonLevelGate');
  });

  it('the report reads its march rows and its holds through the waves, and score card', () => {
    const raw = {
      baseScore: 108, bonusScore: 0, linePct: 50, marchSec: 120, marchTargetSec: 120, steps: 170, stepsCleared: 166,
      stepsLeft: 85, clearedLeft: 84, stepsRight: 85, clearedRight: 82, lowKnee: 4, dryStretches: 9, stretchesPlanned: 12, kneeLiftPct: 62,
      holdAskedSec: 3, wavesPlanned: 4, wavesFiled: 4, holdsOk: 3, holdsOkStandLeft: 2, wavesStandLeft: 2, holdsOkStandRight: 1, wavesStandRight: 2,
      holdSecStandLeft: 3, holdSecStandRight: 2.2, settleSecStandLeft: 0.4, settleSecStandRight: 1.6, footDowns: 1,
    };
    const c = getGameConfig(ID3);
    expect(c && scoreCardInputsFor(c, raw, 40)).not.toBeNull();
    const rows = measuredRowsFor(ID3, raw);
    expect(rows.find(r => r.label === 'Water line')?.value).toBe('Halfway from kneecap to hip, the clinic step-test height');
    expect(rows.find(r => r.label === 'Steps over the water line')?.value).toBe('166 of 170');
    expect(rows.find(r => r.label === 'Waves held through, knee up')?.value).toBe('3 of 4');
    expect(rows.find(r => r.label === 'Held through · standing on the left leg, then the right')?.value).toBe('2 of 2, then 1 of 2');
    expect(rows.find(r => r.label === 'Time on one leg · standing on the left, then the right')?.value).toBe('3.0 s of 3 s, then 2.2 s of 3 s');
    expect(rows.find(r => r.label === 'Settling after the hold · standing on the left, then the right')?.value).toBe('0.4 s, then 1.6 s');
    expect(rows.find(r => r.label === 'Foot down before the wave passed')?.value).toBe('1');
    expect(rows.some(r => /crossing|bar/i.test(r.label))).toBe(false);
  });

  it('a Level 3 run without the wave readings says so, never a made-up 0', () => {
    const rows = measuredRowsFor(ID3, { baseScore: 0, bonusScore: 0 });
    expect(rows.find(r => r.label === 'Waves held through, knee up')?.value).toBe('Not measured this run');
    expect(rows.find(r => r.label === 'Time on one leg · standing on the left, then the right')?.value).toBe('Not measured this run');
    expect(rows.find(r => r.label === 'Foot down before the wave passed')?.value).toBe('Not measured this run');
  });

  it('its words are the march on the spot with four waves, not the old step-over', () => {
    const c = getGameConfig(ID3);
    const words = JSON.stringify(c?.isotropySetup) + JSON.stringify(c?.detailedInstructions) + (c?.description ?? '');
    expect(words).toMatch(/halfway/i);
    expect(words).toMatch(/2 minutes/);
    expect(words).toMatch(/3 seconds/);
    expect(words).toMatch(/two on each leg/);
    expect(words).not.toMatch(/crossing|barrier|step sideways|pole/i);
    expect(c?.durationSeconds).toBe(120);
    const deck = JSON.stringify(buildActivityDeck(ID3));
    expect(deck).toMatch(/halfway between your kneecap and your hip/);
    expect(deck).not.toMatch(/barrier|crossing/i);
  });

  it('the other levels show no wait rows', () => {
    const raw = { baseScore: 100, bonusScore: 0, crossingsPlanned: 12, dryCrossings: 12, crossed: 12 };
    expect(measuredRowsFor(ID2, raw).some(r => /wave/.test(r.label))).toBe(false);
    expect(measuredRowsFor('monsoon-lane-l1', raw).some(r => /wave/.test(r.label))).toBe(false);
  });
});

describe('Monsoon Lane lock', () => {
  it('Level 2 opens only after a clean Level 1; Level 1 is never gated', () => {
    expect(isMonsoonGated('monsoon-lane-l1')).toBe(false);
    expect(isMonsoonGated('monsoon-lane-l2')).toBe(true);
    expect(resolveMonsoonLock('monsoon-lane-l1', () => false, null, true)).toBe('open');
    expect(resolveMonsoonLock('monsoon-lane-l2', () => false, null, true)).toBe('locked');
    expect(resolveMonsoonLock('monsoon-lane-l2', id => id === 'monsoon-lane-l1', null, true)).toBe('open');
  });

  it('Level 3 opens only after a clean Level 2 (a clean Level 1 alone is not enough)', () => {
    expect(isMonsoonGated('monsoon-lane-l3')).toBe(true);
    expect(resolveMonsoonLock('monsoon-lane-l3', () => false, null, true)).toBe('locked');
    expect(resolveMonsoonLock('monsoon-lane-l3', id => id === 'monsoon-lane-l1', null, true)).toBe('locked');
    expect(resolveMonsoonLock('monsoon-lane-l3', id => id === 'monsoon-lane-l2', null, true)).toBe('open');
    expect(resolveMonsoonLock('monsoon-lane-l3', () => false, '1', false)).toBe('open');
    expect(resolveMonsoonLock('monsoon-lane-l3', () => false, '1', true)).toBe('locked');
  });

  it('the High Tide lock screen sends the player to the Flooded Lane', () => {
    const copy = monsoonLockCopy('monsoon-lane-l3');
    expect(copy.level).toBe(3);
    expect(copy.ctaHref).toBe('/app/games/monsoon-lane-l2');
    expect(copy.line).not.toMatch(/\b(fast|quick|hurry|race)\b/i);
  });

  it('?unlock=1 opens it outside production only', () => {
    expect(resolveMonsoonLock('monsoon-lane-l2', () => false, '1', false)).toBe('open');
    expect(resolveMonsoonLock('monsoon-lane-l2', () => false, '1', true)).toBe('locked');
  });

  it('the lock screen sends the player to the First Showers', () => {
    const copy = monsoonLockCopy('monsoon-lane-l2');
    expect(copy.level).toBe(2);
    expect(copy.ctaHref).toBe('/app/games/monsoon-lane-l1');
  });

  it('a clean run is kept on this device, and a blocked store never throws', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    });
    expect(hasCleanRun('monsoon-lane-l1')).toBe(false);
    recordCleanRun('monsoon-lane-l1');
    expect(hasCleanRun('monsoon-lane-l1')).toBe(true);
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    expect(() => recordCleanRun('monsoon-lane-l2')).not.toThrow();
    expect(hasCleanRun('monsoon-lane-l2')).toBe(false);
    vi.unstubAllGlobals();
  });
});
