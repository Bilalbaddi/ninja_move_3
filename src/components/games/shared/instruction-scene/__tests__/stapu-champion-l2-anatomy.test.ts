// @vitest-environment node

/**
 * Does the Stapu Champion Level 2 clip keep the trunk unposed and the hands
 * on the hips at every key, shift the pelvis only toward the standing foot,
 * join Level 2's solved paths onto Level 1's home exactly, offer exactly the
 * ladder the real `StapuStaircase` offers her reach, time every attempt the
 * way the brief asks (deeper reaches slower, a miss with no hold), and hand
 * each card to the next without a jump? And does every engine constant the
 * clip and the prop layer copy still equal the engine's? Asserted straight
 * off the authored data (the Level 1 anatomy test's pattern).
 */

import { describe, expect, it, vi } from 'vitest';

vi.mock('@/games/stapu-champion-l2/audio', () => ({
  cancelAllSpeech: vi.fn(), playCompleteChime: vi.fn(), sfxCheer: vi.fn(), sfxClean: vi.fn(), sfxScuff: vi.fn(),
  sfxSlide: vi.fn(), sfxSwitch: vi.fn(), sfxTok: vi.fn(), speak: vi.fn(),
}));

import { poseAt } from '../clip-player';
import {
  CLEAN_MARGIN_LL, DEMO_L2_BOX_HALF_LL, DEMO_STAIR_FAILS_TO_CLOSE, DEMO_STAIR_START_LL, DEMO_STAIR_STEP_LL, DEMO_STAIR_TOP_LL,
  MISS_MARGIN_LL, STAPU_CHAMPION_L2_CLIP as CLIP, STAPU_L2_ATTEMPTS, STAPU_L2_CHAPTERS, STAPU_L2_LADDER, STAPU_L2_SEGMENTS,
  outcomeFor,
} from '../clips/stapu-champion-l2';
import {
  STAPU_FREE_PATHS, STAPU_HANDS_ON_HIPS, STAPU_REACH, STAPU_REACH_PATHS, STAPU_STANDING_DIP, STAPU_TAP_MS, stapuOneLeg, stapuReach,
  stapuStart, type StapuReachPath,
} from '../clips/stapu-shared';
import {
  DEMO_HOME_SETTLE_MS, DEMO_LINE_FURTHER, DEMO_L2_BOX_DEPTH_LL, DEMO_L2_COURT_BOLD, DEMO_RELIGHT_MS, DEMO_STANDING, l2BoxAt,
} from '../props/stapu-court-props';
import { GAME, L2_BOX_DEPTH_LL, L2_BOX_HALF_LL, L2_COURT_BOLD, LINE_FURTHER } from '@/games/stapu-champion-l2/activity';
import {
  STAIR_FAILS_TO_CLOSE, STAIR_START_LL, STAIR_STEP_LL, STAIR_TOP_LL, StapuStaircase,
} from '@/lib/stapu/stapu-staircase';
import { HOME_SETTLE_MS, RELIGHT_MS, type BoxId } from '@/lib/stapu/stapu-taps';
import type { JointId } from '../rig-map';

const STEP_MS = 10;

