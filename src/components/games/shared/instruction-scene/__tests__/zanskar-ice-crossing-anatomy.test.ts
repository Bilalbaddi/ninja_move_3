// @vitest-environment node

/**
 * Does the Zanskar Ice Crossing's Bridge March clip keep the hips up once
 * the bridge is formed, move only one leg at a time, alternate left and
 * right, hold `stillAtMs` inside a real top hold, and keep the upper body
 * untouched by any keyframe? The Kabaddi Raiders' anatomy test pattern,
 * asserted straight off the clip's own authored data, so it fails on any
 * future edit that drops the hips, animates the upper body or moves both
 * legs at once, not just on the numbers this file was written against.
 */

import { describe, expect, it } from 'vitest';

import { poseAt } from '../clip-player';
import {
  LIFT_BRIDGE,
  LIFT_FLAT,
  ZANSKAR_CHAPTERS,
  ZANSKAR_ICE_CROSSING_CLIP as CLIP,
  ZANSKAR_MARCHES,
  ZANSKAR_SETUPS,
} from '../clips/zanskar-ice-crossing';

const STEP_MS = 10;

/** Every clip time a card plays, from the moment that card's bridge is up. */
function bridgedTimes(): number[] {
  const out: number[] = [];
  ZANSKAR_CHAPTERS.forEach((ch, card) => {
    const from = ZANSKAR_SETUPS.find((s) => s.card === card)?.bridged ?? ch.fromMs;
    for (let t = from; t <= ch.toMs; t += STEP_MS) out.push(t);
  });
  return out;
}

describe('zanskar-ice-crossing clip · the bridge march (the clip\'s own authored data)', () => {
  it('once each card\'s bridge is formed, the bridge lift never changes', () => {
    const off = bridgedTimes().filter((t) => Math.abs((poseAt(CLIP, t).bridgeLift ?? 0) - LIFT_BRIDGE) > 1e-9);
    expect(off, `bridge lift off the hold at ${off.slice(0, 5).join(', ')} ms`).toEqual([]);
  });

  it('cards 1 and 2 start flat and lift into the bridge; no other card is ever flat', () => {
    for (const s of ZANSKAR_SETUPS) {
      expect(poseAt(CLIP, s.start).bridgeLift).toBeCloseTo(LIFT_FLAT, 9);
      expect(poseAt(CLIP, s.bridged).bridgeLift).toBeCloseTo(LIFT_BRIDGE, 9);
      expect(ZANSKAR_CHAPTERS[s.card].fromMs).toBe(s.start);
    }
    expect(ZANSKAR_SETUPS.map((s) => s.card)).toEqual([0, 1]);
  });

  it('only one leg moves at a time: during a march the other leg is exactly the planted bridge leg', () => {
    const planted = poseAt(CLIP, ZANSKAR_SETUPS[0].end).joints;
    for (const m of ZANSKAR_MARCHES) {
      const other = m.leg === 'L' ? 'R' : 'L';
      for (let t = m.start; t <= m.end; t += STEP_MS) {
        const j = poseAt(CLIP, t).joints;
        for (const id of [`hip${other}`, `knee${other}`, `ankle${other}`] as const) {
          expect(j[id], `${id} at ${t} ms`).toEqual(planted[id]);
        }
      }
    }
  });

  it('marches alternate left, right, left... across the whole deck, left first', () => {
    expect(ZANSKAR_MARCHES.map((m) => m.leg).join('')).toBe('LR'.repeat(ZANSKAR_MARCHES.length / 2));
  });

  it('the torso chain (pelvis/spine/chest/neck) is never posed at any key; the head is one constant', () => {
    const TORSO = ['pelvis', 'spine', 'chest', 'neck'] as const;
    const first = CLIP.keys[0];
    for (const key of CLIP.keys) {
      for (const j of TORSO) expect(key.joints[j], `key t=${key.t} poses ${j}`).toBeUndefined();
      expect(key.joints.head, `key t=${key.t} head`).toEqual(first.joints.head);
    }
  });

  it('the arms are posed identically at every key: constant, never animated', () => {
    const ARMS = ['shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'wristL', 'wristR'] as const;
    const first = CLIP.keys[0];
    for (const key of CLIP.keys) for (const j of ARMS) expect(key.joints[j], `key t=${key.t} ${j}`).toEqual(first.joints[j]);
  });

  it('bodyPitch and rootDrop are one constant, and no key sets a pelvis roll', () => {
    const first = CLIP.keys[0];
    for (const key of CLIP.keys) {
      expect(key.bodyPitch).toBe(first.bodyPitch);
      expect(key.rootDrop).toBe(first.rootDrop);
      expect(key.pelvisRoll).toBeUndefined();
      expect(key.bridgeLift, `key t=${key.t}`).toBeTypeOf('number');
    }
  });

  it('a march really lifts the knee (the checks above are not vacuous)', () => {
    const rest = poseAt(CLIP, ZANSKAR_SETUPS[0].end).joints.hipL?.flex ?? 0;
    const top = poseAt(CLIP, CLIP.stillAtMs).joints.hipL?.flex ?? 0;
    expect(top - rest).toBeGreaterThan(45);
  });

  it('stillAtMs falls inside the first march\'s top hold', () => {
    const m = ZANSKAR_MARCHES[0];
    expect(CLIP.stillAtMs).toBeGreaterThan(m.top);
    expect(CLIP.stillAtMs).toBeLessThan(m.lowerFrom);
  });
});
