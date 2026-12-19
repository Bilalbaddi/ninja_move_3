// @vitest-environment node
// Throwaway: solve Hampi L1's sideways step (first half: standing L at rock A
// to the centre of the wide stance; the second half is its mirror, reversed).
import { it } from 'vitest';
import * as fs from 'node:fs';
import * as THREE from 'three';
import { Model, legIK, legPose, DEG, type Pose } from '../rig';
import {
  stapuOneLeg, stapuHandsOnHips, STAPU_ANKLE_FLAT, STAPU_ANKLE_TWIST,
} from '../../components/games/shared/instruction-scene/clips/stapu-shared';
import type { JointId } from '../../components/games/shared/instruction-scene/rig-map';

const f = (v: number, d = 3): string => v.toFixed(d);
const H = 1.7;
const START_X = 0.438436 / 2 - 0.08528;
const smooth = (x: number): number => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
const yawDir = (deg: number): THREE.Vector3 => new THREE.Vector3(Math.sin(deg / DEG), 0, Math.cos(deg / DEG));

const P = {
  N: Number(process.env.HN ?? 26),        // rows over the half
  uTd: Number(process.env.HTD ?? 0.55),  // toe contact
  uFlat: Number(process.env.HFLAT ?? 0.86), // heel down
  phiC: Number(process.env.HPHI ?? 22),   // heel-up at contact, deg
  dTd: Number(process.env.HDTD ?? 0.032), // pelvis drop at contact, m
  dMid: Number(process.env.HDMID ?? 0.024), // pelvis drop at the centre, m
  arc: Number(process.env.HARC ?? 0.02),  // extra ankle rise mid-swing, m
  gExp: Number(process.env.HGEXP ?? 2),   // pelvis travel shape u^gExp
};

