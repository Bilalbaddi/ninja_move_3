// Throwaway: free-leg vertices inside the standing leg (ray parity), and the bone-line crossing margin.
import * as THREE from 'three';
import type { Model } from './rig';

export class Parity {
  private tris: [THREE.SkinnedMesh, number, number, number][] = [];
  private freeV: [THREE.SkinnedMesh, number][] = [];
  constructor(private readonly m: Model) {
    m.s.b.root.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh; if (!mesh.isSkinnedMesh) return;
      const si = mesh.geometry.getAttribute('skinIndex'); const sw = mesh.geometry.getAttribute('skinWeight');
      const dom = (i: number): string => { let best = 0; let bw = -1; for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } return mesh.skeleton.bones[best].name; };
      const idx = mesh.geometry.getIndex();
      const count = idx ? idx.count : si.count;
      const isStand = (n: string): boolean => /R_(Thigh|Calf|Foot|Toe)/.test(n);
      for (let t = 0; t < count; t += 3) {
        const i0 = idx ? idx.getX(t) : t; const i1 = idx ? idx.getX(t + 1) : t + 1; const i2 = idx ? idx.getX(t + 2) : t + 2;
        if (isStand(dom(i0)) || isStand(dom(i1)) || isStand(dom(i2))) this.tris.push([mesh, i0, i1, i2]);
      }
      for (let i = 0; i < si.count; i += 1) if (/L_(Thigh|Calf|Foot|Toe)/.test(dom(i))) this.freeV.push([mesh, i]);
    });
  }
  /** Inside count and depths (m), at the current pose. `every` thins the free vertices. */
  inside(every = 1): { n: number; median: number; max: number } {
    const T = this.tris.map(([mesh, a, b, c]) => [
      mesh.getVertexPosition(a, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),
      mesh.getVertexPosition(b, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),
      mesh.getVertexPosition(c, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld),
    ] as const);
    const box = new THREE.Box3(); for (const [a, b, c] of T) box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
    const hipF = this.m.s.b.at('hipL');
    const ray = new THREE.Ray(); const hit = new THREE.Vector3();
    const depths: number[] = [];
    const dirs = [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0.0, -0.6, 0.8).normalize()];
    this.freeV.forEach(([mesh, i], k) => {
      if (k % every) return;
      const p = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
      if (!box.containsPoint(p) || p.distanceTo(hipF) < 0.1) return;
      let odd = 0;
      for (const dir of dirs) {
        ray.set(p, dir);
        let c = 0;
        for (const [a, b, cc] of T) if (ray.intersectTriangle(a as THREE.Vector3, b as THREE.Vector3, cc as THREE.Vector3, false, hit)) c += 1;
        if (c % 2 === 1) odd += 1;
      }
      if (odd < 2) return;
      let best = Infinity; const tri = new THREE.Triangle(); const q = new THREE.Vector3();
      for (const [a, b, c] of T) { tri.set(a, b, c); tri.closestPointToPoint(p, q); best = Math.min(best, p.distanceTo(q)); }
      depths.push(best);
    });
    depths.sort((x, y) => x - y);
    return { n: depths.length, median: depths.length ? depths[depths.length >> 1] : 0, max: depths.length ? depths[depths.length - 1] : 0 };
  }
  /** The free (left) leg's z minus the standing (right) leg's at each x crossing of the bone lines; min over crossings. */
  front(): number {
    const b = this.m.s.b;
    const F = [b.at('hipL'), b.at('kneeL'), b.at('ankleL')];
    const S = [b.at('hipR'), b.at('kneeR'), b.at('ankleR')];
    const atY = (P: THREE.Vector3[], y: number): THREE.Vector3 | null => {
      for (let i = 0; i < 2; i += 1) { const p = P[i]; const q = P[i + 1]; if ((p.y - y) * (q.y - y) <= 0 && p.y !== q.y) return p.clone().lerp(q, (p.y - y) / (p.y - q.y)); }
      return null;
    };
    let prev: number | null = null; let worst = Infinity;
    for (let i = 0; i <= 60; i += 1) {
      const y = F[2].y + (Math.min(F[0].y, S[0].y) - F[2].y) * (i / 60);
      const f = atY(F, y); const s = atY(S, y); if (!f || !s) continue;
      const dx = f.x - s.x;
      if (prev !== null && Math.sign(dx) !== Math.sign(prev)) worst = Math.min(worst, f.z - s.z);
      prev = dx;
    }
    return worst;
  }
}
