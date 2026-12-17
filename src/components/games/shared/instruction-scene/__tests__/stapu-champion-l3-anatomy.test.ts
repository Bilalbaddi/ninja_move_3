// @vitest-environment node

/**
 * Does the Stapu Champion Level 3 clip keep the trunk unposed and the hands
 * on the hips at every key, hold the free leg in one pose through every hop,
 * build every flight from dense linear keys, run every attempt through the
 * brief's phases with the engine's timings, follow the activity's order
 * (right leg first, the free-side box then the standing-side box), join its
 * chapters without a jump, and does every engine constant the prop layer
 * copies still equal the engine's? Asserted straight off the authored data
 * (the Level 1 and 2 anatomy tests' pattern).
 */

import { describe, expect, it, vi } from 'vitest';

vi.mock('@/games/stapu-champion-l3/audio', () => ({
  cancelAllSpeech: vi.fn(), playCompleteChime: vi.fn(), sfxCheer: vi.fn(), sfxClean: vi.fn(), sfxScuff: vi.fn(),
  sfxSlide: vi.fn(), sfxSwitch: vi.fn(), sfxTok: vi.fn(), speak: vi.fn(),
}));

import { poseAt } from '../clip-player';
import { STAPU_CHAMPION_L3_CLIP as CLIP, STAPU_L3_ATTEMPTS, STAPU_L3_CHAPTERS, STAPU_L3_MS } from '../clips/stapu-champion-l3';
import {
  STAPU_HANDS_ON_HIPS, STAPU_HOP_D, STAPU_HOP_FREE_LEG, STAPU_HOP_GATHER, STAPU_HOP_MS, STAPU_HOP_ROWS, STAPU_HOP_STANCE,
  stapuStart,
} from '../clips/stapu-shared';
import {
  DEMO_ATTEMPTS_PER_LEG, DEMO_EXTRA_HOP_GRACE_MS, DEMO_EXTRA_HOP_LIFT_LL, DEMO_EXTRA_HOP_SHIFT_LL, DEMO_HOP_BACK_MS,
  DEMO_HOP_BOX_LL, DEMO_HOP_BOX_W_LL, DEMO_HOP_CENTRE_HALF_LL, DEMO_HOP_HOLD_MS, DEMO_HOP_LAND_FLOOR_LL, DEMO_HOP_LAND_MS,
  DEMO_HOP_READY_MS, DEMO_HOP_ZONE_HALF_LL, DEMO_STANDING, DEMO_STEADY_DRIFT_LL, DEMO_STEADY_HOLD_MS, DEMO_STEADY_SPEED_LL_S,
} from '../props/stapu-court-props';
import { GAME } from '@/games/stapu-champion-l3/activity';
import {
  EXTRA_HOP_GRACE_MS, EXTRA_HOP_LIFT_LL, EXTRA_HOP_SHIFT_LL, HOP_BACK_MS, HOP_BOX_LL, HOP_CENTRE_HALF_LL, HOP_HOLD_MS,
  HOP_LAND_FLOOR_LL, HOP_LAND_MS, HOP_READY_MS, HOP_ZONE_HALF_LL, STEADY_DRIFT_LL, STEADY_HOLD_MS, STEADY_SPEED_LL_S, hopBoxFor,
} from '@/lib/stapu/stapu-hops';
import { HOP_BOX_W_LL } from '@/lib/stapu/stapu-fx';
import type { JointId } from '../rig-map';

