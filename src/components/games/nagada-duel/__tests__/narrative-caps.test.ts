import { describe, expect, it } from 'vitest';
import { NAGADA_ACTS, NAGADA_FINALE_CARDS, NAGADA_MISS_LINE } from '@/config/games/nagada-duel.narrative';

const DISCOURAGING = /\b(out|wrong|fail|miss)\b/i;

describe('narrative-caps — Nagada Duel copy', () => {
  it('every act beat is at most 62 characters', () => {
    for (const act of Object.values(NAGADA_ACTS)) {
      expect(act.beat.length).toBeLessThanOrEqual(62);
    }
  });

  it('exact character counts for the three act beats (pinned)', () => {
    expect(NAGADA_ACTS[1].beat.length).toBe(49);
    expect(NAGADA_ACTS[2].beat.length).toBe(43);
    expect(NAGADA_ACTS[3].beat.length).toBe(42);
  });

  it('every finale line is at most 62 characters', () => {
    expect(NAGADA_FINALE_CARDS.hold.beat.length).toBeLessThanOrEqual(62);
    expect(NAGADA_FINALE_CARDS.rush.beat.length).toBeLessThanOrEqual(62);
  });

  it('the miss line contains none of "out", "wrong", "fail", "miss"', () => {
    expect(NAGADA_MISS_LINE).not.toMatch(DISCOURAGING);
  });

  it('act names are 1-2 words', () => {
    for (const act of Object.values(NAGADA_ACTS)) {
      expect(act.name.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
    }
  });
});
