// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import { Model } from './rig';
import { seatToe, type Target } from './body';
import { Clear } from './clear';
import { solvePath, checkPath, smooth, lerp, fmtRows, poseRows, type Channels, type Rows } from './paths';
import { simAttempt } from './enginesim';
import { STAPU_FREE_PATHS, STAPU_SHIFT, stapuOneLeg, stapuStart } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);

it('cross miss shapes through the real slip detector', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const sa = m.start.ankleR;
  const C1 = Array.from({ length: 13 }, (_, i) => {
    const b = stapuOneLeg('R', 'cross', i / 12);
    m.s.setPose(b.joints, b.drop, b.shift);
    const A = m.s.b.at('ankleL'); const H = m.s.b.at('hipL'); const K = m.s.b.at('kneeL');
    const u = A.clone().sub(H).normalize(); const kp = K.clone().sub(H); const pd = kp.sub(u.clone().multiplyScalar(kp.dot(u))).normalize();
    return { a: A.clone().sub(sa), kd: pd, drop: STAPU_FREE_PATHS.cross.drops[i], flex: STAPU_FREE_PATHS.cross.rows[i][6] };
  });
  const tm = (u: number) => {
    const x = Math.max(0, Math.min(1, u)) * 12; const i = Math.min(11, Math.floor(x)); const t = x - i;
    return { a: C1[i].a.clone().lerp(C1[i + 1].a, t), kd: C1[i].kd.clone().lerp(C1[i + 1].kd, t).normalize(), drop: lerp(C1[i].drop, C1[i + 1].drop, t), flex: lerp(C1[i].flex, C1[i + 1].flex, t) };
  };
  const ce = C1[12];
  const crossTouch = (above = 0): Target => {
    const z = sa.z + ce.a.z - 0.02;
    const kd = ce.kd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (-8 * Math.PI) / 180);
    let t: Target = { st: 'R', drop: 0.0635, shift: 0.049, ankle: new THREE.Vector3(m.xForG(-0.52, z, 'R'), 0.18, z), flex: ce.flex, kneeDir: kd, standYaw: 3 };
    t = seatToe(m, t, 0.0025);
    if (above) t = { ...t, ankle: t.ankle.clone().setY(t.ankle.y + above) };
    return t;
  };
  const yawBlend = (to: number) => (u: number) => lerp(6.31, to, smooth(u / 0.5));
  const crossMiss = (u0: number, H: number, lateLift: number): Channels => {
    const T = crossTouch(0.03);
    const endNew = T.ankle.clone().sub(sa);
    const dEnd = endNew.clone().sub(ce.a);
    const w = (u: number) => smooth((u - 0.3) / 0.7);
    const bump = (u: number) => 0.035 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.22) / 0.5))) ** 2;
    return {
      ankle: (u) => {
        const a = tm(u).a.clone().addScaledVector(dEnd, w(u)).add(new THREE.Vector3(0, 0, bump(u)));
        const hold = endNew.y + H * (1 - smooth((u - u0) / (1 - u0)));
        // The toes come in from higher, and a little further back, so the last stretch is a quick dip.
        const back = lateLift * (1 - smooth((u - u0) / (1 - u0))) * smooth((u - 0.5) / 0.3);
        return a.setY(lerp(a.y, Math.max(a.y, hold), smooth((u - 0.5) / 0.3))).add(new THREE.Vector3(0, 0, -back));
      },
      kneeDir: (u) => tm(u).kd.clone().lerp(T.kneeDir, w(u)).normalize(),
      flex: (u) => tm(u).flex + (T.flex - ce.flex) * w(u),
      drop: (u) => tm(u).drop + (T.drop - ce.drop) * smooth(u / 0.45),
      shift: (u) => STAPU_SHIFT + (T.shift - STAPU_SHIFT) * smooth(u / 0.6),
      standYaw: yawBlend(3),
    };
  };
  const startPose = (): void => { const s = stapuStart(); m.s.setPose(s.joints, s.drop, s.shift); };
  const results: Record<string, Rows> = {};
  for (const [u0, H, back, reach] of [[0.9, 0.045, 0, 800], [0.94, 0.07, 0, 800], [0.95, 0.09, 0, 800], [0.95, 0.09, 0.05, 800], [0.96, 0.1, 0.06, 800], [0.95, 0.09, 0.05, 720]] as const) {
    const rows = solvePath(m, crossMiss(u0, H, back), 25);
    const R = reach;
    const pose = (t: number): void => {
      let p = 0;
      if (t >= 1000 && t < 1000 + R) p = smooth((t - 1000) / R);
      else if (t >= 1000 + R && t < 1000 + 2 * R) p = smooth(1 - (t - 1000 - R) / R);
      const b = poseRows(rows, p); m.s.setPose(b.joints, b.drop, b.shift);
    };
    const sim = simAttempt(m, startPose, pose, 1000 + 2 * R + 1200, 'cross', 0.7);
    const rep = checkPath(m, c, rows, { edgeG: 0.56, box: 'cross', samples: 72, meshEvery: 2 });
    const key = `u0 ${u0} H ${H} back ${back} reach ${R}`;
    console.log(`${key}: engine ${sim.outcome} slips ${sim.slips.join(',') || 'none'} low ${sim.lowMs} ms | rig ${rep.ok ? 'OK' : 'FAIL'} com ${f(rep.worst.com * 100, 1)} legLow ${f(rep.worst.legLow * 100, 1)} legUp ${f(rep.worst.legUp * 100, 1)} body ${f(rep.worst.body * 100, 1)}; end toe ${f(rep.end.toeLow * 100, 2)} g ${f(rep.end.g)}`);
    for (const l of rep.lines.slice(0, 4)) console.log(l);
    results[key] = rows;
  }
  fs.writeFileSync('src/__solve__/out-crossmiss.json', JSON.stringify(results));
}, 3600000);
