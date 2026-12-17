// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model } from './rig';
import { build, apply, seatToe, measure, yawDir, STAPU_ANKLE_FLAT, type Target } from './body';
import { Clear } from './clear';
import { solvePath, checkPath, smooth, lerp, fmtRows, HOME_DROP, HOME_FREE, type Channels } from './paths';
import { STAPU_FREE_PATHS, STAPU_SHIFT, stapuOneLeg } from '../components/games/shared/instruction-scene/clips/stapu-shared';
import fs from 'node:fs';

const f = (v: number, d = 3): string => v.toFixed(d);

it('side paths', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const sa = m.start.ankleR;
  // L1 side path, FK: the template.
  const L1 = Array.from({ length: 13 }, (_, i) => {
    const b = stapuOneLeg('R', 'side', i / 12);
    m.s.setPose(b.joints, b.drop, b.shift);
    return { a: m.s.b.at('ankleL').sub(sa), drop: STAPU_FREE_PATHS.side.drops[i], flex: STAPU_FREE_PATHS.side.rows[i][6] };
  });
  const tmpl = (u: number, key: 'x' | 'y' | 'z' | 'drop' | 'flex'): number => {
    const x = u * 12; const i = Math.min(11, Math.floor(x)); const t = x - i;
    const v = (k: number) => (key === 'drop' ? L1[k].drop : key === 'flex' ? L1[k].flex : L1[k].a[key]);
    return lerp(v(i), v(i + 1), t);
  };
  const home = L1[0].a; const L1end = L1[12];
  const out: Record<string, unknown> = {};

  const touch = (gT: number, aboveFloor = 0): { t: Target; mm: ReturnType<typeof measure> } | null => {
    let best: { t: Target; mm: ReturnType<typeof measure>; key: number } | null = null;
    for (let drop = 0.008; drop <= 0.12; drop += 0.0015) {
      if (best && drop > best.t.drop + 0.0001) break;
      for (const shift of [0.055, 0.0575, 0.06, 0.0625, 0.065, 0.07]) for (const th of [35, 45]) for (const sy of [3, 4.5, 6.31]) {
        const z = sa.z + 0.06;
        let t: Target = { st: 'R', drop, shift, ankle: new THREE.Vector3(m.xForG(gT, z, 'R'), 0.08, z), flex: STAPU_ANKLE_FLAT - th, kneeDir: yawDir(0), standYaw: sy };
        t = seatToe(m, t, 0.0025);
        if (aboveFloor) t = { ...t, ankle: t.ankle.clone().setY(t.ankle.y + aboveFloor) };
        const bb = build(m, t);
        if (bb.freeReach > 0.997) continue;
        apply(m, bb);
        const mm = measure(m, 'R');
        if (Math.abs(mm.g - gT) > 0.004) continue;
        if (mm.com.side > 0.034 || mm.com.along < 0.1 || mm.com.along > 0.9 || mm.standKnee < 112 || Math.abs(mm.kneeSide) > 0.016 || mm.hipTowLL > 0.06) continue;
        const key = drop * 100 + mm.com.side + (6.31 - sy) * 0.001 + (th === 45 ? 0.0005 : 0);
        if (!best || key < best.key) best = { t, mm, key };
      }
    }
    return best;
  };

  const make = (name: string, gT: number, edge: number, aboveFloor = 0): void => {
    const tc = touch(gT, aboveFloor);
    if (!tc) { console.log(name, 'NO TOUCH'); return; }
    const T = tc.t; const end = T.ankle.clone().sub(sa);
    const sy = T.standYaw ?? 6.31;
    console.log(`${name}: touch drop ${f(T.drop, 4)} (${f(T.drop * 170, 1)}cm) shift ${T.shift} heelUp ${f(STAPU_ANKLE_FLAT - T.flex, 0)} standYaw ${sy} → g ${f(tc.mm.g)} sk ${f(tc.mm.standKnee, 1)} fk ${f(tc.mm.freeKnee, 1)} com ${f(tc.mm.com.side * 100, 1)}@${f(tc.mm.com.along, 2)} kneeSide ${f(tc.mm.kneeSide * 100, 1)} toe ${f(tc.mm.toeLow * 100, 2)} sole ${f(tc.mm.soleLow * 100, 2)} tip (${f(tc.mm.tipX)}, ${f(tc.mm.tipZ)})`);
    const sx = (end.x - home.x) / (L1end.a.x - home.x);
    const dropW = (u: number) => (tmpl(u, 'drop') - HOME_DROP) / (L1end.drop - HOME_DROP);
    const ch: Channels = {
      ankle: (u) => new THREE.Vector3(
        home.x + (tmpl(u, 'x') - home.x) * sx,
        tmpl(u, 'y') + (end.y - L1end.a.y) * smooth(u) ** 2 + 0.02 * Math.sin(Math.PI * Math.min(1, u / 0.92)) ** 2,
        tmpl(u, 'z') + (end.z - L1end.a.z) * smooth(u),
      ),
      kneeDir: () => yawDir(0),
      flex: (u) => HOME_FREE[6] + (tmpl(u, 'flex') - HOME_FREE[6]) * (T.flex - HOME_FREE[6]) / (L1end.flex - HOME_FREE[6]),
      drop: (u) => HOME_DROP + (T.drop - HOME_DROP) * dropW(u),
      shift: (u) => STAPU_SHIFT + (T.shift - STAPU_SHIFT) * dropW(u),
      standYaw: sy,
    };
    // standYaw is per path; blend from L1's 6.31 at home handled by pinned row 0.
    const rows = solvePath(m, ch);
    const rep = checkPath(m, c, rows, { edgeG: edge, box: 'side', samples: 48, verbose: false });
    console.log(`  ${rep.ok ? 'OK' : 'FAIL'} worst plant ${f(rep.worst.plant * 100, 2)}cm com ${f(rep.worst.com * 100, 1)} (${f(rep.worst.comAlong[0], 2)}–${f(rep.worst.comAlong[1], 2)}) legLow ${f(rep.worst.legLow * 100, 1)} body ${f(rep.worst.body * 100, 1)} lowest ${f(rep.worst.lowest * 100, 2)} hipTow ${f(rep.worst.hipTow)} kneeSide ${f(rep.worst.kneeSide * 100, 1)} minSk ${f(rep.worst.minSk, 1)}; end g ${f(rep.end.g)} toe ${f(rep.end.toeLow * 100, 2)} sole ${f(rep.end.soleLow * 100, 2)}`);
    for (const l of rep.lines.slice(0, 12)) console.log(l);
    out[name] = { rows, touch: { drop: T.drop, shift: T.shift, flex: T.flex, standYaw: sy, g: tc.mm.g, sk: tc.mm.standKnee } };
  };
  make('side60', 0.60, 0.46);
  make('side70', 0.70, 0.56);
  make('side72', 0.72, 0.66);
  make('sideMiss72', 0.72, 0.76, 0.03);
  fs.writeFileSync('src/__solve__/out-side.json', JSON.stringify(out));
  // Print rows for the record.
  for (const [k, v] of Object.entries(out)) console.log(`${k}:\n${fmtRows((v as { rows: number[][] }).rows)}`);
}, 1800000);
