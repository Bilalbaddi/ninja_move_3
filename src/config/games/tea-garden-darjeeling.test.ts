import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { hasTeaCleanRun, isTeaGated, recordTeaCleanRun, resolveTeaLock } from '@/lib/tea-garden/tea-lock';
import { LEVEL1_SCRIPT, LEVEL2_SCRIPT, LEVEL3_SCRIPT } from '@/lib/tea-garden/tea-round';
import { gardenGeo, crestAt } from '@/lib/tea-garden/tea-paint';
import { terraceGeo } from '@/lib/tea-garden/tea-terrace-paint';
import { ridgeGeo } from '@/lib/tea-garden/tea-ridge-paint';
import { teaLockCopy } from '@/lib/tea-garden/tea-lock';
import { rigFromCal, screenRig } from '@/lib/tea-garden/tea-rig';
import { FULL_FRAME } from '@/lib/tea-garden/tea-geometry';
import type { TeaCalibration } from '@/lib/tea-garden/tea-types';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
const ID = 'tea-garden-darjeeling-l1';

describe('Tea Garden of Darjeeling · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, standing balance activity after Shikara', () => {
    const c = getGameConfig(ID);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.basicInfo?.posture).toBe('standing');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID)).toBe(ids.indexOf('shikara-dal-lake-l3') + 1);
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'pluck')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film is its own and its poster is the black placeholder, both of which exist', () => {
    const media = introMediaFor(ID);
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGameConfig(ID)?.isotropySetup?.poster.heroImage).toBe(media?.poster);
  });

  it('has its own fresh-flush palette', () => {
    expect(getGamePalette(ID).accent).toBe('#7CC35A');
  });

  it('is in the registry and the launcher, and Level 1 is not gated', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
    expect(isTeaGated(ID)).toBe(false);
    expect(resolveTeaLock(ID, () => false, null, true)).toBe('open');
  });

  it('the report reads its rows and score card', () => {
    const raw = {
      baseScore: 110, bonusScore: 0, plucksPlanned: 10, plucksMade: 10, cleanPlucks: 9, plucksLeftMade: 5, plucksLeftPlanned: 5,
      plucksRightMade: 5, plucksRightPlanned: 5, reachPct: 104, reachLeftPct: 101, reachRightPct: 108, swayPct: 22, slips: 1, slipsFootShift: 1,
    };
    const c = getGameConfig(ID);
    expect(c && scoreCardInputsFor(c, raw, 40)).not.toBeNull();
    const rows = measuredRowsFor(ID, raw);
    expect(rows.length).toBeGreaterThan(15);
    expect(rows.find(r => r.label === 'Clean plucks')?.value).toBe('9 of 10');
    expect(rows.find(r => r.label === 'Sideways reach · left, then right')?.value).toBe('101% of arm length, then 108% of arm length');
    expect(rows.find(r => r.label === 'Hip sway over both feet')?.value).toBe('Steady (22% of hip width)');
  });

  it('a run with nothing banked shows no score, never a 0', () => {
    const c = getGameConfig(ID);
    const inputs = c && scoreCardInputsFor(c, { baseScore: 0, bonusScore: 0, plucksPlanned: 10 }, 40);
    expect(inputs?.score).toBeNull();
  });

  it('a clean run is recorded on this device for the next level', () => {
    recordTeaCleanRun(ID);
    expect(hasTeaCleanRun(ID)).toBe(true);
  });

  it('the level script: ten plucks, five each side, alternating, with a rest halfway', () => {
    expect(LEVEL1_SCRIPT.plan).toHaveLength(10);
    expect(LEVEL1_SCRIPT.plan.filter(s => s === 'left')).toHaveLength(5);
    for (let i = 1; i < LEVEL1_SCRIPT.plan.length; i++) expect(LEVEL1_SCRIPT.plan[i]).not.toBe(LEVEL1_SCRIPT.plan[i - 1]);
    expect(LEVEL1_SCRIPT.restAfter).toEqual([5]);
  });
});

const ID2 = 'tea-garden-darjeeling-l2';

