/**
 * preview-level.ts — the small line above the intro title.
 *
 * Same exports as the reference so the ported intro layer reads it unchanged.
 * The reference prints "Reflex · Level 1 of 3"; these five have no ladder,
 * so the line reads "Reflex · One run".
 */
import { getGameConfig } from '@/config/games';
import { paramFor } from '@/config/isotropy/five-activities';

export interface PreviewLevelMarker {
  param: string;
  /** Kept for shape-compatibility with the reference; always 1 here. */
  level: 1 | 2 | 3;
  label: string;
}

/**
 * The marker for an isotropy-flow activity, or null for anything else.
 *
 * @param gameId The route game id.
 */
export function previewLevelMarker(gameId: string): PreviewLevelMarker | null {
  const config = getGameConfig(gameId);
  if (!config?.usesIsotropySetup) return null;
  const param = paramFor(config);
  if (!param) return null;
  return { param, level: 1, label: 'One run' };
}

/** The five names carry no rung suffix; returned unchanged. */
export function nameWithoutRung(name: string): string {
  return name;
}
