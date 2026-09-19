/**
 * performed-vs-credited.test.ts — The Kabaddi Raiders of Haryana.
 *
 * Drives the REAL, unmodified activity.ts with a patient who performs a
 * continuous, self-paced reverse-crunch tuck for the full 30 s — NOT a trace
 * that follows the cue schedule — and reports, for every combination of pace,
 * range, lowering time and resting-position offset:
 *
 *   mv   movements physically performed in the trace
 *   rch  of those, how many actually reached the marker
 *   cred reps the engine credited (base + Final Raid)
 *   cued rep opportunities the game offered (base + Final Raid)
 *   faults  the per-rep log's fault-reason histogram
 *
 * The resting offset is expressed as a fraction of the marker's reach, using the
 * same fractions as Bhangra's 0.08 / 0.18 / 0.30 thigh-lengths.
 */
import { describe, it, expect, vi } from 'vitest';
import { writeFileSync } from 'node:fs';

vi.mock('./audio', () => ({
  sfxMarkerAppear: vi.fn(), sfxTuckScored: vi.fn(), sfxMomentumFault: vi.fn(),
  sfxRaidPointCollected: vi.fn(), sfxFinalRaidStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import {
  planSelfPaced, selfPacedAt, SELF_PACED_GRID, REST_OFFSET_TARGET_FRACS,
} from '@/lib/testing/self-paced';
import { TOTAL_CUES, TARGET_TUCK_FRAC, runCase, type AuditCase, type AuditRow } from './audit-cases';
import { supinePose } from './test-helpers';

const UNTIL_MS = 30000;
const RISE_MS = 500;
const HOLD_MS = 150;

export interface GridRow extends AuditRow {
  rpm: number; range: number; lowerMs: number; restOffsetFrac: number;
  moved: number; reached: number; cued: number;
}

export function runGrid(): GridRow[] {
  const rows: GridRow[] = [];
  for (const restFrac of REST_OFFSET_TARGET_FRACS) {
    for (const rpm of SELF_PACED_GRID.rpm) {
      for (const range of SELF_PACED_GRID.range) {
        for (const lowerMs of SELF_PACED_GRID.lowerMs) {
          const plan = planSelfPaced({ rpm, riseMs: RISE_MS, holdMs: HOLD_MS, lowerMs, untilMs: UNTIL_MS });
          const poseAt = (t: number) => {
            const { level } = selfPacedAt(plan, t);
            return supinePose({ tuckFrac: (restFrac + level * range) * TARGET_TUCK_FRAC });
          };
          const c: AuditCase = { name: `rpm${rpm} r${range} l${lowerMs} o${restFrac.toFixed(2)}`, performed: plan.length, poseAt };
          const { row } = runCase(c);
          const reached = restFrac + range >= 1 - 1e-9 ? plan.length : 0;
          rows.push({ ...row, rpm, range, lowerMs, restOffsetFrac: restFrac, moved: plan.length, reached, cued: TOTAL_CUES });
        }
      }
    }
  }
  return rows;
}

export function formatGrid(rows: readonly GridRow[]): string {
  const head = 'rest(frac) rpm range lower |  mv rch cred cued | faults';
  const lines = rows.map((r) =>
    `${r.restOffsetFrac.toFixed(2).padStart(10)} ${String(r.rpm).padStart(3)} ${String(Math.round(r.range * 100)).padStart(4)}% ${String(r.lowerMs).padStart(5)} | `
    + `${String(r.moved).padStart(3)} ${String(r.reached).padStart(3)} ${String(r.credited).padStart(4)} ${String(r.cued).padStart(4)} | ${r.faults}`);
  return [head, ...lines].join('\n');
}

describe('performed vs credited — self-paced patient, full 30 s (Kabaddi)', () => {
  it('prints the table', () => {
    const rows = runGrid();
    const table = `KABADDI performed-vs-credited (${rows.length} combinations)\n${formatGrid(rows)}\n`;
    if (process.env.PVC_OUT) writeFileSync(process.env.PVC_OUT, table, 'utf8');
    expect(rows).toHaveLength(3 * 4 * 4 * REST_OFFSET_TARGET_FRACS.length);
    for (const r of rows) expect(r.credited).toBeLessThanOrEqual(r.cued);
  }, 120_000);
});
