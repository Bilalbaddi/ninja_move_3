// @vitest-environment node
//
// Node, not jsdom — loads the real `adult-female.glb` through
// `GLTFLoader.parse`; see `nagada-duel-anatomy.test.ts`'s header for why.

/**
 * The "How it Works" pose check for Tea Garden of Darjeeling Level 1 (Lower
 * Slope) — DEV-ONLY verification (a test file: never bundled, never shipped),
 * built on `__tests__/body-harness.ts`.
 *
 * Samples the clip on the REAL rig and checks the brief's steps: standing with
 * the feet together and never moving, the hips over them; the near hand
 * reaching out to the glowing leaves at waist height, the fingertips on the
 * sprig just above the bushes' table and never through it; the head and
 * shoulders turning to look over the same shoulder; back to the front with the
 * arms by her sides; ten plucks alternating left and right as the game plays
 * them, a rest after the fifth. Nothing pops: the fingertips never jump.
 *
 * It then projects the demo's landmarks into the PHONE's view (upright, three
 * metres in front of her) and feeds them through the REAL, unmodified
 * calibration gate (`evaluateGate`) and the REAL readers the round runs
 * (`ReachReader`, `TurnReader`, `FeetWatch`, `SwayMeter`): every pluck shown
 * must be plucked, turned and faced front again in its own time, with no slip
 * and steady hips.
 *
 * Frame: harness world, which is her frame. She faces +Z, her left is +X, the
 * floor is y = 0.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';

import {
  TEA_GARDEN_DARJEELING_L1_CLIP as CLIP, TEA_L1_CHAPTERS, TEA_L1_MOMENTS, TEA_L1_PLAN, TEA_L1_PLUCKS, TEA_L1_REST_AFTER,
  teaBasketAt,
} from '../clips/tea-garden-darjeeling-l1';
import { DOKO, FOLLOW, PIVOT_Z } from '../props/tea-garden-darjeeling-l1-props';
import { TEA_LAYOUT } from '../tea-garden-layout';
import { buildActivityDeck } from '@/config/isotropy/instruction-deck';
import { getGameConfig } from '@/config/games';
import {
  FULL_FRAME, IDX, ankleMidX, handsReading, leftDirOf, standingSizes, type BodyFrame, type Lm,
} from '@/lib/tea-garden/tea-geometry';
import { evaluateGate } from '@/lib/tea-garden/tea-calibration';
import { FeetWatch, PLUCK, ReachReader, SWAY, SwayMeter, TURN, TurnReader } from '@/lib/tea-garden/tea-pluck';
import { RIG } from '@/lib/tea-garden/tea-rig';
import { LEVEL1_SCRIPT } from '@/lib/tea-garden/tea-round';
import { loadBody, type BodyHarness } from './body-harness';

const FRAME_MS = 33;
const ASPECT = 9 / 16;
/** The phone: upright, three metres in front of her (the brief), at about hip height. */
const PHONE = { z: 3.1, y: 0.95, focal: 1.25 };

let body: BodyHarness;
const W = (n: string): THREE.Vector3 => body.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());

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

beforeAll(async () => {
  body = await loadBody();
});

