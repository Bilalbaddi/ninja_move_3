// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model } from './rig';
import { build, apply, seatToe, measure, type Target } from './body';
import { Clear } from './clear';
import { solvePath, checkPath, smooth, lerp, HOME_DROP, HOME_FREE, type Channels } from './paths';
import { STAPU_FREE_PATHS, STAPU_SHIFT, stapuOneLeg } from '../components/games/shared/instruction-scene/clips/stapu-shared';
import fs from 'node:fs';

const f = (v: number, d = 3): string => v.toFixed(d);
const G = Number(process.env.CROSS_G ?? '0.52');
const BUMP = Number(process.env.BUMP ?? '0.025');

it('cross paths', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const sa = m.start.ankleR;
  const P = STAPU_FREE_PATHS.cross;
  const L1 = Array.from({ length: 13 }, (_, i) => {
    const b = stapuOneLeg('R', 'cross', i / 12);
    m.s.setPose(b.joints, b.drop, b.shift);
    const A = m.s.b.at('ankleL'); const H = m.s.b.at('hipL'); const K = m.s.b.at('kneeL');
    const u = A.clone().sub(H).normalize(); const kp = K.clone().sub(H); const pd = kp.sub(u.clone().multiplyScalar(kp.dot(u))).normalize();
    return { a: A.clone().sub(sa), kd: pd, drop: P.drops[i], flex: P.rows[i][6] };
  });
  const at = (u: number): typeof L1[number] => {
    const x = u * 12; const i = Math.min(11, Math.floor(x)); const t = x - i;
    const A = L1[i]; const B = L1[i + 1];
    return { a: A.a.clone().lerp(B.a, t), kd: A.kd.clone().lerp(B.kd, t).normalize(), drop: lerp(A.drop, B.drop, t), flex: lerp(A.flex, B.flex, t) };
  };
  const end = L1[12];
  console.log('L1 cross end ankle rel', end.a.toArray().map((v) => f(v)).join(','), 'drop', end.drop);

  // The touch: search drop, shift, depth, with the mesh.
  const why: Record<string, number> = {};
  const res: { key: number; line: string; t: Target; cl: ReturnType<Clear['measure']> }[] = [];
  for (const dz of [-0.02, 0, 0.02, 0.04]) for (let drop = 0.046; drop <= 0.105; drop += 0.0025) for (const shift of [Number(process.env.SHIFT ?? '0.049')]) for (const kyAdd of [-8]) for (const sy of [3]) {
    const z = sa.z + end.a.z + dz;
    const kd = end.kd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (kyAdd * Math.PI) / 180);
    let t: Target = { st: 'R', drop, shift, ankle: new THREE.Vector3(m.xForG(-G, z, 'R'), 0.18, z), flex: end.flex, kneeDir: kd, standYaw: sy };
    t = seatToe(m, t, 0.0025);
    const bb = build(m, t);
    const rej = (k: string) => { why[k] = (why[k] ?? 0) + 1; };
    if (bb.freeReach > 0.998) { rej('reach'); continue; }
    apply(m, bb);
    const mm = measure(m, 'R');
    if (Math.abs(mm.g + G) > 0.004 || Math.abs(mm.toeLow - 0.0025) > 0.001) { rej(`g/toe`); continue; }
    if (mm.com.side > 0.036 || mm.com.along < 0.05 || mm.com.along > 0.95) { rej('com'); if (why.com < 4) console.log('com', f(mm.com.side * 100, 1), f(mm.com.along, 2), 'drop', drop, 'shift', shift, 'dz', dz); continue; }
    if (mm.standKnee < 112) { rej('sk'); continue; }
    if (Math.abs(mm.kneeSide) > 0.018) { rej('kneeSide'); continue; }
    if (mm.hipTowLL > 0.06) { rej('hip'); continue; }
    const cl = c.measure('R', 2);
    if (cl.legLow < 0.035 || cl.legUp < 0.008 || cl.body < 0.03) { rej('clear'); if (why.clear < 6) console.log('clear', f(cl.legLow * 100, 1), f(cl.legUp * 100, 1), f(cl.body * 100, 1), 'drop', drop, 'shift', shift, 'dz', dz, 'ky', kyAdd); continue; }
    const key = drop * 100 + mm.com.side * 3 + Math.abs(dz) * 0.01;
    res.push({ key, t, cl, line: `sy ${sy} dz ${dz} drop ${f(drop, 4)} (${f(drop * 170, 1)}cm) shift ${shift} ky ${kyAdd} → sk ${f(mm.standKnee, 1)} fk ${f(mm.freeKnee, 1)} com ${f(mm.com.side * 100, 1)}@${f(mm.com.along, 2)} hip ${f(mm.hipTowLL)} kneeSide ${f(mm.kneeSide * 100, 1)} legLow ${f(cl.legLow * 100, 1)} legUp ${f(cl.legUp * 100, 1)} tip (${f(mm.tipX)}, ${f(mm.tipZ)})` });
  }
  console.log('rejections', JSON.stringify(why));
  res.sort((a, b) => a.key - b.key);
  console.log(`cross g ${G}: ${res.length} touches ok`);
  for (const r of res.slice(0, 6)) console.log('  ', r.line);
  if (!res.length) return;

  const out: Record<string, unknown> = {};
  const mk = (name: string, T: Target, above: number): void => {
    const endNew = T.ankle.clone().sub(sa).add(new THREE.Vector3(0, above, 0));
    const dEnd = endNew.clone().sub(end.a);
    const w = (u: number) => smooth((u - 0.3) / 0.7);
    const ch: Channels = {
      ankle: (u) => at(u).a.clone().addScaledVector(dEnd, w(u)).add(new THREE.Vector3(0, 0, BUMP * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.22) / 0.5))) ** 2)),
      kneeDir: (u) => at(u).kd.clone().lerp(T.kneeDir, w(u)).normalize(),
      flex: (u) => at(u).flex + (T.flex - end.flex) * w(u),
      drop: (u) => at(u).drop + (T.drop - end.drop) * smooth(u / 0.45),
      shift: (u) => STAPU_SHIFT + (T.shift - STAPU_SHIFT) * smooth(u / 0.6),
      standYaw: T.standYaw,
    };
    const rows = solvePath(m, ch);
    const rep = checkPath(m, c, rows, { edgeG: 0.46, box: 'cross', samples: 48, verbose: process.env.VERB === '1', meshEvery: 2 });
    console.log(`${name}: ${rep.ok ? 'OK' : 'FAIL'} worst plant ${f(rep.worst.plant * 100, 2)} com ${f(rep.worst.com * 100, 1)} (${f(rep.worst.comAlong[0], 2)}–${f(rep.worst.comAlong[1], 2)}) legLow ${f(rep.worst.legLow * 100, 1)} legUp ${f(rep.worst.legUp * 100, 1)} body ${f(rep.worst.body * 100, 1)} lowest ${f(rep.worst.lowest * 100, 2)} hip ${f(rep.worst.hipTow)} kneeSide ${f(rep.worst.kneeSide * 100, 1)} minSk ${f(rep.worst.minSk, 1)}; end g ${f(rep.end.g)} toe ${f(rep.end.toeLow * 100, 2)} sk ${f(rep.end.standKnee, 1)}`);
    for (const l of rep.lines.slice(0, 60)) console.log(l);
    out[name] = { rows, touch: { drop: T.drop, shift: T.shift, flex: T.flex, g: -G, sk: rep.end.standKnee } };
  };
  for (let k = 0; k < Math.min(1, res.length); k += 1) mk(`cross${Math.round(G * 100)}#${k}`, res[k].t, 0);
  mk(`crossMiss${Math.round(G * 100)}`, res[0].t, 0.03);
  fs.writeFileSync(`src/__solve__/out-cross-${Math.round(G * 100)}.json`, JSON.stringify(out));
}, 3600000);
