// @vitest-environment node
import { it } from 'vitest';
import { Model } from './rig';
import { poseRows } from './paths';
import fs from 'node:fs';
import { phoneView } from '../components/games/shared/instruction-scene/clips/stapu-shared';

const f = (v: number, d = 3): string => v.toFixed(d);
const smooth = (u: number): number => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };

it('miss: apparent toe height and time in the floor band', async () => {
  const m = new Model(); await m.init();
  const floorQ = (phoneView(m.tip.L).y + phoneView(m.tip.R).y) / 2;
  const appH = (): number => (floorQ - phoneView(m.tipOf('L')).y) / m.LL2;
  const out = JSON.parse(fs.readFileSync(process.env.ROWS ?? 'src/__solve__/out-final.json', 'utf8')) as Record<string, { rows: number[][] }>;
  for (const name of ['sideMiss72', 'crossMiss52']) {
    const rows = out[name].rows;
    const line: string[] = [];
    for (const p of [0.85, 0.9, 0.93, 0.95, 0.97, 0.99, 1]) {
      const b = poseRows(rows, p); m.s.setPose(b.joints, b.drop, b.shift);
      line.push(`${p}: true ${f(m.toeLow('L') * 100, 1)}cm app ${f(appH() * 79.8, 1)}cm`);
    }
    // Out 800 ms, straight back 800 ms, smoothstep each way: ms with apparent height <= 0.08 LL.
    let ms = 0;
    for (let t = 0; t <= 1600; t += 5) {
      const p = t <= 800 ? smooth(t / 800) : smooth(1 - (t - 800) / 800);
      const b = poseRows(rows, p); m.s.setPose(b.joints, b.drop, b.shift);
      if (appH() <= 0.08) ms += 5;
    }
    console.log(`${name}: in the floor band ${ms} ms;  ${line.join(' | ')}`);
  }
}, 600000);
