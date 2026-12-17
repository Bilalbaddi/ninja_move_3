// Throwaway: one attempt through the real tap machine and slip detector, from the rig, as the L2 test feeds it.
import * as THREE from 'three';
import type { Model } from './rig';
import { phoneView } from '../components/games/shared/instruction-scene/clips/stapu-shared';
import { StapuTapMachine, fixedDistancePolicy } from '../lib/stapu/stapu-taps';
import { HOP_LIFT_LL, StapuSlipDetector } from '../lib/stapu/stapu-slips';
import {
  IDX, LandmarkSmoother, SIDE_IDX, TAP_FLOOR_TOL, bodySizes, dist, footAtFloor, heightAboveLL, hipMidX, leftDirOf, ownSideOf, signedGap, type Lm,
} from '../lib/stapu/stapu-geometry';
import type { Pose } from './rig';

const ASPECT = 9 / 16;
const FY = 0.5 / Math.tan((30 * Math.PI) / 180);

export function makeFrames(m: Model) {
  const b = m.s.b;
  const bone = (n: string): THREE.Vector3 => b.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
  const lmOf = (p: THREE.Vector3): Lm => { const q = phoneView(p); return { x: (0.5 * ASPECT + FY * q.x) / ASPECT, y: 0.5 + FY * q.y, z: 0, visibility: 1 }; };
  return (): Lm[] => {
    const f: Lm[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 1 }));
    f[IDX.NOSE] = lmOf(bone('Bip01_MNose'));
    for (const s of ['L', 'R'] as const) {
      const side = SIDE_IDX[s === 'L' ? 'left' : 'right'];
      f[side.shoulder] = lmOf(bone(`Bip01_${s}_UpperArm`));
      f[side.wrist] = lmOf(bone(`Bip01_${s}_Hand`));
      f[side.hip] = lmOf(bone(`Bip01_${s}_Thigh`));
      f[side.knee] = lmOf(bone(`Bip01_${s}_Calf`));
      f[side.ankle] = lmOf(bone(`Bip01_${s}_Foot`));
      f[side.toe] = lmOf(m.tipOf(s));
    }
    return f;
  };
}

/** Run one attempt: `poseAt(t)` poses the body for t in [0, total]. Returns the outcome and slips. */
export function simAttempt(m: Model, startPose: () => void, poseAt: (t: number) => void, total: number, box: 'side' | 'cross', distance: number): { outcome: string; slips: string[]; lowMs: number } {
  const frame = makeFrames(m);
  startPose();
  const c0 = frame();
  const sz = bodySizes(c0, ASPECT);
  const cal = {
    LL: sz.LL, SW: sz.SW, ankleFloorY: (c0[IDX.L_ANKLE].y + c0[IDX.R_ANKLE].y) / 2, toeFloorY: (c0[IDX.L_TOE].y + c0[IDX.R_TOE].y) / 2,
    leftDir: leftDirOf(c0), wristBaseL: dist(c0[IDX.L_WRIST], c0[IDX.L_HIP], ASPECT) / sz.SW, wristBaseR: dist(c0[IDX.R_WRIST], c0[IDX.R_HIP], ASPECT) / sz.SW,
  };
  const machine = new StapuTapMachine(fixedDistancePolicy(distance), { boxHalf: 0.14 });
  machine.startLeg('right', [box], -10000);
  const slips = new StapuSlipDetector();
  const sm = new LandmarkSmoother();
  let plantX: number | null = null;
  let last = 0;
  const out = { outcome: 'none', slips: [] as string[], lowMs: 0 };
  for (let t = 0; t <= total; t += 50) {
    poseAt(t);
    const lm = sm.smooth(frame(), t - last); last = t;
    const st = SIDE_IDX.right; const fr = SIDE_IDX.left;
    const standA = lm[st.ankle]; const freeA = lm[fr.ankle];
    plantX ??= standA.x;
    const own = ownSideOf('left', cal.leftDir);
    const g = signedGap(freeA.x, plantX, own, ASPECT, cal.LL);
    const floor = { ankleFloorY: cal.ankleFloorY, toeFloorY: cal.toeFloorY };
    const freeAtFloor = footAtFloor(lm[fr.toe], freeA, floor, cal.LL, TAP_FLOOR_TOL);
    const freeDown = footAtFloor(lm[fr.toe], freeA, floor, cal.LL);
    const standLiftLL = heightAboveLL(cal.ankleFloorY, standA.y, cal.LL);
    const freeHome = StapuTapMachine.isHome(g, freeAtFloor);
    const freeInBox = (machine.lit || machine.inAttempt) && StapuTapMachine.inTouchZone(box, machine.distance, g, freeDown, 0.14);
    if (machine.inAttempt && freeDown && !freeHome && !freeInBox) out.lowMs += 50;
    const ev = slips.step({
      t, inAttempt: machine.inAttempt, freeAtFloor: freeDown, freeHome, freeInBox, freeXLL: (freeA.x * ASPECT) / cal.LL, freeYLL: freeA.y / cal.LL, g,
      hipTowardFreeLL: ((hipMidX(lm) - standA.x) * ASPECT * own) / cal.LL, standLiftLL, standShiftLL: (Math.abs(standA.x - plantX) * ASPECT) / cal.LL,
      wristExcessL: dist(lm[SIDE_IDX.left.wrist], lm[SIDE_IDX.left.hip], ASPECT) / cal.SW - cal.wristBaseL,
      wristExcessR: dist(lm[SIDE_IDX.right.wrist], lm[SIDE_IDX.right.hip], ASPECT) / cal.SW - cal.wristBaseR, msSinceTouch: machine.msSinceTouch(t),
    });
    for (const e of ev) if (e.kind === 'slip') out.slips.push(`${e.slip}@${t}`);
    for (const e of machine.step({ t, g, freeAtFloor, standLifted: standLiftLL > HOP_LIFT_LL, attemptSlipped: slips.slipped })) {
      if (e.kind === 'reach') slips.beginAttempt();
      if (e.kind === 'outcome') out.outcome = e.outcome;
    }
  }
  return out;
}
export type { Pose };
