import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { BIHU_VOICE_BUDGET } from '@/config/games/bihu-boat-race.narrative';
import { GAME } from '@/games/bihu-boat-race/activity';

describe('voice-budget — a synthetic 30s Bihu Boat Race timeline', () => {
  it('caps and spacing are honoured over the whole run', () => {
    const state = createVoiceGateState();
    let spoken = 0;
    for (let s = 0; s <= 30; s += 1) {
      const elapsedMs = s * 1000;
      const insideFinalStretch = elapsedMs >= GAME.FINAL_STRETCH_START_MS && elapsedMs < GAME.FINAL_STRETCH_END_MS;
      if (canSpeakAmbient(BIHU_VOICE_BUDGET, state, s, insideFinalStretch) && canRepeat(BIHU_VOICE_BUDGET, state, 'act', s)) {
        noteAmbientSpoken(state, s);
        noteLineSpoken(state, 'act', s);
        spoken++;
      }
    }
    expect(spoken).toBeLessThanOrEqual(BIHU_VOICE_BUDGET.maxAmbient);
  });

  it('no ambient line speaks inside the Final Stretch window', () => {
    const state = createVoiceGateState();
    const startS = GAME.FINAL_STRETCH_START_MS / 1000;
    const endS = GAME.FINAL_STRETCH_END_MS / 1000;
    for (let s = startS; s < endS; s += 0.5) {
      expect(canSpeakAmbient(BIHU_VOICE_BUDGET, state, s, true)).toBe(false);
    }
  });

  it('two ambient lines closer than ambientSpacingS: the second is refused', () => {
    const state = createVoiceGateState();
    expect(canSpeakAmbient(BIHU_VOICE_BUDGET, state, 0, false)).toBe(true);
    noteAmbientSpoken(state, 0);
    expect(canSpeakAmbient(BIHU_VOICE_BUDGET, state, BIHU_VOICE_BUDGET.ambientSpacingS - 1, false)).toBe(false);
    expect(canSpeakAmbient(BIHU_VOICE_BUDGET, state, BIHU_VOICE_BUDGET.ambientSpacingS, false)).toBe(true);
  });

  it('the same line repeating before repeatGapS is refused', () => {
    const state = createVoiceGateState();
    noteLineSpoken(state, 'act-1', 0);
    expect(canRepeat(BIHU_VOICE_BUDGET, state, 'act-1', BIHU_VOICE_BUDGET.repeatGapS - 1)).toBe(false);
    expect(canRepeat(BIHU_VOICE_BUDGET, state, 'act-1', BIHU_VOICE_BUDGET.repeatGapS)).toBe(true);
  });

  it('maxAmbient is exhausted after the budgeted count', () => {
    const state = createVoiceGateState();
    for (let i = 0; i < BIHU_VOICE_BUDGET.maxAmbient; i++) {
      const s = i * BIHU_VOICE_BUDGET.ambientSpacingS;
      expect(canSpeakAmbient(BIHU_VOICE_BUDGET, state, s, false)).toBe(true);
      noteAmbientSpoken(state, s);
    }
    const nextS = BIHU_VOICE_BUDGET.maxAmbient * BIHU_VOICE_BUDGET.ambientSpacingS;
    expect(canSpeakAmbient(BIHU_VOICE_BUDGET, state, nextS, false)).toBe(false);
  });

  it('the safety line always fires regardless of budget — it is spoken unconditionally, never gated on canSpeakAmbient/canRepeat', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    // The exact, unchanged safety line, spoken directly via speak(), inside
    // the once-per-session `introSeen` gate — never inside speakAmbient/
    // speakAlways (which both route through the voice budget).
    const safetyIdx = src.indexOf("speak('Lie face down with the camera at your side, and move gently. Stop if you feel any pain.', 'normal')");
    expect(safetyIdx).toBeGreaterThan(-1);
    const before = src.slice(Math.max(0, safetyIdx - 300), safetyIdx);
    expect(before).not.toMatch(/canSpeakAmbient|canRepeat/);
    expect(before).toMatch(/introSeen/);
  });

  it('the story line ("Find the drum.") is queued right after the safety line, once per session — never spoken on its own', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    const safetyIdx = src.indexOf("speak('Lie face down with the camera at your side, and move gently. Stop if you feel any pain.', 'normal')");
    const storyIdx = src.indexOf('speak(BIHU_VOICE_LINES.runStart', safetyIdx);
    expect(safetyIdx).toBeGreaterThan(-1);
    expect(storyIdx).toBeGreaterThan(safetyIdx);
  });

  it('no rival line is ever spoken mid-run — the rival is never narrated', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    // rivalFinishLine / BIHU_RIVAL_FINISH_LINES are not even imported by the
    // game layer — the rival's resolution is a picture (freezeGoal(), in
    // the scene), never a spoken or captioned sentence, and never mid-run.
    expect(src).not.toMatch(/rivalFinishLine|BIHU_RIVAL_FINISH_LINES/);
    expect(src).not.toMatch(/speak\([^)]*[Rr]ival/);
  });
});
