// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import { Model } from './rig';
import { seatToe, type Target } from './body';
import { Clear } from './clear';
import { Parity } from './parity';
import { solvePath, checkPath, smooth, lerp, poseRows, type Channels, type Rows } from './paths';
import { simAttempt } from './enginesim';
import { STAPU_FREE_PATHS, STAPU_SHIFT, stapuOneLeg, stapuStart } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);

it('cross paths v2: the free leg in front all the way', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const par = new Parity(m);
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
  const DZ = Number(process.env.DZ ?? '0.1');
  const DROP = Number(process.env.DROP ?? '0.0825');
  const KP = Number(process.env.KP ?? '15');
  const BUMP = Number(process.env.BUMP ?? '0.035');
  const touch = (above = 0): Target => {
    const z = sa.z + ce.a.z + DZ;
    const kd = ce.kd.clone(); kd.y += Math.tan((KP * Math.PI) / 180); kd.normalize();
    let t: Target = { st: 'R', drop: DROP, shift: 0.049, ankle: new THREE.Vector3(m.xForG(-0.52, z, 'R'), 0.18, z), flex: ce.flex, kneeDir: kd, standYaw: 3 };
    t = seatToe(m, t, 0.0025);
    if (above) t = { ...t, ankle: t.ankle.clone().setY(t.ankle.y + above) };
    return t;
  };
  const ch = (T: Target, miss: boolean): Channels => {
    const endNew = T.ankle.clone().sub(sa);
    const dEnd = endNew.clone().sub(ce.a);
    const w = (u: number) => smooth((u - 0.3) / 0.7);
    const bump = (u: number) => BUMP * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.22) / 0.5))) ** 2;
    return {
      ankle: (u) => {
        const a = tm(u).a.clone().addScaledVector(dEnd, w(u)).add(new THREE.Vector3(0, 0, bump(u)));
        if (!miss) return a;
        const u0 = 0.96; const H = 0.1; const back = 0.06;
        const hold = endNew.y + H * (1 - smooth((u - u0) / (1 - u0)));
        const bk = back * (1 - smooth((u - u0) / (1 - u0))) * smooth((u - 0.5) / 0.3);
        return a.setY(lerp(a.y, Math.max(a.y, hold), smooth((u - 0.5) / 0.3))).add(new THREE.Vector3(0, 0, -bk));
      },
      kneeDir: (u) => tm(u).kd.clone().lerp(T.kneeDir, w(u)).normalize(),
      flex: (u) => tm(u).flex + (T.flex - ce.flex) * w(u),
      drop: (u) => tm(u).drop + (T.drop - ce.drop) * smooth(u / 0.45),
      shift: (u) => STAPU_SHIFT + (T.shift - STAPU_SHIFT) * smooth(u / 0.6),
      standYaw: (u) => lerp(6.31, 3, smooth(u / 0.5)),
    };
  };
  const startPose = (): void => { const s = stapuStart(); m.s.setPose(s.joints, s.drop, s.shift); };
  const out: Record<string, Rows> = {};
  for (const [name, miss] of [['cross52', false], ['crossMiss52', true]] as const) {
    const T = touch(miss ? 0.03 : 0);
    const rows = solvePath(m, ch(T, miss), miss ? 25 : 13);
    const rep = checkPath(m, c, rows, { edgeG: miss ? 0.56 : 0.46, box: 'cross', samples: 72, meshEvery: 2 });
    // The crossing, densely: the bone lines' front margin, and the overlap.
    let worstFront = Infinity; let worstAt = 0; let maxIn = 0; let maxInAt = 0; let medIn = 0;
    for (let i = 0; i <= 48; i += 1) {
      const p = i / 48;
      const b = poseRows(rows, p); m.s.setPose(b.joints, b.drop, b.shift);
      const fr = par.front();
      if (fr < worstFront) { worstFront = fr; worstAt = p; }
      if (p >= 0.6) { const ins = par.inside(2); if (ins.n > maxIn) { maxIn = ins.n; maxInAt = p; medIn = ins.median; } }
    }
    let sim = '';
    if (miss) {
      const R = 800;
      const pose = (t: number): void => {
        let p = 0;
        if (t >= 1000 && t < 1000 + R) p = smooth((t - 1000) / R);
        else if (t >= 1000 + R && t < 1000 + 2 * R) p = smooth(1 - (t - 1000 - R) / R);
        const b = poseRows(rows, p); m.s.setPose(b.joints, b.drop, b.shift);
      };
      const s1 = simAttempt(m, startPose, pose, 1000 + 2 * R + 1200, 'cross', 0.7);
      sim = ` engine ${s1.outcome} ${s1.slips.join(',') || 'no slip'} low ${s1.lowMs} ms`;
    }
    console.log(`${name} (dz ${DZ} drop ${DROP} kp ${KP} bump ${BUMP}): ${rep.ok ? 'OK' : 'FAIL'} com ${f(rep.worst.com * 100, 1)} legLow ${f(rep.worst.legLow * 100, 1)} legUp ${f(rep.worst.legUp * 100, 1)} body ${f(rep.worst.body * 100, 1)} minSk ${f(rep.worst.minSk, 1)} kneeSide ${f(rep.worst.kneeSide * 100, 1)}; front ≥ ${f(worstFront * 100, 1)} cm (at p ${f(worstAt, 2)}); overlap ≤ ${maxIn} vertices (median ${f(medIn * 100, 1)} cm, at p ${f(maxInAt, 2)}); end g ${f(rep.end.g)} toe ${f(rep.end.toeLow * 100, 2)} tip z ${f(rep.end.tipZ - sa.z)} ahead${sim}`);
    for (const l of rep.lines.slice(0, 6)) console.log(l);
    out[name] = rows;
  }
  fs.writeFileSync(`src/__solve__/out-cross2-${DZ}-${DROP}-${KP}-${BUMP}.json`, JSON.stringify(out));
}, 3600000);
