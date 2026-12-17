// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import { Model } from './rig';
import { seatToe, type Target } from './body';
import { Clear } from './clear';
import { Parity } from './parity';
import { Palm } from './skin';
import { solvePath, checkPath, smooth, lerp, poseRows, type Channels, type Rows } from './paths';
import { simAttempt } from './enginesim';
import { STAPU_FREE_PATHS, STAPU_SHIFT, phoneView, stapuOneLeg, stapuStart } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);

it('cross paths v3: no overshoot, the hand clear of the hip crease', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const par = new Parity(m);
  const palm = new Palm(m);
  const sa = m.start.ankleR;
  const arm: [THREE.SkinnedMesh, number][] = [];
  m.s.b.root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh; if (!mesh.isSkinnedMesh) return;
    const si = mesh.geometry.getAttribute('skinIndex'); const sw = mesh.geometry.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i += 2) {
      let best = 0; let bw = -1;
      for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      if (/L_(Forearm|Hand|Finger)/.test(mesh.skeleton.bones[best].name)) arm.push([mesh, i]);
    }
  });
  const pen = (): number => {
    palm.refresh();
    const pelvis = m.s.b.at('pelvis');
    const axis = new THREE.Vector3(pelvis.x, 0, 0.11939 - 0.02);
    let d = 9;
    for (const [mesh, k] of arm) { const q = palm.signed(mesh.getVertexPosition(k, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), axis); if (q !== null) d = Math.min(d, q); }
    return d;
  };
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
  const startPose = (): void => { const s = stapuStart(); m.s.setPose(s.joints, s.drop, s.shift); };
  const camZ = 0.11939 + 3;
  const gOfAnkle = (a: THREE.Vector3): number => (phoneView(a).x - phoneView(sa).x) / m.LL2;
  const out: Record<string, Rows> = {};
  for (const [BUMP, START, LIFT, SINK] of [[0.035, 0.22, 0, 0.55], [0.035, 0.22, 0, 0.45], [0.05, 0.25, 0, 0.55]] as const) {
    const touch = (above = 0): Target => {
      const z = sa.z + ce.a.z + 0.1;
      const kd = ce.kd.clone(); kd.y += Math.tan((15 * Math.PI) / 180); kd.normalize();
      let t: Target = { st: 'R', drop: 0.0825, shift: 0.049, ankle: new THREE.Vector3(m.xForG(-0.52, z, 'R'), 0.18, z), flex: ce.flex, kneeDir: kd, standYaw: 3 };
      t = seatToe(m, t, 0.0025);
      if (above) t = { ...t, ankle: t.ankle.clone().setY(t.ankle.y + above) };
      return t;
    };
    const ch = (T: Target, miss: boolean): Channels => {
      const endNew = T.ankle.clone().sub(sa);
      const dEnd = endNew.clone().sub(ce.a);
      const w = (u: number) => smooth((u - 0.3) / 0.7);
      const bump = (u: number) => BUMP * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - START) / 0.5))) ** 2;
      const gEnd = gOfAnkle(T.ankle);
      return {
        ankle: (u) => {
          const a = tm(u).a.clone().addScaledVector(dEnd, w(u)).add(new THREE.Vector3(0, 0, bump(u)));
          // The extra pelvis drop over Level 1's, carried by the foot too mid-path (LIFT is the share).
          void LIFT;
          if (miss) {
            const u0 = 0.96; const H = 0.1; const back = 0;
            const hold = endNew.y + H * (1 - smooth((u - u0) / (1 - u0)));
            const bk = back * (1 - smooth((u - u0) / (1 - u0))) * smooth((u - 0.5) / 0.3);
            a.setY(lerp(a.y, Math.max(a.y, hold), smooth((u - 0.5) / 0.3))).add(new THREE.Vector3(0, 0, -bk));
          }
          // Never further across (in the phone's view) than the end: no overshoot past her limit.
          const abs = sa.clone().add(a);
          if (gOfAnkle(abs) < gEnd) a.x = (phoneView(sa).x + gEnd * m.LL2) * (camZ - abs.z) - sa.x;
          return a;
        },
        kneeDir: (u) => tm(u).kd.clone().lerp(T.kneeDir, w(u)).normalize(),
        flex: (u) => tm(u).flex + (T.flex - ce.flex) * w(u),
        drop: (u) => tm(u).drop + (T.drop - ce.drop) * smooth((u - SINK) / (1 - SINK)),
        shift: (u) => STAPU_SHIFT + (T.shift - STAPU_SHIFT) * smooth(u / 0.6),
        standYaw: (u) => lerp(6.31, 3, smooth(u / 0.5)),
      };
    };
    for (const [name, miss] of [['cross52', false], ['crossMiss52', true]] as const) {
      const T = touch(miss ? 0.03 : 0);
      const rows = solvePath(m, ch(T, miss), miss ? 49 : 25);
      const rep = checkPath(m, c, rows, { edgeG: miss ? 0.56 : 0.46, box: 'cross', samples: 48, meshEvery: 2 });
      let worstFront = Infinity; let maxIn = 0; let maxDepth = 0; let worstPen = 9; let penAt = 0; let far = 0;
      for (let i = 0; i <= 48; i += 1) {
        const p = i / 48;
        const b = poseRows(rows, p); m.s.setPose(b.joints, b.drop, b.shift);
        worstFront = Math.min(worstFront, par.front());
        far = Math.max(far, -gOfAnkle(m.s.b.at('ankleL')));
        const pe = pen(); if (pe < worstPen) { worstPen = pe; penAt = p; }
        if (p >= 0.6) { const ins = par.inside(2); maxIn = Math.max(maxIn, ins.n); maxDepth = Math.max(maxDepth, ins.max); }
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
        sim = ` | engine ${s1.outcome} ${s1.slips.join(',') || 'no slip'}`;
      }
      console.log(`bump ${BUMP} start ${START} sink ${SINK} ${name}: ${rep.ok ? 'OK' : 'FAIL'} com ${f(rep.worst.com * 100, 1)} legLow ${f(rep.worst.legLow * 100, 1)} legUp ${f(rep.worst.legUp * 100, 1)} minSk ${f(rep.worst.minSk, 1)}; front ≥ ${f(worstFront * 100, 1)}; overlap ≤ ${maxIn} (max ${f(maxDepth * 100, 1)} cm); hand into skin ${f(worstPen * 100, 2)} cm at p ${f(penAt, 2)}; farthest |g| ${f(far)}${sim}`);
      for (const l of rep.lines.slice(0, 3)) console.log(l);
      if (miss) { const gs: string[] = []; for (const pp of [0.6, 0.7, 0.8, 0.85, 0.9, 0.94, 0.97, 1]) { const b = poseRows(rows, pp); m.s.setPose(b.joints, b.drop, b.shift); gs.push(`${pp}:${f(-gOfAnkle(m.s.b.at('ankleL')))}`); } console.log('   g along', gs.join(' ')); }
      out[`${BUMP}-${START}-${SINK}-${name}`] = rows;
    }
  }
  fs.writeFileSync('src/__solve__/out-cross3.json', JSON.stringify(out));
}, 3600000);
