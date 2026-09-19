/**
 * copy.test.ts — patient-visible copy stays tied to the engine's constants
 * (G9), uses "activity"/"perform" wording (G6), and the report never promises
 * the unreachable 8th Frozen Crossing march (policy item: the cue schedule is
 * NOT changed; the copy uses the derived reachable count instead).
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('./audio', () => ({
  sfxMarkAppear: vi.fn(), sfxMarchScored: vi.fn(), sfxHipSagFault: vi.fn(),
  sfxCrystalCollected: vi.fn(), sfxFrozenCrossingStart: vi.fn(), playCompleteChime: vi.fn(),
  speak: vi.fn(), cancelAllSpeech: vi.fn(), playCalibrationBeep: vi.fn(), playRisingTone: vi.fn(),
}));

import { zanskarIceCrossingConfig } from '@/config/games/zanskar-ice-crossing.config';
import { ZANSKAR_ICE_CROSSING_THEME } from '@/config/games/zanskar-ice-crossing.theme';
import {
  buildReportProps, frozenCrossingStat, REPORT_CEILINGS, HALF_MARCHES,
} from '@/components/games/zanskar-ice-crossing/report-adapter';
import { GAME, REACHABLE_FROZEN_MARCHES } from './activity';
import { REACHABLE_CRYSTALS } from './scoring';
import type { RawGameData } from './types';

const WORDS: Record<number, string> = { 5: 'Five', 20: 'twenty' };

function patientStrings(node: unknown, key = '', out: string[] = []): string[] {
  if (typeof node === 'string') {
    if (!node.startsWith('/') && key !== 'id') out.push(node);
  } else if (Array.isArray(node)) node.forEach((n) => patientStrings(n, key, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) patientStrings(v, k, out);
  }
  return out;
}

const CONFIG_TEXT = patientStrings(zanskarIceCrossingConfig).join('\n');

describe('zanskar-ice-crossing config copy is tied to the engine constants (G9)', () => {
  it('the round length in the copy is GAME.DURATION_MS', () => {
    const secs = GAME.DURATION_MS / 1000;
    expect(CONFIG_TEXT).toContain(`${secs} SECONDS`);
    expect(CONFIG_TEXT).toContain(`${secs} seconds`);
    expect(zanskarIceCrossingConfig.durationSeconds).toBe(secs);
  });

  it('the march count in the copy is GAME.BASE_MARCH_COUNT (digits and words)', () => {
    expect(CONFIG_TEXT).toContain(`${GAME.BASE_MARCH_COUNT} MARCHES`);
    expect(CONFIG_TEXT).toContain(`${GAME.BASE_MARCH_COUNT} marches`);
    expect(CONFIG_TEXT).toContain(`${GAME.BASE_MARCH_COUNT} march opportunities`);
    expect(CONFIG_TEXT).toContain(`${WORDS[GAME.BASE_MARCH_COUNT]} clean marches`);
  });

  it('the streak size in the copy is GAME.STREAK_WINDOW', () => {
    expect(CONFIG_TEXT).toContain(`${WORDS[GAME.STREAK_WINDOW]} clean marches`);
  });

  it('the Frozen Crossing start and length in the copy come from GAME', () => {
    const start = GAME.FROZEN_START_MS / 1000;
    const len = (GAME.FROZEN_END_MS - GAME.FROZEN_START_MS) / 1000;
    expect(CONFIG_TEXT).toContain(`FROZEN CROSSING AT 0:${start}`);
    expect(CONFIG_TEXT).toContain(`at 0:${start}`);
    expect(CONFIG_TEXT).toContain(`${len} seconds`);
    expect(CONFIG_TEXT).toContain(`${len}-second`);
  });

  it('the copy never promises a per-crossing march count (the 8th mark is unreachable)', () => {
    expect(CONFIG_TEXT).not.toMatch(/up to 8|all 8|8 marches|8 rapid/i);
  });

  it('patient-visible copy says "activity"/"perform", not "game"/"play" (paths excluded)', () => {
    expect(CONFIG_TEXT).not.toMatch(/\bgames?\b/i);
    expect(CONFIG_TEXT).not.toMatch(/\bplay(ed|ing)?\b/i);
    // Asset URLs (/games/<slug>/audio/...) are paths, not patient-visible copy.
    const theme = JSON.stringify(ZANSKAR_ICE_CROSSING_THEME).replace(/\/games\/[A-Za-z0-9\-\/._]+/g, '');
    expect(theme).not.toMatch(/\bgames?\b/i);
  });
});

describe('zanskar-ice-crossing report copy (G9/G6)', () => {
  const raw = (frozen: number, overrides: Partial<RawGameData> = {}): RawGameData => ({
    cleanMarchesCompleted: GAME.BASE_MARCH_COUNT, hipSagFaults: 0, iceCrystalsCollected: REACHABLE_CRYSTALS,
    frozenCrossingMarchesCompleted: frozen, longestCleanStreak: GAME.BASE_MARCH_COUNT,
    consecutiveMissedCrystalWindows: 0, baseScore: GAME.BASE_MARCH_COUNT * GAME.PTS_BASE, bonusScore: 0,
    earlyMarches: HALF_MARCHES, lateMarches: HALF_MARCHES, repLog: [], ...overrides,
  });

  it('report ceilings are the engine constants and the REACHABLE Frozen count', () => {
    expect(REPORT_CEILINGS).toEqual({
      marches: GAME.BASE_MARCH_COUNT, crystals: REACHABLE_CRYSTALS, frozen: REACHABLE_FROZEN_MARCHES,
    });
    expect(REACHABLE_FROZEN_MARCHES).toBe(GAME.FROZEN_MARCH_COUNT - 1); // documented policy item
    expect(HALF_MARCHES * 2).toBe(GAME.BASE_MARCH_COUNT);
  });

  it('Frozen Crossing stat: 0, partial and full read against the reachable count; "All 8 marched" is gone', () => {
    expect(frozenCrossingStat(raw(0)).value).toBe(`0/${REACHABLE_FROZEN_MARCHES} marched`);
    expect(frozenCrossingStat(raw(3)).value).toBe(`3/${REACHABLE_FROZEN_MARCHES} marched`);
    expect(frozenCrossingStat(raw(REACHABLE_FROZEN_MARCHES)).value).toBe(`All ${REACHABLE_FROZEN_MARCHES} marched`);
    for (let n = 0; n <= GAME.FROZEN_MARCH_COUNT; n++) {
      expect(frozenCrossingStat(raw(n)).value).not.toContain(`All ${GAME.FROZEN_MARCH_COUNT} marched`);
    }
  });

  it('a perfect run reads as complete: X/20 marches, X/4 crystals, All 7 marched', () => {
    const props = buildReportProps(raw(REACHABLE_FROZEN_MARCHES) as unknown as Record<string, unknown>, { age: 40, gender: 'all' });
    const stats = props.performance.stats!;
    expect(stats.map((s) => s.value)).toEqual([
      `${GAME.BASE_MARCH_COUNT}/${GAME.BASE_MARCH_COUNT}`,
      `${REACHABLE_CRYSTALS}/${REACHABLE_CRYSTALS}`,
      `All ${REACHABLE_FROZEN_MARCHES} marched`,
    ]);
    expect(props.performance.curve!.map((c) => c.label)).toEqual([
      `First ${HALF_MARCHES} marches`, `Last ${HALF_MARCHES} marches`,
    ]);
  });

  it('CTAs use "Perform again" / "More activities" wording, never "Play"/"games"', () => {
    for (const age of [25, 45, 65]) {
      for (const data of [raw(0, { cleanMarchesCompleted: 2, earlyMarches: 1, lateMarches: 1 }), raw(REACHABLE_FROZEN_MARCHES)]) {
        const props = buildReportProps(data as unknown as Record<string, unknown>, { age, gender: 'all' });
        expect(`${props.primaryCta.label} ${props.secondaryCta.label}`).not.toMatch(/\bplay|\bgames?\b/i);
        expect(props.secondaryCta.label).toBe('More activities');
      }
    }
    // The steady-progress branch is the one that prompts a retry.
    const steady = buildReportProps(raw(REACHABLE_FROZEN_MARCHES) as unknown as Record<string, unknown>, { age: 40, gender: 'all' });
    expect(['Perform again and lock it in', 'Run it again']).toContain(steady.primaryCta.label);
  });
});
