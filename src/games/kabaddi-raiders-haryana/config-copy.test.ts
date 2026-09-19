/**
 * config-copy.test.ts — the numbers written into the patient-facing config
 * copy must equal the engine's exported constants, so a constant change fails
 * here instead of silently leaving stale copy behind.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { GAME, REACHABLE_RAID_POINTS } from './activity';
import { kabaddiRaidersHaryanaConfig } from '@/config/games/kabaddi-raiders-haryana.config';

// The config's optional sections are all populated for this game.
const cfg = kabaddiRaidersHaryanaConfig as Required<typeof kabaddiRaidersHaryanaConfig>;

const SOURCE = fs.readFileSync(
  path.resolve(__dirname, '../../config/games/kabaddi-raiders-haryana.config.ts'), 'utf-8',
);

const WORDS: Record<number, string> = {
  1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 20: 'twenty',
};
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

  it('the five-in-a-row streak is GAME.STREAK_WINDOW', () => {
    const phrase = `${WORDS[GAME.STREAK_WINDOW]} clean tucks in a row`;
    expect(cfg.detailedInstructions.quickSteps.join(' ').toLowerCase()).toContain(phrase);
    expect(cfg.instructions.map((i) => i.text).join(' ').toLowerCase()).toContain(phrase);
  });

  it('the raid-point wording matches REACHABLE_RAID_POINTS ("four raid points are on offer")', () => {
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
    const figures = Array.from(SOURCE.matchAll(/\b(\d+|one|two|three|four|five|six|seven|eight)\s+(?:clean |rapid )?tucks?\b/gi))
      .map((m) => m[1].toLowerCase());
    const allowed = new Set([
      String(GAME.BASE_TUCK_COUNT), WORDS[GAME.BASE_TUCK_COUNT],
      String(GAME.FINAL_RAID_TUCK_COUNT), WORDS[GAME.FINAL_RAID_TUCK_COUNT],
      String(GAME.STREAK_WINDOW), WORDS[GAME.STREAK_WINDOW],
    ]);
    expect(figures.length).toBeGreaterThan(4);
    for (const f of figures) expect(allowed.has(f)).toBe(true);
  });

  it('patient-visible copy says activity, not game', () => {
    const copy = [cfg.description, cfg.basicInfo.tagline, cfg.detailedInstructions.safetyNotice, allCopy()].join('\n');
    expect(copy).not.toMatch(/\b(games?|play(?:ing)?)\b/i);
  });
});
