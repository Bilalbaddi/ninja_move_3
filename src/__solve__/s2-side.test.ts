// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model } from './rig';
import { build, apply, seatToe, measure, yawDir, STAPU_ANKLE_FLAT, type Target } from './body';
import { STAPU_FREE_PATHS, STAPU_STANDING_DIP, STAPU_SHIFT, stapuCurve, stapuOneLeg } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);

it('side reach', async () => {
  const m = new Model(); await m.init();
  console.log('LL', f(m.LL, 4), 'LL2', f(m.LL2, 4), 'start ankleR', m.start.ankleR.toArray().map((v) => f(v, 4)).join(','), 'tipR', m.tip.R.toArray().map((v) => f(v, 4)).join(','));
  // L1 side touch as a reference.
  const b1 = stapuOneLeg('R', 'side', 1);
  m.s.setPose(b1.joints, b1.drop, b1.shift);
  const L1 = measure(m, 'R');
  console.log('L1 side touch', JSON.stringify(L1, (k, v) => (typeof v === 'number' ? Number(v.toFixed(4)) : v)));
  const ank1 = m.s.b.at('ankleL');
  console.log('L1 side ankle', ank1.toArray().map((v) => f(v, 4)).join(','), 'ahead of stand ankle', f(ank1.z - m.start.ankleR.z, 3));
  // Reproduce through build().
  const t1: Target = { st: 'R', drop: STAPU_FREE_PATHS.side.drops[12], shift: STAPU_SHIFT, ankle: ank1.clone(), flex: STAPU_FREE_PATHS.side.rows[12][6], kneeDir: yawDir(0.18) };
  apply(m, build(m, t1));
  console.log('rebuilt', JSON.stringify(measure(m, 'R'), (k, v) => (typeof v === 'number' ? Number(v.toFixed(4)) : v)));

  for (const gT of [0.5, 0.6, 0.7, 0.72, 0.74, 0.76]) {
    const ok: { drop: number; line: string; com: number }[] = [];
    for (let drop = 0.008; drop <= 0.14; drop += 0.003) for (const shift of [0.05, 0.055, 0.06, 0.065, 0.07, 0.08]) for (const th of [25, 35, 45]) for (const ahead of [0.06, 0.087, 0.11]) for (const ky of [0, 10]) for (const sy of [3]) {
      const z = m.start.ankleR.z + ahead;
      let t: Target = { st: 'R', drop, shift, ankle: new THREE.Vector3(m.xForG(gT, z, 'R'), 0.08, z), flex: STAPU_ANKLE_FLAT - th, kneeDir: yawDir(ky), standYaw: sy };
      t = seatToe(m, t, 0.0025);
      const bb = build(m, t);
      apply(m, bb);
      const mm = measure(m, 'R');
      if (bb.freeReach > 0.999 || Math.abs(mm.g - gT) > 0.01 || Math.abs(mm.toeLow - 0.0025) > 0.002) continue;
      if (mm.com.side > 0.033 || mm.com.along < 0.1 || mm.com.along > 0.9) continue;
      if (mm.standKnee < 110 || Math.abs(mm.kneeSide) > 0.018 || mm.hipTowLL > 0.08) continue;
      ok.push({ drop, com: mm.com.side, line: `drop ${f(drop, 4)} (${f(drop * 170, 1)}cm) shift ${shift} th ${th} ahead ${ahead} ky ${ky} → sk ${f(mm.standKnee, 1)} fk ${f(mm.freeKnee, 1)} com ${f(mm.com.side * 100, 1)}@${f(mm.com.along, 2)} kneeSide ${f(mm.kneeSide * 100, 1)} hipTow ${f(mm.hipTowLL)} tip (${f(mm.tipX)}, ${f(mm.tipZ)}) reach ${f(bb.freeReach, 4)}` });
    }
    ok.sort((p, q) => p.drop - q.drop || p.com - q.com);
    console.log(`g ${gT}: ${ok.length} ok`);
    for (const o of ok.slice(0, 4)) console.log('   ', o.line);
  }
}, 1800000);
