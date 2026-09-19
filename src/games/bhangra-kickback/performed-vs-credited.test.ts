/**
 * performed-vs-credited.test.ts — The Bhangra Kickback.
 *
 * Drives the REAL, unmodified activity.ts with a patient who performs a
 * continuous, self-paced kickback for the full 30 s — NOT a trace that follows
 * the cue schedule — and reports, for every combination of pace, range,
 * lowering time and resting-position offset:
 *
 *   mv   movements physically performed in the trace
 *   rch  of those, how many actually reached the target height
 *   cred reps the engine credited (base + Baisakhi Beat)
 *   cued rep opportunities the game offered (base + Baisakhi Beat)
 *   faults  the per-rep log's fault-reason histogram
 *
 * The patient kicks whichever leg is currently marked (a self-paced patient
 * still looks at the marker), as many times as their own pace allows.
 */
import { describe, it, expect, vi } from 'vitest';
import { writeFileSync } from 'node:fs';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxKickScored: vi.fn(), sfxKickIncomplete: vi.fn(),
  sfxBeatCollected: vi.fn(), sfxBaisakhiBeatStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { standingPose } from '@/lib/testing/pose-landmarks';
import {
  planSelfPaced, selfPacedAt, cueOpenAt, SELF_PACED_GRID, REST_OFFSET_TARGET_FRACS,
} from '@/lib/testing/self-paced';
import { GAME, _legForIndex } from './activity';
import { CUE_TIMES, TOTAL_CUES, runCase, type AuditCase, type AuditRow } from './audit-cases';
import { TEST_HIP_X, TEST_HIP_Y, TEST_THIGH_LEN } from './test-helpers';

const UNTIL_MS = 30000;
const RISE_MS = 400;
const HOLD_MS = 100;

export interface GridRow extends AuditRow {
  rpm: number; range: number; lowerMs: number; restOffsetThigh: number;
  moved: number; reached: number; cued: number;
}

export function runGrid(): GridRow[] {
  const rows: GridRow[] = [];
  for (const restFrac of REST_OFFSET_TARGET_FRACS) {
    for (const rpm of SELF_PACED_GRID.rpm) {
      for (const range of SELF_PACED_GRID.range) {
        for (const lowerMs of SELF_PACED_GRID.lowerMs) {
          const plan = planSelfPaced({ rpm, riseMs: RISE_MS, holdMs: HOLD_MS, lowerMs, untilMs: UNTIL_MS });
          const restExt = restFrac * GAME.EXTENSION_TARGET_K;
          // The leg each rep uses is fixed when the rep starts: the leg marked then.
          const legOf = plan.map((r) => _legForIndex(cueOpenAt(CUE_TIMES, r.startMs)));
          const poseAt = (t: number) => {
            const { level, rep } = selfPacedAt(plan, t);
            const moving = restExt + level * range * GAME.EXTENSION_TARGET_K;
            const leg = rep >= 0 ? legOf[rep] : null;
            const ext = (l: 'LEFT' | 'RIGHT') => (leg === l ? moving : restExt) * TEST_THIGH_LEN;
            return standingPose({
              hipX: TEST_HIP_X, hipY: TEST_HIP_Y, thighLen: TEST_THIGH_LEN,
              leftKneeBack: ext('LEFT'), rightKneeBack: ext('RIGHT'),
            });
          };
          const c: AuditCase = { name: `rpm${rpm} r${range} l${lowerMs} o${restFrac.toFixed(2)}`, performed: plan.length, poseAt };
          const { row } = runCase(c);
          const reached = restExt + range * GAME.EXTENSION_TARGET_K >= GAME.EXTENSION_TARGET_K - 1e-9 ? plan.length : 0;
          rows.push({
            ...row, rpm, range, lowerMs, restOffsetThigh: restExt,
            moved: plan.length, reached, cued: TOTAL_CUES,
          });
        }
      }
    }
  }
  return rows;
}

export function formatGrid(rows: readonly GridRow[]): string {
  const head = 'rest(thigh) rpm range lower |  mv rch cred cued | faults';
  const lines = rows.map((r) =>
    `${r.restOffsetThigh.toFixed(2).padStart(10)} ${String(r.rpm).padStart(3)} ${String(Math.round(r.range * 100)).padStart(4)}% ${String(r.lowerMs).padStart(5)} | `
    + `${String(r.moved).padStart(3)} ${String(r.reached).padStart(3)} ${String(r.credited).padStart(4)} ${String(r.cued).padStart(4)} | ${r.faults}`);
  return [head, ...lines].join('\n');
}

describe('performed vs credited — self-paced patient, full 30 s (Bhangra)', () => {
  it('prints the table', () => {
    const rows = runGrid();
    const table = `BHANGRA performed-vs-credited (${rows.length} combinations)\n${formatGrid(rows)}\n`;
    if (process.env.PVC_OUT) writeFileSync(process.env.PVC_OUT, table, 'utf8');
    expect(rows).toHaveLength(3 * 4 * 4 * REST_OFFSET_TARGET_FRACS.length);
    for (const r of rows) expect(r.credited).toBeLessThanOrEqual(r.cued);
  }, 120_000);
});
