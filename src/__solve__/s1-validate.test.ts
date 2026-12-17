// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Solver, legIK, legPose, stapuHandsOnHips, DEG, setRestMode } from './rig';
import {
  STAPU_START_LEG, STAPU_STANDING_DIP, STAPU_FREE_PATHS, STAPU_START_DROP, STAPU_SHIFT, STAPU_FLOOR_CLEAR, stapuCurve,
} from '../components/games/shared/instruction-scene/clips/stapu-shared';

it('reproduces L1 legs', async () => {
  const s = new Solver(); await s.init();
  const r = s.rest;
  console.log('rest H', r.H.L.toArray().map((v) => v.toFixed(4)), 'A', r.A.L.toArray().map((v) => v.toFixed(4)), 'Lt', r.Lt.L.toFixed(4), 'Ls', r.Ls.L.toFixed(4));
  // Start pose: pose L1, read ankle + foot fwd, re-solve.
  const check = (label: string, joints: Record<string, unknown>, drop: number, shift: number, side: 'L' | 'R', expect: readonly number[]) => {
    s.setPose(joints as never, drop, shift);
    const H = s.b.at(`hip${side}`); const A = s.b.at(`ankle${side}`); const K = s.b.at(`knee${side}`);
    const toe = s.b.root.getObjectByName(`Bip01_${side}_Toe0`)!.getWorldPosition(new THREE.Vector3());
    const fwd = toe.clone().sub(A).setY(0).normalize();
    // Knee direction actually used: p of posed knee.
    const u = A.clone().sub(H).normalize();
    const kp = K.clone().sub(H); const p = kp.sub(u.clone().multiplyScalar(kp.dot(u))).normalize();
    const res = legIK(r, side, H, A, fwd);
    const res2 = legIK(r, side, H, A, p);
    console.log(label, 'L1', expect.map((v) => v.toFixed(3)).join(' '));
    console.log(label, 'fwd', res.row.map((v) => v.toFixed(3)).join(' '), ' | knee-dir', res2.row.map((v) => v.toFixed(3)).join(' '),
      ' knee p yaw', (Math.atan2(p.x, p.z) * DEG).toFixed(2), 'foot yaw', (Math.atan2(fwd.x, fwd.z) * DEG).toFixed(2));
  };
  for (const mode of ['plane', 'uz', 'x']) { setRestMode(mode); console.log('== mode', mode);
  const start = { ...legPose('L', STAPU_START_LEG), ...legPose('R', STAPU_START_LEG), ...stapuHandsOnHips() };
  check('start L', start, STAPU_START_DROP - STAPU_FLOOR_CLEAR, 0, 'L', STAPU_START_LEG);
  check('start R', start, STAPU_START_DROP - STAPU_FLOOR_CLEAR, 0, 'R', STAPU_START_LEG);
  const d = STAPU_STANDING_DIP;
  for (const k of [0, 6, 12]) {
    const drop = d.lo + (d.hi - d.lo) * (k / 12);
    const row = d.rows[k];
    check(`dip ${k}`, { ...legPose('R', row), ...stapuHandsOnHips() }, drop - STAPU_FLOOR_CLEAR, -STAPU_SHIFT, 'R', row);
  }
  const side = STAPU_FREE_PATHS.side;
  const last = side.rows[12];
  const drop = side.drops[12];
  const st = stapuCurve(d.rows, (drop - d.lo) / (d.hi - d.lo));
  check('side end free', { ...legPose('R', st), ...legPose('L', last.slice(0, 6), last[6]), ...stapuHandsOnHips() }, drop - STAPU_FLOOR_CLEAR, -STAPU_SHIFT, 'L', last);
  const cl = STAPU_FREE_PATHS.cross.rows[12]; const cd = STAPU_FREE_PATHS.cross.drops[12];
  const cst = stapuCurve(d.rows, (cd - d.lo) / (d.hi - d.lo));
  check('cross end free', { ...legPose('R', cst), ...legPose('L', cl.slice(0, 6), cl[6]), ...stapuHandsOnHips() }, cd - STAPU_FLOOR_CLEAR, -STAPU_SHIFT, 'L', cl);
  }
}, 120000);
