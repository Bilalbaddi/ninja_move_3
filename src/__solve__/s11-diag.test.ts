// @vitest-environment node
import { it } from 'vitest';
import * as THREE from 'three';
import { Model } from './rig';
import { Palm } from './skin';
import { stapuAlong, stapuOneLeg, type StapuAnyPath } from '../components/games/shared/instruction-scene/clips/stapu-shared';
import type { JointId } from '../components/games/shared/instruction-scene/rig-map';

const f = (v: number | null, d = 2): string => (v === null ? '—' : v.toFixed(d));

it('palm gaps and the crossing along the L2 paths', async () => {
  const m = new Model(); await m.init();
  const palm = new Palm(m);
  const b = m.s.b;
  const inFront = (): string => {
    const F = [b.at('hipL'), b.at('kneeL'), b.at('ankleL')];
    const S = [b.at('hipR'), b.at('kneeR'), b.at('ankleR')];
    const atY = (P: THREE.Vector3[], y: number): THREE.Vector3 | null => {
      for (let i = 0; i < 2; i += 1) { const p = P[i]; const q = P[i + 1]; if ((p.y - y) * (q.y - y) <= 0 && p.y !== q.y) return p.clone().lerp(q, (p.y - y) / (p.y - q.y)); }
      return null;
    };
    let prev: number | null = null;
    const hits: string[] = [];
    for (let i = 0; i <= 60; i += 1) {
      const y = F[2].y + (Math.min(F[0].y, S[0].y) - F[2].y) * (i / 60);
      const fp = atY(F, y); const sp = atY(S, y); if (!fp || !sp) continue;
      const dx = fp.x - sp.x;
      if (prev !== null && Math.sign(dx) !== Math.sign(prev)) hits.push(`y ${(y * 100).toFixed(0)}cm ${fp.z > sp.z ? 'front' : 'BEHIND'} by ${((fp.z - sp.z) * 100).toFixed(1)}cm`);
      prev = dx;
    }
    return hits.join('; ') || 'no crossing';
  };
  const home = stapuOneLeg('R', 'settle', 1);
  m.s.setPose(home.joints, home.drop, home.shift);
  const g0 = palm.gaps();
  console.log(`home: palm gap L ${f(g0.L && g0.L * 100)} cm, R ${f(g0.R && g0.R * 100)} cm`);
  for (const path of ['side', 'cross', 'side60', 'side70', 'side72', 'sideMiss72', 'cross52', 'crossMiss52'] as StapuAnyPath[]) {
    const line: string[] = [];
    for (const p of [0.5, 0.7, 0.85, 0.95, 1]) {
      const bd = stapuAlong('R', path, p);
      m.s.setPose(bd.joints, bd.drop, bd.shift);
      const g = palm.gaps();
      line.push(`${p}: L ${f(g.L && g.L * 100)} R ${f(g.R && g.R * 100)}${path.startsWith('cross') && p >= 0.85 ? ` [${inFront()}]` : ''}`);
    }
    console.log(`${path}: ${line.join(' | ')}`);
  }
  void (null as unknown as JointId);
}, 600000);
