/**
 * vitest.setup.ts — global test setup.
 *
 * Engines under test call their own audio.ts's sfx/speech helpers on every
 * scored event. Those helpers are already defensively wrapped (see each
 * game's audio.ts) so a missing `window.AudioContext`/`speechSynthesis` in
 * the test environment never throws — but they still `console.warn` on
 * every call, which floods test output and has been observed to trip the
 * test worker's IPC teardown under heavy console output. Silencing
 * console.warn here changes no engine behaviour at all.
 */
import { vi, beforeEach } from 'vitest';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
