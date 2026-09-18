/**
 * speech-bus.ts — a minimal speech bus with owners, matching the functions
 * the ported files import from the reference's speech bus.
 */

export type SpeechOwner = string;

let currentOwner: SpeechOwner | null = null;

/** Whether this browser can speak at all. */
export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Speak `text` as `owner`.
 *
 * @returns True if the line was handed to the browser.
 */
export function speakText(text: string, owner: SpeechOwner = 'game'): boolean {
  if (!speechAvailable() || !text) return false;
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1;
  u.onend = () => {
    if (currentOwner === owner) currentOwner = null;
  };
  currentOwner = owner;
  window.speechSynthesis.speak(u);
  return true;
}

/** Stop everything. */
export function cancelAllSpeech(): void {
  if (!speechAvailable()) return;
  window.speechSynthesis.cancel();
  currentOwner = null;
}

/** Stop only if `owner` is the one speaking. */
export function cancelSpeechOwnedBy(owner: SpeechOwner): void {
  if (currentOwner === owner) cancelAllSpeech();
}
