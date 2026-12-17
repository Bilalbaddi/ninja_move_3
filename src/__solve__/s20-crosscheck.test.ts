// @vitest-environment node
import { it } from 'vitest';
import fs from 'node:fs';
import { Model } from './rig';
import { poseRows, smooth, type Rows } from './paths';
import { simAttempt } from './enginesim';
import { stapuStart, stapuOneLeg } from '../components/games/shared/instruction-scene/clips/stapu-shared';

it('the chosen cross paths through the engine, stretched', async () => {
  const m = new Model(); await m.init();
  const all = JSON.parse(fs.readFileSync('src/__solve__/out-cross3.json', 'utf8')) as Record<string, Rows>;
  const startPose = (): void => { const s = stapuStart(); m.s.setPose(s.joints, s.drop, s.shift); };
  for (const [key, d, hold] of [['L1cross', 0.5, 150], ['0.05-0.25-0.55-crossMiss52', 0.7, 0], ['0.05-0.25-0.55-cross52', 0.6, 150], ['0.035-0.22-0.55-cross52', 0.6, 150]] as const) {
    const rows = all[key];
    const at = (p: number) => (key === 'L1cross' ? stapuOneLeg('R', 'cross', p) : poseRows(rows, p));
    const res: string[] = [];
    for (const R of [560, 800, 1000, 1300]) {
      const pose = (t: number): void => {
        let p = 0;
        if (t >= 1000 && t < 1000 + R) p = smooth((t - 1000) / R);
        else if (t >= 1000 + R && t < 1000 + R + hold) p = 1;
        else if (t >= 1000 + R + hold && t < 1000 + 2 * R + hold) p = smooth(1 - (t - 1000 - R - hold) / R);
        const b = at(p); m.s.setPose(b.joints, b.drop, b.shift);
      };
      const sim = simAttempt(m, startPose, pose, 1000 + 2 * R + hold + 1200, 'cross', d);
      res.push(`${R}: ${sim.outcome}${sim.slips.length ? ` (${sim.slips.join(',')})` : ''} low ${sim.lowMs}`);
    }
    console.log(`${key}: ${res.join(' | ')}`);
  }
}, 900000);
