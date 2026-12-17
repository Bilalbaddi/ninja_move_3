// @vitest-environment node

/**
 * Does the Stapu Champion Level 1 clip keep the trunk unposed and the hands
 * on the hips at every key, move the pelvis only toward the standing foot,
 * join its solved paths without a jump, follow the activity's order (right
 * leg first, side then cross), keep every tap the same length, hold still at
 * the touch, and start every chapter in the two-foot start? And does every
 * engine constant the prop layer copies still equal the engine's? Asserted
 * straight off the authored data (the Bhangra Kickback's anatomy test
 * pattern), so a later edit that poses the trunk or drifts a copy fails here.
 */

import { describe, expect, it, vi } from 'vitest';

vi.mock('@/games/stapu-champion-l1/audio', () => ({
  cancelAllSpeech: vi.fn(), playCompleteChime: vi.fn(), sfxCheer: vi.fn(), sfxClean: vi.fn(), sfxScuff: vi.fn(),
  sfxSlide: vi.fn(), sfxSwitch: vi.fn(), sfxTok: vi.fn(), speak: vi.fn(),
}));

import { poseAt } from '../clip-player';
import { STAPU_CHAMPION_L1_CLIP as CLIP, STAPU_L1_CHAPTERS, STAPU_L1_RUNS, STAPU_L1_TAPS } from '../clips/stapu-champion-l1';
import {
  STAPU_FREE_PATHS, STAPU_HANDS_ON_HIPS, STAPU_SHIFT, STAPU_STANDING_DIP, STAPU_TAP_MS, STAPU_WEIGHT_SHIFT, stapuStart,
} from '../clips/stapu-shared';
import {
  DEMO_ATTEMPTS_PER_LEG, DEMO_HOME_SETTLE_MS, DEMO_L1_BOX_DEPTH_LL, DEMO_L1_BOX_DISTANCE, DEMO_L1_BOX_HALF_LL,
  DEMO_L1_COURT_BOLD, DEMO_L1_SEQUENCE, DEMO_RELIGHT_MS, DEMO_STANDING,
} from '../props/stapu-court-props';
import { GAME, L1_BOX_DEPTH_LL, L1_COURT_BOLD } from '@/games/stapu-champion-l1/activity';
import { HOME_SETTLE_MS, L1_BOX_DISTANCE, L1_BOX_HALF_LL, L1_SEQUENCE, RELIGHT_MS } from '@/lib/stapu/stapu-taps';
import type { JointId } from '../rig-map';

const STEP_MS = 10;

