import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { getGamePalette } from '@/config/games/palette';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { hampiRequirementStatus, hasHampiCleanRun, isHampiGated, recordHampiCleanRun, resolveHampiLock } from '@/lib/hampi/hampi-lock';
import { LEVEL1_SCRIPT, LEVEL2_SCRIPT } from '@/lib/hampi/hampi-round';
import { fieldGeo } from '@/lib/hampi/hampi-field-paint';
import { riverGeo, sunAt } from '@/lib/hampi/hampi-paint';
import { hampiScreenRig } from '@/lib/hampi/hampi-rig';
import { FULL_FRAME, bouldersFit, fitFirstBoulder, visibleFrame } from '@/lib/hampi/hampi-geometry';
import type { HampiCalibration } from '@/lib/hampi/hampi-types';

const root = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');
const ID = 'boulders-hampi-l1';

const CAL: HampiCalibration = {
  LL: 0.26, SW: 0.1, HW: 0.07, TR: 0.15, ankleFloorY: 0.86, toeFloorY: 0.88, leftDir: 1, wristBaseL: 0.3, wristBaseR: 0.3,
  hipX: 0.5, hipY: 0.6, shoulderY: 0.45, noseY: 0.36, kneeY: 0.73, ankleMidX: 0.5, timestamp: 0,
};

describe('Boulders of Hampi · Level 1 wiring', () => {
  it('the config exists, uses the isotropy flow, is a visible, standing balance activity after Tea Garden', () => {
    const c = getGameConfig(ID);
    expect(c).toBeDefined();
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    expect(c?.basicInfo?.posture).toBe('standing');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(ID)).toBe(ids.indexOf('tea-garden-darjeeling-l3') + 1);
  });

  it('builds a six-card deck whose length matches the config, with no digit outside the length card', () => {
    const deck = buildActivityDeck(ID);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'sideStep')).toBe(true);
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

  it('has its own temple-gold palette', () => {
    expect(getGamePalette(ID).accent).toBe('#E8B44C');
  });

  it('is in the registry and the launcher, and Level 1 is open', () => {
    expect(read('src/components/games/registry.ts')).toContain(`'${ID}'`);
    expect(read('src/app/page.tsx')).toContain(`'${ID}'`);
    expect(isHampiGated(ID)).toBe(false);
  });

  it('the report reads its rows and score card', () => {
    const raw = {
      baseScore: 108, bonusScore: 0, crossingsPlanned: 10, crossings: 10, stillLandings: 8, leftStill: 4, rightStill: 4, slides: 1,
      slideFootDown: 1, slideHop: 0, slideStumble: 0, slideHandsOff: 0, supportTouches: 0, missed: 0, unsettledLandings: 1,
      leftSettleSec: 0.8, rightSettleSec: 1.4, leftKneeInPct: 3, rightKneeInPct: 9, leftTrunkLeanDeg: 4, rightTrunkLeanDeg: 7,
      gapPct: 55, firstSlideCrossing: 4, firstSlideGapPct: 55,
    };
    const c = getGameConfig(ID);
    const inputs = c && scoreCardInputsFor(c, raw, 40);
    expect(inputs).not.toBeNull();
    expect(inputs?.takeaway?.stat?.label).toBe('Time to steady');
    expect(inputs?.takeaway?.stat?.note).toBe('Slower on your right leg');
    const rows = measuredRowsFor(ID, raw);
    expect(rows.length).toBeGreaterThan(15);
    const by = Object.fromEntries(rows.map(r => [r.label, r.value]));
    expect(by['Still landings · left leg']).toBe('4 of 5');
    expect(by['Time to steady · right leg']).toBe('1.4 s');
    expect(by.Steadying).toBe('0.6 s slower on the right leg');
    expect(by['Knee drift inward on landing (left · right)']).toBe('3% · 9% of leg length');
    expect(by['First slide']).toBe('Landing 4, at a gap of 55% of leg length');
  });

  it('a run with nothing banked shows no score, never a 0', () => {
    const c = getGameConfig(ID);
    const inputs = c && scoreCardInputsFor(c, { baseScore: 0, bonusScore: 0, crossingsPlanned: 10 }, 40);
    expect(inputs?.score).toBeNull();
  });

  it('a clean run is recorded on this device for the next level', () => {
    recordHampiCleanRun(ID);
    expect(hasHampiCleanRun(ID)).toBe(true);
  });

  it('the level script: a wide step, five landings a leg, a three-second hold, a rest halfway', () => {
    expect(LEVEL1_SCRIPT.gapLL).toBeCloseTo(0.55);
    expect(LEVEL1_SCRIPT.perLeg).toBe(5);
    expect(LEVEL1_SCRIPT.holdMs).toBe(3000);
    expect(LEVEL1_SCRIPT.restAfter).toBe(5);
  });
});

