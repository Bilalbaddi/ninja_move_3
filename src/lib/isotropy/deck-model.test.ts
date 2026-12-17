import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

import { VISIBLE_GAME_CONFIGS } from '@/config/games';
import { DECK_COPY } from '@/config/isotropy/deck-copy';
import { buildDeckCards } from '@/lib/isotropy/deck-model';

const root = path.resolve(__dirname, '../../..');

/** The seven balance activities, one card per level; Hampi has no Level 3. */
const LANDING = [
  'stapu-champion-l1', 'stapu-champion-l2', 'stapu-champion-l3',
  'kathak-chakkar-l1', 'kathak-chakkar-l2', 'kathak-chakkar-l3',
  'mango-season-l1', 'mango-season-l2', 'mango-season-l3',
  'monsoon-lane-l1', 'monsoon-lane-l2', 'monsoon-lane-l3',
  'shikara-dal-lake-l1', 'shikara-dal-lake-l2', 'shikara-dal-lake-l3',
  'tea-garden-darjeeling-l1', 'tea-garden-darjeeling-l2', 'tea-garden-darjeeling-l3',
  'boulders-hampi-l1', 'boulders-hampi-l2',
];

describe('landing deck', () => {
  const cards = buildDeckCards(VISIBLE_GAME_CONFIGS.filter((c) => LANDING.includes(c.id)));

  it('has one card per level, in play order', () => {
    expect(cards.map((c) => c.id)).toEqual(LANDING);
  });

  it('wears each level its own film, and the film and its still are on disk', () => {
    for (const card of cards) {
      expect(card.art?.video).toMatch(new RegExp(`/${card.id}\\.mp4$`));
      expect(existsSync(path.join(root, 'public', card.art?.video ?? 'missing'))).toBe(true);
      expect(existsSync(path.join(root, 'public', card.art?.poster ?? 'missing'))).toBe(true);
    }
  });

  it('names the activity once and puts the level in the chip', () => {
    const stapu2 = cards.find((c) => c.id === 'stapu-champion-l2');
    expect(stapu2?.name).toBe('Stapu Champion');
    expect(stapu2?.levelLabel).toBe('Level 2 of 3');
    expect(stapu2?.levelName).toBe('The Big Court');
    expect(cards.find((c) => c.id === 'boulders-hampi-l1')?.levelName).toBe('The River Bank');
    for (const card of cards) expect(card.levelName).toBeTruthy();
    expect(stapu2?.firstRung).toBeNull();
    expect(cards.find((c) => c.id === 'stapu-champion-l1')?.firstRung).toBe('Start here');
  });

  it('has deck copy for every card', () => {
    for (const id of LANDING) expect(DECK_COPY[id]).toBeDefined();
  });

  it('is all the landing page lists — the other games stay registered but off the page', () => {
    const page = readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');
    for (const id of LANDING) expect(page).toContain(`'${id}'`);
    for (const id of ['nagada-duel', 'bihu-boat-race', 'zanskar-ice-crossing']) {
      expect(page).not.toContain(`'${id}'`);
      expect(VISIBLE_GAME_CONFIGS.some((c) => c.id === id)).toBe(true);
    }
  });
});
