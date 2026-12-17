// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model } from './rig';
import { Palm } from './skin';
import { stapuAlong, type StapuAnyPath } from '../components/games/shared/instruction-scene/clips/stapu-shared';

it('hand and forearm into the skin, along every L2 path', async () => {
  const m = new Model(); await m.init();
  const palm = new Palm(m);
  const arm: Record<'L' | 'R', [THREE.SkinnedMesh, number][]> = { L: [], R: [] };
  m.s.b.root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh; if (!mesh.isSkinnedMesh) return;
    const si = mesh.geometry.getAttribute('skinIndex'); const sw = mesh.geometry.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i += 2) {
      let best = 0; let bw = -1;
      for (let k = 0; k < 4; k += 1) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      const n = mesh.skeleton.bones[best].name;
      for (const s of ['L', 'R'] as const) if (new RegExp(`${s}_(Forearm|Hand|Finger)`).test(n)) arm[s].push([mesh, i]);
    }
  });
  for (const path of ['side', 'cross', 'side60', 'side70', 'side72', 'sideMiss72', 'cross52', 'crossMiss52'] as StapuAnyPath[]) {
    let worst = { d: 9, p: 0, s: '' };
    for (let i = 0; i <= 24; i += 1) {
      const p = i / 24;
      const bd = stapuAlong('R', path, p);
      m.s.setPose(bd.joints, bd.drop, bd.shift);
      palm.refresh();
      const pelvis = m.s.b.at('pelvis');
      const axis = new THREE.Vector3(pelvis.x, 0, 0.11939 - 0.02);
      for (const s of ['L', 'R'] as const) for (const [mesh, k] of arm[s]) {
        const q = palm.signed(mesh.getVertexPosition(k, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), axis);
        if (q !== null && q < worst.d) worst = { d: q, p, s };
      }
    }
    console.log(`${path}: deepest hand/forearm point ${(worst.d * 100).toFixed(2)} cm (${worst.s} hand, p ${worst.p.toFixed(2)})`);
  }
}, 900000);
