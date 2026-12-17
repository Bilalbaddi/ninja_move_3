import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  ZANSKAR_ACTS, ZANSKAR_FINALE_CARDS, ZANSKAR_MISS_LINE, ZANSKAR_VOICE_LINES, ZANSKAR_RETIRED_LINES,
  CAMERA_LOST_MESSAGE, CALIBRATION_TIMEOUT_TIP,
} from '@/config/games/zanskar-ice-crossing.narrative';
import { REACHABLE_FROZEN_MARCHES, GAME } from '@/games/zanskar-ice-crossing/activity';

describe('narrative-caps — The Zanskar Ice Crossing copy', () => {
  it('every act beat is at most 62 characters', () => {
    for (const a of Object.values(ZANSKAR_ACTS)) expect(a.beat.length).toBeLessThanOrEqual(62);
  });

  it('exact character counts for the three act beats (pinned)', () => {
    expect(ZANSKAR_ACTS[1].beat.length).toBe(44);
    expect(ZANSKAR_ACTS[2].beat.length).toBe(48);
    expect(ZANSKAR_ACTS[3].beat.length).toBe(48);
  });

  it('act names are 1–2 words, with the specified accents', () => {
    expect(Object.values(ZANSKAR_ACTS).map((a) => a.name)).toEqual(['Blue hour', 'Grey morning', 'The wind']);
    for (const a of Object.values(ZANSKAR_ACTS)) expect(a.name.trim().split(/\s+/).length).toBeLessThanOrEqual(2);
    expect(Object.values(ZANSKAR_ACTS).map((a) => a.accent)).toEqual(['#4A6FA5', '#8FA3B5', '#7DD8F0']);
  });

  it('every finale line is at most 62 characters', () => {
    for (const c of [ZANSKAR_FINALE_CARDS.hold, ZANSKAR_FINALE_CARDS.rush]) {
      expect(c.beat.length).toBeLessThanOrEqual(62);
    }
    expect(ZANSKAR_FINALE_CARDS.hold).toEqual({
      eyebrow: 'HOLD', name: 'The gorge goes quiet', beat: 'Wind coming. Hips high, and keep marching.',
    });
    expect(ZANSKAR_FINALE_CARDS.rush.eyebrow).toBe('FROZEN CROSSING');
    expect(ZANSKAR_FINALE_CARDS.rush.name).toBe('The wind');
  });

  it('the rush card never promises the unreachable march: it counts the REACHABLE Frozen Crossing marches', () => {
    expect(REACHABLE_FROZEN_MARCHES).toBe(GAME.FROZEN_MARCH_COUNT - 1);
    expect(ZANSKAR_FINALE_CARDS.rush.beat).toBe('Seven marches. Stay warm through it.');
    expect(ZANSKAR_FINALE_CARDS.rush.beat).not.toMatch(/\bEight\b|\b8\b/);
  });

  it('the miss line contains none of "out", "wrong", "fail", "miss"', () => {
    expect(ZANSKAR_MISS_LINE).toBe('The hips dropped — lift and carry on.');
    for (const w of ['out', 'wrong', 'fail', 'miss']) expect(ZANSKAR_MISS_LINE.toLowerCase()).not.toContain(w);
  });

  it('no player-facing narrative string is discouraging, and none says OUT', () => {
    const strings = [
      ...Object.values(ZANSKAR_ACTS).flatMap((a) => [a.name, a.beat]),
      ...Object.values(ZANSKAR_FINALE_CARDS).flatMap((c) => [c.eyebrow, c.name, c.beat]),
      ...Object.values(ZANSKAR_VOICE_LINES), ZANSKAR_MISS_LINE,
    ];
    for (const s of strings) {
      expect(s).not.toMatch(/\b(out|wrong|fail(ed|ure)?|miss(ed)?|error)\b/i);
      expect(s).not.toMatch(/[✗×❌]/);
    }
  });

  it('the voice lines are the specified ones, and the stranded sentences moved into data verbatim', () => {
    expect(ZANSKAR_VOICE_LINES.runStart).toBe("Hips up. Let's cross.");
    expect(ZANSKAR_VOICE_LINES.firstCrystal).toBe('A crystal, caught in the light.');
    expect(ZANSKAR_VOICE_LINES.frozenCrossingEnd).toBe('The wind eases. First light on the gorge.');
    expect(ZANSKAR_RETIRED_LINES.letsCross).toBe("Lift your hips — let's cross the ice.");
    expect(ZANSKAR_RETIRED_LINES.actChange).toBe('The light changes on the ice.');
    expect(CAMERA_LOST_MESSAGE).toBe('The camera stopped — check it and tap Retry');
    expect(CALIBRATION_TIMEOUT_TIP).toMatch(/^Place the phone on the floor/);
  });

  it('the play screen sources its copy from the narrative module — no stranded narrative sentences left in it', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    expect(src).toContain("from '@/config/games/zanskar-ice-crossing.narrative'");
    for (const s of [
      ...Object.values(ZANSKAR_ACTS).map((a) => a.beat),
      ZANSKAR_FINALE_CARDS.hold.beat, ZANSKAR_MISS_LINE,
      ...Object.values(ZANSKAR_VOICE_LINES), ...Object.values(ZANSKAR_RETIRED_LINES),
      CAMERA_LOST_MESSAGE,
    ]) {
      expect(src, s).not.toContain(s);
    }
  });

  it('the narrative module is pure data: no React, no DOM', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../../../config/games/zanskar-ice-crossing.narrative.ts'), 'utf8');
    expect(src).not.toMatch(/from 'react'|document\.|window\.|\.tsx'/);
  });
});
