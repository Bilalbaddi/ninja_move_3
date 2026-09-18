/**
 * preview-copy.ts — the one line under the title on the intro screen.
 * Same function name as the reference, so the ported intro layer reads it
 * unchanged. Written from each activity's own config copy.
 */

export const PREVIEW_SUBTITLES: Readonly<Record<string, string>> = Object.freeze({
  'nagada-duel': 'The champion calls the beat. You answer with your body.',
  'living-root-bridge': 'Cross the root bridge one steady heel-step at a time.',
  'mallakhamb-pole': 'Lift to the line and hold it, the way the pole is trained.',
  'kabaddi-raiders-haryana': 'A raid drill on your back: knees up to the marker, then down with control.',
  'bhangra-kickback': 'Kick back to the dhol, and bring every kick home with control.',
});

/** The authored line for an activity, or null. */
export function previewSubtitleFor(gameId: string): string | null {
  return PREVIEW_SUBTITLES[gameId] ?? null;
}
