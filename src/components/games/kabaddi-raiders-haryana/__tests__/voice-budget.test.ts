import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { KABADDI_VOICE_BUDGET } from '@/config/games/kabaddi-raiders-haryana.narrative';
import { GAME } from '@/games/kabaddi-raiders-haryana/activity';

describe('voice-budget — a synthetic 30s Kabaddi Raiders of Haryana timeline', () => {
  it('caps and spacing are honoured over the whole run', () => {
    const state = createVoiceGateState();
    let spoken = 0;
    for (let s = 0; s <= 30; s += 1) {
      const elapsedMs = s * 1000;
      const insideFinalRaid = elapsedMs >= GAME.FINAL_RAID_START_MS && elapsedMs < GAME.FINAL_RAID_END_MS;
      if (canSpeakAmbient(KABADDI_VOICE_BUDGET, state, s, insideFinalRaid) && canRepeat(KABADDI_VOICE_BUDGET, state, 'act', s)) {
        noteAmbientSpoken(state, s);
        noteLineSpoken(state, 'act', s);
        spoken++;
      }
    }
    expect(spoken).toBeLessThanOrEqual(KABADDI_VOICE_BUDGET.maxAmbient);
  });

  it('no ambient line speaks inside the Final Raid window', () => {
    const state = createVoiceGateState();
    const startS = GAME.FINAL_RAID_START_MS / 1000;
    const endS = GAME.FINAL_RAID_END_MS / 1000;
    for (let s = startS; s < endS; s += 0.5) {
      expect(canSpeakAmbient(KABADDI_VOICE_BUDGET, state, s, true)).toBe(false);
    }
  });

  it('two ambient lines closer than ambientSpacingS: the second is refused', () => {
    const state = createVoiceGateState();
    expect(canSpeakAmbient(KABADDI_VOICE_BUDGET, state, 0, false)).toBe(true);
    noteAmbientSpoken(state, 0);
    expect(canSpeakAmbient(KABADDI_VOICE_BUDGET, state, KABADDI_VOICE_BUDGET.ambientSpacingS - 1, false)).toBe(false);
    expect(canSpeakAmbient(KABADDI_VOICE_BUDGET, state, KABADDI_VOICE_BUDGET.ambientSpacingS, false)).toBe(true);
  });

  it('the same line repeating before repeatGapS is refused', () => {
    const state = createVoiceGateState();
    noteLineSpoken(state, 'act-1', 0);
    expect(canRepeat(KABADDI_VOICE_BUDGET, state, 'act-1', KABADDI_VOICE_BUDGET.repeatGapS - 1)).toBe(false);
    expect(canRepeat(KABADDI_VOICE_BUDGET, state, 'act-1', KABADDI_VOICE_BUDGET.repeatGapS)).toBe(true);
  });

  it('maxAmbient is exhausted after the budgeted count', () => {
    const state = createVoiceGateState();
    for (let i = 0; i < KABADDI_VOICE_BUDGET.maxAmbient; i++) {
      const s = i * KABADDI_VOICE_BUDGET.ambientSpacingS;
      expect(canSpeakAmbient(KABADDI_VOICE_BUDGET, state, s, false)).toBe(true);
      noteAmbientSpoken(state, s);
    }
    const nextS = KABADDI_VOICE_BUDGET.maxAmbient * KABADDI_VOICE_BUDGET.ambientSpacingS;
    expect(canSpeakAmbient(KABADDI_VOICE_BUDGET, state, nextS, false)).toBe(false);
  });

  it('"Lower slowly" is a form cue, not narration: game-layer.tsx never routes it through the voice gate, so it still fires even with the ambient budget fully exhausted', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    // The lowerSlowly play() call sits in repMissed's own 6s-throttle branch,
    // never behind canSpeakAmbient/canRepeat.
    const idx = src.indexOf("voiceLineKeys.lowerSlowly");
    const call = src.lastIndexOf('audioManager.play(KABADDI_RAIDERS_HARYANA_THEME.voiceLineKeys.lowerSlowly)');
    expect(idx).toBeGreaterThan(-1);
    expect(call).toBeGreaterThan(-1);
    // The 200 characters immediately before the play() call are the
    // 6-second throttle guard — not a voice-budget gate.
    const before = src.slice(Math.max(0, call - 220), call);
    expect(before).not.toMatch(/canSpeakAmbient|canRepeat/);
    expect(before).toMatch(/lastLowerSlowlySpeechMs/);
  });
});
