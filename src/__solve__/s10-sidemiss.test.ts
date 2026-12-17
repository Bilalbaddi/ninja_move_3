// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import { Model } from './rig';
import { seatToe, yawDir, STAPU_ANKLE_FLAT, type Target } from './body';
import { Clear } from './clear';
import { solvePath, checkPath, smooth, lerp, poseRows, HOME_DROP, HOME_FREE, type Channels, type Rows } from './paths';
import { simAttempt } from './enginesim';
import { STAPU_FREE_PATHS, STAPU_SHIFT, stapuOneLeg, stapuStart } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);

it('side miss shapes, and the stretch test for both misses', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const sa = m.start.ankleR;
  const S1 = Array.from({ length: 13 }, (_, i) => {
    const b = stapuOneLeg('R', 'side', i / 12);
    m.s.setPose(b.joints, b.drop, b.shift);
    return { a: m.s.b.at('ankleL').sub(sa), drop: STAPU_FREE_PATHS.side.drops[i], flex: STAPU_FREE_PATHS.side.rows[i][6] };
  });
  const tm = (u: number, key: 'x' | 'y' | 'z' | 'drop' | 'flex'): number => {
    const x = Math.max(0, Math.min(1, u)) * 12; const i = Math.min(11, Math.floor(x)); const t = x - i;
    const v = (k: number) => (key === 'drop' ? S1[k].drop : key === 'flex' ? S1[k].flex : S1[k].a[key]);
    return lerp(v(i), v(i + 1), t);
  };
  const home = S1[0].a; const e1 = S1[12];
  const z = sa.z + 0.06;
  let T: Target = { st: 'R', drop: 0.056, shift: 0.06, ankle: new THREE.Vector3(m.xForG(0.72, z, 'R'), 0.08, z), flex: STAPU_ANKLE_FLAT - 45, kneeDir: yawDir(0), standYaw: 4.5 };
  T = seatToe(m, T, 0.0025);
  T = { ...T, ankle: T.ankle.clone().setY(T.ankle.y + 0.03) };
  const end = T.ankle.clone().sub(sa);
  const sideMiss = (u0: number, H: number): Channels => {
    const sx = (end.x - home.x) / (e1.a.x - home.x);
    const dropW = (u: number) => (tm(u, 'drop') - HOME_DROP) / (e1.drop - HOME_DROP);
    const yClean = (u: number) => tm(u, 'y') + (end.y - 0.03 - e1.a.y) * smooth(u) ** 2 + 0.02 * Math.sin(Math.PI * Math.min(1, u / 0.92)) ** 2;
    const yMiss = (u: number) => end.y + H * (1 - smooth((u - u0) / (1 - u0)));
    return {
      ankle: (u) => new THREE.Vector3(
        home.x + (tm(u, 'x') - home.x) * sx,
        lerp(yClean(u) + 0.03 * smooth(u), Math.max(yMiss(u), yClean(u) + 0.03 * smooth(u)), smooth((u - 0.35) / 0.4)),
        tm(u, 'z') + (end.z - e1.a.z) * smooth(u),
      ),
      kneeDir: () => yawDir(0),
      flex: (u) => HOME_FREE[6] + (tm(u, 'flex') - HOME_FREE[6]) * (T.flex - HOME_FREE[6]) / (e1.flex - HOME_FREE[6]),
      drop: (u) => HOME_DROP + (T.drop - HOME_DROP) * dropW(u),
      shift: (u) => STAPU_SHIFT + (T.shift - STAPU_SHIFT) * dropW(u),
      standYaw: (u) => lerp(6.31, 4.5, smooth(u / 0.5)),
    };
  };
  const startPose = (): void => { const s = stapuStart(); m.s.setPose(s.joints, s.drop, s.shift); };
  /** The longest reach (ms, each way) the engine still files as a clean miss: the margin. */
  const stretch = (rows: Rows, box: 'side' | 'cross', d: number): string => {
    const res: string[] = [];
    for (const R of [800, 1000, 1300, 1700]) {
      const pose = (t: number): void => {
        let p = 0;
        if (t >= 1000 && t < 1000 + R) p = smooth((t - 1000) / R);
        else if (t >= 1000 + R && t < 1000 + 2 * R) p = smooth(1 - (t - 1000 - R) / R);
        const b = poseRows(rows, p); m.s.setPose(b.joints, b.drop, b.shift);
      };
      const sim = simAttempt(m, startPose, pose, 1000 + 2 * R + 1200, box, d);
      res.push(`${R}:${sim.outcome}${sim.slips.length ? `(${sim.slips.join(',')})` : ''}/${sim.lowMs}`);
    }
    return res.join(' ');
  };
  const out: Record<string, Rows> = {};
  for (const [u0, H] of [[0.9, 0.045], [0.94, 0.07], [0.95, 0.08]] as const) {
    const rows = solvePath(m, sideMiss(u0, H), 25);
    const rep = checkPath(m, c, rows, { edgeG: 0.76, box: 'side', samples: 72, meshEvery: 2 });
    console.log(`side u0 ${u0} H ${H}: stretch ${stretch(rows, 'side', 0.9)} | rig ${rep.ok ? 'OK' : 'FAIL'} com ${f(rep.worst.com * 100, 1)} legLow ${f(rep.worst.legLow * 100, 1)}; end toe ${f(rep.end.toeLow * 100, 2)} g ${f(rep.end.g)}`);
    out[`side ${u0} ${H}`] = rows;
  }
  const cm = JSON.parse(fs.readFileSync('src/__solve__/out-crossmiss.json', 'utf8')) as Record<string, Rows>;
  for (const k of ['u0 0.95 H 0.09 back 0 reach 800', 'u0 0.96 H 0.1 back 0.06 reach 800']) console.log(`cross ${k}: stretch ${stretch(cm[k], 'cross', 0.7)}`);
  fs.writeFileSync('src/__solve__/out-sidemiss.json', JSON.stringify(out));
}, 3600000);
