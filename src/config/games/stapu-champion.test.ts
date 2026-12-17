import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { nextActivity } from '@/config/isotropy/five-activities';
import { isLockGated } from '@/lib/stapu/stapu-lock';

const src = (p: string) => readFileSync(path.resolve(__dirname, '../..', p), 'utf8');

describe('Stapu Champion Level 2 wiring', () => {
  it('is registered and visible, with a six-card deck', () => {
    const config = getGameConfig('stapu-champion-l2');
    expect(config).toBeDefined();
    expect(config?.sortOrder).toBe(202);
    expect(VISIBLE_GAME_CONFIGS.some(c => c.id === 'stapu-champion-l2')).toBe(true);
    let deck: ReturnType<typeof buildActivityDeck> = null;
    expect(() => { deck = buildActivityDeck('stapu-champion-l2'); }).not.toThrow();
    expect(deck).toHaveLength(6);
  });

  it('has a poster and its own film', () => {
    const media = introMediaFor('stapu-champion-l2');
    expect(media?.poster).toBe('/games/stapu-champion/placeholder-black.svg');
    expect(media?.video).toBe('/games/stapu-champion/stapu-champion-l2.mp4');
  });

  it('follows Level 1: Level 1\'s score card now offers Level 2', () => {
    expect(nextActivity(VISIBLE_GAME_CONFIGS, 'stapu-champion-l1')?.id).toBe('stapu-champion-l2');
  });

  it('is wired into the registry, the launcher and the golden lane', () => {
    expect(src('components/games/registry.ts')).toContain("'stapu-champion-l2'");
    expect(src('app/page.tsx')).toContain("'stapu-champion-l2'");
    const layer = src('components/games/stapu-champion-l2/game-layer.tsx');
    expect(layer).toContain('scene="golden"');
    expect(layer).toContain('recordCleanRun');
  });
});

describe('Stapu Champion Level 3 wiring', () => {
  it('is registered and visible, with a six-card deck', () => {
    const config = getGameConfig('stapu-champion-l3');
    expect(config).toBeDefined();
    expect(config?.sortOrder).toBe(203);
    expect(VISIBLE_GAME_CONFIGS.some(c => c.id === 'stapu-champion-l3')).toBe(true);
    let deck: ReturnType<typeof buildActivityDeck> = null;
    expect(() => { deck = buildActivityDeck('stapu-champion-l3'); }).not.toThrow();
    expect(deck).toHaveLength(6);
  });

  it('has a poster and its own film', () => {
    const media = introMediaFor('stapu-champion-l3');
    expect(media?.poster).toBe('/games/stapu-champion/placeholder-black.svg');
    expect(media?.video).toBe('/games/stapu-champion/stapu-champion-l3.mp4');
  });

  it('follows Level 2, and nothing follows it', () => {
    expect(nextActivity(VISIBLE_GAME_CONFIGS, 'stapu-champion-l2')?.id).toBe('stapu-champion-l3');
    expect(nextActivity(VISIBLE_GAME_CONFIGS, 'stapu-champion-l3')).toBeNull();
  });

  it('is the only gated level', () => {
    expect(isLockGated('stapu-champion-l3')).toBe(true);
    expect(isLockGated('stapu-champion-l2')).toBe(false);
    expect(isLockGated('stapu-champion-l1')).toBe(false);
  });

  it('is wired into the registry, the launcher and the dusk lane; Level 2 records a clean run', () => {
    expect(src('components/games/registry.ts')).toContain("'stapu-champion-l3'");
    expect(src('app/page.tsx')).toContain("'stapu-champion-l3'");
    expect(src('components/games/stapu-champion-l3/game-layer.tsx')).toContain('scene="dusk"');
    expect(src('components/games/stapu-champion-l2/game-layer.tsx')).toContain("recordCleanRun('stapu-champion-l2')");
  });
});
