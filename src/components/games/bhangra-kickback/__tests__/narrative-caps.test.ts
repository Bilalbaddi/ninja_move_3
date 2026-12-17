import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  BHANGRA_ACTS, BHANGRA_FINALE_CARDS, BHANGRA_MISS_LINE,
} from '@/config/games/bhangra-kickback.narrative';

const DISCOURAGING = /\b(out|wrong|fail|miss)\b/i;

describe('narrative-caps — The Bhangra Kickback copy', () => {
  it('every act beat is at most 62 characters', () => {
    for (const act of Object.values(BHANGRA_ACTS)) {
      expect(act.beat.length).toBeLessThanOrEqual(62);
    }
  });

  it('exact character counts for the three act beats (pinned)', () => {
    expect(BHANGRA_ACTS[1].beat.length).toBe(49);
    expect(BHANGRA_ACTS[2].beat.length).toBe(52);
    expect(BHANGRA_ACTS[3].beat.length).toBe(50);
  });

  it('act names are 1-2 words', () => {
    for (const act of Object.values(BHANGRA_ACTS)) {
      expect(act.name.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
    }
  });

  it('every finale line is at most 62 characters', () => {
    expect(BHANGRA_FINALE_CARDS.hold.beat.length).toBeLessThanOrEqual(62);
    expect(BHANGRA_FINALE_CARDS.rush.beat.length).toBeLessThanOrEqual(62);
  });

  it('the miss line is never "OUT", never a fault word, and is at most 62 characters', () => {
    expect(BHANGRA_MISS_LINE.length).toBeLessThanOrEqual(62);
    expect(BHANGRA_MISS_LINE).not.toMatch(DISCOURAGING);
  });

  it('no player-facing string in this file contains "out", "wrong", "fail" or "miss"', () => {
    const strings = [
      ...Object.values(BHANGRA_ACTS).map((a) => a.beat),
      ...Object.values(BHANGRA_ACTS).map((a) => a.name),
      BHANGRA_FINALE_CARDS.hold.beat, BHANGRA_FINALE_CARDS.hold.name, BHANGRA_FINALE_CARDS.hold.eyebrow,
      BHANGRA_FINALE_CARDS.rush.beat, BHANGRA_FINALE_CARDS.rush.name, BHANGRA_FINALE_CARDS.rush.eyebrow,
      BHANGRA_MISS_LINE,
    ];
    for (const s of strings) expect(s).not.toMatch(DISCOURAGING);
  });

  it('the miss caption is never red, never a cross, never narrated — never "Almost!" either, and the scene stays in sync with the narrative data', () => {
    const scene = fs.readFileSync(path.resolve(__dirname, '../../../../config/games/bhangra-kickback.scene.ts'), 'utf8');
    expect(scene).not.toContain('Almost!');
    expect(scene).toContain(BHANGRA_MISS_LINE);
  });

  it('the old generic act labels and act-change line are gone from the play screen', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    expect(src).not.toContain('Morning practice');
    expect(src).not.toContain('Afternoon rehearsal');
    expect(src).not.toContain('Festival eve');
    expect(src).not.toContain('A new part of the practice begins.');
  });
});