describe('Boulders of Hampi · the painted river bank', () => {
  for (const [label, fw, fh, bw, bh] of [['portrait phone', 720, 1280, 390, 844], ['landscape laptop', 1280, 720, 1280, 720]] as const) {
    it(`${label}: the scenery is fitted round the player, never over them`, () => {
      const vf = visibleFrame(fw, fh, bw, bh);
      const rig = hampiScreenRig({ ...CAL, LL: fw > fh ? 0.32 : 0.26 }, fw, fh, vf, bw, bh);
      const g = riverGeo(rig, LEVEL1_SCRIPT.gapLL);
      // The far bank sits above the waist, the rocks below it, all inside the screen.
      expect(g.horizonY).toBeLessThan(rig.hipY);
      expect(rig.floorY).toBeLessThan(bh);
      // The sun climbs as the still landings add up, and stays on the screen.
      const lo = sunAt(g, 0);
      const hi = sunAt(g, 1);
      expect(hi.y).toBeLessThan(lo.y);
      for (const p of [lo, hi]) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(bw);
        expect(p.y).toBeGreaterThan(0);
      }
      // The clear region round the body is wider than both rocks' centres.
      const xs = g.core.map(q => q.x);
      expect(Math.max(...xs) - rig.cx).toBeGreaterThan((LEVEL1_SCRIPT.gapLL / 2) * rig.LL);
      expect(rig.cx - Math.min(...xs)).toBeGreaterThan((LEVEL1_SCRIPT.gapLL / 2) * rig.LL);
    });
  }

  it('in a wide frame the gopuram and the langurs stand clear of the player', () => {
    const vf = visibleFrame(1280, 720, 1280, 720);
    const rig = hampiScreenRig({ ...CAL, LL: 0.32 }, 1280, 720, vf, 1280, 720);
    const g = riverGeo(rig, LEVEL1_SCRIPT.gapLL);
    expect(g.wide).toBe(true);
    const coreMax = Math.max(...g.core.map(q => Math.abs(q.x - rig.cx)));
    expect(Math.abs(g.temple.x - rig.cx) - g.temple.w / 2).toBeGreaterThan(coreMax * 0.95);
    for (const l of g.langurs) expect(Math.abs(l.x - rig.cx)).toBeGreaterThan(coreMax);
  });

  it('the two rocks always fit the frame once the first settles under the player', () => {
    const at = fitFirstBoulder(0.9, 0.55, 720 / 1280, 1, 0.26, FULL_FRAME);
    expect(at).not.toBeNull();
    expect(bouldersFit(at as number, (at as number) - 0.55, 720 / 1280, 1, 0.26, FULL_FRAME)).toBe(true);
    expect(fitFirstBoulder(0.5, 0.55, 720 / 1280, 1, 2, FULL_FRAME)).toBeNull();
  });
});

