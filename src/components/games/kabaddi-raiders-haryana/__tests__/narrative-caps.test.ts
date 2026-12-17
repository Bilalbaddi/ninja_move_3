import { describe, expect, it } from 'vitest';
import {
  KABADDI_ACTS, KABADDI_FINALE_CARDS, KABADDI_COSMETIC_LINES,
} from '@/config/games/kabaddi-raiders-haryana.narrative';
import { KABADDI_RAIDERS_HARYANA_THEME } from '@/config/games/kabaddi-raiders-haryana.theme';

const DISCOURAGING = /\b(out|wrong|fail|caught)\b/i;

describe('narrative-caps — Kabaddi Raiders of Haryana copy', () => {
  it('every act beat is at most 62 characters', () => {
    for (const act of Object.values(KABADDI_ACTS)) {
      expect(act.beat.length).toBeLessThanOrEqual(62);
    }
  });

  it('exact character counts for the three act beats (pinned)', () => {
    expect(KABADDI_ACTS[1].beat.length).toBe(47);
    expect(KABADDI_ACTS[2].beat.length).toBe(45);
    expect(KABADDI_ACTS[3].beat.length).toBe(44);
  });

  it('act names are 1-2 words', () => {
    for (const act of Object.values(KABADDI_ACTS)) {
      expect(act.name.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
    }
  });

  it('every finale line is at most 62 characters', () => {
    expect(KABADDI_FINALE_CARDS.hold.beat.length).toBeLessThanOrEqual(62);
    expect(KABADDI_FINALE_CARDS.raid.beat.length).toBeLessThanOrEqual(62);
  });

  it('every cosmetic line is at most 60 characters', () => {
    for (const line of Object.values(KABADDI_COSMETIC_LINES)) {
      expect(line.length).toBeLessThanOrEqual(60);
    }
  });

  it('no player-facing string contains "out", "wrong", "fail" or "caught"', () => {
    const strings = [
      ...Object.values(KABADDI_ACTS).map((a) => a.beat),
      ...Object.values(KABADDI_ACTS).map((a) => a.name),
      KABADDI_FINALE_CARDS.hold.beat, KABADDI_FINALE_CARDS.hold.name, KABADDI_FINALE_CARDS.hold.eyebrow,
      KABADDI_FINALE_CARDS.raid.beat, KABADDI_FINALE_CARDS.raid.name, KABADDI_FINALE_CARDS.raid.eyebrow,
      ...Object.values(KABADDI_COSMETIC_LINES),
      KABADDI_RAIDERS_HARYANA_THEME.missLine,
    ];
    for (const s of strings) expect(s).not.toMatch(DISCOURAGING);
  });

  it('a defender catching the raider is never described as a failure — no "caught"/"OUT" anywhere in this theme\'s copy', () => {
    // The engine's own miss line is checked verbatim by activity.test.ts —
    // this only guards the NEW narrative strings this file adds.
    for (const line of Object.values(KABADDI_COSMETIC_LINES)) {
      expect(line).not.toMatch(/\bOUT\b/);
    }
  });
});
