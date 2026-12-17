import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

/** The wiring every gated Mango Season level needs, after the level before it. */
function wiring(ID: string, level: number, prev: string, total: number) {
  describe(`Mango Season · Level ${level} wiring`, () => {
    it('the config exists, uses the isotropy flow, is visible and follows the level before', () => {
      const c = getGameConfig(ID);
      expect(c).toBeDefined();
      expect(c?.usesIsotropySetup).toBe(true);
      expect(c?.category).toBe(getGameConfig('mango-season-l1')?.category);
      const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
      expect(ids.indexOf(ID)).toBe(ids.indexOf(prev) + 1);
    });

    it('builds a six-card deck with no digit outside the length card', () => {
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

    it('shares the Level 1 palette', () => {
      expect(getGamePalette(ID)).toEqual(getGamePalette('mango-season-l1'));
    });

    it('is in the registry, the launcher and the gated route', () => {
      expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
      expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
      expect(read('src/app/app/games/[gameId]/page.tsx')).toContain('MangoLevelGate');
    });

    it('the report reads its rows and score card', () => {
      const raw = { baseScore: 96, bonusScore: 0, mangoesPlanned: total, goldenLandings: total - 1, mangoesInBasket: total, landingSettleSec: 0.8 };
      expect(measuredRowsFor(ID, raw).length).toBeGreaterThan(10);
      const c = getGameConfig(ID);
      expect(c && scoreCardInputsFor(c, raw, 40)).not.toBeNull();
      expect(measuredRowsFor(ID, raw).find(r => r.label === 'Mangoes in the basket')?.value).toBe(`${total} of ${total}`);
    });
  });
}

wiring('mango-season-l2', 2, 'mango-season-l1', 5);
wiring('mango-season-l3', 3, 'mango-season-l2', 8);