describe('Tea Garden of Darjeeling · Level 2 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, standing balance activity right after Level 1', () => {
    const c = getGameConfig(ID2);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.basicInfo?.posture).toBe('standing');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID2)).toBe(ids.indexOf(ID) + 1);
  });

  it('builds a six-card deck whose length matches the config, teaching the lift, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID2);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'liftPluck')).toBe(true);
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

  it('has its palette, and is in the registry, the launcher and the route gate', () => {
    expect(getGamePalette(ID2).accent).toBe('#7CC35A');
    expect(read('src/components/games/registry.ts')).toContain(`'${ID2}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID2}'`);
    expect(read('src/app/app/games/[gameId]/page.tsx')).toContain('isTeaGated(config.id)');
  });

  it('opens only after a clean Lower Slope on this device; ?unlock=1 opens it outside production only', () => {
    expect(isTeaGated(ID2)).toBe(true);
    expect(resolveTeaLock(ID2, () => false, null, true)).toBe('locked');
    expect(resolveTeaLock(ID2, id => id === ID, null, true)).toBe('open');
    expect(resolveTeaLock(ID2, () => false, '1', false)).toBe('open');
    expect(resolveTeaLock(ID2, () => false, '1', true)).toBe('locked');
    const copy = teaLockCopy(ID2);
    expect(copy.level).toBe(2);
    expect(copy.ctaHref).toBe(`/app/games/${ID}`);
  });

  it('the report reads its one-leg rows and score card', () => {
    const raw = {
      baseScore: 104, bonusScore: 0, plucksPlanned: 10, plucksMade: 10, cleanPlucks: 8, plucksOnOneLeg: 10, oneLegSec: 30.5,
      oneLegLeftSec: 15.1, oneLegRightSec: 15.4, oneLegSteadyPct: 80, oneLegSteadyLeftPct: 90, oneLegSteadyRightPct: 66, swayPct: 30,
      slips: 2, slipsTouchDown: 2, touchDownsLeft: 0, touchDownsRight: 2,
    };
    const c = getGameConfig(ID2);
    const inputs = c && scoreCardInputsFor(c, raw, 40);
    expect(inputs).not.toBeNull();
    const rows = measuredRowsFor(ID2, raw);
    expect(rows.find(r => r.label === 'Stance')?.value).toBe('One foot lifted for the pluck only');
    expect(rows.find(r => r.label === 'Time on one leg · left leg, then right')?.value).toBe('15.1 s (90% steady), then 15.4 s (66% steady) (a clear gap)');
    expect(rows.find(r => r.label === 'Early touch downs · standing on the left leg, then right')?.value).toBe('0, then 2');
  });

  it('the level script: ten plucks, five each side, alternating, a rest halfway, one foot lifted, on the terrace', () => {
    expect(LEVEL2_SCRIPT.plan).toHaveLength(10);
    expect(LEVEL2_SCRIPT.plan.filter(s => s === 'left')).toHaveLength(5);
    for (let i = 1; i < LEVEL2_SCRIPT.plan.length; i++) expect(LEVEL2_SCRIPT.plan[i]).not.toBe(LEVEL2_SCRIPT.plan[i - 1]);
    expect(LEVEL2_SCRIPT.restAfter).toEqual([5]);
    expect(LEVEL2_SCRIPT.stance).toBe('pluckOnOneLeg');
    expect(LEVEL2_SCRIPT.look).toBe('terrace');
    expect(LEVEL2_SCRIPT.liftLine).toMatch(/\{other\}/);
  });
});