describe('stapu-champion-l3 clip · the clip\'s own authored data', () => {
  it('the trunk chain is never posed, and nothing tips, turns or rolls the body', () => {
    const TORSO = ['pelvis', 'spine', 'chest', 'neck', 'head', 'clavicleL', 'clavicleR'] as const;
    for (const key of CLIP.keys) {
      for (const j of TORSO) expect(key.joints[j], `key t=${key.t} poses ${j}`).toBeUndefined();
      expect(key.bodyPitch, `key t=${key.t} bodyPitch`).toBeUndefined();
      expect(key.yaw, `key t=${key.t} yaw`).toBeUndefined();
      expect(key.pelvisRoll, `key t=${key.t} pelvisRoll`).toBeUndefined();
      expect(key.bridgeLift, `key t=${key.t} bridgeLift`).toBeUndefined();
    }
  });

  it('the hands stay on the hips: every key carries the same solved arms', () => {
    const A = STAPU_HANDS_ON_HIPS;
    for (const key of CLIP.keys) {
      for (const s of ['L', 'R'] as const) {
        for (const [j, row] of [['shoulder', A.shoulder], ['elbow', A.elbow], ['wrist', A.wrist]] as const) {
          expect(key.joints[`${j}${s}` as JointId], `key t=${key.t} ${j}${s}`).toEqual({ flex: row[0], abduct: row[1], twist: row[2] });
        }
      }
    }
  });

  it('keys ascend, and every ease is smooth or a dense linear path', () => {
    for (let i = 1; i < CLIP.keys.length; i += 1) expect(CLIP.keys[i].t, `key ${i}`).toBeGreaterThan(CLIP.keys[i - 1].t);
    for (const key of CLIP.keys) expect([undefined, 'smooth', 'linear']).toContain(key.ease);
  });

  it('every flight, push-off and landing is keyed every 10 ms, linear; every gather every 20 ms', () => {
    for (const a of STAPU_L3_ATTEMPTS) {
      for (const h of [a.hopIn, a.hopBack]) {
        const fast = CLIP.keys.filter((k) => k.t > h.push && k.t <= h.settled);
        expect(fast.length).toBe(Math.round((h.settled - h.push) / STAPU_HOP_MS.ROW));
        fast.forEach((k, i) => { expect(k.ease).toBe('linear'); if (i > 0) expect(k.t - fast[i - 1].t).toBe(STAPU_HOP_MS.ROW); });
        const gather = CLIP.keys.filter((k) => k.t > h.gather && k.t <= h.push);
        expect(gather.length).toBe(STAPU_HOP_GATHER.length - 1);
      }
    }
  });

  it('the free leg holds one pose through every hop and hold', () => {
    const f = STAPU_HOP_FREE_LEG;
    for (const a of STAPU_L3_ATTEMPTS) {
      const fr = a.standing === 'R' ? 'L' : 'R';
      for (const k of CLIP.keys.filter((x) => x.t > a.lit && x.t <= a.end)) {
        expect(k.joints[`hip${fr}` as JointId], `t=${k.t}`).toEqual({ flex: f[0], abduct: f[1], twist: f[2] });
        expect(k.joints[`knee${fr}` as JointId], `t=${k.t}`).toEqual({ flex: f[3], abduct: f[4], twist: f[5] });
      }
    }
  });

  it('the hop tables join: the gather starts in the stance, every hop ends in it on the new spot', () => {
    expect(STAPU_HOP_GATHER[0].slice(2, 8)).toEqual([...STAPU_HOP_STANCE]);
    for (const dir of ['free', 'stand'] as const) {
      const rows = STAPU_HOP_ROWS[dir];
      expect(rows.length).toBe((STAPU_HOP_MS.PUSH + STAPU_HOP_MS.FLIGHT[dir] + STAPU_HOP_MS.LAND) / STAPU_HOP_MS.ROW + 1);
      expect(rows[0]).toEqual(STAPU_HOP_GATHER[STAPU_HOP_GATHER.length - 1]);
      const last = rows[rows.length - 1];
      expect(last.slice(2, 9)).toEqual(STAPU_HOP_GATHER[0].slice(2, 9));
      expect(last[0]).toBeCloseTo(STAPU_HOP_GATHER[0][0], 6);
      expect(Math.abs(last[1])).toBeCloseTo(STAPU_HOP_D, 5);
      expect(Math.sign(last[1])).toBe(dir === 'free' ? 1 : -1);
    }
  });

  it('every attempt runs the brief\'s phases with the engine\'s timings', () => {
    for (const a of STAPU_L3_ATTEMPTS) {
      expect(a.hopIn.gather - a.lit).toBe(STAPU_L3_MS.LIT);
      for (const h of [a.hopIn, a.hopBack]) {
        expect(h.push - h.gather).toBe(STAPU_HOP_MS.GATHER);
        expect(h.takeoff - h.push).toBe(STAPU_HOP_MS.PUSH);
        expect(h.touchdown - h.takeoff).toBe(STAPU_HOP_MS.FLIGHT[h.dir]);
        expect(h.settled - h.touchdown).toBe(STAPU_HOP_MS.LAND);
      }
      expect(a.hopIn.dir).toBe(a.box);
      expect(a.hopBack.dir).toBe(a.box === 'free' ? 'stand' : 'free');
      expect(a.hopBack.toX).toBeCloseTo(0, 9);
      expect(a.hopBack.gather - a.hopIn.touchdown).toBeGreaterThanOrEqual(HOP_HOLD_MS);
      expect(a.end - a.hopBack.settled).toBeGreaterThanOrEqual(700);
      expect(a.end - a.hopBack.touchdown).toBeGreaterThanOrEqual(HOP_BACK_MS);
    }
  });

  it('right leg first; each leg runs the free-side box, then the standing-side box (hopBoxFor)', () => {
    expect(STAPU_L3_ATTEMPTS[0].standing).toBe(GAME.STANDING[0] === 'right' ? 'R' : 'L');
    for (const s of ['R', 'L'] as const) {
      STAPU_L3_ATTEMPTS.filter((a) => a.standing === s).forEach((a, i) => {
        expect(a.index).toBe(i);
        expect(a.box).toBe(hopBoxFor(i));
      });
    }
    expect(STAPU_L3_ATTEMPTS.map((a) => `${a.standing}${a.box}`)).toEqual(['Rfree', 'Rstand', 'Rfree', 'Rstand', 'Lfree']);
  });

  it('chapters are contiguous; card 1 starts and card 6 ends in the two-foot start; card 3 at half speed', () => {
    expect(STAPU_L3_CHAPTERS).toHaveLength(6);
    expect(STAPU_L3_CHAPTERS[0].fromMs).toBe(0);
    for (let i = 1; i < STAPU_L3_CHAPTERS.length; i += 1) expect(STAPU_L3_CHAPTERS[i].fromMs).toBe(STAPU_L3_CHAPTERS[i - 1].toMs);
    expect(STAPU_L3_CHAPTERS[2].rate).toBe(0.5);
    const start = stapuStart();
    for (const t of [STAPU_L3_CHAPTERS[0].fromMs, STAPU_L3_CHAPTERS[5].toMs]) {
      const p = poseAt(CLIP, t);
      expect(p.rootDrop).toBeCloseTo(start.drop, 9);
      expect(p.rootShift).toBeCloseTo(0, 9);
    }
    // Card 3 is LIT through the end of attempt 2's landing; card 4 is the rest of it.
    const a2 = STAPU_L3_ATTEMPTS[1];
    expect(STAPU_L3_CHAPTERS[2].fromMs).toBe(a2.lit);
    expect(STAPU_L3_CHAPTERS[2].toMs).toBe(a2.hopIn.settled);
    expect(STAPU_L3_CHAPTERS[3].toMs).toBe(a2.end);
  });

  it('the still is the middle of the first hold', () => {
    const a = STAPU_L3_ATTEMPTS[0];
    expect(CLIP.stillAtMs).toBeGreaterThan(a.hopIn.settled);
    expect(CLIP.stillAtMs).toBeLessThan(a.hopBack.gather);
  });

  it('every engine constant the props copy equals the engine\'s', () => {
    const copies: [string, unknown, unknown][] = [
      ['HOP_BOX_LL', DEMO_HOP_BOX_LL, HOP_BOX_LL], ['HOP_ZONE_HALF_LL', DEMO_HOP_ZONE_HALF_LL, HOP_ZONE_HALF_LL],
      ['HOP_CENTRE_HALF_LL', DEMO_HOP_CENTRE_HALF_LL, HOP_CENTRE_HALF_LL], ['HOP_READY_MS', DEMO_HOP_READY_MS, HOP_READY_MS],
      ['HOP_LAND_FLOOR_LL', DEMO_HOP_LAND_FLOOR_LL, HOP_LAND_FLOOR_LL], ['HOP_LAND_MS', DEMO_HOP_LAND_MS, HOP_LAND_MS],
      ['HOP_HOLD_MS', DEMO_HOP_HOLD_MS, HOP_HOLD_MS], ['HOP_BACK_MS', DEMO_HOP_BACK_MS, HOP_BACK_MS],
      ['EXTRA_HOP_GRACE_MS', DEMO_EXTRA_HOP_GRACE_MS, EXTRA_HOP_GRACE_MS], ['EXTRA_HOP_LIFT_LL', DEMO_EXTRA_HOP_LIFT_LL, EXTRA_HOP_LIFT_LL],
      ['EXTRA_HOP_SHIFT_LL', DEMO_EXTRA_HOP_SHIFT_LL, EXTRA_HOP_SHIFT_LL], ['STEADY_SPEED_LL_S', DEMO_STEADY_SPEED_LL_S, STEADY_SPEED_LL_S],
      ['STEADY_DRIFT_LL', DEMO_STEADY_DRIFT_LL, STEADY_DRIFT_LL], ['STEADY_HOLD_MS', DEMO_STEADY_HOLD_MS, STEADY_HOLD_MS],
      ['HOP_BOX_W_LL', DEMO_HOP_BOX_W_LL, HOP_BOX_W_LL],
      ['ATTEMPTS_PER_LEG', DEMO_ATTEMPTS_PER_LEG, GAME.ATTEMPTS_PER_LEG], ['STANDING', DEMO_STANDING.join(','), GAME.STANDING.join(',')],
    ];
    for (const [name, a, e] of copies) expect(a, name).toBe(e);
  });
});
