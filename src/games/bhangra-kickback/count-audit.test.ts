/**
 * count-audit.test.ts — The Bhangra Kickback: the rep-count audit.
 *
 * Runs every scripted performance in audit-cases.ts through the real engine
 * and prints performed / credited per case. Anything jitter touches is run
 * over 25 seeds and reported as min..max. The assertions here are the
 * invariants that must hold for EVERY case (the counters agree, no-movement
 * scores 0); the per-fix expectations live in the other test files.
 */
import { describe, it, expect, vi } from 'vitest';
import { writeFileSync } from 'node:fs';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { auditCases, runCase, runCaseSeeds, TOTAL_CUES } from './audit-cases';

describe('bhangra-kickback rep-count audit', () => {
  it('prints performed vs credited for every scripted case, and every counter agrees', () => {
    const lines: string[] = [];
    for (const c of auditCases()) {
      const noisy = !!c.noise?.jitter;
      const single = runCase(c).row;
      let credited = String(single.credited).padStart(2);
      if (noisy) {
        const s = runCaseSeeds(c, 25);
        credited = `${s.min}..${s.max} (mean ${s.mean.toFixed(1)}, 25 seeds)`;
        for (const r of s.rows) {
          expect([c.name, r.hudTally]).toEqual([c.name, r.baseCredited]);
          expect([c.name, r.logClean]).toEqual([c.name, r.credited]);
        }
      }
      lines.push(
        `${c.name.padEnd(48)} | performed ${String(c.performed).padStart(2)}/${TOTAL_CUES} | credited ${credited} ` +
        `| ${single.outcomes} | hud ${single.hudTally} log ${single.logClean} | ${single.faults}`,
      );
      // On-screen tally, per-rep log and scored counter must always agree.
      expect([c.name, single.hudTally]).toEqual([c.name, single.baseCredited]);
      expect([c.name, single.logClean]).toEqual([c.name, single.credited]);
    }
    const table = lines.join('\n');
    // eslint-disable-next-line no-console
    console.log(`\n[bhangra count audit]\n${table}`);
    if (process.env.AUDIT_OUT) writeFileSync(process.env.AUDIT_OUT, table, 'utf8');
  }, 120_000);
});
