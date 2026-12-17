// Throwaway: the L1/L2 test's palm-to-skin measure, for the solver.
import * as THREE from 'three';
import type { Model } from './rig';

export class Palm {
  private a: THREE.Vector3[] = []; private b: THREE.Vector3[] = []; private c: THREE.Vector3[] = []; private n: THREE.Vector3[] = [];
  private tris: [THREE.SkinnedMesh, number, number, number][] = [];
  private grid = new Map<string, number[]>();
  private readonly cell = 0.05;
  readonly palmLocal: Record<'L' | 'R', THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  constructor(private readonly m: Model) {
    const root = m.s.b.root;
    const hands: Record<'L' | 'R', THREE.Vector3[]> = { L: [], R: [] };
    m.s.setPose({}, 0, 0);
    root.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh; if (!mesh.isSkinnedMesh) return;
      const si = mesh.geometry.getAttribute('skinIndex'); const sw = mesh.geometry.getAttribute('skinWeight');
      const dom = (i: number): string => { let best = 0; let bw = -1; for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } return mesh.skeleton.bones[best].name; };
      const idx = mesh.geometry.getIndex();
      const count = idx ? idx.count : si.count;
      const trunk = /Bip01_(Pelvis|Spine|Spine1|Spine2)$/;
      for (let t = 0; t < count; t += 3) {
        const i0 = idx ? idx.getX(t) : t; const i1 = idx ? idx.getX(t + 1) : t + 1; const i2 = idx ? idx.getX(t + 2) : t + 2;
        if (trunk.test(dom(i0)) && trunk.test(dom(i1)) && trunk.test(dom(i2))) this.tris.push([mesh, i0, i1, i2]);
      }
      for (let i = 0; i < si.count; i += 1) {
        const n = dom(i);
        for (const s of ['L', 'R'] as const) if (new RegExp(`${s}_(Hand|Finger)`).test(n)) hands[s].push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
      }
    });
    const bone = (n: string) => root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
    for (const s of ['L', 'R'] as const) {
      const W0 = bone(`Bip01_${s}_Hand`);
      const f = bone(`Bip01_${s}_Finger2`).sub(W0).normalize();
      const r = bone(`Bip01_${s}_Finger1`).sub(bone(`Bip01_${s}_Finger4`)); r.sub(f.clone().multiplyScalar(r.dot(f))).normalize();
      const palm = s === 'L' ? f.clone().cross(r) : r.clone().cross(f);
      let bp = -9; let pc = W0.clone();
      for (const p of hands[s]) {
        const d = p.clone().sub(W0); const a = d.dot(f);
        if (a < 0.035 || a > 0.06 || Math.abs(d.dot(r)) > 0.012) continue;
        if (d.dot(palm) > bp) { bp = d.dot(palm); pc = p.clone(); }
      }
      this.palmLocal[s] = root.getObjectByName(`Bip01_${s}_Hand`)!.worldToLocal(pc.clone());
    }
  }
  refresh(): void {
    this.grid.clear();
    this.tris.forEach(([m, i0, i1, i2], k) => {
      const A = m.getVertexPosition(i0, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      const B = m.getVertexPosition(i1, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      const C = m.getVertexPosition(i2, new THREE.Vector3()).applyMatrix4(m.matrixWorld);
      this.a[k] = A; this.b[k] = B; this.c[k] = C;
      this.n[k] = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
      const mn = A.clone().min(B).min(C); const mx = A.clone().max(B).max(C);
      for (let x = Math.floor(mn.x / this.cell); x <= Math.floor(mx.x / this.cell); x += 1)
        for (let y = Math.floor(mn.y / this.cell); y <= Math.floor(mx.y / this.cell); y += 1)
          for (let z = Math.floor(mn.z / this.cell); z <= Math.floor(mx.z / this.cell); z += 1) {
            const key = `${x},${y},${z}`; const l = this.grid.get(key); if (l) l.push(k); else this.grid.set(key, [k]);
          }
    });
  }
  signed(p: THREE.Vector3, axis: THREE.Vector3): number | null {
    const kx = Math.floor(p.x / this.cell); const ky = Math.floor(p.y / this.cell); const kz = Math.floor(p.z / this.cell);
    let best: { d: number; s: number } | null = null;
    const tri = new THREE.Triangle(); const q = new THREE.Vector3(); const seen = new Set<number>();
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      const l = this.grid.get(`${kx + dx},${ky + dy},${kz + dz}`); if (!l) continue;
      for (const k of l) {
        if (seen.has(k)) continue; seen.add(k);
        const cx = (this.a[k].x + this.b[k].x + this.c[k].x) / 3 - axis.x; const cz = (this.a[k].z + this.b[k].z + this.c[k].z) / 3 - axis.z;
        const rl = Math.hypot(cx, cz) || 1;
        if ((this.n[k].x * cx + this.n[k].z * cz) / rl < 0.1 && Math.abs(this.n[k].y) < 0.8) continue;
        tri.set(this.a[k], this.b[k], this.c[k]); tri.closestPointToPoint(p, q);
        const d = p.distanceTo(q);
        if (!best || d < best.d) best = { d, s: Math.sign(p.clone().sub(q).dot(this.n[k]) || 1) * d };
      }
    }
    return best ? best.s : null;
  }
  /** Palm-centre gap per hand at the current pose. */
  gaps(): Record<'L' | 'R', number | null> {
    this.refresh();
    const root = this.m.s.b.root;
    const pelvis = this.m.s.b.at('pelvis');
    const axis = new THREE.Vector3(pelvis.x, 0, 0.11939 - 0.02);
    const out = { L: null as number | null, R: null as number | null };
    for (const s of ['L', 'R'] as const) out[s] = this.signed(root.getObjectByName(`Bip01_${s}_Hand`)!.localToWorld(this.palmLocal[s].clone()), axis);
    return out;
  }
}
