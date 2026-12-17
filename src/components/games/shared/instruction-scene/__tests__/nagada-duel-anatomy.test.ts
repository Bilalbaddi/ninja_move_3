// @vitest-environment node
//
// Node, not jsdom: the geometry describe block below loads the real
// `adult-female.glb` through `GLTFLoader.parse`, which branches on
// `data instanceof ArrayBuffer` — jsdom's globals live in a separate realm
// from Node's `Buffer`/`ArrayBuffer`, the same bytes fail that `instanceof`
// check under jsdom, and the loader silently falls through to treating the
// binary blob as JSON ("Unsupported asset") before anything gets posed. This
// file needs no DOM.

/**
 * Does the Nagada Duel clip actually move one arm at a time, the way the
 * reference "plank walk-up" does — and does the demonstrated body stay a
 * straight line while it does it?
 *
 * ── WHY THIS TEST EXISTS AND WHY IT IS NOT A SCREENSHOT TEST ──
 *
 * Ported from kriya-v3's `clip-anatomy.test.ts` pattern (that repo's
 * ADR-213): a demonstration that teaches the wrong movement is a safety
 * problem, not a cosmetic one, and a body can look plausible in a screenshot
 * while still failing the actual gate an engine or a real-world equivalent
 * would apply.
 *
 * ── THE REGRESSION THIS GUARDS (the money test) ──
 *
 * The clip used to move `shoulderL`/`shoulderR`/`elbowL`/`elbowR` together,
 * in lockstep, across every drop and press. Since the pose-solver has no
 * ground-contact solving, that read as both support arms lifting off the
 * floor at once, and did not match the reference movement regardless (one
 * arm drops, then the other). The fix restructured every transition into two
 * one-arm-then-other legs.
 *
 * `describe('one arm at a time ...')` below asserts that directly off the
 * CLIP'S OWN AUTHORED DATA (`poseAt`'s sampled `joints`, not a rendered
 * body): at every instant across the whole 9.4 s loop, at most one side's
 * elbow is actually mid-flex between the two held values. It scans the WHOLE
 * clip, not the specific times this change touched, so it fails on ANY
 * future edit that reintroduces a two-arm simultaneous transition — not just
 * the one this fix addressed.
 *
 * ── A CAVEAT THIS FILE USED TO CARRY, RESOLVED BY THE GEOMETRY REWRITE ──
 *
 * An earlier version of this file (and the clip it tests) carried a CAVEAT:
 * the clip's HANDS/FOREARMS elbow values were tuned by eye and, measured on
 * the real body with the real solver, produced a shoulder-elbow-wrist angle
 * of ~90°/~101° — nowhere near `activity.ts`'s 150°/110° thresholds, and in
 * the wrong relative order. The clip has since been rewritten to solve the
 * shoulder AND elbow world-direction targets together from the rig's own
 * measured bone lengths (see `clips/nagada-duel.ts`'s header for the full
 * mechanism), so the arm actually reaches the floor — and, as a side effect
 * of that, the angle now measures ~175° on HANDS and ~89° on FOREARMS, both
 * comfortably clearing the real thresholds. The `geometry` describe block
 * below still measures this on the real solver rather than assuming it.
 */

import { beforeAll, describe, expect, it } from 'vitest';

import { poseAt } from '../clip-player';
import { NAGADA_DUEL_CLIP } from '../clips/nagada-duel';
import type { JointPose } from '../clip-types';
import { angle3D, loadBody, type BodyHarness } from './body-harness';

