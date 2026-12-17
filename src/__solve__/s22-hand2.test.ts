// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import { Model } from './rig';
import { Palm } from './skin';
import { poseRows, type Rows } from './paths';
import { STAPU_HANDS_ON_HIPS, stapuCurve } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 2): string => v.toFixed(d);
const GAP = Number(process.env.GAP ?? '0.0093');
const PEN = -0.0012;

it('the free-side hand follows the skin: a wrist tilt per row, continuous', async () => {
  const m = new Model(); await m.init();
  const palm = new Palm(m);
  const arm: [THREE.SkinnedMesh, number][] = [];
  m.s.b.root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh; if (!mesh.isSkinnedMesh) return;
    const si = mesh.geometry.getAttribute('skinIndex'); const sw = mesh.geometry.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i += 1) {
      let best = 0; let bw = -1;
      for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      if (/L_(Forearm|Hand|Finger)/.test(mesh.skeleton.bones[best].name)) arm.push([mesh, i]);
    }
  });
  const A = STAPU_HANDS_ON_HIPS;
  const poseWith = (rows: Rows, p: number, adj: readonly number[]): void => {
    const b = poseRows(rows, p);
    const j = { ...b.joints } as Record<string, { flex?: number; abduct?: number; twist?: number }>;
    j.wristL = { flex: A.wrist[0] + adj[0], abduct: A.wrist[1] + adj[1], twist: A.wrist[2] + adj[2] };
    m.s.setPose(j as never, b.drop, b.shift);
  };
  const measure = (): { gap: number; pen: number } => {
    const g = palm.gaps();
    const pelvis = m.s.b.at('pelvis');
    const axis = new THREE.Vector3(pelvis.x, 0, 0.11939 - 0.02);
    let pen = 9;
    for (const [mesh, k] of arm) { const q = palm.signed(mesh.getVertexPosition(k, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), axis); if (q !== null) pen = Math.min(pen, q); }
    return { gap: Math.max(g.L ?? 0, g.R ?? 0), pen };
  };
  const fin = JSON.parse(fs.readFileSync('src/__solve__/out-final.json', 'utf8')) as Record<string, { rows: Rows }>;
  const sideMiss = (JSON.parse(fs.readFileSync('src/__solve__/out-sidemiss.json', 'utf8')) as Record<string, Rows>)['side 0.94 0.07'];
  const cross = JSON.parse(fs.readFileSync('src/__solve__/out-cross3.json', 'utf8')) as Record<string, Rows>;
  const paths: Record<string, Rows> = {
    side60: fin.side60.rows, side70: fin.side70.rows, side72: fin.side72.rows, sideMiss72: sideMiss,
    cross52: cross['0.05-0.25-0.55-cross52'], crossMiss52: cross['0.05-0.25-0.55-crossMiss52'],
  };
  const out: Record<string, Rows> = {};
  const only = (process.env.ONLY ?? '').split(',').filter(Boolean);
  const prevOut = fs.existsSync('src/__solve__/out-l2-final2.json') ? JSON.parse(fs.readFileSync('src/__solve__/out-l2-final2.json', 'utf8')) as Record<string, Rows> : {};
  for (const [name, rows0] of Object.entries(paths)) {
    if (only.length && !only.includes(name)) { if (prevOut[name]) out[name] = prevOut[name]; continue; }
    const base = rows0.map((r) => r.slice(0, 15));
    const n = base.length - 1;
    let prev = [0, 0, 0];
    const adjs: number[][] = [[0, 0, 0]];
    for (let i = 1; i <= n; i += 1) {
      const score = (c: number[]): { ok: boolean; bad: number } => {
        let bad = 0;
        for (const fr of [1, 0.8, 0.6, 0.4, 0.2]) { const pp = (i - 1 + fr) / n; const cc = c.map((v, k) => prev[k] + (v - prev[k]) * fr);
          poseWith(base, pp, cc);
          const mm = measure();
          bad += Math.max(0, mm.gap - (fr === 1 ? GAP : 0.0099)) * 100 + Math.max(0, PEN - mm.pen) * 100;
        }
        return { ok: bad === 0, bad };
      };
      let pick: number[] | null = null; let pickCost = Infinity; let fallback: { c: number[]; bad: number } | null = null;
      for (const step of [1, 2]) {
        for (const d0 of [-2, -1, 0, 1, 2]) for (const d1 of [-2, -1, 0, 1, 2]) for (const d2 of [-2, -1, 0, 1, 2]) {
          const c = [prev[0] + d0 * step, prev[1] + d1 * step, prev[2] + d2 * step];
          const s = score(c);
          const cost = Math.abs(c[0] - prev[0]) + Math.abs(c[1] - prev[1]) + Math.abs(c[2] - prev[2]) + 0.3 * (Math.abs(c[0]) + Math.abs(c[1]) + Math.abs(c[2]));
          if (s.ok && cost < pickCost) { pick = c; pickCost = cost; }
          if (!fallback || s.bad < fallback.bad) fallback = { c, bad: s.bad };
        }
        if (pick) break;
      }
      const c = pick ?? fallback!.c;
      adjs.push(c); prev = c;
    }
    const rows = base.map((r, i) => [...r, ...adjs[i]]);
    // Densely, as the kit plays it: Catmull-Rom over every column.
    let gMax = 0; let pMin = 9; let at = 0;
    for (let i = 0; i <= 120; i += 1) {
      const p = i / 120;
      const v = stapuCurve(rows, p);
      poseWith(base, p, v.slice(15, 18));
      const mm = measure();
      gMax = Math.max(gMax, mm.gap);
      if (mm.pen < pMin) { pMin = mm.pen; at = p; }
    }
    console.log(`${name}: wrist [flex, abduct, twist] change by row ${adjs.map((a) => `(${a.join(',')})`).join(' ')} → palm gap ≤ ${f(gMax * 100)} cm, deepest hand point ${f(pMin * 100)} cm (p ${f(at)})`);
    out[name] = rows;
  }
  fs.writeFileSync('src/__solve__/out-l2-final2.json', JSON.stringify(out));
}, 3600000);
