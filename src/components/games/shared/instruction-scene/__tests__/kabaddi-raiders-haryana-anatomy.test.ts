// @vitest-environment node

/**
 * Does the Kabaddi Raiders' Reverse Crunch clip actually move both legs
 * together, hold `stillAtMs` inside a real hold window, and keep the upper
 * body untouched by any keyframe? Ported from the Nagada Duel's own anatomy
 * test pattern (`nagada-duel-anatomy.test.ts`'s header) — asserted straight
 * off the clip's own authored data, so it fails on any future edit that
 * reintroduces an asymmetric leg or an accidentally-posed upper-body joint,
 * not just the specific numbers this file was written against.
 */

import { describe, expect, it } from 'vitest';

import { poseAt } from '../clip-player';
import { KABADDI_RAIDERS_HARYANA_CLIP, KABADDI_REP_STARTS, KABADDI_TIMELINE } from '../clips/kabaddi-raiders-haryana';

const STEP_MS = 10;

describe('kabaddi-raiders-haryana clip · both legs always move together (the clip\'s own authored data)', () => {
  it(`kneeL/kneeR and hipL/hipR flex are identical at every sampled instant, every ${STEP_MS}ms across ${KABADDI_RAIDERS_HARYANA_CLIP.durationMs}ms`, () => {
    const offenders: { t: number; joint: string; left?: number; right?: number }[] = [];
    for (let t = 0; t <= KABADDI_RAIDERS_HARYANA_CLIP.durationMs; t += STEP_MS) {
      const { joints } = poseAt(KABADDI_RAIDERS_HARYANA_CLIP, t);
      for (const pair of [['hipL', 'hipR'], ['kneeL', 'kneeR']] as const) {
        const left = joints[pair[0]]?.flex ?? 0;
        const right = joints[pair[1]]?.flex ?? 0;
        if (Math.abs(left - right) > 1e-9) offenders.push({ t, joint: pair[0], left, right });
      }
    }
    expect(offenders, `asymmetric leg flex at: ${JSON.stringify(offenders.slice(0, 5))}`).toEqual([]);
  });

  it('the torso chain (pelvis/spine/chest/neck/head) is never posed at any key — the position-drift guard', () => {
    // These are the joints whose OWN rotation would shift their children's
    // POSITION (pelvis is the skeleton root). The hips curl through
    // `pelvisRoll` instead, which pins everything above the lumbar pivot.
    const TORSO = ['pelvis', 'spine', 'chest', 'neck', 'head'] as const;
    for (const key of KABADDI_RAIDERS_HARYANA_CLIP.keys) {
      for (const j of TORSO) {
        expect(key.joints[j], `key t=${key.t} poses ${j}, which must stay unposed`).toBeUndefined();
      }
    }
  });

  it('the arms (shoulders/elbows) are posed identically at every key — constant, never animated', () => {
    const ARMS = ['shoulderL', 'shoulderR', 'elbowL', 'elbowR'] as const;
    const first = KABADDI_RAIDERS_HARYANA_CLIP.keys[0];
    for (const key of KABADDI_RAIDERS_HARYANA_CLIP.keys) {
      for (const j of ARMS) {
        expect(key.joints[j], `key t=${key.t} arm pose for ${j}`).toEqual(first.joints[j]);
      }
    }
  });

  it('bodyPitch and rootDrop are the same constant at every key (nothing but the legs ever moves)', () => {
    const first = KABADDI_RAIDERS_HARYANA_CLIP.keys[0];
    for (const key of KABADDI_RAIDERS_HARYANA_CLIP.keys) {
      expect(key.bodyPitch, `key t=${key.t} bodyPitch`).toBe(first.bodyPitch);
      expect(key.rootDrop, `key t=${key.t} rootDrop`).toBe(first.rootDrop);
    }
  });

  it('the two reps are actually distinct from rest (the symmetry test above is not vacuous)', () => {
    const rest = poseAt(KABADDI_RAIDERS_HARYANA_CLIP, 0).joints.kneeL?.flex ?? 0;
    const top = poseAt(KABADDI_RAIDERS_HARYANA_CLIP, KABADDI_RAIDERS_HARYANA_CLIP.stillAtMs).joints.kneeL?.flex ?? 0;
    expect(Math.abs(rest - top), 'rest vs top knee flex must differ').toBeGreaterThan(5);
  });

  it('stillAtMs falls inside a real hold window, not a transition', () => {
    const t = KABADDI_RAIDERS_HARYANA_CLIP.stillAtMs;
    const top = KABADDI_REP_STARTS[0] + KABADDI_TIMELINE.RISE_MS;
    expect(t).toBeGreaterThan(top);
    expect(t).toBeLessThan(top + KABADDI_TIMELINE.HOLD_MS);
  });

  it('the loop seam matches exactly (loopFromMs and durationMs are the same pose)', () => {
    const clip = KABADDI_RAIDERS_HARYANA_CLIP;
    expect(clip.loopFromMs).toBe(KABADDI_TIMELINE.LOOP_FROM_MS);
    const start = poseAt(clip, clip.loopFromMs ?? 0);
    const s = { hip: start.joints.hipL?.flex, knee: start.joints.kneeL?.flex, roll: start.pelvisRoll };
    const end = poseAt(clip, clip.durationMs);
    expect(end.joints.hipL?.flex ?? 0).toBeCloseTo(s.hip ?? 0, 6);
    expect(end.joints.kneeL?.flex ?? 0).toBeCloseTo(s.knee ?? 0, 6);
    expect(end.pelvisRoll ?? 0).toBeCloseTo(s.roll ?? 0, 6);
  });

  it('every key sets a pelvis roll, so the solver always pins the upper body the same way', () => {
    for (const key of KABADDI_RAIDERS_HARYANA_CLIP.keys) {
      expect(key.pelvisRoll, `key t=${key.t}`).toBeTypeOf('number');
    }
  });
});
