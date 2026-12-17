/**
 * tea-palette.ts — the colours of a Darjeeling tea garden in the morning.
 * Story art only; the shell keeps its own styles.
 */

/** The morning sky over the hills: pale gold low down, clear blue above. */
export const SKY_HIGH = '#8DB7D6';
export const SKY_MID = '#CFE0E4';
export const SKY_LOW = '#F6E6C4';
export const SUN_GOLD = '#FFE3A1';
/** The far ranges in haze, far to near. */
export const RANGE_FAR = '#A9BCCB';
export const RANGE_MID = '#7E98A8';
export const RANGE_NEAR = '#557A7A';
/** The snows of Kanchenjunga, and their alpenglow. */
export const SNOW = '#F7F4EF';
export const SNOW_SHADE = '#B9C7DA';
export const ALPENGLOW = '#F8C9A8';
/** Tea: the bushes from shadow to the fresh flush of new leaves. */
export const TEA_SHADOW = '#123B2A';
export const TEA_DEEP = '#1E5638';
export const TEA = '#2F7A47';
export const TEA_LIGHT = '#5FA552';
export const FLUSH = '#A8D65A';
export const FLUSH_BRIGHT = '#D6F28A';
/** Silver oak shade trees. */
export const OAK = '#5B7F5A';
export const OAK_DARK = '#34533C';
/** Morning mist. */
export const MIST = '#EEF2F0';
/** The estate's wood, earth and stone. */
export const EARTH = '#8A6A48';
export const EARTH_DARK = '#5B4430';
export const STONE = '#B8B1A2';
export const BAMBOO = '#C9A464';
export const BAMBOO_DARK = '#8C6A34';
/** A plucker's bright clothes, and the prayer flags. */
export const SHAWL_RED = '#C8443A';
export const MARIGOLD = '#F2A23A';
export const FLAG_BLUE = '#3C6FB6';
export const FLAG_WHITE = '#F3EFE6';
export const FLAG_RED = '#C93A3A';
export const FLAG_GREEN = '#3E8E4E';
export const FLAG_YELLOW = '#EBC23F';
/** A clean pluck: warm gold; a slip: soft terracotta, never alarm red. */
export const LEAF_GOLD = '#F5D36B';
export const TERRACOTTA = '#D77A55';
/** The estate label the HUD is printed on: deep green, gold foil, cream paper, ink. */
export const LABEL_GREEN = '#103B2C';
export const LABEL_GREEN_DEEP = '#0A2A1F';
export const FOIL_GOLD = '#D9B45A';
export const FOIL_LIGHT = '#F4DC8F';
export const CREAM = '#FBF5E6';
export const PAPER = '#F4ECD8';
export const INK = '#1E2A22';

/** `#RRGGBB` plus alpha as an rgba() string. */
export function teaRgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
