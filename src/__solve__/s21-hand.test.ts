// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import fs from 'node:fs';
import { Model } from './rig';
import { Palm } from './skin';
import { poseRows, type Rows } from './paths';
import { STAPU_HANDS_ON_HIPS } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 2): string => v.toFixed(d);
const GAP = 0.0095;
const PEN = -0.0015;

it('the free-side hand follows the skin: shoulder and wrist, scaled per row', async () => {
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
  /** adj: the free-side wrist's [flex, abduct, twist] change. */
  const poseWith = (rows: Rows, p: number, adj: [number, number, number]): void => {
    const b = poseRows(rows, p);
    const j = { ...b.joints } as Record<string, { flex?: number; abduct?: number; twist?: number }>;
    j.wristL = { flex: A.wrist[0] + adj[0], abduct: A.wrist[1] + adj[1], twist: A.wrist[2] + adj[2] };
    m.s.setPose(j as never, b.drop, b.shift);
  };
  const measure = (): { gap: number; pen: number; gapR: number } => {
    const g = palm.gaps();
    const pelvis = m.s.b.at('pelvis');
    const axis = new THREE.Vector3(pelvis.x, 0, 0.11939 - 0.02);
    let pen = 9;
    for (const [mesh, k] of arm) { const q = palm.signed(mesh.getVertexPosition(k, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), axis); if (q !== null) pen = Math.min(pen, q); }
    return { gap: g.L ?? 0, pen, gapR: g.R ?? 0 };
  };
  const fin = JSON.parse(fs.readFileSync('src/__solve__/out-final.json', 'utf8')) as Record<string, { rows: Rows }>;
  const sideMiss = (JSON.parse(fs.readFileSync('src/__solve__/out-sidemiss.json', 'utf8')) as Record<string, Rows>)['side 0.94 0.07'];
  const cross = JSON.parse(fs.readFileSync('src/__solve__/out-cross3.json', 'utf8')) as Record<string, Rows>;
  const paths: Record<string, Rows> = {
    side60: fin.side60.rows, side70: fin.side70.rows, side72: fin.side72.rows, sideMiss72: sideMiss,
    cross52: cross['0.05-0.25-0.55-cross52'], crossMiss52: cross['0.05-0.25-0.55-crossMiss52'],
  };
  // The correction at the worst pose: the side miss near its end.
  const worst = paths.sideMiss72;
  poseWith(worst, 0.92, [0, 0, 0]);
  console.log('worst, uncorrected:', JSON.stringify(measure()));
  let best: { adj: [number, number, number]; cost: number; m: ReturnType<typeof measure> } | null = null;
  const front: Record<string, { gap: number; adj: number[] }> = {};
  const poseW = (adj: number[]): void => {
    const bb = poseRows(worst, 0.92);
    const j = { ...bb.joints } as Record<string, { flex?: number; abduct?: number; twist?: number }>;
    j.shoulderL = { flex: A.shoulder[0] + (adj[3] ?? 0), abduct: A.shoulder[1] + adj[0], twist: A.shoulder[2] };
    j.wristL = { flex: A.wrist[0] + adj[1], abduct: A.wrist[1] + adj[2], twist: A.wrist[2] + (adj[4] ?? 0) };
    m.s.setPose(j as never, bb.drop, bb.shift);
  };
  for (const a0 of [0]) for (const bF of [-8, -4, 0, 2, 4, 6, 8]) for (const g of [-14, -12, -10, -8, -6, -4, 0]) for (const sf of [0]) for (const tw of [0, 4, 8, 12]) {
    const adj = [a0, bF, g, sf, tw];
    poseW(adj);
    const mm = measure();
    const bucket = mm.pen >= -0.0015 ? 'pen>=-0.15' : mm.pen >= -0.002 ? 'pen>=-0.2' : mm.pen >= -0.003 ? 'pen>=-0.3' : 'worse';
    if (!front[bucket] || mm.gap < front[bucket].gap) front[bucket] = { gap: mm.gap, adj };
    if (mm.gap <= GAP && mm.pen >= PEN) {
      const cost = Math.abs(a0) * 2 + (Math.abs(bF) + Math.abs(g) + Math.abs(tw)) / 3 + Math.abs(sf);
      if (!best || cost < best.cost) best = { adj: adj as unknown as [number, number, number], cost, m: mm };
    }
  }
  console.log('best gap by penetration:', JSON.stringify(front));
  console.log('correction at the worst pose:', JSON.stringify(best));
  if (!best) return;
  const wristAdj: [number, number, number] = [best.adj[1], best.adj[2], (best.adj as unknown as number[])[4]];
  const out: Record<string, Rows> = {};
  for (const [name, rows0] of Object.entries(paths)) {
    const base = rows0.map((r) => r.slice(0, 15));
    const n = base.length - 1;
    const ws = base.map((_, i) => {
      if (i === 0) return 0;
      const ok = (w: number): boolean => { poseWith(base, i / n, [wristAdj[0] * w, wristAdj[1] * w, wristAdj[2] * w]); const mm = measure(); return mm.gap <= GAP && mm.pen >= PEN; };
      if (ok(0)) return 0;
      let lo = 0; let hi = 1.3;
      for (let k = 0; k < 14; k += 1) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
      return hi;
    });
    const rows = base.map((r, i) => [...r, wristAdj[0] * ws[i], wristAdj[1] * ws[i], wristAdj[2] * ws[i]]);
    // Densely, interpolating the correction linearly between rows (the kit's Catmull-Rom is close to it).
    let gMax = 0; let gMin = 9; let pMin = 9; let at = 0;
    for (let i = 0; i <= 96; i += 1) {
      const p = i / 96;
      const x = p * n; const k = Math.min(n - 1, Math.floor(x)); const t = x - k;
      const adj: [number, number, number] = [0, 1, 2].map((c) => rows[k][15 + c] + (rows[k + 1][15 + c] - rows[k][15 + c]) * t) as [number, number, number];
      poseWith(base, p, adj);
      const mm = measure();
      gMax = Math.max(gMax, mm.gap, mm.gapR); gMin = Math.min(gMin, mm.gap, mm.gapR);
      if (mm.pen < pMin) { pMin = mm.pen; at = p; }
    }
    console.log(`${name}: w ${ws.map((w) => w.toFixed(2)).join(' ')} → palm gap ${f(gMin * 100)}–${f(gMax * 100)} cm, deepest hand point ${f(pMin * 100)} cm (p ${f(at)})`);
    out[name] = rows;
  }
  fs.writeFileSync('src/__solve__/out-l2-final2.json', JSON.stringify(out));
}, 3600000);