describe('stapu-champion-l2 clip · the clip\'s own authored data', () => {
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

  it('the hands stay on the hips: the solved arms at every key; only the free-side hand tilts at the wrist on the long reaches', () => {
    const A = STAPU_HANDS_ON_HIPS;
    for (const key of CLIP.keys) {
      const att = STAPU_L2_ATTEMPTS.find((a) => key.t >= a.reach && key.t <= a.home);
      const freeSide = att ? (att.standing === 'R' ? 'L' : 'R') : null;
      for (const s of ['L', 'R'] as const) {
        for (const [j, row] of [['shoulder', A.shoulder], ['elbow', A.elbow], ['wrist', A.wrist]] as const) {
          const got = key.joints[`${j}${s}` as JointId]!;
          if (j === 'wrist' && s === freeSide) {
            // A tilt of the hand about the wrist joint, never more than 16 degrees on any axis.
            expect(Math.abs((got.flex ?? 0) - row[0]), `key t=${key.t} wrist${s} flex`).toBeLessThanOrEqual(16);
            expect(Math.abs((got.abduct ?? 0) - row[1]), `key t=${key.t} wrist${s} abduct`).toBeLessThanOrEqual(16);
            expect(Math.abs((got.twist ?? 0) - row[2]), `key t=${key.t} wrist${s} twist`).toBeLessThanOrEqual(16);
          } else {
            expect(got, `key t=${key.t} ${j}${s}`).toEqual({ flex: row[0], abduct: row[1], twist: row[2] });
          }
        }
      }
    }
  });

  it('keys ascend, and every ease is smooth or a dense linear path (no throw, no fall)', () => {
    for (let i = 1; i < CLIP.keys.length; i += 1) expect(CLIP.keys[i].t, `key ${i}`).toBeGreaterThan(CLIP.keys[i - 1].t);
    for (const key of CLIP.keys) expect(['smooth', 'linear', undefined]).toContain(key.ease);
  });

  it(`the pelvis only ever shifts toward the standing foot, at most 0.06 of her height (sampled every ${STEP_MS} ms)`, () => {
    for (let t = 0; t <= CLIP.durationMs; t += STEP_MS) {
      const s = poseAt(CLIP, t).rootShift;
      expect(Math.abs(s), `shift at ${t} ms`).toBeLessThanOrEqual(0.06 + 1e-9);
      const seg = STAPU_L2_SEGMENTS.find((g) => t >= g.t0 && t < g.t1);
      const att = STAPU_L2_ATTEMPTS.find((a) => t >= a.lit && t < a.end);
      const standing = att?.standing ?? seg?.standing;
      if (Math.abs(s) > 1e-9) expect(Math.sign(s), `shift direction at ${t} ms`).toBe(standing === 'L' ? 1 : -1);
    }
  });

  it('every Level 2 path starts at Level 1\'s home exactly, and its rows stay inside the solved range', () => {
    const home = stapuOneLeg('R', 'settle', 1);
    for (const path of Object.keys(STAPU_REACH_PATHS) as StapuReachPath[]) {
      const p0 = stapuReach('R', path, 0);
      expect(p0.drop, path).toBeCloseTo(home.drop, 9);
      expect(p0.shift, path).toBeCloseTo(home.shift, 9);
      for (const [j, jp] of Object.entries(home.joints)) {
        const q = p0.joints[j as JointId]!;
        expect(q.flex ?? 0, `${path} ${j}`).toBeCloseTo(jp.flex ?? 0, 6);
        expect(q.abduct ?? 0, `${path} ${j}`).toBeCloseTo(jp.abduct ?? 0, 6);
        expect(q.twist ?? 0, `${path} ${j}`).toBeCloseTo(jp.twist ?? 0, 6);
      }
      for (const row of STAPU_REACH_PATHS[path]) {
        expect(row, path).toHaveLength(18);
        // Deeper than Level 1's dip table, but never past the deepest solved row (14 cm).
        expect(row[0]).toBeGreaterThanOrEqual(STAPU_STANDING_DIP.lo);
        expect(row[0]).toBeLessThanOrEqual(0.0826);
        for (const c of [15, 16, 17]) expect(Math.abs(row[c]), `${path} hand tilt`).toBeLessThanOrEqual(16);
        expect(row[1]).toBeGreaterThanOrEqual(0.045);
        expect(row[1]).toBeLessThanOrEqual(0.06);
      }
    }
    // The paths Level 1 owns are untouched by Level 2's.
    expect(Object.keys(STAPU_FREE_PATHS).sort()).toEqual(['cross', 'down', 'lift', 'settle', 'side']);
  });

  it('the ladder is exactly what the real StapuStaircase offers her reach, on both legs', () => {
    const derive = (leg: 'right' | 'left'): { box: BoxId; distance: number; outcome: string }[] => {
      const sc = new StapuStaircase();
      sc.startLeg(leg);
      const out: { box: BoxId; distance: number; outcome: string }[] = [];
      while (sc.box !== null && out.length < 30) {
        const box = sc.box;
        const d = sc.nextDistance(box, leg);
        const o = outcomeFor(box, d);
        expect(o, `${box} at ${d} is too close to her reach to call honestly`).not.toBeNull();
        out.push({ box, distance: d, outcome: o as string });
        sc.onOutcome(box, leg, o === 'clean' ? 'clean' : 'missed');
      }
      return out;
    };
    expect(derive('right')).toEqual(STAPU_L2_LADDER.map((r) => ({ ...r })));
    const right = STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'R').map((a) => ({ box: a.box, distance: a.distance, outcome: a.outcome }));
    expect(right).toEqual(STAPU_L2_LADDER.map((r) => ({ ...r })));
    const left = STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'L').map((a) => ({ box: a.box, distance: a.distance, outcome: a.outcome }));
    expect(left).toEqual(derive('left').slice(0, left.length));
    expect(left.map((a) => a.distance)).toEqual([0.5, 0.5]);
    // Each attempt's "next" (what the props draw) is the staircase's own distance after it.
    for (const leg of ['right', 'left'] as const) {
      const sc = new StapuStaircase();
      sc.startLeg(leg);
      for (const a of STAPU_L2_ATTEMPTS.filter((x) => x.standing === (leg === 'right' ? 'R' : 'L'))) {
        sc.onOutcome(a.box, leg, a.outcome);
        expect(a.next, `#${a.n} ${a.box}`).toBe(sc.isClosed(leg, a.box) ? null : sc.distance(leg, a.box));
        expect(a.closes).toBe(sc.isClosed(leg, a.box) && a.next === null);
      }
    }
    // Her reaches, and the honest margins either side of them.
    expect(STAPU_REACH).toEqual({ side: 0.72, cross: 0.52 });
    expect(CLEAN_MARGIN_LL).toBe(0.02);
    expect(MISS_MARGIN_LL).toBe(0.03);
  });

  it('clean taps land at min(distance, reach); misses reach her limit', () => {
    for (const a of STAPU_L2_ATTEMPTS) {
      if (a.outcome === 'clean') {
        const land = Math.min(a.distance, STAPU_REACH[a.box]);
        // Level 1's cross tap lands a little short of half a leg (g 0.48), inside the box.
        expect(a.g, `#${a.n}`).toBeCloseTo(a.box === 'cross' && a.distance === 0.5 ? 0.48 : land, 9);
        expect(a.g).toBeGreaterThanOrEqual(a.distance - DEMO_L2_BOX_HALF_LL + CLEAN_MARGIN_LL - 1e-9);
      } else {
        expect(a.g, `#${a.n}`).toBe(STAPU_REACH[a.box]);
        expect(a.distance - DEMO_L2_BOX_HALF_LL - a.g).toBeGreaterThanOrEqual(MISS_MARGIN_LL - 1e-9);
      }
    }
  });

  it('every attempt runs the brief\'s phases: deeper reaches slower, the toes still in the box, a miss with no hold', () => {
    for (const a of STAPU_L2_ATTEMPTS) {
      expect(a.reach - a.lit, `#${a.n} lit`).toBe(STAPU_TAP_MS.LIT);
      const reachMs = a.touch - a.reach;
      expect(reachMs, `#${a.n} reach`).toBeGreaterThanOrEqual(500);
      expect(reachMs, `#${a.n} reach`).toBeLessThanOrEqual(800);
      expect(a.home - a.leave, `#${a.n} return`).toBe(reachMs);
      if (a.outcome === 'clean') {
        expect(a.leave - a.touch).toBe(STAPU_TAP_MS.TOUCH);
        const p = poseAt(CLIP, a.touch); const q = poseAt(CLIP, a.leave);
        expect(JSON.stringify(q.joints), `touch hold at ${a.touch}`).toBe(JSON.stringify(p.joints));
        expect(q.rootDrop).toBe(p.rootDrop);
      } else {
        expect(a.leave, `#${a.n}: a miss turns straight back`).toBe(a.touch);
      }
    }
    // Further out is never quicker, for either box.
    for (const box of ['side', 'cross'] as const) {
      const byG = STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'R' && a.box === box).sort((x, y) => x.g - y.g);
      for (let i = 1; i < byG.length; i += 1) expect(byG[i].touch - byG[i].reach, box).toBeGreaterThanOrEqual(byG[i - 1].touch - byG[i - 1].reach);
    }
    // The next box lights only once the last attempt is filed and RELIGHT_MS has passed.
    for (let i = 1; i < STAPU_L2_ATTEMPTS.length; i += 1) {
      const a = STAPU_L2_ATTEMPTS[i]; const p = STAPU_L2_ATTEMPTS[i - 1];
      if (a.standing === p.standing) expect(a.lit - p.home, `#${a.n}`).toBeGreaterThanOrEqual(DEMO_HOME_SETTLE_MS + DEMO_RELIGHT_MS);
    }
  });

  it('right leg first, side and cross alternating as the staircase offers them, the left leg mirrored', () => {
    expect(STAPU_L2_ATTEMPTS[0].standing).toBe('R');
    const firstLeft = STAPU_L2_ATTEMPTS.findIndex((a) => a.standing === 'L');
    expect(STAPU_L2_ATTEMPTS.slice(firstLeft).every((a) => a.standing === 'L')).toBe(true);
    expect(STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'L').every((a) => a.card === 5)).toBe(true);
    expect(STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'R').map((a) => a.card)).toEqual([0, 0, 2, 3, 3, 4, 4, 4, 4, 4]);
  });

  it('every card starts where the one before stopped; card 1 starts and card 6 ends in the two-foot start; card 3 at half speed', () => {
    const same = (t0: number, t1: number, what: string): void => {
      const a = poseAt(CLIP, t0); const aj = JSON.parse(JSON.stringify(a.joints)) as Record<string, Record<string, number>>; const ad = a.rootDrop; const as = a.rootShift;
      const b = poseAt(CLIP, t1);
      expect(b.rootDrop, what).toBeCloseTo(ad, 9);
      expect(b.rootShift, what).toBeCloseTo(as, 9);
      for (const [j, jp] of Object.entries(aj)) {
        const q = b.joints[j as JointId]!;
        for (const k of ['flex', 'abduct', 'twist']) expect((q as Record<string, number>)[k] ?? 0, `${what} ${j}.${k}`).toBeCloseTo(jp[k] ?? 0, 6);
      }
    };
    STAPU_L2_CHAPTERS.forEach((c, i) => {
      if (i > 0) expect(c.fromMs, `chapter ${i + 1}`).toBe(STAPU_L2_CHAPTERS[i - 1].toMs);
      expect(c.toMs).toBeLessThanOrEqual(CLIP.durationMs);
    });
    const startPose = stapuStart();
    const p0 = poseAt(CLIP, STAPU_L2_CHAPTERS[0].fromMs);
    expect(p0.rootShift).toBe(0);
    expect(p0.rootDrop).toBeCloseTo(startPose.drop, 9);
    same(STAPU_L2_CHAPTERS[0].fromMs, STAPU_L2_CHAPTERS[5].toMs, 'card 6 ends where card 1 starts');
    expect(STAPU_L2_CHAPTERS[2].rate).toBe(0.5);
    // Between chapters she rests still: each chapter's last 300 ms hold one pose.
    STAPU_L2_CHAPTERS.forEach((c, i) => same(c.toMs - 300, c.toMs, `chapter ${i + 1} ends still`));
  });

  it('the still is the middle of her farthest clean side touch', () => {
    const far = STAPU_L2_ATTEMPTS.find((a) => a.standing === 'R' && a.box === 'side' && a.outcome === 'clean' && a.g === STAPU_REACH.side)!;
    expect(far.distance).toBe(0.8);
    expect(CLIP.stillAtMs).toBeGreaterThan(far.touch);
    expect(CLIP.stillAtMs).toBeLessThan(far.leave);
  });

  it('the props draw what the engine would: each box at its offered distance when it lights, closed after two misses', () => {
    for (const a of STAPU_L2_ATTEMPTS) {
      const st = l2BoxAt(a.reach, a.standing, a.box);
      expect(st.distance, `#${a.n} ${a.box} drawn when lit`).toBeCloseTo(a.distance, 9);
      expect(st.lit, `#${a.n} lit`).toBeGreaterThan(0.99);
      expect(st.closedFor).toBeNull();
    }
    const end = STAPU_L2_ATTEMPTS.filter((a) => a.standing === 'R').at(-1)!;
    const after = end.home + DEMO_HOME_SETTLE_MS + 600;
    expect(l2BoxAt(after, 'R', 'side').closedFor).not.toBeNull();
    expect(l2BoxAt(after, 'R', 'cross').closedFor).not.toBeNull();
    expect(l2BoxAt(after, 'R', 'side').tick?.g).toBe(0.72);
    expect(l2BoxAt(after, 'R', 'cross').tick?.g).toBe(0.52);
  });

  it('every engine constant the clip and the props copy equals the engine\'s', () => {
    expect(DEMO_STAIR_START_LL).toBe(STAIR_START_LL);
    expect(DEMO_STAIR_STEP_LL).toBe(STAIR_STEP_LL);
    expect(DEMO_STAIR_FAILS_TO_CLOSE).toBe(STAIR_FAILS_TO_CLOSE);
    expect({ ...DEMO_STAIR_TOP_LL }).toEqual({ ...STAIR_TOP_LL });
    expect(DEMO_L2_BOX_HALF_LL).toBe(L2_BOX_HALF_LL);
    expect(DEMO_L2_BOX_DEPTH_LL).toBe(L2_BOX_DEPTH_LL);
    expect(DEMO_L2_COURT_BOLD).toBe(L2_COURT_BOLD);
    expect(DEMO_HOME_SETTLE_MS).toBe(HOME_SETTLE_MS);
    expect(DEMO_RELIGHT_MS).toBe(RELIGHT_MS);
    expect(DEMO_LINE_FURTHER).toBe(LINE_FURTHER);
    expect([...DEMO_STANDING]).toEqual([...GAME.STANDING]);
  });
});
