import { describe, expect, it } from 'vitest';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { NAGADA_VOICE_BUDGET } from '@/config/games/nagada-duel.narrative';
import { GAME } from '@/games/nagada-duel/activity';

describe('voice-budget — a synthetic 30s Nagada Duel timeline', () => {
  it('caps and spacing are honoured over the whole run', () => {
    const state = createVoiceGateState();
    let spoken = 0;
    for (let s = 0; s <= 30; s += 1) {
      const elapsedMs = s * 1000;
      const insideStorm = elapsedMs >= GAME.STORM_START_MS && elapsedMs < GAME.STORM_END_MS;
      if (canSpeakAmbient(NAGADA_VOICE_BUDGET, state, s, insideStorm) && canRepeat(NAGADA_VOICE_BUDGET, state, 'act', s)) {
        noteAmbientSpoken(state, s);
        noteLineSpoken(state, 'act', s);
        spoken++;
      }
    }
    expect(spoken).toBeLessThanOrEqual(NAGADA_VOICE_BUDGET.maxAmbient);
  });

  it('no ambient line speaks inside the storm window', () => {
    const state = createVoiceGateState();
    const stormStartS = GAME.STORM_START_MS / 1000;
    const stormEndS = GAME.STORM_END_MS / 1000;
    for (let s = stormStartS; s < stormEndS; s += 0.5) {
      expect(canSpeakAmbient(NAGADA_VOICE_BUDGET, state, s, true)).toBe(false);
    }
  });

  it('two ambient lines closer than ambientSpacingS: the second is refused', () => {
    const state = createVoiceGateState();
    expect(canSpeakAmbient(NAGADA_VOICE_BUDGET, state, 0, false)).toBe(true);
    noteAmbientSpoken(state, 0);
    expect(canSpeakAmbient(NAGADA_VOICE_BUDGET, state, NAGADA_VOICE_BUDGET.ambientSpacingS - 1, false)).toBe(false);
    expect(canSpeakAmbient(NAGADA_VOICE_BUDGET, state, NAGADA_VOICE_BUDGET.ambientSpacingS, false)).toBe(true);
  });

  it('the same line repeating before repeatGapS is refused', () => {
    const state = createVoiceGateState();
    noteLineSpoken(state, 'act-1', 0);
    expect(canRepeat(NAGADA_VOICE_BUDGET, state, 'act-1', NAGADA_VOICE_BUDGET.repeatGapS - 1)).toBe(false);
    expect(canRepeat(NAGADA_VOICE_BUDGET, state, 'act-1', NAGADA_VOICE_BUDGET.repeatGapS)).toBe(true);
  });

  it('maxAmbient is exhausted after the budgeted count', () => {
    const state = createVoiceGateState();
    for (let i = 0; i < NAGADA_VOICE_BUDGET.maxAmbient; i++) {
      const s = i * NAGADA_VOICE_BUDGET.ambientSpacingS;
      expect(canSpeakAmbient(NAGADA_VOICE_BUDGET, state, s, false)).toBe(true);
      noteAmbientSpoken(state, s);
    }
    const nextS = NAGADA_VOICE_BUDGET.maxAmbient * NAGADA_VOICE_BUDGET.ambientSpacingS;
    expect(canSpeakAmbient(NAGADA_VOICE_BUDGET, state, nextS, false)).toBe(false);
  });
});
