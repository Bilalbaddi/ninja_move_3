/**
 * shikara-palette.ts — the colours of Dal Lake at first light. Story art
 * only; the shell keeps its own styles.
 */

/** The sky before sunrise: deep indigo into rose and apricot at the hills. */
export const DAWN_INDIGO = '#1E2346';
export const DAWN_VIOLET = '#4A3D6B';
export const DAWN_ROSE = '#D98A8E';
export const DAWN_APRICOT = '#F6C28B';
export const DAWN_GOLD = '#FFD98A';
/** The Zabarwan hills in morning haze, far to near. */
export const HILL_FAR = '#8F8BB0';
export const HILL_MID = '#5E5E86';
export const HILL_NEAR = '#363A5C';
/** The lake: deep teal, its dawn sheen, and its glints. */
export const LAKE_DEEP = '#123A44';
export const LAKE = '#1F5A63';
export const LAKE_SHEEN = '#6FA5A6';
export const LAKE_GLINT = '#FBE3B8';
/** Morning mist off the water. */
export const MIST = '#E6E9F2';
/** The shikara: walnut hull, its carved trim, and the painted canopy. */
export const WALNUT_DEEP = '#2E1A12';
export const WALNUT = '#5A3420';
export const WALNUT_LIGHT = '#8A5A36';
export const CARVED_GOLD = '#D9A548';
export const CANOPY_RED = '#9E1F2E';
export const CANOPY_RED_DEEP = '#5F0F1A';
export const FRINGE_GOLD = '#F0C25A';
export const CUSHION_TEAL = '#1E6F73';
/** Flowers: lotus pink, marigold, rose. */
export const LOTUS_PINK = '#F29BB4';
export const LOTUS_DEEP = '#D2547A';
export const LOTUS_LEAF = '#3E7A4A';
export const LOTUS_LEAF_DEEP = '#22512F';
export const MARIGOLD = '#F7A41D';
export const ROSE = '#D6304F';
/** The willow and chinar on the banks. */
export const WILLOW = '#5E8F55';
export const CHINAR = '#3F6B3A';
/** The kingfisher: electric blue back, orange breast. */
export const KINGFISHER_BLUE = '#1C9BD6';
export const KINGFISHER_ORANGE = '#F07C26';
/** A steady stroke: warm gold; a rock: soft coral, never alarm red. */
export const STEADY_GOLD = '#FFD27A';
export const CORAL = '#E07856';
/** Ink for the paper cards, and cream for text on wood. */
export const INK = '#1F2430';
export const CREAM = '#FFF6E5';
/** The papier-mâché plate the HUD is painted on. */
export const PAPIER_TEAL = '#0F4A52';
export const PAPIER_TEAL_DEEP = '#08333A';

/** `#RRGGBB` plus alpha as an rgba() string. */
export function shikaraRgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