it('step', async () => {
  const m = new Model(); await m.init();
  const b = m.s.b;
  const r = m.s.rest;
  const at = (j: string): THREE.Vector3 => b.at(j as JointId);

  // The hold on A: Stapu's lift stance, carried START_X to her left.
  const st = stapuOneLeg('L', 'lift', 1);
  const shift0 = st.shift + START_X / H;
  m.s.setPose(st.joints, st.drop, shift0);
  const E = at('ankleR');           // the lifted foot's ankle
  const KE = at('kneeR');
  const HE = at('hipR');
  const AL = at('ankleL');          // the standing ankle on A
  const px0 = shift0 * H;           // pelvis centre x
  const d0 = st.drop * H;           // pelvis drop, m
  const freeFlex0 = -7.229;
  const uE = E.clone().sub(HE).normalize(); const kE = KE.clone().sub(HE);
  const kneeDirE = kE.sub(uE.clone().multiplyScalar(kE.dot(uE))).normalize();

  // The planted right foot on B: the start ankle, mirrored spot.
  const AB = m.start.ankleR.clone(); AB.x = -0.438436 / 2;
  // Its ball (toe joint) when flat there.
  const flatPose: Pose = { ...st.joints };
  const offFor = (px: number, drop: number): THREE.Vector3 => new THREE.Vector3(px, -drop, 0);
  // Toe0 - ankle at a given absolute flex, from a pose that puts the right foot anywhere.
  const toeVec = (flex: number): THREE.Vector3 => {
    const pose: Pose = { ...flatPose, ankleR: { flex, twist: STAPU_ANKLE_TWIST } };
    m.s.setPose(pose, st.drop, shift0);
    return m.bone('Bip01_R_Toe0').sub(at('ankleR'));
  };
  const ball = AB.clone().add(toeVec(STAPU_ANKLE_FLAT));
  const ankleOnBall = (phi: number): THREE.Vector3 => ball.clone().sub(toeVec(STAPU_ANKLE_FLAT - phi));
  const C = ankleOnBall(P.phiC);
  console.log('E', E.toArray().map((x) => f(x, 4)), 'C', C.toArray().map((x) => f(x, 4)), 'AB', AB.toArray().map((x) => f(x, 4)), 'AL', AL.toArray().map((x) => f(x, 4)));

  const rows: number[][] = [];
  const report: string[] = [];
  const worst = { standKnee: 999, freeReach: 0, standReach: 0, toeMin: 9, slide: 0 };
  for (let i = 0; i <= P.N; i += 1) {
    const u = i / P.N;
    // Pelvis.
    const g = Math.pow(u, P.gExp);
    const px = px0 * (1 - g);
    const dropTd = P.dTd;
    let drop: number;
    if (u <= P.uTd) drop = d0 + (dropTd - d0) * smooth(u / P.uTd);
    else drop = dropTd + (P.dMid - dropTd) * smooth((u - P.uTd) / (1 - P.uTd));
    const off = offFor(px, drop);
    // Free (right) ankle.
    let A: THREE.Vector3; let flex: number; let kdir: THREE.Vector3;
    if (u <= P.uTd) {
      const v = u / P.uTd;
      const sx = smooth(v);
      A = new THREE.Vector3(
        E.x + (C.x - E.x) * sx,
        E.y + (C.y - E.y) * smooth(Math.max(0, (v - 0.35) / 0.65)) + P.arc * Math.sin(Math.PI * Math.min(1, v / 0.8)) * (1 - smooth((v - 0.6) / 0.4)),
        E.z + (C.z - E.z) * smooth(v),
      );
      flex = freeFlex0 + (STAPU_ANKLE_FLAT - P.phiC - freeFlex0) * smooth(v);
      kdir = kneeDirE.clone().lerp(yawDir(-6.31), smooth(v)).normalize();
    } else {
      const v = Math.min(1, (u - P.uTd) / (P.uFlat - P.uTd));
      const phi = P.phiC * (1 - smooth(v));
      A = ankleOnBall(phi);
      flex = STAPU_ANKLE_FLAT - phi;
      kdir = yawDir(-6.31);
    }
    const HL = r.H.L.clone().add(off); const HR = r.H.R.clone().add(off);
    const sL = legIK(r, 'L', HL, AL, yawDir(6.31));
    let sR = legIK(r, 'R', HR, A, kdir);
    let pose: Pose = { ...legPose('L', sL.row), ...legPose('R', sR.row, flex), ...stapuHandsOnHips() };
    m.s.setPose(pose, drop / H, px / H);
    // Seat the foot: on the rock from contact on, never below it before.
    for (let it = 0; it < 3; it += 1) {
      const low = Math.min(m.toeLow('R'), m.soleLow('R'));
      const want = u >= P.uTd ? 0.001 : Math.max(0.001, low);
      if (Math.abs(low - want) < 1e-5) break;
      A = A.clone(); A.y += want - low;
      sR = legIK(r, 'R', HR, A, kdir);
      pose = { ...legPose('L', sL.row), ...legPose('R', sR.row, flex), ...stapuHandsOnHips() };
      m.s.setPose(pose, drop / H, px / H);
    }
    const ang = (s: 'L' | 'R'): number => {
      const h = at(`hip${s}`); const k = at(`knee${s}`); const a = at(`ankle${s}`);
      return Math.acos(THREE.MathUtils.clamp(h.clone().sub(k).normalize().dot(a.clone().sub(k).normalize()), -1, 1)) * DEG;
    };
    const bNow = m.bone('Bip01_R_Toe0');
    const slide = u >= P.uTd ? Math.hypot(bNow.x - ball.x, bNow.z - ball.z) : 0;
    worst.slide = Math.max((worst as { slide?: number }).slide ?? 0, slide);
    const toeR = m.toeLow('R'); const soleR = m.soleLow('R'); const soleL = m.soleLow('L');
    const plantL = at('ankleL').distanceTo(AL);
    const ankR = at('ankleR').distanceTo(A);
    const com = m.com();
    const sk = ang('L'); const fk = ang('R');
    if (u < P.uTd - 0.02) worst.toeMin = Math.min(worst.toeMin, Math.min(toeR, soleR));
    worst.standKnee = Math.min(worst.standKnee, sk);
    worst.freeReach = Math.max(worst.freeReach, sR.reach);
    worst.standReach = Math.max(worst.standReach, sL.reach);
    report.push(`u ${f(u, 2)} px ${f(px)} drop ${f(drop * 100, 1)}cm  standK ${f(sk, 1)} freeK ${f(fk, 1)} reachL ${f(sL.reach, 4)} reachR ${f(sR.reach, 4)} toeR ${f(toeR * 100, 1)} soleR ${f(soleR * 100, 1)} soleL ${f(soleL * 1000, 1)}mm plantL ${f(plantL * 1000, 2)} ankR ${f(ankR * 1000, 2)} comX ${f(com.x)} (stand ${f(AL.x)})`);
    rows.push([drop / H, px / H, ...sL.row, STAPU_ANKLE_FLAT, ...sR.row, flex].map((x) => Number(x.toFixed(6))));
  }
  console.log(report.join('\n'));
  console.log('worst', JSON.stringify(worst));
  fs.writeFileSync('src/__solve__/hampi/out-step.json', JSON.stringify({ P, rows }, null, 0));
}, 600000);
