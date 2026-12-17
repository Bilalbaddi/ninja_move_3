// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model } from './rig';
import { Clear } from './clear';
import { stapuAlong, type StapuAnyPath } from '../components/games/shared/instruction-scene/clips/stapu-shared';

/**
 * Free-leg vertices INSIDE the standing leg: for each free vertex, the nearest point on the standing
 * leg's bone segments (hip-knee, knee-ankle) and the standing skin's own radius around that point
 * (the nearest standing vertices' distance from the same bone point, in the same direction).
 */
it('free leg inside the standing leg?', async () => {
  const m = new Model(); await m.init();
  const c = new Clear(m);
  const b = m.s.b;
  const segPt = (p: THREE.Vector3, a: THREE.Vector3, q: THREE.Vector3): { pt: THREE.Vector3; t: number } => {
    const ab = q.clone().sub(a); const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
    return { pt: a.clone().addScaledVector(ab, t), t };
  };
  const check = (label: string): string => {
    const H = b.at('hipR'); const K = b.at('kneeR'); const A = b.at('ankleR');
    const hF = b.at('hipL');
    const stand = c.pts('legR', 1).filter((p) => p.distanceTo(H) > 0.1);
    const free = c.pts('legL', 1).filter((p) => p.distanceTo(hF) > 0.12);
    // Standing skin in bins along each segment and around it: radius per (segment, t bin, angle bin).
    const ax = (s: number) => (s === 0 ? K.clone().sub(H) : A.clone().sub(K)).normalize();
    const ref = new THREE.Vector3(1, 0, 0);
    const bins = new Map<string, number>();
    const binOf = (p: THREE.Vector3): { key: string; r: number } => {
      const s0 = segPt(p, H, K); const s1 = segPt(p, K, A);
      const d0 = p.distanceTo(s0.pt); const d1 = p.distanceTo(s1.pt);
      const s = d0 <= d1 ? 0 : 1; const sp = s === 0 ? s0 : s1;
      const radial = p.clone().sub(sp.pt);
      const a = ax(s); const u = ref.clone().sub(a.clone().multiplyScalar(ref.dot(a))).normalize(); const v = a.clone().cross(u);
      const ang = Math.atan2(radial.dot(v), radial.dot(u));
      return { key: `${s}:${Math.floor(sp.t * 20)}:${Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 16)}`, r: radial.length() };
    };
    for (const p of stand) { const { key, r } = binOf(p); bins.set(key, Math.max(bins.get(key) ?? 0, r)); }
    let inside = 0; let deepest = 0; let where = '';
    for (const p of free) {
      const { key, r } = binOf(p);
      const R = bins.get(key);
      if (R !== undefined && r < R - 0.003) { inside += 1; if (R - r > deepest) { deepest = R - r; where = `${(p.y * 100).toFixed(0)}cm up`; } }
    }
    return `${label}: free-leg vertices inside the standing leg ${inside} (deepest ${(deepest * 100).toFixed(1)} cm at ${where || '—'})`;
  };
  for (const path of ['cross', 'cross52', 'crossMiss52', 'side72'] as StapuAnyPath[]) {
    for (const p of [0.5, 0.7, 0.85, 0.95, 1]) {
      const bd = stapuAlong('R', path, p);
      m.s.setPose(bd.joints, bd.drop, bd.shift);
      console.log(check(`${path} p ${p}`));
    }
  }
}, 600000);
