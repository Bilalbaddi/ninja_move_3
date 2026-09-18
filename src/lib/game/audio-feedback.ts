/**
 * audio-feedback.ts — the two speech helpers the ported pause contract and
 * message slot import. The reference version routes through a shared audio
 * engine; here it is the browser's speechSynthesis, which is what each of the
 * workspace games' own audio.ts already uses.
 */
import { cancelAllSpeech, cancelSpeechOwnedBy, speakText } from '@/lib/audio/speech-bus';

/** Owner tag for instruction lines. */
export const INSTRUCTION_OWNER = 'instruction';

/**
 * Speak one instruction line.
 *
 * @param text The line.
 * @param owner Who is speaking, so a caller can cancel only its own lines.
 * @param force Cancel whatever is playing first.
 * @returns True if the line was handed to the speaker.
 */
export function speakInstruction(
  text: string,
  owner: string = INSTRUCTION_OWNER,
  force = false,
): boolean {
  if (force) cancelSpeechOwnedBy(owner);
  return speakText(text, owner);
}

/** Stop every line, whoever owns it. */
export function cancelSpeech(): void {
  cancelAllSpeech();
}
