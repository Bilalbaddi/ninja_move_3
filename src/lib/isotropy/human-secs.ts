/**
 * human-secs.ts — a round length, as a person says it.
 * Same output as `humanSecs` in kriya-v3-main/src/lib/isotropy/param-model.ts.
 */

/**
 * Seconds as a card clock prints them: "45s", "1 min", "1½ min".
 *
 * @param secs A duration in seconds.
 */
export function humanSecs(secs: number): string {
  if (secs < 60) return `${secs}s`;
  const minutes = secs / 60;
  if (Number.isInteger(minutes)) return `${minutes} min`;
  if (Math.abs(minutes - Math.floor(minutes) - 0.5) < 0.001) return `${Math.floor(minutes)}½ min`;
  return `${Math.round(minutes)} min`;
}

/**
 * Seconds as a sentence says them: "30 seconds", "1 minute", "2 minutes".
 *
 * @param secs A duration in seconds.
 */
export function spokenSecs(secs: number): string {
  if (secs < 60) return `${secs} seconds`;
  const minutes = Math.round(secs / 60);
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/**
 * A small count as a word ("five"), falling back to digits above twenty.
 *
 * @param n A non-negative integer.
 */
export function numberWord(n: number): string {
  return WORDS[n] ?? String(n);
}