describe('Boulders of Hampi · Level 2 wiring', () => {
  const L2 = 'boulders-hampi-l2';

  it('the config exists, right after Level 1, a visible standing balance activity', () => {
    const c = getGameConfig(L2);
    expect(c?.usesIsotropySetup).toBe(true);
    expect(c?.category).toBe('balance');
    const ids = VISIBLE_GAME_CONFIGS.map(g => g.id);
    expect(ids.indexOf(L2)).toBe(ids.indexOf(ID) + 1);
  });

  it('builds a six-card deck that teaches the leap, with no digit outside the length card', () => {
    const deck = buildActivityDeck(L2);
    expect(deck).toHaveLength(6);
    expect(deck?.some(c => c.motion === 'sideLeap')).toBe(true);
    for (const card of deck ?? []) {
      if (card.id === 'length') continue;
      expect(`${card.eyebrow} ${card.headline} ${card.detail} ${card.cue ?? ''}`).not.toMatch(/\d/);
    }
  });

  it('its intro film is its own, its poster the black placeholder, its palette temple gold, and it is in the registry and the launcher', () => {
    const media = introMediaFor(L2);
    expect(existsSync(path.join(root, 'public', media?.video ?? 'missing'))).toBe(true);
    expect(existsSync(path.join(root, 'public', media?.poster ?? 'missing'))).toBe(true);
    expect(getGamePalette(L2).accent).toBe('#E8B44C');
    expect(read('src/components/games/registry.ts')).toContain(`'${L2}'`);
    expect(read('src/app/page.tsx')).toContain(`'${L2}'`);
    expect(read('src/app/app/games/[gameId]/page.tsx')).toContain('HampiLevelGate');
  });

  it('is gated: a clean River Bank, a clean Stapu Big Court and a clean Monsoon Lane open it', () => {
    expect(isHampiGated(L2)).toBe(true);
    const has = (ids: string[]) => (id: string) => ids.includes(id);
    expect(resolveHampiLock(L2, has([]), null, true)).toBe('locked');
    expect(resolveHampiLock(L2, has(['boulders-hampi-l1', 'stapu-champion-l2']), null, true)).toBe('locked');
    expect(resolveHampiLock(L2, has(['boulders-hampi-l1', 'stapu-champion-l2', 'monsoon-lane-l3']), null, true)).toBe('open');
    expect(hampiRequirementStatus(L2, has(['boulders-hampi-l1'])).map(s => s.met)).toEqual([true, false, false]);
    // `?unlock=1` opens it outside production only.
    expect(resolveHampiLock(L2, has([]), '1', false)).toBe('open');
    expect(resolveHampiLock(L2, has([]), '1', true)).toBe('locked');
    expect(resolveHampiLock(ID, has([]), null, true)).toBe('open');
  });

  it('the report reads its rows, leaps included, and its score card', () => {
    const raw = {
      baseScore: 104, bonusScore: 0, crossingsPlanned: 10, crossings: 10, stillLandings: 9, leftStill: 5, rightStill: 4, slides: 0,
      slideFootDown: 0, slideHop: 0, slideStumble: 0, slideHandsOff: 0, supportTouches: 0, missed: 0, unsettledLandings: 1,
      leftSettleSec: 1.1, rightSettleSec: 1.2, gapPct: 55, leaps: 9, leftLeaps: 5, rightLeaps: 4, steppedLandings: 1,
    };
    const c = getGameConfig(L2);
    const inputs = c && scoreCardInputsFor(c, raw, 40);
    expect(inputs?.score).not.toBeNull();
    expect(inputs?.takeaway?.stat?.label).toBe('Time to steady');
    const by = Object.fromEntries(measuredRowsFor(L2, raw).map(r => [r.label, r.value]));
    expect(by['Leaps, both feet in the air (left · right)']).toBe('5 of 5 · 4 of 5');
    expect(by['Landed from a step instead']).toBe('1');
    expect(by['Gap between the rocks']).toBe('55% of leg length · a small leap');
  });

  it('the level script is the River Bank plus the leap', () => {
    expect(LEVEL2_SCRIPT.mode).toBe('leap');
    expect(LEVEL2_SCRIPT.gapLL).toBe(LEVEL1_SCRIPT.gapLL);
    expect(LEVEL2_SCRIPT.perLeg).toBe(LEVEL1_SCRIPT.perLeg);
    expect(LEVEL2_SCRIPT.holdMs).toBe(LEVEL1_SCRIPT.holdMs);
  });
});

describe('Boulders of Hampi · the painted boulder field', () => {
  for (const [label, fw, fh, bw, bh] of [['portrait phone', 720, 1280, 390, 844], ['landscape laptop', 1280, 720, 1280, 720]] as const) {
    it(`${label}: the field is fitted round the player, the sun climbs and stays on screen`, () => {
      const vf = visibleFrame(fw, fh, bw, bh);
      const rig = hampiScreenRig({ ...CAL, LL: fw > fh ? 0.32 : 0.26 }, fw, fh, vf, bw, bh);
      const g = fieldGeo(rig, LEVEL2_SCRIPT.gapLL);
      expect(g.horizonY).toBeLessThan(rig.hipY);
      expect(g.valleyY).toBeGreaterThan(g.horizonY);
      const lo = sunAt(g, 0);
      const hi = sunAt(g, 1);
      expect(hi.y).toBeLessThan(lo.y);
      for (const p of [lo, hi]) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(bw);
        expect(p.y).toBeGreaterThan(0);
      }
      // The langur sits on top of the balanced pair, above its base.
      expect(g.langurs[0].y).toBeLessThan(g.balance.baseY);
      expect(g.topRX).toBeLessThan(LEVEL2_SCRIPT.gapLL / 2);
      for (const l of g.langurs) expect(Number.isFinite(l.x) && Number.isFinite(l.y)).toBe(true);
    });
  }
});
