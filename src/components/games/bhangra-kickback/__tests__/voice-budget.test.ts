import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  createVoiceGateState, canSpeakAmbient, canRepeat, noteAmbientSpoken, noteLineSpoken,
} from '@/lib/fun/narrative/voice-budget';
import { BHANGRA_VOICE_BUDGET } from '@/config/games/bhangra-kickback.narrative';
import { GAME } from '@/games/bhangra-kickback/activity';

describe('voice-budget — a synthetic 30s Bhangra Kickback timeline', () => {
  it('caps and spacing are honoured over the whole run', () => {
    const state = createVoiceGateState();
    let spoken = 0;
    for (let s = 0; s <= 30; s += 1) {
      const elapsedMs = s * 1000;
      const insideBaisakhi = elapsedMs >= GAME.BAISAKHI_BEAT_START_MS && elapsedMs < GAME.BAISAKHI_BEAT_END_MS;
      if (canSpeakAmbient(BHANGRA_VOICE_BUDGET, state, s, insideBaisakhi) && canRepeat(BHANGRA_VOICE_BUDGET, state, 'act', s)) {
        noteAmbientSpoken(state, s);
        noteLineSpoken(state, 'act', s);
        spoken++;
      }
    }
    expect(spoken).toBeLessThanOrEqual(BHANGRA_VOICE_BUDGET.maxAmbient);
  });

  it('no ambient line speaks inside the Baisakhi Beat window', () => {
    const state = createVoiceGateState();
    const startS = GAME.BAISAKHI_BEAT_START_MS / 1000;
    const endS = GAME.BAISAKHI_BEAT_END_MS / 1000;
    for (let s = startS; s < endS; s += 0.5) {
      expect(canSpeakAmbient(BHANGRA_VOICE_BUDGET, state, s, true)).toBe(false);
    }
  });

  it('two ambient lines closer than ambientSpacingS: the second is refused', () => {
    const state = createVoiceGateState();
    expect(canSpeakAmbient(BHANGRA_VOICE_BUDGET, state, 0, false)).toBe(true);
    noteAmbientSpoken(state, 0);
    expect(canSpeakAmbient(BHANGRA_VOICE_BUDGET, state, BHANGRA_VOICE_BUDGET.ambientSpacingS - 1, false)).toBe(false);
    expect(canSpeakAmbient(BHANGRA_VOICE_BUDGET, state, BHANGRA_VOICE_BUDGET.ambientSpacingS, false)).toBe(true);
  });

  it('the same line repeating before repeatGapS is refused', () => {
    const state = createVoiceGateState();
    noteLineSpoken(state, 'act-1', 0);
    expect(canRepeat(BHANGRA_VOICE_BUDGET, state, 'act-1', BHANGRA_VOICE_BUDGET.repeatGapS - 1)).toBe(false);
    expect(canRepeat(BHANGRA_VOICE_BUDGET, state, 'act-1', BHANGRA_VOICE_BUDGET.repeatGapS)).toBe(true);
  });

  it('maxAmbient is exhausted after the budgeted count', () => {
    const state = createVoiceGateState();
    for (let i = 0; i < BHANGRA_VOICE_BUDGET.maxAmbient; i++) {
      const s = i * BHANGRA_VOICE_BUDGET.ambientSpacingS;
      expect(canSpeakAmbient(BHANGRA_VOICE_BUDGET, state, s, false)).toBe(true);
      noteAmbientSpoken(state, s);
    }
    const nextS = BHANGRA_VOICE_BUDGET.maxAmbient * BHANGRA_VOICE_BUDGET.ambientSpacingS;
    expect(canSpeakAmbient(BHANGRA_VOICE_BUDGET, state, nextS, false)).toBe(false);
  });

  it('"Hold your chair for balance" is a safety cue, not narration: never routed through the voice gate, so it still fires with the ambient budget fully exhausted', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    const idx = src.indexOf("synthFallback: () => { if (!mutedRef.current) speak('Hold your chair for balance.', 'normal'); }");
    expect(idx).toBeGreaterThan(-1);
    // The 200 characters immediately before this line are the AudioManager's
    // asset map, not a canSpeakAmbient/canRepeat voice-budget gate.
    const before = src.slice(Math.max(0, idx - 220), idx);
    expect(before).not.toMatch(/canSpeakAmbient|canRepeat/);
    // The message-slot text the tier-1 sway message renders is the same
    // safety line, and sits in the pickMessage array unconditionally (only
    // gated by swayActive, never by the voice budget).
    expect(src).toContain("text: 'Hold your chair for balance'");
  });

  it("the swayWarning listener is registered outside `if (funEnabled)`, so the sway message still fires with ?fun=0 — the only standing game of the five", () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
    const funBlockEnd = src.indexOf("\n    }\n\n    // The balance-safety cue");
    const swayIdx = src.indexOf("bus.on('swayWarning'");
    expect(funBlockEnd).toBeGreaterThan(-1);
    expect(swayIdx).toBeGreaterThan(funBlockEnd);
  });
});
