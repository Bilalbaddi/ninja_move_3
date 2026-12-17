// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model, DEG } from './rig';
import { measure } from './body';
import { Clear } from './clear';
import { stapuOneLeg } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);

it('L1 cross path anatomy', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const sa = m.start.ankleR;
  for (const path of ['side', 'cross'] as const) for (let i = 0; i <= 12; i += 1) {
    const p = i / 12;
    const bd = stapuOneLeg('R', path, p);
    m.s.setPose(bd.joints, bd.drop, bd.shift);
    const mm = measure(m, 'R');
    const cl = c.measure('R', 3);
    const A = m.s.b.at('ankleL'); const H = m.s.b.at('hipL'); const K = m.s.b.at('kneeL');
    const u = A.clone().sub(H).normalize(); const kp = K.clone().sub(H); const pd = kp.sub(u.clone().multiplyScalar(kp.dot(u))).normalize();
    const comS = m.com().x - m.start.ankleR.x;
    console.log(`${path} p ${f(p, 3)} comX-ankle ${f(comS * 100, 1)} drop ${f(bd.drop * 170, 1)}cm ankle rel (${f(A.x - sa.x)}, ${f(A.y)}, ${f(A.z - sa.z)}) g ${f(mm.g)} kneeDir yaw ${f(Math.atan2(pd.x, pd.z) * DEG, 1)} pitch ${f(Math.asin(pd.y) * DEG, 1)} sk ${f(mm.standKnee, 1)} fk ${f(mm.freeKnee, 1)} sole ${f(mm.soleLow * 100, 1)} toe ${f(mm.toeLow * 100, 1)} com ${f(mm.com.side * 100, 1)}@${f(mm.com.along, 2)} legLow ${f(cl.legLow * 100, 1)} (${cl.where}) legUp ${f(cl.legUp * 100, 1)} body ${f(cl.body * 100, 1)}`);
  }
}, 1800000);
