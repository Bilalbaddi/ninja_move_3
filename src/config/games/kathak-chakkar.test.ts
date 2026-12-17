import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { PLAY_ORDER, nextActivity } from '@/config/isotropy/five-activities';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';

const ID = 'kathak-chakkar-l1';
const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

describe('Kathak Chakkar · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow and is visible', () => {
    const c = getGameConfig(ID);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.isotropySetup).toBeDefined();
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID)).toBe(true);
  });

  it('builds a six-card deck with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).not.toBeNull();
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film and its poster file exist', () => {
    const media = introMediaFor(ID);
    expect(media).not.toBeNull();
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
  });

  it('has its 3D demonstration (Levels 2 and 3 have their own)', () => {
    const settings = read('src/components/games/shared/instruction-scene/settings.ts');
    expect(settings).toMatch(/'kathak-chakkar-l1': KATHAK_CHAKKAR_L1_SCENE/);
    expect(settings).toMatch(/'kathak-chakkar-l2': KATHAK_CHAKKAR_L2_SCENE/);
    expect(settings).toMatch(/'kathak-chakkar-l3': KATHAK_CHAKKAR_L3_SCENE/);
  });

  it('has its own palette accent', () => {
    expect(getGamePalette(ID).accent).toBe('#E46A55');
  });

  it('is not in the play order', () => {
    expect(PLAY_ORDER.some(id => id.includes('kathak'))).toBe(false);
  });

  it('is in the registry and the launcher, and the layer carries its parts', () => {
    expect(read('src/components/games/registry.ts')).toContain(ID);
    expect(read('src/app/page.tsx')).toContain(ID);
    const layer = read('src/components/games/kathak-chakkar-l1/game-layer.tsx');
    for (const part of ['ActivityHud', 'GameMessageSlot', 'CalibrationOverlay', 'KathakStage', 'object-cover']) {
      expect(layer).toContain(part);
    }
  });
});

describe('Kathak Chakkar · Level 2 wiring', () => {
  const ID2 = 'kathak-chakkar-l2';

  it('the config is registered and visible, and uses the isotropy flow', () => {
    const c = getGameConfig(ID2);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.sortOrder).toBe(212);
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID2)).toBe(true);
    expect(PLAY_ORDER.some(id => id === ID2)).toBe(false);
  });

  it('builds a six-card deck with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID2);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film exists', () => {
    const media = introMediaFor(ID2);
    expect(media).not.toBeNull();
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
  });

  it('follows Level 1: the First Lesson score card offers the Dress Rehearsal', () => {
    expect(nextActivity(VISIBLE_GAME_CONFIGS, ID)?.id).toBe(ID2);
  });

  it('is in the registry and the launcher; the layer draws the rehearsal and records its clean run', () => {
    expect(read('src/components/games/registry.ts')).toContain(ID2);
    expect(read('src/app/page.tsx')).toContain(ID2);
    const layer = read('src/components/games/kathak-chakkar-l2/game-layer.tsx');
    expect(layer).toContain('scene="rehearsal"');
    expect(layer).toContain('recordCleanRun(GAME_ID)');
    expect(layer).toContain("const GAME_ID = 'kathak-chakkar-l2'");
  });
});

describe('Kathak Chakkar · Level 3 wiring', () => {
  const ID2 = 'kathak-chakkar-l2';
  const ID3 = 'kathak-chakkar-l3';

  it('the config is registered and visible, and uses the isotropy flow', () => {
    const c = getGameConfig(ID3);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.sortOrder).toBe(213);
    expect(c?.durationSeconds).toBe(240);
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID3)).toBe(true);
    expect(PLAY_ORDER.some(id => id === ID3)).toBe(false);
  });

  it('builds a six-card deck with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID3);
    expect(deck).toHaveLength(6);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film exists', () => {
    const media = introMediaFor(ID3);
    expect(media).not.toBeNull();
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
  });

  it('follows Level 2: the Dress Rehearsal score card offers Stage Night, and nothing Kathak follows it', () => {
    expect(nextActivity(VISIBLE_GAME_CONFIGS, ID2)?.id).toBe(ID3);
    const after = nextActivity(VISIBLE_GAME_CONFIGS, ID3);
    if (after) expect(after.sortOrder).toBeGreaterThan(213);
    expect(after?.id.startsWith('kathak') ?? false).toBe(false);
  });

  it('the lock table gates Levels 2 and 3 only', async () => {
    const { KATHAK_LOCKED_BY } = await import('@/lib/kathak/kathak-lock');
    expect(Object.keys(KATHAK_LOCKED_BY).sort()).toEqual([ID2, ID3]);
  });

  it('is in the registry and the launcher; the layer draws the stage', () => {
    expect(read('src/components/games/registry.ts')).toContain(ID3);
    expect(read('src/app/page.tsx')).toContain(ID3);
    const layer = read('src/components/games/kathak-chakkar-l3/game-layer.tsx');
    expect(layer).toContain('scene="stage"');
    expect(layer).toContain("from '@/games/kathak-chakkar-l3/activity'");
    for (const part of ['ActivityHud', 'GameMessageSlot', 'CalibrationOverlay', 'KathakStage', 'object-cover']) {
      expect(layer).toContain(part);
    }
  });
});
