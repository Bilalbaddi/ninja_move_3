// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The "How it Works" pose check for Tea Garden of Darjeeling Level 3 (The
 * Ridge) — DEV-ONLY verification (a test file: never bundled, never
 * shipped), built on `__tests__/body-harness.ts`.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: standing with
 * the feet together; at each call the foot FARTHER from the leaves lifts a
 * hand's height, knee bent, and she stands on the leg nearest them, the hips
 * over it, the standing foot never moving; on one leg the near hand reaches out
 * to the glowing leaves at waist height and plucks, and still on one leg she
 * turns to look over the same shoulder and drops the leaves in the basket;
 * only then the foot comes down beside the other and she faces the front. Ten plucks alternating left and right as the
 * game plays them, a rest after the fifth. Nothing pops.
 *
 * It then projects the demo's landmarks into the PHONE's view and feeds them
 * through the REAL calibration gate and the REAL readers Level 3's round runs
 * (`OneLegReader`, `ReachReader`, `TurnReader`, `FeetWatch`, `SwayMeter`):
 * every pluck shown must be lifted (the right foot), plucked AND turned on one
 * leg with no touch down and no slip (the drop credited while the foot is
 * up), the feet must settle level after the drop, and the return to the front
 * must be read in time, hips steady on one leg through the reach and the turn.
 *
 * Frame: harness world, which is her frame. She faces +Z, her left is +X, the
 * floor is y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  TEA_GARDEN_DARJEELING_L3_CLIP as CLIP, TEA_L3_CHAPTERS, TEA_L3_MOMENTS, TEA_L3_PLAN, TEA_L3_PLUCKS, TEA_L3_REST_AFTER,
  teaL3BasketAt,
} from '../clips/tea-garden-darjeeling-l3';
import { TEA_LAYOUT } from '../tea-garden-layout';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { getGameConfig } from '@/config/games';
import {
  FULL_FRAME, IDX, handsReading, leftDirOf, standingSizes, type BodyFrame, type Lm,
} from '@/lib/tea-garden/tea-geometry';
import { evaluateGate } from '@/lib/tea-garden/tea-calibration';
import { FeetWatch, PLUCK, ReachReader, SWAY, SwayMeter, TURN, TurnReader } from '@/lib/tea-garden/tea-pluck';
import { ONE_LEG, OneLegReader, feetLevel } from '@/lib/tea-garden/tea-oneleg';
import { RIG } from '@/lib/tea-garden/tea-rig';
import { LEVEL3_SCRIPT } from '@/lib/tea-garden/tea-round';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, three metres in front of her (the brief), at about hip height. */
const PHONE = { z: 3.1, y: 0.95, focal: 1.25 };

let body: BodyHarness;
const W = (n: string): THREE.Vector3 => body.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
const S = (side: 'left' | 'right'): 'L' | 'R' => (side === 'left' ? 'L' : 'R');
const other = (side: 'left' | 'right'): 'left' | 'right' => (side === 'left' ? 'right' : 'left');

function view(p: THREE.Vector3): { x: number; y: number } {
  const d = PHONE.z - p.z;
  return { x: 0.5 + (p.x / (PHONE.focal * d)) / ASPECT, y: 0.5 + (PHONE.y - p.y) / (PHONE.focal * d) };
}

