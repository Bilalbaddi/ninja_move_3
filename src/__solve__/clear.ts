// Throwaway: skinned-mesh leg clearance, ported from the L1 test.
import * as THREE from 'three';
import type { Model } from './rig';
import { other } from './rig';
import type { StapuSide } from '../components/games/shared/instruction-scene/clips/stapu-shared';
import type { JointId } from '../components/games/shared/instruction-scene/rig-map';

class Grid {
  private readonly cells = new Map<string, THREE.Vector3[]>();
  constructor(private readonly size: number, pts: THREE.Vector3[]) {
    for (const p of pts) { const k = this.key(p); const l = this.cells.get(k); if (l) l.push(p); else this.cells.set(k, [p]); }
  }
  private key(p: THREE.Vector3, dx = 0, dy = 0, dz = 0): string {
    return `${Math.floor(p.x / this.size) + dx},${Math.floor(p.y / this.size) + dy},${Math.floor(p.z / this.size) + dz}`;
  }
  nearest(p: THREE.Vector3): number {
    let best = this.size * this.size;
    for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
      const l = this.cells.get(this.key(p, dx, dy, dz)); if (!l) continue;
      for (const q of l) { const d = p.distanceToSquared(q); if (d < best) best = d; }
    }
    return Math.sqrt(best);
  }
}

export class Clear {
  groups: Record<string, [THREE.SkinnedMesh, number][]> = {};
  constructor(private readonly m: Model) {
    const meshes: THREE.SkinnedMesh[] = [];
    m.s.b.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    const put = (g: string, e: [THREE.SkinnedMesh, number]): void => { (this.groups[g] ??= []).push(e); };
    for (const mesh of meshes) {
      const si = mesh.geometry.getAttribute('skinIndex'); const sw = mesh.geometry.getAttribute('skinWeight');
      for (let i = 0; i < si.count; i += 1) {
        let best = 0; let bw = -1;
        for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
        const n = mesh.skeleton.bones[best].name;
        put('all', [mesh, i]);
        for (const s of ['L', 'R'] as const) {
          if (new RegExp(`${s}_(Thigh|Calf|Foot|Toe)`).test(n)) put(`leg${s}`, [mesh, i]);
          if (new RegExp(`${s}_(Calf|Foot|Toe)`).test(n)) put(`shin${s}`, [mesh, i]);
        }
        if (!/_(Thigh|Calf|Foot|Toe)/.test(n)) put('upper', [mesh, i]);
      }
    }
  }
  pts(g: string, every = 1): THREE.Vector3[] {
    return (this.groups[g] ?? []).filter((_, i) => i % every === 0).map(([mm, i]) => mm.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mm.matrixWorld));
  }
  /** Free leg vs standing leg (both > 25 cm from their hips), and free shin vs the upper body. Pose must be applied. */
  measure(st: StapuSide, every = 2): { legLow: number; legUp: number; body: number; lowest: number; where: string } {
    const fr = other(st);
    const b = this.m.s.b;
    const hF = b.at(`hip${fr}` as JointId); const hS = b.at(`hip${st}` as JointId);
    const legF = this.pts(`leg${fr}`, every); const legS = this.pts(`leg${st}`, every);
    const low = new Grid(0.06, legS.filter((p) => p.distanceTo(hS) > 0.25));
    const up = new Grid(0.06, legS.filter((p) => p.distanceTo(hS) > 0.15));
    let legLow = 0.06; let legUp = 0.06; let where = '';
    for (const p of legF) {
      const dh = p.distanceTo(hF);
      if (dh > 0.25) { const d = low.nearest(p); if (d < legLow) { legLow = d; where = `${(p.y * 100).toFixed(1)}cm up`; } }
      if (dh > 0.15) legUp = Math.min(legUp, up.nearest(p));
    }
    const upper = new Grid(0.06, this.pts('upper', 3));
    let body = 0.06;
    for (const p of this.pts(`shin${fr}`, every)) body = Math.min(body, upper.nearest(p));
    let lowest = Infinity;
    for (const p of [...legF, ...legS]) lowest = Math.min(lowest, p.y);
    return { legLow, legUp, body, lowest, where };
  }
}
