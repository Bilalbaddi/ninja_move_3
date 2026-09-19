/**
 * config-copy.test.ts — The Bhangra Kickback: the numbers written into the
 * patient-facing copy must equal the engine's exported constants, so a constant
 * change fails here instead of silently leaving stale copy behind.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { GAME, REACHABLE_DHOL_BEATS, REP_OPPORTUNITIES_TOTAL } from './activity';
import { BASE_CEILING, BONUS_CEILING, TOTAL_CEILING } from './scoring';
import { bhangraKickbackConfig } from '@/config/games/bhangra-kickback.config';

// The config's optional sections are all populated for this game.
const cfg = bhangraKickbackConfig as Required<typeof bhangraKickbackConfig>;

const SOURCE = fs.readFileSync(
  path.resolve(__dirname, '../../config/games/bhangra-kickback.config.ts'), 'utf-8',
);

const WORDS: Record<number, string> = {
  1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 10: 'ten',
};
const words = (n: number) => [String(n), WORDS[n]].filter(Boolean);
// Every ceiling the game has ever had or has now: the derived ones and the earlier hand-typed
// ones (204 / 84 spec, 170 / 180 / 60 older cuts). None may appear as a literal in the report
// adapter or the game layer, which must read the constants.
const CEILING_LITERALS = Array.from(new Set([BASE_CEILING, BONUS_CEILING, TOTAL_CEILING, 84, 204, 170, 180, 60]));
const BEAT_SECONDS = (GAME.BAISAKHI_BEAT_END_MS - GAME.BAISAKHI_BEAT_START_MS) / 1000;
const BEAT_AT = `0:${GAME.BAISAKHI_BEAT_START_MS / 1000}`;

function allCopy(): string {
  return [
    cfg.description,
    cfg.isotropySetup?.briefing.movementSentence,
    cfg.isotropySetup?.levelCard.storyLine,
    ...(cfg.isotropySetup?.levelCard.tags.map((t) => t.label) ?? []),
    ...(cfg.basicInfo.highlights ?? []),
    ...cfg.detailedInstructions.quickSteps,
    ...cfg.instructions.map((i) => i.text),
  ].filter(Boolean).join('\n');
}

describe('bhangra-kickback config copy matches the exported constants', () => {
  it('the kickback count in the copy is GAME.BASE_KICK_COUNT', () => {
    expect(cfg.description).toContain(`${GAME.BASE_KICK_COUNT} kickbacks over ${GAME.DURATION_MS / 1000} seconds`);
    expect((cfg.basicInfo.highlights ?? []).join(' ')).toContain(`${GAME.BASE_KICK_COUNT} kickbacks`);
    expect(cfg.isotropySetup!.levelCard.tags.map((t) => t.label)).toContain(`${GAME.BASE_KICK_COUNT} KICKBACKS`);
    expect(cfg.isotropySetup!.levelCard.storyLine.toLowerCase()).toContain(`${WORDS[GAME.BASE_KICK_COUNT]} kickbacks`);
  });

  it('the dhol-beat wording is derived: STREAK_WINDOW clean kicks in a row, up to REACHABLE_DHOL_BEATS in the first BASE_KICK_COUNT kicks', () => {
    expect(REACHABLE_DHOL_BEATS).toBe(Math.floor(GAME.BASE_KICK_COUNT / GAME.STREAK_WINDOW));
    const steps = cfg.detailedInstructions.quickSteps.join(' ');
    expect(steps).toContain(`${WORDS[GAME.STREAK_WINDOW]} clean kicks in a row`.replace(/^./, (c) => c.toUpperCase()));
    expect(steps).toContain(`up to ${REACHABLE_DHOL_BEATS} in the first ${GAME.BASE_KICK_COUNT} kicks`);
  });

  it('the Baisakhi Beat count, duration and start time match the constants', () => {
    const steps = cfg.detailedInstructions.quickSteps.join(' ');
    expect(steps).toContain(`up to ${GAME.BAISAKHI_KICK_COUNT} rapid, still-controlled kicks in ${BEAT_SECONDS} seconds`);
    expect(allCopy()).toContain(BEAT_AT);
    expect(cfg.isotropySetup!.levelCard.tags.map((t) => t.label)).toContain(`BAISAKHI BEAT AT ${BEAT_AT}`);
    expect(cfg.durationSeconds * 1000).toBe(GAME.DURATION_MS);
  });

  it('the rep budget is the rebalanced one (the timing wins over the docx scoring line) and the opportunities total is base + Baisakhi Beat', () => {
    expect(GAME.BASE_KICK_COUNT).toBe(10);
    expect(GAME.BAISAKHI_KICK_COUNT).toBe(6);
    expect(REP_OPPORTUNITIES_TOTAL).toBe(GAME.BASE_KICK_COUNT + GAME.BAISAKHI_KICK_COUNT);
  });

  it('EVERY counted figure in the patient-facing config copy is one of the exported constants', () => {
    const num = '(\\d+|one|two|three|four|five|six|seven|eight|ten)';
    const allowedBy: Record<string, Set<string>> = {
      kick: new Set([
        ...words(GAME.BASE_KICK_COUNT), ...words(GAME.BAISAKHI_KICK_COUNT), ...words(GAME.STREAK_WINDOW),
        ...words(REACHABLE_DHOL_BEATS),
      ]),
      second: new Set([...words(GAME.DURATION_MS / 1000), ...words(BEAT_SECONDS), ...words(GAME.BAISAKHI_BEAT_START_MS / 1000)]),
    };
    const nouns: [string, RegExp][] = [
      ['kick', new RegExp(`\\b${num}[ -](?:clean |rapid(?:, still-controlled)? )?kick(?:s|backs)?\\b`, 'gi')],
      ['second', new RegExp(`\\b${num}[ -]seconds?\\b`, 'gi')],
      ['kick', new RegExp(`\\bup to ${num} in the first ${num} kicks\\b`, 'gi')],
    ];
    let checked = 0;
    for (const [kind, re] of nouns) {
      for (const m of Array.from(SOURCE.matchAll(re))) {
        checked++;
        for (const figure of m.slice(1)) {
          expect([kind, m[0], allowedBy[kind].has(figure.toLowerCase())]).toEqual([kind, m[0], true]);
        }
      }
    }
    expect(checked).toBeGreaterThan(8);
  });

  it('the report adapter and the game layer carry no typed-in rep counts or ceilings of any kind (they read the constants)', () => {
    const adapter = fs.readFileSync(path.resolve(__dirname, '../../components/games/bhangra-kickback/report-adapter.ts'), 'utf-8');
    const layer = fs.readFileSync(path.resolve(__dirname, '../../components/games/bhangra-kickback/game-layer.tsx'), 'utf-8');
    for (const src of [adapter, layer]) {
      expect(src).not.toMatch(/\b\d+\s*(?:clean |rapid )?(?:kicks?|kickbacks?)\b/i);
      expect(src).not.toMatch(/\b\d+\s*\/\s*\d+\s*(?:kicks?|kickbacks?)\b/i);
      // No hard-coded ceiling of ANY kind: not the derived figures, not any earlier one, and not a
      // literal divisor in a score-percentage expression.
      for (const n of CEILING_LITERALS) expect(src).not.toMatch(new RegExp(`\b${n}\b`));
      expect(src).not.toMatch(/\/\s*\d{2,3}\s*\)\s*\*\s*100/);
    }
    expect(adapter).toContain('REP_OPPORTUNITIES_TOTAL');
    expect(adapter).toContain('GAME.BAISAKHI_KICK_COUNT');
    expect(adapter).toContain('REACHABLE_DHOL_BEATS');
  });

  it('docs/qa/bhangra-QA-checklist.md states every count, cadence figure and ceiling from the constants', () => {
    const qa = fs.readFileSync(path.resolve(__dirname, '../../../docs/qa/bhangra-QA-checklist.md'), 'utf-8').replace(/\r\n/g, '\n').replace(/\n\s*/g, ' ');
    const opp = REP_OPPORTUNITIES_TOTAL;
    const expected = [
      `**${GAME.BASE_KICK_COUNT} kickbacks**`,
      `**${GAME.BAISAKHI_KICK_COUNT} rapid kicks**`,
      `**${REACHABLE_DHOL_BEATS} dhol beats**`,
      `${GAME.PTS_BASE} points per base kick`,
      `**${BASE_CEILING} base / ${BONUS_CEILING} bonus / ${TOTAL_CEILING} total**`,
      `reads ${opp}/${opp}`,
      `n/${GAME.BAISAKHI_KICK_COUNT}`,
      `every ${GAME.CADENCE_MS.map((ms) => `${(ms / 1000).toFixed(1)} s`).join(", then every ")}`,
    ];
    for (const e of expected) expect([e, qa.includes(e)]).toEqual([e, true]);
    for (const stale of ['204', '28/28', 'n/8', '84 bonus']) expect([stale, qa.includes(stale)]).toEqual([stale, false]);
  });

  it('patient-visible copy says activity, not game', () => {
    const copy = [cfg.description, cfg.basicInfo.tagline, cfg.detailedInstructions.safetyNotice, allCopy()].join('\n');
    expect(copy).not.toMatch(/\b(games?|play(?:ing)?)\b/i);
  });
});
