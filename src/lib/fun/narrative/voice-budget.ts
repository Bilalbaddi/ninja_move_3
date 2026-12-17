/**
 * voice-budget.ts — pure gate deciding whether an ambient narrative line may
 * speak right now. Two rules, always: a line is only ever REDUNDANT to a
 * visual cue that already stands on its own (this run's reaction times feed
 * the Musculage — a player reacting to a word instead of the visual cue
 * bakes audio latency into a clinical number), and a new line REPLACES
 * rather than queues (the wrong word at the moment of action is worse than
 * silence). Never decides WHAT to say, never touches the engine or score.
 */

export interface VoiceBudget {
  /** Minimum seconds between two ambient lines. */
  ambientSpacingS: number;
  /** Ambient lines allowed in one run. */
  maxAmbient: number;
  /** Minimum seconds before the same line may repeat. */
  repeatGapS: number;
}

export interface VoiceGateState {
  ambientCount: number;
  lastAmbientAtS: number;
  lastLineAtS: Record<string, number>;
}

export function createVoiceGateState(): VoiceGateState {
  return { ambientCount: 0, lastAmbientAtS: -Infinity, lastLineAtS: {} };
}

/**
 * May an ambient line speak at `nowS`? `insideStorm` must be true whenever
 * the caller is inside its own special moment — ambient lines never speak
 * there, whatever the spacing/count budget says.
 */
export function canSpeakAmbient(budget: VoiceBudget, state: VoiceGateState, nowS: number, insideStorm: boolean): boolean {
  if (insideStorm) return false;
  if (state.ambientCount >= budget.maxAmbient) return false;
  if (nowS - state.lastAmbientAtS < budget.ambientSpacingS) return false;
  return true;
}

/** Record that an ambient line spoke at `nowS` — call only after `canSpeakAmbient` allowed it. */
export function noteAmbientSpoken(state: VoiceGateState, nowS: number): void {
  state.ambientCount += 1;
  state.lastAmbientAtS = nowS;
}

/** May `lineKey` (any line, ambient or important) speak again at `nowS`? */
export function canRepeat(budget: VoiceBudget, state: VoiceGateState, lineKey: string, nowS: number): boolean {
  const last = state.lastLineAtS[lineKey];
  return last === undefined || nowS - last >= budget.repeatGapS;
}

export function noteLineSpoken(state: VoiceGateState, lineKey: string, nowS: number): void {
  state.lastLineAtS[lineKey] = nowS;
}
