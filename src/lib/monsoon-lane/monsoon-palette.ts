/**
 * monsoon-palette.ts — the colours of a Mumbai lane in the first rain of the
 * monsoon, at dusk. Story art only; the shell keeps its own styles.
 */

/** Rain-washed sky over the chawls: slate blue-grey. */
export const MONSOON_SLATE = '#3E4C63';
export const MONSOON_DEEP = '#1F2A3C';
/** The evening blue of a wet lane. */
export const DUSK_TEAL = '#2C4A5A';
/** Wet asphalt and basalt paving. */
export const ASPHALT = '#2A2F36';
export const BASALT = '#4A4F57';
export const BASALT_LIGHT = '#6E747C';
/** The sodium street light, warm amber. */
export const SODIUM = '#FFB547';
export const SODIUM_SOFT = '#FFD9A0';
/** Hot jalebi, and its syrup. */
export const JALEBI = '#F2932B';
export const JALEBI_SYRUP = '#D9661A';
/** The mithai box. */
export const MITHAI_PINK = '#E2557A';
export const MITHAI_CREAM = '#FFF1DC';
/** A puddle's water, shallow and deep. */
export const PUDDLE = '#5E8FB0';
export const PUDDLE_DEEP = '#22405A';
export const PUDDLE_SHINE = '#CFE6F5';
/** Chawl walls, lime-washed and rain-stained. */
export const CHAWL_GREEN = '#6FA59A';
export const CHAWL_BLUE = '#7FA7C9';
export const CHAWL_PINK = '#D99A8E';
/** The BMC street plate: deep blue enamel. */
export const PLATE_BLUE = '#14427A';
export const PLATE_BLUE_DEEP = '#0C2D57';
/** Marigold, for the toran over the door. */
export const MARIGOLD = '#F7A41D';
/** Blue tarpaulin over the shop front. */
export const TARP_BLUE = '#2D6FB5';
/** Kaali-peeli taxi yellow. */
export const TAXI_YELLOW = '#F6C700';
/** A paper boat, newspaper white. */
export const PAPER = '#F4EBD8';
/** A dry crossing: warm gold. */
export const DRY_GOLD = '#FFD27A';
/** A splash: soft coral, never alarm red. */
export const CORAL = '#E07856';
/** Bamboo for the bar. */
export const BAMBOO = '#D6A85C';
export const BAMBOO_DARK = '#8C6430';
/** Brick, under the bar. */
export const BRICK = '#A8523A';
export const BRICK_DARK = '#6E3020';
/** Leaves of a peepal on the corner. */
export const LEAF = '#3F7A4A';
export const LEAF_DEEP = '#1E4A2E';
/** Ink for paper and signboard text. */
export const INK = '#1F2430';
export const CREAM = '#FFF6E5';

/** `#RRGGBB` plus alpha as an rgba() string. */
export function monsoonRgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