describe('stapu-champion-l1 clip · the clip\'s own authored data', () => {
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
          const p = key.joints[`${j}${s}` as JointId];
          expect(p, `key t=${key.t} ${j}${s}`).toEqual({ flex: row[0], abduct: row[1], twist: row[2] });
        }
      }
    }
  });

  it('keys ascend, and every ease is smooth or a dense linear path (no throw, no fall)', () => {
    for (let i = 1; i < CLIP.keys.length; i += 1) expect(CLIP.keys[i].t, `key ${i}`).toBeGreaterThan(CLIP.keys[i - 1].t);
    for (const key of CLIP.keys) expect(['smooth', 'linear', undefined]).toContain(key.ease);
  });

  it(`the pelvis only ever shifts toward the standing foot, never past ${STAPU_SHIFT} (sampled every ${STEP_MS} ms)`, () => {
    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      const s = poseAt(CLIP, t).rootShift;
      const run = STAPU_L1_RUNS.find((r) => t >= r.start && t <= r.end);
      expect(Math.abs(s), `shift at ${t} ms`).toBeLessThanOrEqual(STAPU_SHIFT + 1e-9);
      if (!run) expect(s, `shift between runs at ${t} ms`).toBe(0);
      // Standing on the right moves the pelvis to her right (−).
      else if (Math.abs(s) > 1e-9) expect(Math.sign(s), `shift direction at ${t} ms`).toBe(run.standing === 'R' ? -1 : 1);
    }
  });

  it('the pelvis is fully over the standing foot from the lift until the foot is down again', () => {
    for (const run of STAPU_L1_RUNS) {
      for (let t = run.shifted; t <= run.down; t += STEP_MS) {
        expect(Math.abs(poseAt(CLIP, t).rootShift), `run at ${run.start}, t=${t}`).toBeCloseTo(STAPU_SHIFT, 9);
      }
    }
  });

  it('the solved paths join without a jump, and the dip table covers every drop', () => {
    const lastShift = STAPU_WEIGHT_SHIFT[STAPU_WEIGHT_SHIFT.length - 1];
    const close = (a: readonly number[], b: readonly number[], what: string): void => a.forEach((x, i) => expect(x, `${what} col ${i}`).toBeCloseTo(b[i], 2));
    close(STAPU_FREE_PATHS.lift.rows[0].slice(0, 6), lastShift.slice(7, 13), 'lift start = planted free leg');
    close(STAPU_FREE_PATHS.down.rows[STAPU_FREE_PATHS.down.rows.length - 1].slice(0, 6), lastShift.slice(7, 13), 'down end = planted free leg');
    close(STAPU_FREE_PATHS.settle.rows[0], STAPU_FREE_PATHS.lift.rows[STAPU_FREE_PATHS.lift.rows.length - 1], 'settle start = lift end');
    const home = STAPU_FREE_PATHS.settle.rows[STAPU_FREE_PATHS.settle.rows.length - 1];
    for (const p of ['side', 'cross', 'down'] as const) close(STAPU_FREE_PATHS[p].rows[0], home, `${p} starts at home`);
    for (const p of Object.values(STAPU_FREE_PATHS)) {
      for (const d of p.drops) {
        expect(d).toBeGreaterThanOrEqual(STAPU_STANDING_DIP.lo);
        expect(d).toBeLessThanOrEqual(STAPU_STANDING_DIP.hi);
      }
    }
  });

  it('every tap runs the same phases, and the toes hold still in the box', () => {
    for (const tap of STAPU_L1_TAPS) {
      expect(tap.reach - tap.lit).toBe(STAPU_TAP_MS.LIT);
      expect(tap.touch - tap.reach).toBe(STAPU_TAP_MS.REACH);
      expect(tap.leave - tap.touch).toBe(STAPU_TAP_MS.TOUCH);
      expect(tap.home - tap.leave).toBe(STAPU_TAP_MS.RETURN);
      expect(tap.end - tap.home).toBe(STAPU_TAP_MS.HOME);
      const a = poseAt(CLIP, tap.touch); const aj = JSON.stringify(a.joints); const ad = a.rootDrop;
      const b = poseAt(CLIP, tap.leave);
      expect(JSON.stringify(b.joints), `touch hold at ${tap.touch}`).toBe(aj);
      expect(b.rootDrop).toBe(ad);
    }
    // The home rest is still too, before the next box lights.
    expect(STAPU_TAP_MS.HOME).toBeGreaterThanOrEqual(HOME_SETTLE_MS + RELIGHT_MS);
  });

  it('right leg first, side then cross on every leg, in L1_SEQUENCE order', () => {
    expect(STAPU_L1_RUNS[0].standing).toBe('R');
    expect(STAPU_L1_TAPS[0].standing).toBe('R');
    for (const run of STAPU_L1_RUNS) {
      if (run.taps.length === 0) continue;
      const first = L1_SEQUENCE.indexOf(run.taps[0].box);
      expect(run.taps.map((q) => q.box)).toEqual(L1_SEQUENCE.slice(first, first + run.taps.length));
    }
    // The only left-leg run comes after the right leg's, on the last card.
    const left = STAPU_L1_RUNS.filter((r) => r.standing === 'L');
    expect(left).toHaveLength(1);
    expect(left[0].card).toBe(5);
    expect(left[0].start).toBeGreaterThan(Math.max(...STAPU_L1_RUNS.filter((r) => r.standing === 'R').map((r) => r.end)));
  });

  it('every chapter starts in the two-foot start; chapters ascend; card 2 ends on one leg', () => {
    const startPose = stapuStart();
    STAPU_L1_CHAPTERS.forEach((c, i) => {
      const p = poseAt(CLIP, c.fromMs);
      expect(p.rootShift, `chapter ${i + 1}`).toBe(0);
      expect(p.rootDrop, `chapter ${i + 1}`).toBeCloseTo(startPose.drop, 9);
      for (const [j, jp] of Object.entries(startPose.joints)) {
        const q = p.joints[j as JointId]!;
        expect(q.flex ?? 0, `chapter ${i + 1} ${j}`).toBeCloseTo(jp.flex ?? 0, 6);
        expect(q.abduct ?? 0, `chapter ${i + 1} ${j}`).toBeCloseTo(jp.abduct ?? 0, 6);
        expect(q.twist ?? 0, `chapter ${i + 1} ${j}`).toBeCloseTo(jp.twist ?? 0, 6);
      }
      if (i > 0) expect(c.fromMs).toBeGreaterThanOrEqual(STAPU_L1_CHAPTERS[i - 1].toMs);
      expect(c.toMs).toBeLessThanOrEqual(CLIP.durationMs);
    });
    const run1 = STAPU_L1_RUNS[1];
    expect(STAPU_L1_CHAPTERS[1].toMs).toBe(run1.settleFrom);
    expect(STAPU_L1_CHAPTERS[2].rate).toBe(0.5);
  });

  it('the still is the middle of the first side touch', () => {
    const first = STAPU_L1_TAPS[0];
    expect(first.box).toBe('side');
    expect(CLIP.stillAtMs).toBeGreaterThan(first.touch);
    expect(CLIP.stillAtMs).toBeLessThan(first.leave);
  });

  it('every engine constant the props copy equals the engine\'s', () => {
    expect(DEMO_L1_BOX_DISTANCE).toBe(L1_BOX_DISTANCE);
    expect(DEMO_L1_BOX_HALF_LL).toBe(L1_BOX_HALF_LL);
    expect(DEMO_L1_BOX_DEPTH_LL).toBe(L1_BOX_DEPTH_LL);
    expect(DEMO_L1_COURT_BOLD).toBe(L1_COURT_BOLD);
    expect(DEMO_HOME_SETTLE_MS).toBe(HOME_SETTLE_MS);
    expect(DEMO_RELIGHT_MS).toBe(RELIGHT_MS);
    expect(DEMO_ATTEMPTS_PER_LEG).toBe(GAME.ATTEMPTS_PER_LEG);
    expect([...DEMO_L1_SEQUENCE]).toEqual([...L1_SEQUENCE]);
    expect([...DEMO_STANDING]).toEqual([...GAME.STANDING]);
  });
});
