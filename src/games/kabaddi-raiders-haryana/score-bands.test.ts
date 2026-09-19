/**
 * score-bands.test.ts — The Kabaddi Raiders (Prompt D-bis R4): what displayScore does a
 * realistic patient get, against the config's age bands?
 *
 * REPORTS, does not gate: the bands are a clinical judgement (Govind's), so this only prints
 * the table (`R4_OUT=<file>`) and asserts the sane things — more reps never scores less.
 * A patient completing `p` of the reps is modelled as one who performs a cue's rep when the
 * running total of p x (cues so far) ticks up: evenly spread misses, a comfortable clean rep
 * otherwise, driven through the real engine so the streak collectibles come out as they would.
 */
import { describe, it, expect, vi } from 'vitest';
import { writeFileSync } from 'node:fs';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { planReps, levelAt, buildFrames } from '@/lib/testing/rep-scenarios';
import { runFrames } from '@/lib/testing/session-replay';
import { CUE_TIMES, TOTAL_CUES, TARGET_TUCK_FRAC, normalShape, createEngineFor } from './audit-cases';
import { fixtureCalibrationData, supinePose } from './test-helpers';
import { computeKabaddiRaidersScore } from './scoring';
import { kabaddiRaidersHaryanaConfig } from '@/config/games/kabaddi-raiders-haryana.config';
import type { RawGameData } from './types';

export const PATIENTS = [
  { name: 'comfortable (~80% of reps)', p: 0.8 },
  { name: 'slower (~55%)', p: 0.55 },
  { name: 'struggling (~30%)', p: 0.3 },
] as const;
export const AGES = [45, 60, 75] as const;

const bandOf = (age: number) => kabaddiRaidersHaryanaConfig.scoring.bands.find((b) => age >= b.ageMin && age <= b.ageMax)!;
const label = (score: number, b: ReturnType<typeof bandOf>) =>
  score >= b.excellent ? 'excellent' : score >= b.good ? 'good' : score >= b.fair ? 'fair' : score >= b.poor ? 'poor' : 'below poor';

function rawFor(p: number): RawGameData {
  const does = (k: number) => Math.floor((k + 1) * p + 1e-9) > Math.floor(k * p + 1e-9);
  const plan = planReps(CUE_TIMES, (k) => (does(k) ? normalShape(k, 1.5) : null));
  const frames = buildFrames((t) => {
    const { level, cue } = levelAt(plan, t);
    return cue < 0 ? supinePose({ tuckFrac: 0 }) : supinePose({ tuckFrac: level * TARGET_TUCK_FRAC });
  });
  return runFrames<ReturnType<typeof fixtureCalibrationData>, RawGameData>(createEngineFor, fixtureCalibrationData(), frames).raw!;
}

describe('R4: simulated displayScore against the age bands (Kabaddi)', () => {
  const runs = PATIENTS.map((pt) => ({ pt, raw: rawFor(pt.p) }));

  it('prints the table, and more reps never scores less', () => {
    const lines = ['KABADDI  patient | reps credited/offered | base+bonus | age -> displayScore [band label] (bands: excellent/good/fair/poor)'];
    for (const { pt, raw } of runs) {
      const cells = AGES.map((age) => {
        const s = computeKabaddiRaidersScore(raw, age).displayScore;
        const b = bandOf(age);
        return `${age}: ${s.toFixed(1)} [${label(s, b)}; ${b.excellent}/${b.good}/${b.fair}/${b.poor}]`;
      });
      lines.push(`${pt.name.padEnd(28)} | ${raw.creditedRepsTotal}/${raw.repOpportunitiesTotal} | ${raw.baseScore}+${raw.bonusScore} | ${cells.join('  ')}`);
    }
    if (process.env.R4_OUT) writeFileSync(process.env.R4_OUT, `${lines.join('\n')}\n`, 'utf8');
    for (const age of AGES) {
      const scores = runs.map(({ raw }) => computeKabaddiRaidersScore(raw, age).displayScore);
      expect(scores[0]).toBeGreaterThanOrEqual(scores[1]);
      expect(scores[1]).toBeGreaterThanOrEqual(scores[2]);
    }
    expect(TOTAL_CUES).toBeGreaterThan(0);
  });
});
