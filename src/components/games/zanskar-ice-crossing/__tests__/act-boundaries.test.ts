import { describe, expect, it } from 'vitest';
import { ACT_BOUNDS, ACT_BLEND_BAND, actForProgress, actWeights, type ActWeights } from '@/lib/fun/narrative/acts';
import { ZANSKAR_ICE_CROSSING_THEME } from '@/config/games/zanskar-ice-crossing.theme';
import {
  GORGE_LARGE_PROPS, GORGE_PROP_SLOTS, ZANSKAR_SCENE, propKindFor, type GorgeSlot,
} from '@/config/games/zanskar-ice-crossing.scene';
import { GAME } from '@/games/zanskar-ice-crossing/activity';

describe('act-boundaries — The Zanskar Ice Crossing', () => {
  it("the fractional boundaries resolve to the theme's act startMs at GAME.DURATION_MS", () => {
    const starts = ZANSKAR_ICE_CROSSING_THEME.acts.map((a) => a.startMs);
    expect(starts).toEqual([0, 10000, 20000]);
    expect(ACT_BOUNDS.ACT2_START * GAME.DURATION_MS).toBeCloseTo(starts[1], 6);
    expect(ACT_BOUNDS.ACT3_START * GAME.DURATION_MS).toBeCloseTo(starts[2], 6);
    expect(ZANSKAR_SCENE.actStartsMs).toEqual(starts);
  });

  it('the Frozen Crossing opens exactly on the Act III boundary', () => {
    expect(GAME.FROZEN_START_MS).toBeCloseTo(ACT_BOUNDS.ACT3_START * GAME.DURATION_MS, 6);
  });

  it('acts cross-fade over ACT_BLEND_BAND — never a hard swap at a fixed millisecond', () => {
    const w: ActWeights = { w1: 0, w2: 0, w3: 0 };
    for (const b of [ACT_BOUNDS.ACT2_START, ACT_BOUNDS.ACT3_START]) {
      actWeights(b, w);
      expect(w.w1 + w.w2 + w.w3).toBeCloseTo(1, 10);
      const live = [w.w1, w.w2, w.w3].filter((x) => x > 1e-6);
      expect(live.length).toBe(2); // mid-blend at the boundary itself
      actWeights(b - ACT_BLEND_BAND - 1e-6, w);
      expect(Math.max(w.w1, w.w2, w.w3)).toBeCloseTo(1, 6);
    }
    expect(actForProgress(0.1)).toBe(1);
    expect(actForProgress(0.5)).toBe(2);
    expect(actForProgress(0.9)).toBe(3);
  });

  describe('propKindFor discipline — the gorge furniture', () => {
    const slots = Object.keys(GORGE_PROP_SLOTS) as GorgeSlot[];

    it('something in every slot in every act — no gaps', () => {
      for (const slot of slots) for (let act = 0; act < 3; act++) expect(propKindFor(slot, act)).toBeTruthy();
    });

    it('the nearest ice is act-invariant, so the sense of position never glitches', () => {
      expect(new Set([0, 1, 2].map((a) => propKindFor('near', a))).size).toBe(1);
      // …and so are its colours in the renderer's palettes (the crack stripes and the ground).
      const acts = ZANSKAR_SCENE.palettes;
      expect(new Set(acts.map((p) => p.light)).size).toBe(1);
      expect(new Set(acts.map((p) => p.ground)).size).toBe(1);
    });

    it('one large element per act at most: I the gorge narrowing, II the frozen waterfall, III the sunlit wall tops', () => {
      for (let act = 0; act < 3; act++) {
        const large = new Set(slots.map((s) => propKindFor(s, act)).filter((k) => GORGE_LARGE_PROPS.has(k)));
        // The waterfall's detailed variant in Act III is the same object, not a new set piece.
        large.delete('frozen-waterfall-detail');
        expect(large.size, `act ${act + 1}`).toBeLessThanOrEqual(1);
      }
      expect(propKindFor('far', 0)).toBe('gorge-narrowing');
      expect(propKindFor('midLeft', 1)).toBe('frozen-waterfall');
      expect(propKindFor('far', 2)).toBe('sunlit-wall-tops');
    });

    it('the scene props are built from propKindFor, act-scoped — the porters appear in Act II and have passed by Act III', () => {
      const props = ZANSKAR_SCENE.backdrop.filter((l) => l.kind === 'props');
      const spritesInAct = (a: number) => props
        .filter((l) => !('acts' in l) || !l.acts || l.acts.includes(a))
        .flatMap((l) => (l.kind === 'props' ? l.items.map((i) => i.sprite) : []));
      expect(spritesInAct(1)).toContain('porters');
      expect(spritesInAct(0)).not.toContain('porters');
      expect(spritesInAct(2)).not.toContain('porters');
      expect(spritesInAct(2)).toContain('waterfallDetail');
      for (const l of props) expect(l.band).toBe('edge'); // the side strips, never the centre
    });

    it('nothing crosses overhead: no flyer in the cosmetics pool, and no cosmetic in the top band', () => {
      expect(ZANSKAR_ICE_CROSSING_THEME.cosmeticsPool).not.toContain('bearded-vulture');
      for (const def of Object.values(ZANSKAR_SCENE.cosmetics)) expect(def.band).not.toBe('top');
    });
  });
});
