/**
 * config-copy.test.ts — the numbers written into the patient-facing config
 * copy must equal the engine's exported constants, so a constant change fails
 * here instead of silently leaving stale copy behind.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { GAME, REACHABLE_RAID_POINTS } from './activity';
import { BONUS_CEILING } from './scoring';
import { TEN_WORLDS_BASE_CEILING } from '@/lib/scoring/ten-worlds-spine';
import { kabaddiRaidersHaryanaConfig } from '@/config/games/kabaddi-raiders-haryana.config';

// The config's optional sections are all populated for this game.
const cfg = kabaddiRaidersHaryanaConfig as Required<typeof kabaddiRaidersHaryanaConfig>;

const SOURCE = fs.readFileSync(
  path.resolve(__dirname, '../../config/games/kabaddi-raiders-haryana.config.ts'), 'utf-8',
);

const WORDS: Record<number, string> = {
  1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 10: 'ten',
};
// Every ceiling the game has ever had or has now: the derived ones and the earlier hand-typed
// ones (204 / 84 spec, 165 / 45 the 8-rep cut, 180 / 170 older cuts, 60). None may appear as a
// literal in the report adapter or the game layer, which must read the constants.
const CEILING_LITERALS = Array.from(new Set([
  TEN_WORLDS_BASE_CEILING, BONUS_CEILING, TEN_WORLDS_BASE_CEILING + BONUS_CEILING, 84, 204, 165, 45, 180, 170, 60,
]));
const FINAL_RAID_SECONDS = (GAME.FINAL_RAID_END_MS - GAME.FINAL_RAID_START_MS) / 1000;
const FINAL_RAID_AT = `0:${GAME.FINAL_RAID_START_MS / 1000}`;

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

describe('kabaddi-raiders-haryana config copy matches the exported constants', () => {
  it('the tuck count in the copy is GAME.BASE_TUCK_COUNT', () => {
    expect(cfg.description).toContain(`${GAME.BASE_TUCK_COUNT} tuck opportunities`);
    expect((cfg.basicInfo.highlights ?? []).join(' ')).toContain(`${GAME.BASE_TUCK_COUNT} tucks`);
    expect(cfg.isotropySetup!.levelCard.tags.map((t) => t.label)).toContain(`${GAME.BASE_TUCK_COUNT} TUCKS`);
    expect(cfg.isotropySetup!.levelCard.storyLine.toLowerCase()).toContain(`${WORDS[GAME.BASE_TUCK_COUNT]} tucks`);
  });

  it('the N-in-a-row streak is GAME.STREAK_WINDOW', () => {
    const phrase = `${WORDS[GAME.STREAK_WINDOW]} clean tucks in a row`;
    expect(cfg.detailedInstructions.quickSteps.join(' ').toLowerCase()).toContain(phrase);
    expect(cfg.instructions.map((i) => i.text).join(' ').toLowerCase()).toContain(phrase);
  });

  it('the raid-point wording matches REACHABLE_RAID_POINTS (N raid points are on offer)', () => {
    expect(REACHABLE_RAID_POINTS).toBe(Math.floor(GAME.BASE_TUCK_COUNT / GAME.STREAK_WINDOW));
    const verb = REACHABLE_RAID_POINTS === 1 ? 'raid point is' : 'raid points are';
    expect(cfg.detailedInstructions.quickSteps.join(' ')).toContain(`${WORDS[REACHABLE_RAID_POINTS]} ${verb} on offer`);
  });

  it('the Final Raid count, duration and start time match the constants', () => {
    const copy = allCopy().toLowerCase();
    expect(copy).toContain(`${GAME.FINAL_RAID_TUCK_COUNT} rapid tucks in ${FINAL_RAID_SECONDS} seconds`);
    expect(copy).toContain(`${WORDS[GAME.FINAL_RAID_TUCK_COUNT]} rapid tucks in ${WORDS[FINAL_RAID_SECONDS]} seconds`);
    expect(cfg.description).toContain(`${FINAL_RAID_SECONDS}-second Final Raid`);
    expect(copy).toContain(FINAL_RAID_AT);
    expect(cfg.isotropySetup!.levelCard.tags.map((t) => t.label)).toContain(`FINAL RAID AT ${FINAL_RAID_AT}`);
    expect(cfg.durationSeconds * 1000).toBe(GAME.DURATION_MS);
  });

  it('every tuck figure anywhere in the source file is one of the constants', () => {
    const figures = Array.from(SOURCE.matchAll(/\b(\d+|one|two|three|four|five|six|seven|eight|ten)\s+(?:clean |rapid )?tucks?\b/gi))
      .map((m) => m[1].toLowerCase());
    const allowed = new Set([
      String(GAME.BASE_TUCK_COUNT), WORDS[GAME.BASE_TUCK_COUNT],
      String(GAME.FINAL_RAID_TUCK_COUNT), WORDS[GAME.FINAL_RAID_TUCK_COUNT],
      String(GAME.STREAK_WINDOW), WORDS[GAME.STREAK_WINDOW],
    ]);
    expect(figures.length).toBeGreaterThan(4);
    for (const f of figures) expect(allowed.has(f)).toBe(true);
  });

  it('EVERY counted figure in the patient-facing config copy is one of the exported constants', () => {
    const num = '(\\d+|one|two|three|four|five|six|seven|eight|ten)';
    const words = (n: number) => [String(n), WORDS[n]].filter(Boolean);
    const allowedBy: Record<string, Set<string>> = {
      tuck: new Set([...words(GAME.BASE_TUCK_COUNT), ...words(GAME.FINAL_RAID_TUCK_COUNT), ...words(GAME.STREAK_WINDOW)]),
      'raid point': new Set(words(REACHABLE_RAID_POINTS)),
      second: new Set([...words(GAME.DURATION_MS / 1000), ...words(FINAL_RAID_SECONDS), ...words(GAME.FINAL_RAID_START_MS / 1000)]),
    };
    const nouns: [string, RegExp][] = [
      ['tuck', new RegExp(`\\b${num}[ -](?:clean |rapid )?tucks?\\b`, 'gi')],
      ['tuck', new RegExp(`\\b${num} tuck opportunities\\b`, 'gi')],
      ['raid point', new RegExp(`\\b${num} raid points?\\b`, 'gi')],
      ['second', new RegExp(`\\b${num}[ -]seconds?\\b`, 'gi')],
    ];
    let checked = 0;
    for (const [kind, re] of nouns) {
      for (const m of Array.from(SOURCE.matchAll(re))) {
        checked++;
        expect([kind, m[0], allowedBy[kind].has(m[1].toLowerCase())]).toEqual([kind, m[0], true]);
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('the report adapter and the game layer carry no typed-in rep counts or ceilings of any kind (they read the constants)', () => {
    const adapter = fs.readFileSync(path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/report-adapter.ts'), 'utf-8');
    const layer = fs.readFileSync(path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'), 'utf-8');
    for (const src of [adapter, layer]) {
      expect(src).not.toMatch(/\b\d+\s*(?:clean |rapid )?tucks?\b/i);
      expect(src).not.toMatch(/\b\d+\s*\/\s*\d+\s*tucks?\b/i);
      // No hard-coded ceiling of ANY kind: not the derived figures, not any earlier one, and not a
      // literal divisor in a score-percentage expression.
      for (const n of CEILING_LITERALS) expect(src).not.toMatch(new RegExp(`\b${n}\b`));
      expect(src).not.toMatch(/\/\s*\d{2,3}\s*\)\s*\*\s*100/);
    }
    expect(adapter).toContain('REP_OPPORTUNITIES_TOTAL');
    expect(adapter).toContain('GAME.FINAL_RAID_TUCK_COUNT');
    expect(adapter).toContain('REACHABLE_RAID_POINTS');
  });

  it('docs/qa/kabaddi-QA-checklist.md states every count, cadence figure and ceiling from the constants', () => {
    const qa = fs.readFileSync(path.resolve(__dirname, '../../../docs/qa/kabaddi-QA-checklist.md'), 'utf-8').replace(/\r\n/g, '\n').replace(/\n\s*/g, ' ');
    const opp = GAME.BASE_TUCK_COUNT + GAME.FINAL_RAID_TUCK_COUNT;
    const bonus = BONUS_CEILING;
    const expected = [
      `**${GAME.BASE_TUCK_COUNT} base tucks**`,
      `**${GAME.FINAL_RAID_TUCK_COUNT}-tuck Final Raid**`,
      `**${REACHABLE_RAID_POINTS} raid points**`,
      `${GAME.PTS_BASE} points per base tuck`,
      `**${TEN_WORLDS_BASE_CEILING} base / ${bonus} bonus / ${TEN_WORLDS_BASE_CEILING + bonus} total**`,
      `reads ${opp}/${opp}`,
      `n/${GAME.FINAL_RAID_TUCK_COUNT}`,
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