describe('Tea Garden of Darjeeling Level 1: the clip follows the game', () => {
  it('plays the game\'s plan: ten plucks alternating from the left, a rest after the fifth', () => {
    expect([...TEA_L1_PLAN]).toEqual([...LEVEL1_SCRIPT.plan]);
    expect(LEVEL1_SCRIPT.restAfter).toEqual([TEA_L1_REST_AFTER]);
    expect(LEVEL1_SCRIPT.stance).toBe('twoFeet');
    expect(TEA_L1_PLUCKS.map((p) => [p.n, p.side])).toEqual([[1, 'left'], [2, 'right'], [6, 'right'], [10, 'right']]);
    expect(teaBasketAt(CLIP.durationMs)).toBe(10);
    expect(teaBasketAt(TEA_L1_MOMENTS.rest.from + 10)).toBe(TEA_L1_REST_AFTER);
  });

  it('has one chapter per card, and every card holds long enough to play its chapter', () => {
    const deck = buildActivityDeck(CLIP.id);
    expect(deck).not.toBeNull();
    expect(deck!.length).toBe(TEA_L1_CHAPTERS.length);
    TEA_L1_CHAPTERS.forEach((ch, i) => {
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

describe('Tea Garden of Darjeeling Level 1: the body on the real rig', () => {
  it('keeps both feet together and still, and the hips over them, the whole clip', () => {
    body.poseTo(CLIP, 0);
    const a0 = { L: W('Bip01_L_Foot'), R: W('Bip01_R_Foot'), lt: W('Bip01_L_Toe0'), rt: W('Bip01_R_Toe0') };
    const hip0 = W('Bip01_L_Thigh').add(W('Bip01_R_Thigh')).multiplyScalar(0.5);
    expect(a0.L.distanceTo(a0.R)).toBeLessThan(0.12);
    let worstFoot = 0;
    let worstHip = 0;
    for (let t = 0; t <= CLIP.durationMs; t += 50) {
      body.poseTo(CLIP, t);
      worstFoot = Math.max(worstFoot, W('Bip01_L_Foot').distanceTo(a0.L), W('Bip01_R_Foot').distanceTo(a0.R),
        W('Bip01_L_Toe0').distanceTo(a0.lt), W('Bip01_R_Toe0').distanceTo(a0.rt));
      const hip = W('Bip01_L_Thigh').add(W('Bip01_R_Thigh')).multiplyScalar(0.5);
      worstHip = Math.max(worstHip, Math.abs(hip.x - hip0.x));
    }
    expect(worstFoot).toBeLessThan(0.002);
    expect(worstHip).toBeLessThan(0.005);
  });

  it('reaches the near hand out to the sprig at waist height, fingertips above the bushes\' table', () => {
    for (const p of TEA_L1_PLUCKS) {
      const s = p.side === 'left' ? 'L' : 'R';
      const k = p.side === 'left' ? 1 : -1;
      body.poseTo(CLIP, p.leaves);
      const wrist = W(`Bip01_${s}_Hand`);
      // The wrist about 0.93 of her arm from the mid-line, at waist height; the elbow soft.
      expect(wrist.x * k).toBeGreaterThan(0.42);
      expect(wrist.y).toBeGreaterThan(TEA_LAYOUT.hipY);
      expect(wrist.y).toBeLessThan(TEA_LAYOUT.shoulderY - 0.15);
      const sh = W(`Bip01_${s}_UpperArm`);
      const el = W(`Bip01_${s}_Forearm`);
      const ang = THREE.MathUtils.radToDeg(sh.clone().sub(el).angleTo(wrist.clone().sub(el)));
      expect(ang).toBeLessThan(172);
      expect(ang).toBeGreaterThan(110);
      // The fingertips at the sprig, beyond arm's length as the game draws the leaves.
      const pinch = W(`Bip01_${s}_Finger02`).add(W(`Bip01_${s}_Finger12`)).multiplyScalar(0.5);
      expect(pinch.x * k).toBeGreaterThan(RIG.LEAF_R * TEA_LAYOUT.arm - 0.02);
      expect(pinch.y).toBeGreaterThan(TEA_LAYOUT.row.top);
      expect(pinch.y).toBeLessThan(TEA_LAYOUT.row.top + 0.08);
    }
  });

  it('never puts a hand through the bushes, nor near her face, nor faster than a calm hand moves', () => {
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
          // Over the tables (|x| past the rows' inner edge, in front of the basket), above the tables.
          if (Math.abs(p.x) >= TEA_LAYOUT.row.inner && p.z > -0.6 && p.z < 0.9) expect(p.y).toBeGreaterThan(TEA_LAYOUT.row.top);
          expect(p.distanceTo(head)).toBeGreaterThan(0.13);
        }
      }
      if (prev) pts.forEach((p, i) => { worstSpeed = Math.max(worstSpeed, p.distanceTo(prev![i]) / 0.01); });
      prev = pts;
    }
    expect(worstSpeed).toBeLessThan(2.2);
  });

  it('hangs the hands clear of the bushes when they rest by her sides', () => {
    for (const t of [500, TEA_L1_MOMENTS.rest.from + 1000, CLIP.durationMs - 100]) {
      body.poseTo(CLIP, t);
      for (const s of ['L', 'R'] as const) {
        for (const n of [`Bip01_${s}_Hand`, ...TIPS(s)]) expect(Math.abs(W(n).x)).toBeLessThan(TEA_LAYOUT.row.inner - 0.04);
      }
    }
  });

  it('turns the head and shoulders to look over the same shoulder, the hand beside it over the basket', () => {
    for (const p of TEA_L1_PLUCKS) {
      const s = p.side === 'left' ? 'L' : 'R';
      const k = p.side === 'left' ? 1 : -1;
      body.poseTo(CLIP, p.top);
      const ls = W('Bip01_L_UpperArm');
      const rs = W('Bip01_R_UpperArm');
      // The shoulder on the leaves' side has gone back, the other forward.
      expect((s === 'L' ? ls : rs).z).toBeLessThan((s === 'L' ? rs : ls).z - 0.15);
      // The face toward that shoulder.
      const nose = W('Bip01_MNose');
      const head = W('Bip01_Head');
      expect((nose.x - head.x) * k).toBeGreaterThan(0.08);
      // The hand up beside the shoulder.
      const hand = W(`Bip01_${s}_Hand`);
      expect(hand.y).toBeGreaterThan((s === 'L' ? ls : rs).y + 0.08);
      // The toss reaches the basket's mouth: the pinch within its throw of the rim.
      const yaw = THREE.MathUtils.degToRad(38 * k * FOLLOW);
      const z = DOKO.rimZ - PIVOT_Z;
      const mouth = new THREE.Vector3(z * Math.sin(yaw), DOKO.rimY, PIVOT_Z + z * Math.cos(yaw));
      body.poseTo(CLIP, p.release);
      const pinch = W(`Bip01_${s}_Finger02`).add(W(`Bip01_${s}_Finger12`)).multiplyScalar(0.5);
      expect(pinch.y).toBeGreaterThan(DOKO.rimY);
      expect(Math.hypot(pinch.x - mouth.x, pinch.z - mouth.z)).toBeLessThan(DOKO.rRim + 0.2);
    }
  });

  it('hangs the basket on her back without going through her', () => {
    body.poseTo(CLIP, 0);
    const meshes: THREE.SkinnedMesh[] = [];
    body.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    const v = new THREE.Vector3();
    let worst = Infinity;
    const H = DOKO.rimY - DOKO.bottomY;
    for (const m of meshes) {
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        if (v.y < DOKO.bottomY || v.y > DOKO.rimY) continue;
        const u = (v.y - DOKO.bottomY) / H;
        const cz = DOKO.bottomZ + (DOKO.rimZ - DOKO.bottomZ) * u;
        const r = DOKO.rBottom + (DOKO.rRim - DOKO.rBottom) * Math.pow(u, 0.8);
        worst = Math.min(worst, Math.hypot(v.x, v.z - cz) - r);
      }
    }
    expect(worst).toBeGreaterThan(0.005);
  });
});

describe('Tea Garden of Darjeeling Level 1: the real engine reads every pluck', () => {
  let frame: BodyFrame;
  let sizes: ReturnType<typeof standingSizes>;
  let swOverTr = 1;

  beforeAll(() => {
    const lm = landmarks(TEA_L1_MOMENTS.intro.ringFrom + 300);
    const gate = evaluateGate(lm, ASPECT, FULL_FRAME);
    expect(gate.checks).toEqual([true, true, true, true, true, true]);
    sizes = standingSizes(lm, ASPECT);
    frame = { arm: sizes.arm, TRv: sizes.TRv, leftDir: leftDirOf(lm) };
    swOverTr = sizes.SW / sizes.TR;
  });

  it('passes the camera check standing, feet together, arms by her sides', () => {
    for (const t of [TEA_L1_MOMENTS.intro.ringFrom, TEA_L1_MOMENTS.intro.ringTo, TEA_L1_MOMENTS.intro.call1]) {
      expect(evaluateGate(landmarks(t), ASPECT, FULL_FRAME).checks.every(Boolean)).toBe(true);
    }
  });

  for (const which of [0, 1, 2, 3]) {
    it(`pluck ${TEA_L1_PLUCKS[which].n} (${TEA_L1_PLUCKS[which].side}): plucked, turned, faced front, feet still, hips steady`, () => {
      const p = TEA_L1_PLUCKS[which];
      const reach = new ReachReader();
      const turn = new TurnReader(swOverTr, sizes.SW, frame.leftDir);
      const feet = new FeetWatch(sizes.HW, sizes.leg);
      const sway = new SwayMeter(sizes.HW, frame.leftDir);
      const ready = landmarks(p.call);
      turn.rebase(standingSizes(ready, ASPECT).SW / standingSizes(ready, ASPECT).TR);
      feet.anchor(ready[IDX.L_ANKLE].x, ready[IDX.L_ANKLE].y, ready[IDX.R_ANKLE].x, ready[IDX.R_ANKLE].y);
      sway.setBase(ankleMidX(ready));
      let plucked: number | null = null;
      let turned: number | null = null;
      let front: number | null = null;
      let peakR = 0;
      let minQ = 1;
      for (let t = p.call; t <= p.home + 600; t += FRAME_MS) {
        const lm = landmarks(t);
        expect(feet.step(lm, ASPECT, t)).toBeNull();
        sway.step(lm, ASPECT, t);
        if (plucked === null) {
          if (reach.step(handsReading(lm, frame, ASPECT), p.side, t)) plucked = t;
          peakR = Math.max(peakR, reach.peak);
          continue;
        }
        const r = turn.read(lm, ASPECT);
        minQ = Math.min(minQ, r.q);
        if (turned === null) {
          if (turn.stepTurn(r, t)) turned = t;
          continue;
        }
        if (front === null && turn.stepFront(r, t)) front = t;
      }
      expect(plucked).not.toBeNull();
      expect(plucked!).toBeGreaterThan(p.start);
      expect(plucked!).toBeLessThan(p.liftFrom);
      expect(peakR).toBeGreaterThanOrEqual(PLUCK.REACH_NEED);
      expect(turned).not.toBeNull();
      expect(turned!).toBeLessThanOrEqual(p.backFrom);
      expect(minQ).toBeLessThan(TURN.Q_TURNED - 0.04);
      expect(front).not.toBeNull();
      expect(front!).toBeLessThanOrEqual(p.home + 400);
      expect(sway.range()).toBeLessThanOrEqual(SWAY.STEADY_HW);
    });
  }
});
