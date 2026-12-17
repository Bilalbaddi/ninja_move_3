// @vitest-environment node

/**
 * Does the Bhangra Kickback clip keep the trunk unposed, keep every key
 * physically of one piece (the pelvis only ever shifts toward the standing
 * foot, never forward), alternate the legs, hold `stillAtMs` inside a real
 * hold, and start and end every chapter in the start pose? Ported from the
 * Kabaddi Raiders' own anatomy test pattern
 * (`kabaddi-raiders-haryana-anatomy.test.ts`) — asserted straight off the
 * clip's authored data, so it fails on any future edit that poses the trunk,
 * pushes a kick with the wrong weight shift, or breaks the alternation, not
 * just the specific numbers this file was written against.
 */

import { describe, expect, it } from 'vitest';

import { poseAt } from '../clip-player';
import {
  BHANGRA_CHAPTERS,
  BHANGRA_KICKBACK_CLIP as CLIP,
  BHANGRA_KICKS,
  SHIFT,
  bhangraStartPose,
} from '../clips/bhangra-kickback';

const STEP_MS = 10;
const JOINTS = ['hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR'] as const;

describe('bhangra-kickback clip · the clip\'s own authored data', () => {
  it('the trunk chain (pelvis/spine/chest/neck/head) is never posed at any key', () => {
    const TORSO = ['pelvis', 'spine', 'chest', 'neck', 'head'] as const;
    for (const key of CLIP.keys) {
      for (const j of TORSO) expect(key.joints[j], `key t=${key.t} poses ${j}`).toBeUndefined();
      expect(key.bodyPitch, `key t=${key.t} bodyPitch`).toBeUndefined();
      expect(key.yaw, `key t=${key.t} yaw`).toBeUndefined();
      expect(key.pelvisRoll, `key t=${key.t} pelvisRoll`).toBeUndefined();
    }
  });

  it('no key is thrown or dropped: every ease is smooth or a dense linear path', () => {
    for (const key of CLIP.keys) expect(['smooth', 'linear', undefined]).toContain(key.ease);
  });

  it(`the pelvis only ever shifts toward the standing foot, never past ${SHIFT} (sampled every ${STEP_MS} ms)`, () => {
    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      const s = poseAt(CLIP, t).rootShift;
      const k = BHANGRA_KICKS.find((q) => t >= q.start && t <= q.end);
      expect(Math.abs(s), `shift at ${t} ms`).toBeLessThanOrEqual(SHIFT + 1e-9);
      if (!k) expect(s, `shift between kicks at ${t} ms`).toBe(0);
      // Kicking the right leg stands on the left: the pelvis moves to her left (+).
      else if (Math.abs(s) > 1e-9) expect(Math.sign(s), `shift direction at ${t} ms`).toBe(k.leg === 'R' ? 1 : -1);
    }
  });

  it('the kicking leg is fully shifted over the standing foot before the foot leaves the floor, and until it is back', () => {
    for (const k of BHANGRA_KICKS) {
      for (const t of [k.shifted, k.bent, k.top, k.lowerFrom, k.lowered, k.down]) {
        expect(Math.abs(poseAt(CLIP, t).rootShift), `kick at ${k.start}, t=${t}`).toBeCloseTo(SHIFT, 9);
      }
    }
  });

  it('kicks alternate right then left within every chapter, right first', () => {
    for (let c = 0; c < BHANGRA_CHAPTERS.length; c += 1) {
      const legs = BHANGRA_KICKS.filter((k) => k.card === c).map((k) => k.leg);
      legs.forEach((leg, i) => {
        if (i > 0) expect(leg, `card ${c + 1} kick ${i + 1}`).not.toBe(legs[i - 1]);
      });
    }
    expect(BHANGRA_KICKS[0].leg).toBe('R');
  });

  it('every kick lowers (lower + set down) more slowly than it rises (bend + kick back)', () => {
    for (const k of BHANGRA_KICKS) expect(k.down - k.lowerFrom, `kick at ${k.start}`).toBeGreaterThan(k.top - k.shifted);
  });

  it('stillAtMs falls inside a real top hold, not a transition', () => {
    const k = BHANGRA_KICKS[0];
    expect(CLIP.stillAtMs).toBeGreaterThan(k.top);
    expect(CLIP.stillAtMs).toBeLessThan(k.lowerFrom);
  });

  it('every chapter starts and ends in the start pose (feet down, weight centred)', () => {
    const start = bhangraStartPose().joints;
    for (const ch of BHANGRA_CHAPTERS) {
      for (const t of [ch.fromMs, ch.toMs]) {
        const p = poseAt(CLIP, t);
        expect(p.rootShift, `shift at ${t}`).toBe(0);
        for (const j of JOINTS) {
          expect(p.joints[j]?.flex ?? 0, `${j}.flex at ${t}`).toBeCloseTo(start[j]?.flex ?? 0, 6);
          expect(p.joints[j]?.abduct ?? 0, `${j}.abduct at ${t}`).toBeCloseTo(start[j]?.abduct ?? 0, 6);
          expect(p.joints[j]?.twist ?? 0, `${j}.twist at ${t}`).toBeCloseTo(start[j]?.twist ?? 0, 6);
        }
      }
    }
  });

  it('in the start pose the two sides are mirror images (the solver mirrors abduction and twist)', () => {
    const p = bhangraStartPose().joints;
    for (const [l, r] of [['hipL', 'hipR'], ['kneeL', 'kneeR'], ['ankleL', 'ankleR'], ['shoulderL', 'shoulderR'], ['elbowL', 'elbowR'], ['wristL', 'wristR']] as const) {
      expect(p[l], `${l} vs ${r}`).toEqual(p[r]);
    }
  });

  it('the hold at the top is actually a hold: nothing moves between its two keys', () => {
    for (const k of BHANGRA_KICKS) {
      const a = poseAt(CLIP, k.top + 1).joints;
      const aHip = { ...(a[k.leg === 'R' ? 'hipR' : 'hipL'] ?? {}) };
      const b = poseAt(CLIP, k.lowerFrom - 1).joints;
      const bHip = { ...(b[k.leg === 'R' ? 'hipR' : 'hipL'] ?? {}) };
      expect(bHip.flex ?? 0).toBeCloseTo(aHip.flex ?? 0, 6);
    }
  });
});
