// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import { Model } from './rig';
import { seatToe, yawDir, STAPU_ANKLE_FLAT, type Target } from './body';
import { Clear } from './clear';
import { solvePath, checkPath, smooth, lerp, fmtRows, poseRows, HOME_DROP, HOME_FREE, type Channels, type Rows } from './paths';
import { STAPU_FREE_PATHS, STAPU_SHIFT, stapuOneLeg } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);

it('final L2 paths', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const sa = m.start.ankleR;
  const fk = (path: 'side' | 'cross') => Array.from({ length: 13 }, (_, i) => {
    const b = stapuOneLeg('R', path, i / 12);
    m.s.setPose(b.joints, b.drop, b.shift);
    const A = m.s.b.at('ankleL'); const H = m.s.b.at('hipL'); const K = m.s.b.at('kneeL');
    const u = A.clone().sub(H).normalize(); const kp = K.clone().sub(H); const pd = kp.sub(u.clone().multiplyScalar(kp.dot(u))).normalize();
    return { a: A.clone().sub(sa), kd: pd, drop: STAPU_FREE_PATHS[path].drops[i], flex: STAPU_FREE_PATHS[path].rows[i][6] };
  });
  const S1 = fk('side'); const C1 = fk('cross');
  const tm = (T: ReturnType<typeof fk>, u: number) => {
    const x = Math.max(0, Math.min(1, u)) * 12; const i = Math.min(11, Math.floor(x)); const t = x - i;
    return { a: T[i].a.clone().lerp(T[i + 1].a, t), kd: T[i].kd.clone().lerp(T[i + 1].kd, t).normalize(), drop: lerp(T[i].drop, T[i + 1].drop, t), flex: lerp(T[i].flex, T[i + 1].flex, t) };
  };
  const yawBlend = (to: number) => (u: number) => lerp(6.31, to, smooth(u / 0.5));
  const out: Record<string, { rows: Rows; meta: Record<string, number | string> }> = {};
  const report = (name: string, rows: Rows, box: 'side' | 'cross', edge: number) => {
    const rep = checkPath(m, c, rows, { edgeG: edge, box, samples: 72, meshEvery: 2 });
    console.log(`${name}: ${rep.ok ? 'OK' : 'FAIL'} plant ${f(rep.worst.plant * 100, 2)} com ${f(rep.worst.com * 100, 1)} (${f(rep.worst.comAlong[0], 2)}–${f(rep.worst.comAlong[1], 2)}) legLow ${f(rep.worst.legLow * 100, 1)} legUp ${f(rep.worst.legUp * 100, 1)} body ${f(rep.worst.body * 100, 1)} lowest ${f(rep.worst.lowest * 100, 2)} hip ${f(rep.worst.hipTow)} kneeSide ${f(rep.worst.kneeSide * 100, 1)} minSk ${f(rep.worst.minSk, 1)}; end g ${f(rep.end.g)} toe ${f(rep.end.toeLow * 100, 2)} sole ${f(rep.end.soleLow * 100, 2)} sk ${f(rep.end.standKnee, 1)} fk ${f(rep.end.freeKnee, 1)} tip (${f(rep.end.tipX)}, ${f(rep.end.tipZ)}) com ${f(rep.end.com.side * 100, 1)}`);
    for (const l of rep.lines.slice(0, 10)) console.log(l);
    const tail: string[] = [];
    for (const p of [0.8, 0.85, 0.9, 0.93, 0.95, 0.97, 1]) { const b = poseRows(rows, p); m.s.setPose(b.joints, b.drop, b.shift); tail.push(`${p}:${f(m.toeLow('L') * 100, 1)}`); }
    console.log('   toe tail', tail.join(' '));
    return rep;
  };

  // ── side: touches as solved in s4 (heel up 45, ankle 6 cm ahead) ──
  const sideTouch = (gT: number, drop: number, shift: number, sy: number, above = 0): Target => {
    const z = sa.z + 0.06;
    let t: Target = { st: 'R', drop, shift, ankle: new THREE.Vector3(m.xForG(gT, z, 'R'), 0.08, z), flex: STAPU_ANKLE_FLAT - 45, kneeDir: yawDir(0), standYaw: sy };
    t = seatToe(m, t, 0.0025);
    if (above) t = { ...t, ankle: t.ankle.clone().setY(t.ankle.y + above) };
    return t;
  };
  const sideCh = (T: Target, miss: boolean): Channels => {
    const end = T.ankle.clone().sub(sa); const home = S1[0].a; const e1 = S1[12];
    const sx = (end.x - home.x) / (e1.a.x - home.x);
    const dropW = (u: number) => (tm(S1, u).drop - HOME_DROP) / (e1.drop - HOME_DROP);
    const yClean = (u: number) => tm(S1, u).a.y + (end.y - (miss ? 0.03 : 0) - e1.a.y) * smooth(u) ** 2 + 0.02 * Math.sin(Math.PI * Math.min(1, u / 0.92)) ** 2;
    const yMiss = (u: number) => end.y + 0.045 * (1 - smooth((u - 0.9) / 0.1));
    return {
      ankle: (u) => new THREE.Vector3(
        home.x + (tm(S1, u).a.x - home.x) * sx,
        miss ? lerp(yClean(u) + 0.03 * smooth(u), Math.max(yMiss(u), yClean(u) + 0.03 * smooth(u)), smooth((u - 0.35) / 0.4)) : yClean(u),
        tm(S1, u).a.z + (end.z - e1.a.z) * smooth(u),
      ),
      kneeDir: () => yawDir(0),
      flex: (u) => HOME_FREE[6] + (tm(S1, u).flex - HOME_FREE[6]) * (T.flex - HOME_FREE[6]) / (e1.flex - HOME_FREE[6]),
      drop: (u) => HOME_DROP + (T.drop - HOME_DROP) * dropW(u),
      shift: (u) => STAPU_SHIFT + (T.shift - STAPU_SHIFT) * dropW(u),
      standYaw: yawBlend(T.standYaw as number),
    };
  };
  const side = [
    { name: 'side60', g: 0.6, drop: 0.0155, shift: 0.055, sy: 6.31, edge: 0.46 },
    { name: 'side70', g: 0.7, drop: 0.047, shift: 0.0575, sy: 4.5, edge: 0.56 },
    { name: 'side72', g: 0.72, drop: 0.056, shift: 0.06, sy: 4.5, edge: 0.66 },
  ];
  for (const s of side) {
    const T = sideTouch(s.g, s.drop, s.shift, s.sy);
    const rows = solvePath(m, sideCh(T, false));
    const rep = report(s.name, rows, 'side', s.edge);
    out[s.name] = { rows, meta: { g: rep.end.g, standKnee: rep.end.standKnee, freeKnee: rep.end.freeKnee, drop: s.drop, shift: s.shift, heelUp: 45, standYaw: s.sy, com: rep.end.com.side, tipX: rep.end.tipX, tipZ: rep.end.tipZ, ok: String(rep.ok) } };
  }
  {
    const T = sideTouch(0.72, 0.056, 0.06, 4.5, 0.03);
    const rows = solvePath(m, sideCh(T, true), 25);
    const rep = report('sideMiss72', rows, 'side', 0.76);
    out.sideMiss72 = { rows, meta: { g: rep.end.g, standKnee: rep.end.standKnee, toe: rep.end.toeLow, ok: String(rep.ok) } };
  }

  // ── cross: shift 0.049, forward bump 3.5 cm, standYaw 3, knee dir L1 end turned 8 degrees ──
  const ce = C1[12];
  const crossTouch = (above = 0): Target => {
    const z = sa.z + ce.a.z - 0.02;
    const kd = ce.kd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (-8 * Math.PI) / 180);
    let t: Target = { st: 'R', drop: 0.0635, shift: 0.049, ankle: new THREE.Vector3(m.xForG(-0.52, z, 'R'), 0.18, z), flex: ce.flex, kneeDir: kd, standYaw: 3 };
    t = seatToe(m, t, 0.0025);
    if (above) t = { ...t, ankle: t.ankle.clone().setY(t.ankle.y + above) };
    return t;
  };
  const crossCh = (T: Target, miss: boolean): Channels => {
    const endNew = T.ankle.clone().sub(sa);
    const dEnd = endNew.clone().sub(ce.a);
    const w = (u: number) => smooth((u - 0.3) / 0.7);
    const bump = (u: number) => 0.035 * Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.22) / 0.5))) ** 2;
    const base = (u: number) => tm(C1, u).a.clone().addScaledVector(dEnd, w(u)).add(new THREE.Vector3(0, 0, bump(u)));
    return {
      ankle: (u) => {
        const a = base(u);
        if (!miss) return a;
        const hold = endNew.y + 0.045 * (1 - smooth((u - 0.9) / 0.1));
        return a.setY(lerp(a.y, Math.max(a.y, hold), smooth((u - 0.5) / 0.3)));
      },
      kneeDir: (u) => tm(C1, u).kd.clone().lerp(T.kneeDir, w(u)).normalize(),
      flex: (u) => tm(C1, u).flex + (T.flex - ce.flex) * w(u),
      drop: (u) => tm(C1, u).drop + (T.drop - ce.drop) * smooth(u / 0.45),
      shift: (u) => STAPU_SHIFT + (T.shift - STAPU_SHIFT) * smooth(u / 0.6),
      standYaw: yawBlend(3),
    };
  };
  {
    const T = crossTouch();
    const rows = solvePath(m, crossCh(T, false));
    const rep = report('cross52', rows, 'cross', 0.46);
    out.cross52 = { rows, meta: { g: rep.end.g, standKnee: rep.end.standKnee, freeKnee: rep.end.freeKnee, drop: 0.0635, shift: 0.049, com: rep.end.com.side, tipX: rep.end.tipX, tipZ: rep.end.tipZ, ok: String(rep.ok) } };
  }
  {
    const T = crossTouch(0.03);
    const rows = solvePath(m, crossCh(T, true), 25);
    const rep = report('crossMiss52', rows, 'cross', 0.56);
    out.crossMiss52 = { rows, meta: { g: rep.end.g, standKnee: rep.end.standKnee, toe: rep.end.toeLow, ok: String(rep.ok) } };
  }
  fs.writeFileSync('src/__solve__/out-final.json', JSON.stringify(out, null, 1));
  for (const [k, v] of Object.entries(out)) fs.writeFileSync(`src/__solve__/rows-${k}.txt`, fmtRows(v.rows));
}, 3600000);