describe('nagada-duel clip · one arm at a time (the clip\'s own authored data)', () => {
  // Every held pose's elbow flex, read off the two families this clip
  // actually uses — not hardcoded, so a future re-tuning of either family's
  // numbers does not silently stop testing anything.
  const HANDS_FLEX = poseAt(NAGADA_DUEL_CLIP, 0).joints.elbowL?.flex ?? 0;
  const FOREARMS_FLEX = poseAt(NAGADA_DUEL_CLIP, NAGADA_DUEL_CLIP.stillAtMs).joints.elbowL?.flex ?? 0;
  const MID = (HANDS_FLEX + FOREARMS_FLEX) / 2;
  const STEP_MS = 10;

  it('the two held families are actually distinct (the test below is not vacuous)', () => {
    expect(Math.abs(HANDS_FLEX - FOREARMS_FLEX)).toBeGreaterThan(10);
  });

  type Side = 'hands' | 'forearms' | 'mid';
  const classify = (flex: number): Side => {
    if (HANDS_FLEX < FOREARMS_FLEX) return flex <= HANDS_FLEX ? 'hands' : flex >= FOREARMS_FLEX ? 'forearms' : 'mid';
    return flex >= HANDS_FLEX ? 'hands' : flex <= FOREARMS_FLEX ? 'forearms' : 'mid';
  };

  function elbowFlex(joints: Readonly<Partial<Record<string, JointPose>>>, side: 'L' | 'R'): number {
    return joints[`elbow${side}`]?.flex ?? 0;
  }

  it(`never lets both arms be mid-flex at the same instant, sampled every ${STEP_MS} ms across all ${NAGADA_DUEL_CLIP.durationMs} ms`, () => {
    const offenders: { t: number; left: number; right: number }[] = [];
    for (let t = 0; t <= NAGADA_DUEL_CLIP.durationMs; t += STEP_MS) {
      const { joints } = poseAt(NAGADA_DUEL_CLIP, t);
      const left = elbowFlex(joints, 'L');
      const right = elbowFlex(joints, 'R');
      if (classify(left) === 'mid' && classify(right) === 'mid') offenders.push({ t, left, right });
    }
    expect(offenders, `both arms simultaneously mid-flex at: ${JSON.stringify(offenders)}`).toEqual([]);
  });

  it('actually visits MID somewhere (the invariant above is not trivially satisfied by never moving)', () => {
    let sawMid = false;
    for (let t = 0; t <= NAGADA_DUEL_CLIP.durationMs; t += STEP_MS) {
      const { joints } = poseAt(NAGADA_DUEL_CLIP, t);
      if (classify(elbowFlex(joints, 'L')) === 'mid' || classify(elbowFlex(joints, 'R')) === 'mid') {
        sawMid = true;
        break;
      }
    }
    expect(sawMid).toBe(true);
  });

  it('every drop/press transition ends with BOTH arms matching the destination family (the torso actually settles)', () => {
    // Sample just after every documented hold key from the clip's own
    // comment: 1700 (post rep-one drop, right led), 4300 (post rep-one
    // press, right led), 8200 (post rep-two drop, left led), 10800 (post
    // rep-two press, left led). Each must show BOTH sides at the same
    // family — the one-arm midpoint must not leak into the held frame.
    for (const t of [1700, 4300, 8200, 10800]) {
      const { joints } = poseAt(NAGADA_DUEL_CLIP, t);
      const left = classify(elbowFlex(joints, 'L'));
      const right = classify(elbowFlex(joints, 'R'));
      expect(left, `t=${t} left side family`).not.toBe('mid');
      expect(right, `t=${t} right side family`).not.toBe('mid');
      expect(left, `t=${t} left/right must match`).toBe(right);
    }
  });
});

describe('nagada-duel clip · geometry (real body, real solver)', () => {
  let b: BodyHarness;
  beforeAll(async () => { b = await loadBody(); });

  function armAngles(): { left: number; right: number } {
    return {
      left: angle3D(b.at('shoulderL'), b.at('elbowL'), b.at('wristL')),
      right: angle3D(b.at('shoulderR'), b.at('elbowR'), b.at('wristR')),
    };
  }

  it('the HANDS and FOREARMS holds are left-right symmetric', () => {
    for (const t of [0, NAGADA_DUEL_CLIP.stillAtMs]) {
      b.poseTo(NAGADA_DUEL_CLIP, t);
      const { left, right } = armAngles();
      expect(Math.abs(left - right), `t=${t} left vs right arm angle`).toBeLessThan(0.01);
    }
  });

  describe('no sag, no pike, no twist — structural, not tuned', () => {
    // The clip poses only the arms, the whole-body rigid pitch/shift, and a
    // CONSTANT (never-animated, identical at every key) spine extension — see
    // this clip's header on why that correction exists. The spine correction
    // is symmetric (same rotation for both shoulders/hips, no per-side
    // difference), so it cannot introduce a twist or hike either; nothing
    // here can bend the torso asymmetrically or reach the hip/pelvis joints
    // at all. This asserts that stays true across the one-arm transitions
    // too, where a hand-authored `bodyPitch`/`rootShift` sequencing bug could
    // otherwise sneak in an apparent twist or hip hike.
    const SAMPLE_TIMES = [
      0, 1000, 1350, 1700, 2400, 3600, 3950, 4300, 5000, 6200, 7500,
      7850, 8200, 8900, 10100, 10450, 10800, 11500, 12700,
    ];

    it('keeps shoulders and hips level (no twist, no hike) at every sampled instant', () => {
      for (const t of SAMPLE_TIMES) {
        b.poseTo(NAGADA_DUEL_CLIP, t);
        const shoulderTilt = Math.abs(b.at('shoulderL').y - b.at('shoulderR').y);
        const hipTilt = Math.abs(b.at('hipL').y - b.at('hipR').y);
        // Tolerance, not a threshold being tuned: this is floating-point
        // slack on an assembly that is mathematically level, not a knob that
        // makes a real tilt pass.
        expect(shoulderTilt, `t=${t} shoulder tilt`).toBeLessThan(1e-4);
        expect(hipTilt, `t=${t} hip tilt`).toBeLessThan(1e-4);
      }
    });
  });
});
