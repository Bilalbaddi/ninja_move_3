// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model } from './rig';
import { build, apply, seatToe, measure, type Target } from './body';
import { Clear } from './clear';
import { Parity } from './parity';
import { STAPU_FREE_PATHS, stapuOneLeg } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);
const G = Number(process.env.CROSS_G ?? '0.52');

it('cross touch: the free thigh in front, with the least overlap', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const par = new Parity(m);
  const sa = m.start.ankleR;
  // Level 1's cross end, for reference.
  const b1 = stapuOneLeg('R', 'cross', 1);
  m.s.setPose(b1.joints, b1.drop, b1.shift);
  const ref = par.inside(); console.log(`L1 cross touch: inside ${ref.n} median ${f(ref.median * 100, 1)} max ${f(ref.max * 100, 1)} cm; front ${f(par.front() * 100, 1)} cm`);
  const A = m.s.b.at('ankleL'); const H = m.s.b.at('hipL'); const K = m.s.b.at('kneeL');
  const u = A.clone().sub(H).normalize(); const kp = K.clone().sub(H); const kd0 = kp.sub(u.clone().multiplyScalar(kp.dot(u))).normalize();
  const flex = STAPU_FREE_PATHS.cross.rows[12][6];
  const L1az = A.z - sa.z;
  const res: { key: number; line: string }[] = [];
  for (const dz of [-0.02, 0.02, 0.06, 0.1]) for (const ky of [-8, 0, 10]) for (const kp2 of [0, 15]) for (const shift of [0.049, 0.045]) for (let drop = 0.05; drop <= 0.09; drop += 0.0025) {
    const z = sa.z + L1az + dz;
    const kd = kd0.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (ky * Math.PI) / 180);
    kd.y += Math.tan((kp2 * Math.PI) / 180); kd.normalize();
    let t: Target = { st: 'R', drop, shift, ankle: new THREE.Vector3(m.xForG(-G, z, 'R'), 0.18, z), flex, kneeDir: kd, standYaw: 3 };
    t = seatToe(m, t, 0.0025);
    const bb = build(m, t);
    if (bb.freeReach > 0.998) continue;
    apply(m, bb);
    const mm = measure(m, 'R');
    if (Math.abs(mm.g + G) > 0.004 || Math.abs(mm.toeLow - 0.0025) > 0.001) continue;
    if (mm.com.side > 0.036 || mm.com.along < 0.05 || mm.com.along > 0.95 || mm.standKnee < 112 || Math.abs(mm.kneeSide) > 0.018 || mm.hipTowLL > 0.06) continue;
    const fr = par.front();
    if (fr < 0.01) continue;
    const cl = c.measure('R', 2);
    if (cl.legLow < 0.03 || cl.body < 0.03) continue;
    const ins = par.inside(2);
    const key = ins.n * 0.1 + ins.median * 100 + drop * 20;
    res.push({ key, line: `dz ${dz} ky ${ky} kp ${kp2} shift ${shift} drop ${f(drop, 4)} → front ${f(fr * 100, 1)} cm inside ${ins.n} (median ${f(ins.median * 100, 1)}, max ${f(ins.max * 100, 1)} cm) sk ${f(mm.standKnee, 1)} fk ${f(mm.freeKnee, 1)} com ${f(mm.com.side * 100, 1)} legLow ${f(cl.legLow * 100, 1)} legUp ${f(cl.legUp * 100, 1)} tip z ${f(mm.tipZ - sa.z)} ahead` });
  }
  res.sort((a, b) => a.key - b.key);
  console.log(`${res.length} touches pass with the free thigh in front by 1 cm+`);
  for (const r of res.slice(0, 10)) console.log('  ', r.line);
}, 3600000);
