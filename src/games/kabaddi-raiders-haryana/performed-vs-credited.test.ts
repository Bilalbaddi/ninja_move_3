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
 * The resting offset is expressed as a fraction of the marker’s reach, using the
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
import { GAME } from './activity';
import { supinePose } from './test-helpers';

const UNTIL_MS = 30000;
const RISE_MS = 500;
const HOLD_MS = 150;

export interface GridRow extends AuditRow {
  rpm: number; range: number; lowerMs: number; restOffsetFrac: number;
  moved: number; reached: number; cued: number;
  /** lower-timeouts in the base round / in the special moment (its window is shorter by spec). */
  lowerTimeoutsBase: number; lowerTimeoutsSpecial: number;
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
          const { row, result } = runCase(c);
          const lowerTimeouts = (mode: 'base' | 'special') => (result.raw?.repLog ?? []).filter((r) =>
            r.faultReason === 'lower-timeout' && (mode === 'base') === (r.mode === 'base')).length;
          const reached = restFrac + range >= 1 - 1e-9 ? plan.length : 0;
          rows.push({
            ...row, rpm, range, lowerMs, restOffsetFrac: restFrac, moved: plan.length, reached, cued: TOTAL_CUES,
            lowerTimeoutsBase: lowerTimeouts('base'), lowerTimeoutsSpecial: lowerTimeouts('special'),
          });
        }
      }
    }
  }
  return rows;
}

export function formatGrid(rows: readonly GridRow[]): string {
  const head = 'rest(frac) rpm range lower |  mv rch cred cued | lto(b/s) | faults';
  const lines = rows.map((r) =>
    `${r.restOffsetFrac.toFixed(2).padStart(10)} ${String(r.rpm).padStart(3)} ${String(Math.round(r.range * 100)).padStart(4)}% ${String(r.lowerMs).padStart(5)} | `
    + `${String(r.moved).padStart(3)} ${String(r.reached).padStart(3)} ${String(r.credited).padStart(4)} ${String(r.cued).padStart(4)} | ${r.lowerTimeoutsBase}/${r.lowerTimeoutsSpecial} | ${r.faults}`);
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

describe('performed vs credited — acceptance (Kabaddi)', () => {
  const rows = runGrid();
  const at = (off: number, r: GridRow) =>
    rows.find((x) => x.restOffsetFrac === off && x.rpm === r.rpm && x.range === r.range && x.lowerMs === r.lowerMs)!;
  const offsets = Array.from(new Set(rows.map((r) => r.restOffsetFrac))).sort((a, b) => a - b);
  const short = (r: GridRow) => at(0, r).credited - r.credited;

  it('D1: a patient who rests at half the marker’s reach loses no rep relative to one who rests flat', () => {
    for (const r of rows.filter((x) => Math.abs(x.restOffsetFrac - offsets[2]) < 1e-9)) expect(short(r)).toBeLessThanOrEqual(0);
  }, 120_000);

  it('D1 (residual, reported): at 86% of the reach — the marker only 14% above rest — at most two rows fall short, by at most two reps', () => {
    const worst = rows.filter((x) => Math.abs(x.restOffsetFrac - offsets[3]) < 1e-9 && short(x) > 0);
    expect(worst.length).toBeLessThanOrEqual(2);
    for (const r of worst) expect(short(r)).toBeLessThanOrEqual(2);
  }, 120_000);

  it('D4: no base-round rep is timed out while lowering for any lowering up to 1100 ms, at any resting offset', () => {
    for (const r of rows.filter((x) => x.lowerMs <= 1100)) expect([r.restOffsetFrac, r.rpm, r.lowerMs, r.lowerTimeoutsBase]).toEqual([r.restOffsetFrac, r.rpm, r.lowerMs, 0]);
  }, 120_000);

  it('D4: at 1600 ms a base rep times out only for a patient resting within 14% of the marker (the special moment’s own 1100 ms window is shorter by spec)', () => {
    for (const r of rows.filter((x) => x.lowerMs === 1600 && x.restOffsetFrac < 0.8)) {
      expect([r.restOffsetFrac, r.rpm, r.range, r.lowerTimeoutsBase]).toEqual([r.restOffsetFrac, r.rpm, r.range, 0]);
    }
  }, 120_000);

  it('D4: the lower windows are 1600 ms (base) and 1100 ms (special), HOLD_GRACE_MS is folded away, and the cue budget is the rebalanced one (Prompt D-bis: 10 + 6)', () => {
    expect(GAME.LOWER_WINDOW_MS).toBe(1600);
    expect(GAME.FINAL_RAID_LOWER_WINDOW_MS).toBe(1100);
    expect('HOLD_GRACE_MS' in GAME).toBe(false);
    expect(GAME.BASE_TUCK_COUNT).toBe(10);
    expect(GAME.FINAL_RAID_TUCK_COUNT).toBe(6);
    expect(TOTAL_CUES).toBe(16);
  });
});
