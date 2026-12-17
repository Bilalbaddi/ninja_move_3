// @vitest-environment node
import { it } from 'vitest';
import fs from 'node:fs';
import { Model } from './rig';
import { Palm } from './skin';
import { poseRows, type Rows } from './paths';
import { STAPU_HANDS_ON_HIPS } from '../components/games/shared/instruction-scene/clips/stapu-shared';
import type { JointId } from '../components/games/shared/instruction-scene/rig-map';

const f = (v: number, d = 2): string => v.toFixed(d);
const TARGET = 0.0085;

it('the free-side palm follows the skin: shoulder abduction per row', async () => {
  const m = new Model(); await m.init();
  const palm = new Palm(m);
  const fin = JSON.parse(fs.readFileSync('src/__solve__/out-final.json', 'utf8')) as Record<string, { rows: Rows }>;
  const sideMiss = (JSON.parse(fs.readFileSync('src/__solve__/out-sidemiss.json', 'utf8')) as Record<string, Rows>)['side 0.94 0.07'];
  const cross = JSON.parse(fs.readFileSync('src/__solve__/out-cross2-0.1-0.0825-15-0.06.json', 'utf8')) as Record<string, Rows>;
  const paths: Record<string, Rows> = {
    side60: fin.side60.rows, side70: fin.side70.rows, side72: fin.side72.rows, sideMiss72: sideMiss, cross52: cross.cross52, crossMiss52: cross.crossMiss52,
  };
  const poseWith = (rows: Rows, p: number, alpha: number): void => {
    const b = poseRows(rows, p);
    const j = { ...b.joints } as Record<string, { flex?: number; abduct?: number; twist?: number }>;
    j.shoulderL = { flex: STAPU_HANDS_ON_HIPS.shoulder[0], abduct: STAPU_HANDS_ON_HIPS.shoulder[1] + alpha, twist: STAPU_HANDS_ON_HIPS.shoulder[2] };
    m.s.setPose(j as never, b.drop, b.shift);
  };
  const out: Record<string, Rows> = {};
  for (const [name, rows0] of Object.entries(paths)) {
    const n = rows0.length - 1;
    const alphas = rows0.map((_, i) => {
      if (i === 0) return 0;
      poseWith(rows0, i / n, 0);
      const g0 = palm.gaps().L ?? 0;
      if (g0 <= TARGET) return 0;
      let lo = -4; let hi = 0;
      for (let k = 0; k < 18; k += 1) {
        const mid = (lo + hi) / 2;
        poseWith(rows0, i / n, mid);
        if ((palm.gaps().L ?? 0) > TARGET) hi = mid; else lo = mid;
      }
      return (lo + hi) / 2;
    });
    const rows = rows0.map((r, i) => [...r, alphas[i]]);
    // Densely, with the angle interpolated as the kit will.
    let gMax = 0; let gMin = 9; let wrist = 0;
    for (let i = 0; i <= 96; i += 1) {
      const p = i / 96;
      const v = rows.length; void v;
      const xs = rows.map((r) => [r[15]]);
      const x = Math.max(0, Math.min(1, p)) * (rows.length - 1);
      const k = Math.min(rows.length - 2, Math.floor(x)); const t = x - k;
      const a = xs[k][0] + (xs[k + 1][0] - xs[k][0]) * t;
      poseWith(rows0, p, a);
      const g = palm.gaps();
      gMax = Math.max(gMax, g.L ?? 0, g.R ?? 0); gMin = Math.min(gMin, g.L ?? 9, g.R ?? 9);
      void (null as unknown as JointId);
    }
    poseWith(rows0, 0, 0);
    const w0 = m.s.b.at('wristL').sub(m.s.b.at('pelvis'));
    poseWith(rows0, 1, alphas[n]);
    wrist = m.s.b.at('wristL').sub(m.s.b.at('pelvis')).distanceTo(w0);
    console.log(`${name}: alpha ${alphas.map((a) => a.toFixed(2)).join(' ')} → palm gap ${f(gMin * 100)}–${f(gMax * 100)} cm; wrist moves ${f(wrist * 100)} cm at the end`);
    out[name] = rows;
  }
  fs.writeFileSync('src/__solve__/out-l2-final.json', JSON.stringify(out));
}, 3600000);
