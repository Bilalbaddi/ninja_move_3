import { describe, expect, it } from 'vitest';
import {
  BIHU_ACTS, BIHU_FINALE_CARDS, BIHU_RIVAL_FINISH_LINES,
} from '@/config/games/bihu-boat-race.narrative';
import { BIHU_BOAT_RACE_THEME } from '@/config/games/bihu-boat-race.theme';

const DISCOURAGING = /\b(out|wrong|fail|lost)\b/i;

describe('narrative-caps — The Bihu Boat Race copy', () => {
  it('every act beat is at most 62 characters', () => {
    for (const act of Object.values(BIHU_ACTS)) {
      expect(act.beat.length).toBeLessThanOrEqual(62);
    }
  });

  it('exact character counts for the three act beats (pinned, per the build prompt\'s own count)', () => {
    expect(BIHU_ACTS[1].beat.length).toBe(42);
    expect(BIHU_ACTS[2].beat.length).toBe(36);
    expect(BIHU_ACTS[3].beat.length).toBe(52);
  });

  it('act names are 1-2 words', () => {
    for (const act of Object.values(BIHU_ACTS)) {
      expect(act.name.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
    }
  });

  it('every finale line is at most 62 characters', () => {
    expect(BIHU_FINALE_CARDS.hold.beat.length).toBeLessThanOrEqual(62);
    expect(BIHU_FINALE_CARDS.rush.beat.length).toBeLessThanOrEqual(62);
  });

  it('every rival finishing line is at most 62 characters', () => {
    for (const line of Object.values(BIHU_RIVAL_FINISH_LINES)) {
      expect(line.length).toBeLessThanOrEqual(62);
    }
  });

  it('no player-facing string contains "out", "wrong", "fail" or "lost" — never a failure, even the rival "behind" line', () => {
    const strings = [
      ...Object.values(BIHU_ACTS).map((a) => a.beat),
      ...Object.values(BIHU_ACTS).map((a) => a.name),
      BIHU_FINALE_CARDS.hold.beat, BIHU_FINALE_CARDS.hold.name, BIHU_FINALE_CARDS.hold.eyebrow,
      BIHU_FINALE_CARDS.rush.beat, BIHU_FINALE_CARDS.rush.name, BIHU_FINALE_CARDS.rush.eyebrow,
      ...Object.values(BIHU_RIVAL_FINISH_LINES),
      BIHU_BOAT_RACE_THEME.missLine,
    ];
    for (const s of strings) expect(s).not.toMatch(DISCOURAGING);
  });

  it('never "You lost" or "OUT" anywhere in this theme\'s copy', () => {
    for (const line of Object.values(BIHU_RIVAL_FINISH_LINES)) {
      expect(line).not.toMatch(/\bOUT\b/);
      expect(line.toLowerCase()).not.toContain('you lost');
    }
  });
});