/** Her landmarks at clip time `t`, the way MediaPipe's pose model would name them. */
function landmarks(t: number): Lm[] {
  body.poseTo(CLIP, t);
  const lm: Lm[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const put = (i: number, bone: string): void => {
    lm[i] = { ...view(W(bone)), visibility: 0.95 };
  };
  put(IDX.NOSE, 'Bip01_MNose');
  put(IDX.L_SHOULDER, 'Bip01_L_UpperArm');
  put(IDX.R_SHOULDER, 'Bip01_R_UpperArm');
  put(IDX.L_ELBOW, 'Bip01_L_Forearm');
  put(IDX.R_ELBOW, 'Bip01_R_Forearm');
  put(IDX.L_WRIST, 'Bip01_L_Hand');
  put(IDX.R_WRIST, 'Bip01_R_Hand');
  put(IDX.L_HIP, 'Bip01_L_Thigh');
  put(IDX.R_HIP, 'Bip01_R_Thigh');
  put(IDX.L_KNEE, 'Bip01_L_Calf');
  put(IDX.R_KNEE, 'Bip01_R_Calf');
  put(IDX.L_ANKLE, 'Bip01_L_Foot');
  put(IDX.R_ANKLE, 'Bip01_R_Foot');
  return lm;
}

const TIPS = (s: 'L' | 'R'): string[] => ['02', '12', '22', '32', '42'].map((n) => `Bip01_${s}_Finger${n}`);

/** Where each foot stands at the start (ankle and toe), measured once. */
let home: { L: THREE.Vector3; R: THREE.Vector3; lt: THREE.Vector3; rt: THREE.Vector3 };

/** The pluck (if any) whose far foot is off the ground or on its way at `t`, from its footFrom to its footDown. */
const liftedAt = (t: number) => TEA_L3_PLUCKS.find((p) => t > p.footFrom && t < p.footDown) ?? null;

beforeAll(async () => {
  body = await loadBody();
  body.poseTo(CLIP, 0);
  home = { L: W('Bip01_L_Foot'), R: W('Bip01_R_Foot'), lt: W('Bip01_L_Toe0'), rt: W('Bip01_R_Toe0') };
});

describe('Tea Garden of Darjeeling Level 3: the clip follows the game', () => {
  it('plays the game\'s plan: ten plucks alternating from the left, a rest after the fifth, one foot lifted through the turn', () => {
    expect([...TEA_L3_PLAN]).toEqual([...LEVEL3_SCRIPT.plan]);
    expect(LEVEL3_SCRIPT.restAfter).toEqual([TEA_L3_REST_AFTER]);
    expect(LEVEL3_SCRIPT.stance).toBe('oneLeg');
    expect(TEA_L3_PLUCKS.map((p) => [p.n, p.side])).toEqual([[1, 'left'], [6, 'right'], [10, 'right']]);
    expect(teaL3BasketAt(CLIP.durationMs)).toBe(10);
    expect(teaL3BasketAt(TEA_L3_MOMENTS.rest.from + 10)).toBe(TEA_L3_REST_AFTER);
    for (const p of TEA_L3_PLUCKS) {
      // Lift first, then pluck, then turn on one leg; the foot down only once the leaves are in the basket.
      expect(p.call).toBeLessThan(p.shiftFrom);
      expect(p.footUp).toBeLessThan(p.start);
      expect(p.snap).toBeLessThan(p.turnFrom);
      expect(p.turnFrom).toBe(p.liftFrom);
      expect(p.inBasket).toBeLessThan(p.lowerFrom);
      expect(p.lowerFrom).toBeLessThan(p.footDown);
      expect(p.footDown).toBeLessThan(p.home);
      expect(p.centred).toBeLessThanOrEqual(p.home);
    }
  });

  it('has one chapter per card, and every card holds long enough to play its chapter', () => {
    const deck = buildActivityDeck(CLIP.id);
    expect(deck).not.toBeNull();
    expect(deck!.length).toBe(TEA_L3_CHAPTERS.length);
    TEA_L3_CHAPTERS.forEach((ch, i) => {
      expect(ch.fromMs).toBeGreaterThanOrEqual(0);
      expect(ch.toMs).toBeLessThanOrEqual(CLIP.durationMs);
      expect(ch.toMs).toBeGreaterThan(ch.fromMs);
      const need = (ch.toMs - ch.fromMs) / (ch.rate ?? 1);
      expect(deck![i].ms ?? 2800).toBeGreaterThanOrEqual(need);
    });
    expect(getGameConfig(CLIP.id)).toBeTruthy();
  });

  it('keys ascend', () => {
    for (let i = 1; i < CLIP.keys.length; i += 1) expect(CLIP.keys[i].t).toBeGreaterThan(CLIP.keys[i - 1].t);
  });
});

describe('Tea Garden of Darjeeling Level 3: the body on the real rig', () => {
  it('starts with the feet together, flat on the ground', () => {
    expect(home.L.distanceTo(home.R)).toBeLessThan(0.12);
    expect(Math.abs(home.L.y - home.R.y)).toBeLessThan(0.001);
  });

  it('never moves the standing foot, and puts the lifted foot back exactly where it stood', () => {
    let worstStand = 0;
    let worstDown = 0;
    for (let t = 0; t <= CLIP.durationMs; t += 20) {
      body.poseTo(CLIP, t);
      const p = liftedAt(t);
      const feet = { L: [W('Bip01_L_Foot'), W('Bip01_L_Toe0'), home.L, home.lt], R: [W('Bip01_R_Foot'), W('Bip01_R_Toe0'), home.R, home.rt] } as const;
      for (const s of ['L', 'R'] as const) {
        const d = Math.max(feet[s][0].distanceTo(feet[s][2]), feet[s][1].distanceTo(feet[s][3]));
        if (p && s === S(p.side)) worstStand = Math.max(worstStand, d);
        else if (!p) worstDown = Math.max(worstDown, d);
      }
    }
    expect(worstStand).toBeLessThan(0.0015);
    expect(worstDown).toBeLessThan(0.0015);
  });

  it('lifts the foot farther from the leaves a hand\'s height, knee bent and over the foot, toes never through the floor', () => {
    for (const p of TEA_L3_PLUCKS) {
      const f = S(other(p.side));
      const k = p.side === 'left' ? 1 : -1;
      for (let t = p.footFrom; t <= p.footDown; t += 10) {
        body.poseTo(CLIP, t);
        expect(W(`Bip01_${f}_Toe0`).y).toBeGreaterThan((f === 'L' ? home.lt : home.rt).y - 0.0015);
        expect(W(`Bip01_${f}_Foot`).y).toBeGreaterThan((f === 'L' ? home.L : home.R).y - 0.0015);
      }
      for (const t of [p.footUp, p.start, p.leaves, p.snap, p.turnFrom, p.top, p.release, p.inBasket, p.lowerFrom]) {
        body.poseTo(CLIP, t);
        const up = W(`Bip01_${f}_Foot`).y - (f === 'L' ? home.L : home.R).y;
        expect(up).toBeGreaterThan(0.11);
        expect(up).toBeLessThan(0.15);
        const hip = W(`Bip01_${f}_Thigh`);
        const knee = W(`Bip01_${f}_Calf`);
        const ankle = W(`Bip01_${f}_Foot`);
        const bend = THREE.MathUtils.radToDeg(hip.clone().sub(knee).angleTo(ankle.clone().sub(knee)));
        expect(bend).toBeGreaterThan(105);
        expect(bend).toBeLessThan(130);
        // The knee a little forward, the shin swung back behind it, in line over the foot; the lifted foot clear of the standing leg.
        expect(knee.z).toBeGreaterThan(hip.z + 0.1);
        expect(ankle.z).toBeLessThan(knee.z - 0.15);
        expect(Math.abs(knee.x - ankle.x)).toBeLessThan(0.01);
        const stand = W(`Bip01_${S(p.side)}_Foot`);
        expect((stand.x - ankle.x) * k).toBeGreaterThan(0.08);
        // The hips over the standing foot.
        const mid = W('Bip01_L_Thigh').add(W('Bip01_R_Thigh')).multiplyScalar(0.5);
        expect(Math.abs(mid.x - stand.x)).toBeLessThan(0.02);
        expect((mid.x - 0) * k).toBeGreaterThan(0.03);
      }
    }
  });

  it('has both feet down, the hips back over them, by the time she faces the front', () => {
    for (const p of TEA_L3_PLUCKS) {
      for (const t of [p.centred, p.home]) {
        body.poseTo(CLIP, t);
        expect(W('Bip01_L_Foot').distanceTo(home.L)).toBeLessThan(0.0015);
        expect(W('Bip01_R_Foot').distanceTo(home.R)).toBeLessThan(0.0015);
        const mid = W('Bip01_L_Thigh').add(W('Bip01_R_Thigh')).multiplyScalar(0.5);
        expect(Math.abs(mid.x)).toBeLessThan(0.002);
      }
    }
  });

  it('reaches the near hand out to the sprig at waist height on one leg, fingertips above the bushes\' table', () => {
    for (const p of TEA_L3_PLUCKS) {
      const s = S(p.side);
      const k = p.side === 'left' ? 1 : -1;
      body.poseTo(CLIP, p.leaves);
      const wrist = W(`Bip01_${s}_Hand`);
      expect(wrist.x * k).toBeGreaterThan(0.42);
      expect(wrist.y).toBeGreaterThan(TEA_LAYOUT.hipY);
      expect(wrist.y).toBeLessThan(TEA_LAYOUT.shoulderY - 0.15);
      const sh = W(`Bip01_${s}_UpperArm`);
      const el = W(`Bip01_${s}_Forearm`);
      const ang = THREE.MathUtils.radToDeg(sh.clone().sub(el).angleTo(wrist.clone().sub(el)));
      expect(ang).toBeLessThan(172);
      expect(ang).toBeGreaterThan(110);
      const pinch = W(`Bip01_${s}_Finger02`).add(W(`Bip01_${s}_Finger12`)).multiplyScalar(0.5);
      expect(pinch.x * k).toBeGreaterThan(RIG.LEAF_R * TEA_LAYOUT.arm - 0.02);
      expect(pinch.y).toBeGreaterThan(TEA_LAYOUT.row.top);
      expect(pinch.y).toBeLessThan(TEA_LAYOUT.row.top + 0.08);
    }
  });

  it('never puts a hand or the lifted foot through the bushes, nor a hand near her face, nor faster than a calm hand moves', () => {
    let prev: THREE.Vector3[] | null = null;
    let worstSpeed = 0;
    for (let t = 0; t <= CLIP.durationMs; t += 10) {
      body.poseTo(CLIP, t);
      const head = W('Bip01_Head').add(new THREE.Vector3(0, 0.09, 0));
      const pts: THREE.Vector3[] = [];
      for (const s of ['L', 'R'] as const) {
        for (const n of [`Bip01_${s}_Hand`, ...TIPS(s)]) {
          const p = W(n);
          pts.push(p);
          if (Math.abs(p.x) >= TEA_LAYOUT.row.inner && p.z > -0.6 && p.z < 0.9) expect(p.y).toBeGreaterThan(TEA_LAYOUT.row.top);
          expect(p.distanceTo(head)).toBeGreaterThan(0.13);
        }
        for (const n of [`Bip01_${s}_Foot`, `Bip01_${s}_Toe0`, `Bip01_${s}_Calf`]) expect(Math.abs(W(n).x)).toBeLessThan(TEA_LAYOUT.row.inner - 0.1);
      }
      if (prev) pts.forEach((p, i) => { worstSpeed = Math.max(worstSpeed, p.distanceTo(prev![i]) / 0.01); });
      prev = pts;
    }
    expect(worstSpeed).toBeLessThan(2.2);
  });

  it('hangs the hands clear of the bushes when they rest by her sides, also with the hips over one foot', () => {
    const times = [500, TEA_L3_MOMENTS.rest.from + 1000, CLIP.durationMs - 100, ...TEA_L3_PLUCKS.map((p) => p.footUp)];
    for (const t of times) {
      body.poseTo(CLIP, t);
      for (const s of ['L', 'R'] as const) {
        for (const n of [`Bip01_${s}_Hand`, ...TIPS(s)]) expect(Math.abs(W(n).x)).toBeLessThan(TEA_LAYOUT.row.inner - 0.03);
      }
    }
  });

  it('turns the head and shoulders to look over the same shoulder, the hand beside it', () => {
    for (const p of TEA_L3_PLUCKS) {
      const s = S(p.side);
      const k = p.side === 'left' ? 1 : -1;
      body.poseTo(CLIP, p.top);
      const ls = W('Bip01_L_UpperArm');
      const rs = W('Bip01_R_UpperArm');
      expect((s === 'L' ? ls : rs).z).toBeLessThan((s === 'L' ? rs : ls).z - 0.15);
      const nose = W('Bip01_MNose');
      const head = W('Bip01_Head');
      expect((nose.x - head.x) * k).toBeGreaterThan(0.08);
      expect(W(`Bip01_${s}_Hand`).y).toBeGreaterThan((s === 'L' ? ls : rs).y + 0.08);
    }
  });
});

describe('Tea Garden of Darjeeling Level 3: the real engine reads every pluck', () => {
  let frame: BodyFrame;
  let sizes: ReturnType<typeof standingSizes>;
  let swOverTr = 1;

  beforeAll(() => {
    const lm = landmarks(TEA_L3_MOMENTS.intro.ringFrom + 300);
    const gate = evaluateGate(lm, ASPECT, FULL_FRAME);
    expect(gate.checks).toEqual([true, true, true, true, true, true]);
    sizes = standingSizes(lm, ASPECT);
    frame = { arm: sizes.arm, TRv: sizes.TRv, leftDir: leftDirOf(lm) };
    swOverTr = sizes.SW / sizes.TR;
  });

  it('passes the camera check standing, feet together, arms by her sides', () => {
    for (const t of [TEA_L3_MOMENTS.intro.ringFrom, TEA_L3_MOMENTS.intro.ringTo, TEA_L3_MOMENTS.intro.call1]) {
      expect(evaluateGate(landmarks(t), ASPECT, FULL_FRAME).checks.every(Boolean)).toBe(true);
    }
  });

  for (const which of [0, 1, 2]) {
    it(`pluck ${TEA_L3_PLUCKS[which].n} (${TEA_L3_PLUCKS[which].side}): far foot up, plucked and turned on one leg, foot down, faced front`, () => {
      const p = TEA_L3_PLUCKS[which];
      const liftFoot = other(p.side);
      const oneLeg = new OneLegReader(sizes.leg);
      const reach = new ReachReader();
      const turn = new TurnReader(swOverTr, sizes.SW, frame.leftDir);
      const feet = new FeetWatch(sizes.HW, sizes.leg);
      const sway = new SwayMeter(sizes.HW, frame.leftDir);
      // Ready: both feet down and level.
      const ready = landmarks(p.call);
      expect(feetLevel(ready, sizes.leg)).toBe(true);
      turn.rebase(standingSizes(ready, ASPECT).SW / standingSizes(ready, ASPECT).TR);
      feet.anchor(ready[IDX.L_ANKLE].x, ready[IDX.L_ANKLE].y, ready[IDX.R_ANKLE].x, ready[IDX.R_ANKLE].y);
      let up: number | null = null;
      let plucked: number | null = null;
      let settled: number | null = null;
      let turned: number | null = null;
      let front: number | null = null;
      let peakR = 0;
      let swayReach = NaN;
      let swayTurn = NaN;
      let minQ = 1;
      for (let t = p.call; t <= p.home + 600; t += FRAME_MS) {
        const lm = landmarks(t);
        sway.step(lm, ASPECT, t);
        if (up === null) {
          // The lift stage: the right foot, never the wrong one.
          expect(oneLeg.stepWrongFoot(lm, liftFoot, t)).toBe(false);
          if (oneLeg.step(lm, liftFoot, t) === 'up') {
            up = t;
            const a = lm[p.side === 'left' ? IDX.L_ANKLE : IDX.R_ANKLE];
            feet.anchorStanding(p.side, a.x, a.y);
            feet.rearm();
            sway.setBase(feet.anchorMidX());
          }
          continue;
        }
        if (plucked === null) {
          expect(oneLeg.step(lm, liftFoot, t)).not.toBe('down');
          expect(feet.step(lm, ASPECT, t)).toBeNull();
          if (reach.step(handsReading(lm, frame, ASPECT), p.side, t)) {
            plucked = t;
            swayReach = sway.phaseRange();
            sway.newPhase();
          }
          peakR = Math.max(peakR, reach.peak);
          continue;
        }
        const r = turn.read(lm, ASPECT);
        minQ = Math.min(minQ, r.q);
        if (turned === null) {
          // On the ridge the foot stays up through the turn, the standing foot still watched.
          expect(oneLeg.step(lm, liftFoot, t)).not.toBe('down');
          expect(feet.step(lm, ASPECT, t)).toBeNull();
          if (turn.stepTurn(r, t)) {
            turned = t;
            swayTurn = sway.phaseRange();
            sway.newPhase();
          }
          continue;
        }
        // The leaves in: the foot may come down; once level, both feet are watched again.
        if (settled === null) {
          if (oneLeg.stepSettle(lm, t)) {
            settled = t;
            feet.anchor(lm[IDX.L_ANKLE].x, lm[IDX.L_ANKLE].y, lm[IDX.R_ANKLE].x, lm[IDX.R_ANKLE].y);
          }
        } else {
          expect(feet.step(lm, ASPECT, t)).toBeNull();
        }
        if (front === null && turn.stepFront(r, t)) front = t;
      }
      expect(up).not.toBeNull();
      expect(up!).toBeLessThan(p.start);
      expect(oneLeg.peak).toBeGreaterThan(ONE_LEG.UP_LEG + 0.03);
      expect(plucked).not.toBeNull();
      expect(plucked!).toBeGreaterThan(p.start);
      expect(plucked!).toBeLessThan(p.turnFrom);
      expect(peakR).toBeGreaterThanOrEqual(PLUCK.REACH_NEED);
      expect(swayReach).toBeLessThanOrEqual(SWAY.STEADY_HW);
      // The turn read (the leaves dropped) with the foot still up, steady on one leg; then both feet down and level.
      expect(turned).not.toBeNull();
      expect(turned!).toBeLessThan(p.lowerFrom);
      expect(swayTurn).toBeLessThanOrEqual(SWAY.STEADY_HW);
      expect(settled).not.toBeNull();
      expect(settled!).toBeGreaterThan(turned!);
      expect(settled!).toBeLessThanOrEqual(p.home + 400);
      expect(minQ).toBeLessThan(TURN.Q_TURNED - 0.04);
      expect(front).not.toBeNull();
      expect(front!).toBeLessThanOrEqual(p.home + 400);
    });
  }
});
