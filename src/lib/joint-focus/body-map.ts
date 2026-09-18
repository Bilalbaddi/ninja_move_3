/**
 * body-map.ts — the small human-figure-in-a-corner descriptor (Section 6).
 * Purely data-shaping: which named region(s) to shade and what plain-
 * language label to show. Which muscle groups map to which cue is entirely
 * a per-game theme concern (that game's own joint map config); this file
 * only defines the generic shape and a no-op-safe "nothing active" state.
 */

/** A small, fixed set of coarse body regions a silhouette can shade. Kept
 *  generic (not "left glute") so any standing/ROM game can reuse it —
 *  a game's theme config picks which region(s) apply to which cue. */
export type BodyRegion =
  | 'left-leg' | 'right-leg' | 'left-arm' | 'right-arm'
  | 'core' | 'left-hip' | 'right-hip' | 'left-shoulder' | 'right-shoulder' | 'neck';

export interface BodyMapState {
  regions: BodyRegion[];
  label: string;
}

/** The map's state when no cue is active — Section 6's table default. */
export const BODY_MAP_IDLE: BodyMapState = { regions: ['core'], label: 'Core steady' };

/** Builds a BodyMapState from a game's own cue→region table entry. Trivial,
 *  but keeps every game constructing this the same shape. */
export function bodyMapStateFor(regions: BodyRegion[], label: string): BodyMapState {
  return { regions, label };
}