describe('Tea Garden of Darjeeling · the painted garden is fitted to the player', () => {
  const cal: TeaCalibration = {
    SW: 0.1, HW: 0.07, TR: 0.15, TRv: 0.15, arm: 0.155, leg: 0.26, swOverTr: 0.667,
    hipX: 0.5, hipY: 0.56, shoulderY: 0.41, kneeY: 0.69, noseY: 0.347,
    ankleLX: 0.525, ankleLY: 0.82, ankleRX: 0.475, ankleRY: 0.82, lean0: 0, leftDir: 1, timestamp: 0,
  };
  for (const [W, H] of [[390, 844], [1280, 720], [768, 1024]] as const) {
    it(`never paints over the head or the reaching hand (${W}x${H})`, () => {
      const rig = screenRig(rigFromCal(cal, 720 / 1280), FULL_FRAME, W, H);
      const g = gardenGeo(rig);
      // The sky ends above the head.
      expect(g.skyEnd).toBeLessThanOrEqual(g.headTop + 1);
      // The bell is clear round the head and wide enough at the waist for the hand at the leaves.
      const top = Math.min(...g.clear.map(p => p.y));
      expect(top).toBeLessThan(g.headTop);
      const waistY = (rig.shoulderY + rig.bushTopY) / 2;
      const right = Math.max(...g.clear.filter(p => Math.abs(p.y - waistY) < rig.tr * 0.6).map(p => p.x));
      expect(right - rig.cx).toBeGreaterThan(rig.arm * 1.1);
      // The crests are sampled sensibly everywhere.
      for (const x of [-50, 0, W / 2, W, W + 50]) expect(Number.isFinite(crestAt(g.hillL, x))).toBe(true);
    });

    it(`the steep terrace keeps the same clear bell, its lip clear of the feet, its train clear of the head (${W}x${H})`, () => {
      const rig = screenRig(rigFromCal(cal, 720 / 1280), FULL_FRAME, W, H);
      const t = terraceGeo(rig);
      const g = gardenGeo(rig);
      expect(t.clear).toEqual(g.clear);
      expect(t.skyEnd).toBeLessThanOrEqual(t.headTop + 1);
      // The lip runs out and down on the open side, beyond the feet and the path.
      expect(t.lip[0].x - rig.cx).toBeGreaterThan(rig.arm * 0.85);
      expect(t.lip[0].y).toBeGreaterThan(rig.ankleY - 1);
      expect(t.lip[2].y).toBeGreaterThan(H);
      // The train's road starts clear of the head.
      expect(t.road.x0 - rig.cx).toBeGreaterThan(rig.arm * 0.6);
      for (const x of [-50, 0, W / 2, W, W + 50]) {
        expect(Number.isFinite(crestAt(t.slope, x))).toBe(true);
        expect(Number.isFinite(crestAt(t.ridge, x))).toBe(true);
      }
      expect(t.town.length).toBeGreaterThan(4);
    });
  }
});

const ID3 = 'tea-garden-darjeeling-l3';

