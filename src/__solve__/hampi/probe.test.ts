// @vitest-environment node
// Throwaway: measure Stapu's one-leg stance as Hampi's hold pose.
import { it } from 'vitest';
import * as THREE from 'three';
import { Model, legIK, DEG } from '../rig';
import { stapuOneLeg, STAPU_FREE_PATHS, STAPU_STANDING_DIP } from '../../components/games/shared/instruction-scene/clips/stapu-shared';
import type { JointId } from '../../components/games/shared/instruction-scene/rig-map';

const f = (v: number, d = 4): string => v.toFixed(d);
const v3 = (p: THREE.Vector3): string => p.toArray().map((x) => f(x)).join(',');

it('probe', async () => {
  const m = new Model(); await m.init();
  const b = m.s.b;
  const at = (j: string): THREE.Vector3 => b.at(j as JointId);
  console.log('rest H', v3(m.s.rest.H.L), v3(m.s.rest.H.R), 'Lt', f(m.s.rest.Lt.L), 'Ls', f(m.s.rest.Ls.L));
  console.log('start ankles', v3(m.start.ankleL), v3(m.start.ankleR), 'hips', v3(m.start.hipL), v3(m.start.hipR), 'LL', f(m.LL), 'LL2', f(m.LL2));
  const st = stapuOneLeg('L', 'lift', 1);
  m.s.setPose(st.joints, st.drop, st.shift);
  console.log('stance drop', st.drop, 'shift', st.shift);
  for (const j of ['hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR']) console.log(j, v3(at(j)));
  console.log('soleLow R', f(m.soleLow('R')), 'toeLow R', f(m.toeLow('R')), 'soleLow L', f(m.soleLow('L')));
  // Re-solve the stance with legIK and compare rows.
  const off = new THREE.Vector3(st.shift * 1.7, -st.drop * 1.7, 0);
  const r = m.s.rest;
  const kL = at('kneeL'); const kR = at('kneeR');
  const HL = r.H.L.clone().add(off); const HR = r.H.R.clone().add(off);
  const dirOf = (H: THREE.Vector3, K: THREE.Vector3, A: THREE.Vector3): THREE.Vector3 => {
    const u = A.clone().sub(H).normalize(); const k = K.clone().sub(H); return k.sub(u.multiplyScalar(k.dot(u))).normalize();
  };
  const sL = legIK(r, 'L', HL, at('ankleL'), dirOf(HL, kL, at('ankleL')));
  const sR = legIK(r, 'R', HR, at('ankleR'), dirOf(HR, kR, at('ankleR')));
  const lift = STAPU_FREE_PATHS.lift.rows[STAPU_FREE_PATHS.lift.rows.length - 1];
  console.log('IK stand', sL.row.map((x) => f(x, 3)).join(','), 'reach', f(sL.reach));
  console.log('IK free ', sR.row.map((x) => f(x, 3)).join(','), 'stapu free', lift.map((x) => f(x, 3)).join(','));
  console.log('dip lo/hi', STAPU_STANDING_DIP.lo, STAPU_STANDING_DIP.hi);
  console.log('knee dir L', v3(dirOf(HL, kL, at('ankleL'))), 'R', v3(dirOf(HR, kR, at('ankleR'))), DEG);
  console.log('com', v3(m.com()), 'comOff L', JSON.stringify(m.comOff(m.com(), 'L')));
}, 600000);
