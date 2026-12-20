import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { measuredRowsFor, practiceVerdictFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { buildDeckCards } from '@/lib/isotropy/deck-model';
import { ghatGeo } from '@/lib/walk-speed/ghat-paint';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
const ID = 'walk-speed-l1';

describe('Walk Speed · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, standing mobility activity', () => {
    const c = getGameConfig(ID);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('mobility');
    expect(c?.basicInfo?.posture).toBe('standing');
    expect(VISIBLE_GAME_CONFIGS.some(g => g.id === ID)).toBe(true);
    expect(c?.detailedInstructions?.title).toBe('Walk Speed · Level 1 — First Look at the Ghat');
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'walk')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('has no film yet: a black placeholder that exists stands in, on the card and behind the instructions', () => {
    const media = introMediaFor(ID);
    expect(media?.video).toBeUndefined();
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGameConfig(ID)?.isotropySetup?.poster.heroImage).toBe(media?.poster);
    const card = buildDeckCards([getGameConfig(ID)!])[0];
    expect(card.art?.poster).toBe(media?.poster);
    expect(card.levelName).toBe('First Look at the Ghat');
  });

  it('has its own saffron palette', () => {
    expect(getGamePalette(ID).accent).toBe('#F29A2E');
  });

  it('is in the registry and on the landing page, and skips the poster like the other levels', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
    // Every activity now opens on the Ayu setup (no poster screen).
    expect(read('src/components/games/isotropy-flow/isotropy-flow-shell.tsx')).toContain("useState<IsotropyFlowStep>('setup')");
  });

  it('is practice: no score card, no score; the report says "Practice done."', () => {
    const raw = { walkCompleted: 1, cameraCheckPassed: 1, line1Seen: 1, line2Seen: 1, trackedThrough: 1, feetInView: 1, practiceTimeSec: 3.4, practiceSpeedMps: 1.18, stops: 0, attempts: 1, baseScore: 0, bonusScore: 0 };
    expect(scoreCardInputsFor(getGameConfig(ID)!, raw, 70)).toBeNull();
    expect(practiceVerdictFor(ID, raw)?.headline).toBe('Practice done.');
    expect(practiceVerdictFor('stapu-champion-l1', raw)).toBeNull();
    expect(measuredRowsFor(ID, raw).length).toBeGreaterThan(5);
  });

  it('lays the painted ghat out in order, top to bottom, on phones and desktops', () => {
    for (const [w, h] of [[844, 390], [1440, 810], [667, 375]]) {
      const g = ghatGeo(w, h, { floorY: h * 0.86, bodyH: h * 0.48, post1X: w * 0.2, post2X: w * 0.8 });
      expect(g.sunY).toBeLessThan(g.horizonY);
      expect(g.horizonY).toBeLessThan(g.waterNearY);
      expect(g.waterNearY).toBeLessThan(g.pathBackY);
      expect(g.pathBackY).toBeLessThan(g.floorY);
      expect(g.floorY).toBeLessThanOrEqual(h);
    }
  });
});