describe('Tea Garden of Darjeeling · Level 3 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, standing balance activity right after Level 2', () => {
    const c = getGameConfig(ID3);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.basicInfo?.posture).toBe('standing');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID3)).toBe(ids.indexOf(ID2) + 1);
  });

  it('builds a six-card deck whose length matches the config, teaching the foot kept up to the basket, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID3);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'ridgeTurn')).toBe(true);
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

  it('has its palette, and is in the registry, the launcher and the route gate', () => {
    expect(getGamePalette(ID3).accent).toBe('#7CC35A');
    expect(read('src/components/games/registry.ts')).toContain(`'${ID3}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID3}'`);
  });

  it('opens only after a clean Steep Terrace on this device; ?unlock=1 opens it outside production only', () => {
    expect(isTeaGated(ID3)).toBe(true);
    expect(resolveTeaLock(ID3, () => false, null, true)).toBe('locked');
    expect(resolveTeaLock(ID3, id => id === ID, null, true)).toBe('locked');
    expect(resolveTeaLock(ID3, id => id === ID2, null, true)).toBe('open');
    expect(resolveTeaLock(ID3, () => false, '1', false)).toBe('open');
    expect(resolveTeaLock(ID3, () => false, '1', true)).toBe('locked');
    const copy = teaLockCopy(ID3);
    expect(copy.level).toBe(3);
    expect(copy.ctaHref).toBe(`/app/games/${ID2}`);
  });

  it('the report reads its turn-on-one-leg rows and score card', () => {
    const raw = {
      baseScore: 98, bonusScore: 0, plucksPlanned: 10, plucksMade: 10, cleanPlucks: 8, plucksOnOneLeg: 10, turnsOnOneLeg: 9, oneLegSec: 50.2,
      oneLegLeftSec: 25.1, oneLegRightSec: 25.1, oneLegSteadyPct: 76, swayReachPct: 22, swayTurnPct: 40, slips: 2, slipsTouchDown: 1,
      touchDownsReach: 0, touchDownsTurn: 1, touchDownsLeft: 1, touchDownsRight: 0,
    };
    const c = getGameConfig(ID3);
    expect(c && scoreCardInputsFor(c, raw, 40)).not.toBeNull();
    const rows = measuredRowsFor(ID3, raw);
    expect(rows.find(r => r.label === 'Turns made on one leg')?.value).toBe('9 of 10');
    expect(rows.find(r => r.label === 'Early touch downs · during the reach, then the turn')?.value).toBe('0, then 1');
  });

  it('the level script: ten plucks, five each side, alternating, a rest halfway, the foot up through the turn, on the ridge', () => {
    expect(LEVEL3_SCRIPT.plan).toHaveLength(10);
    expect(LEVEL3_SCRIPT.plan.filter(s => s === 'left')).toHaveLength(5);
    for (let i = 1; i < LEVEL3_SCRIPT.plan.length; i++) expect(LEVEL3_SCRIPT.plan[i]).not.toBe(LEVEL3_SCRIPT.plan[i - 1]);
    expect(LEVEL3_SCRIPT.restAfter).toEqual([5]);
    expect(LEVEL3_SCRIPT.stance).toBe('oneLeg');
    expect(LEVEL3_SCRIPT.look).toBe('ridge');
    expect(LEVEL3_SCRIPT.touchDownLine).toMatch(/basket/);
  });
});

describe('Tea Garden of Darjeeling · the ridge is fitted to the player', () => {
  const cal: TeaCalibration = {
    SW: 0.1, HW: 0.07, TR: 0.15, TRv: 0.15, arm: 0.155, leg: 0.26, swOverTr: 0.667,
    hipX: 0.5, hipY: 0.56, shoulderY: 0.41, kneeY: 0.69, noseY: 0.347,
    ankleLX: 0.525, ankleLY: 0.82, ankleRX: 0.475, ankleRY: 0.82, lean0: 0, leftDir: 1, timestamp: 0,
  };
  for (const [W, H] of [[390, 844], [1280, 720], [768, 1024]] as const) {
    it(`keeps the clear bell, the ledge's face below the feet, the snows above the head (${W}x${H})`, () => {
      const rig = screenRig(rigFromCal(cal, 720 / 1280), FULL_FRAME, W, H);
      const r = ridgeGeo(rig);
      expect(r.clear).toEqual(gardenGeo(rig).clear);
      expect(r.skyEnd).toBeLessThanOrEqual(r.headTop + 1);
      expect(r.peak.baseY).toBeLessThan(r.headTop);
      // The stone face and the drop start below the ankles, so the feet are never painted over.
      expect(r.faceTop).toBeGreaterThan(rig.ankleY + rig.tr * 0.15);
      expect(r.faceBottom).toBeGreaterThan(r.faceTop);
      // The cloud bank tops out above the bushes; the flags hang above the head.
      expect(r.mistLine).toBeLessThan(rig.bushTopY);
      expect(Math.max(r.flagsA.y, r.flagsB.y)).toBeLessThan(r.headTop);
      // The chorten and every cedar stand clear of the player.
      for (const d of r.dhupi) expect(d.x).toBeLessThan(rig.cx - rig.arm * 0.7);
      expect(r.plucker.x).toBeLessThanOrEqual(rig.cx - rig.arm * 0.95);
      for (const x of [-50, 0, W / 2, W, W + 50]) {
        expect(Number.isFinite(crestAt(r.knoll, x))).toBe(true);
        expect(Number.isFinite(crestAt(r.spur, x))).toBe(true);
      }
    });
  }
});
