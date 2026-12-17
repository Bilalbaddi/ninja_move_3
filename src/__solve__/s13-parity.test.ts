// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model } from './rig';
import { stapuAlong, type StapuAnyPath } from '../components/games/shared/instruction-scene/clips/stapu-shared';

/** Ray parity (straight down) of free-leg vertices against the standing leg's own triangles. */
it('free leg inside the standing leg, by ray parity', async () => {
  const m = new Model(); await m.init();
  const root = m.s.b.root;
  const tris: [THREE.SkinnedMesh, number, number, number][] = [];
  const freeV: [THREE.SkinnedMesh, number][] = [];
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh; if (!mesh.isSkinnedMesh) return;
    const si = mesh.geometry.getAttribute('skinIndex'); const sw = mesh.geometry.getAttribute('skinWeight');
    const dom = (i: number): string => { let best = 0; let bw = -1; for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } return mesh.skeleton.bones[best].name; };
    const idx = mesh.geometry.getIndex();
    const count = idx ? idx.count : si.count;
    const isStand = (n: string): boolean => /R_(Thigh|Calf|Foot|Toe)/.test(n);
    for (let t = 0; t < count; t += 3) {
      const i0 = idx ? idx.getX(t) : t; const i1 = idx ? idx.getX(t + 1) : t + 1; const i2 = idx ? idx.getX(t + 2) : t + 2;
      if (isStand(dom(i0)) || isStand(dom(i1)) || isStand(dom(i2))) tris.push([mesh, i0, i1, i2]);
    }
    for (let i = 0; i < si.count; i += 1) if (/L_(Thigh|Calf|Foot|Toe)/.test(dom(i))) freeV.push([mesh, i]);
  });
  const ray = new THREE.Ray(); const hit = new THREE.Vector3();
  const A = new THREE.Vector3(); const B = new THREE.Vector3(); const C = new THREE.Vector3();
  const report = (label: string): string => {
    const T = tris.map(([mesh, a, b, c]) => [
      mesh.getVertexPosition(a, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),
      mesh.getVertexPosition(b, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),
      mesh.getVertexPosition(c, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),
    ] as const);
    const hipF = m.s.b.at('hipL');
    let inside = 0; const ys: number[] = []; const depths: number[] = [];
    for (const [mesh, i] of freeV) {
      const p = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
      if (p.distanceTo(hipF) < 0.1) continue;
      let n = 0;
      for (const dir of [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0.0, -0.6, 0.8).normalize()]) {
        ray.set(p, dir);
        let k = 0;
        for (const [a, b, c] of T) {
          if (Math.max(a.y, b.y, c.y) > p.y + 0.001 && dir.y === -1 && Math.min(a.x, b.x, c.x) > p.x) continue;
          A.copy(a); B.copy(b); C.copy(c);
          if (ray.intersectTriangle(A, B, C, false, hit)) k += 1;
        }
        if (k % 2 === 1) n += 1;
      }
      if (n === 2) {
        inside += 1; ys.push(p.y);
        let best = Infinity; const tri = new THREE.Triangle(); const q = new THREE.Vector3();
        for (const [a, b, c] of T) { tri.set(a, b, c); tri.closestPointToPoint(p, q); best = Math.min(best, p.distanceTo(q)); }
        depths.push(best);
      }
    }
    depths.sort((x, y) => x - y);
    return `${label}: free-leg vertices inside (both rays) ${inside}${ys.length ? `, at ${Math.min(...ys).toFixed(2)}–${Math.max(...ys).toFixed(2)} m; depth median ${(depths[depths.length >> 1] * 100).toFixed(1)} cm, max ${(depths[depths.length - 1] * 100).toFixed(1)} cm` : ''}`;
  };
  for (const [path, p] of [['cross', 0.8], ['cross', 0.9], ['cross', 1], ['cross52', 0.8], ['cross52', 0.9], ['cross52', 1], ['crossMiss52', 1]] as [StapuAnyPath, number][]) {
    const bd = stapuAlong('R', path, p);
    m.s.setPose(bd.joints, bd.drop, bd.shift);
    console.log(report(`${path} p ${p}`));
  }
}, 1800000);
