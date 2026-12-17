/**
 * mango-palette.ts — the colours of Grandfather's orchard in Ratnagiri, in May,
 * a few days before the monsoon. Story art only; the shell keeps its own styles.
 */

/** Ripe Alphonso: saffron-gold flesh colour. */
export const MANGO_SAFFRON = '#F4A228';
/** The red-orange blush on the sun side of a ripe Alphonso. */
export const MANGO_BLUSH = '#E8622C';
/** An Alphonso not yet fully ripe: yellow-green. */
export const MANGO_UNRIPE = '#B8C24A';
/** The golden mango of a steady landing. */
export const MANGO_GOLD = '#FFD45A';
/** Deep, glossy mango-leaf green. */
export const LEAF_DEEP = '#1F4A2A';
export const LEAF = '#2F6B37';
export const LEAF_LIGHT = '#4E8F45';
/** New mango leaves come out copper-red. */
export const LEAF_COPPER = '#A8502E';
/** Ratnagiri's red laterite earth and stone. */
export const LATERITE = '#9C4A2E';
export const LATERITE_DARK = '#6E2F1C';
export const LATERITE_LIGHT = '#C26A45';
/** Woven bamboo basket. */
export const BAMBOO = '#C99A55';
export const BAMBOO_DARK = '#8C6430';
/** Dry paddy straw the mangoes rest on. */
export const STRAW = '#E6C778';
/** Grandfather's white cotton. */
export const COTTON = '#F3EEE2';
/** The heavy pre-monsoon sky. */
export const MONSOON_SLATE = '#4B5568';
/** Warm late-afternoon haze. */
export const HAZE = '#F6D7A0';
/** Bark of an old mango tree. */
export const BARK = '#4A3324';
export const BARK_LIGHT = '#7A5638';
/** Ink for paper and signboard text. */
export const INK = '#2E2418';
/** Soft red for a stumble: never alarm red. */
export const CORAL = '#E07856';

/** `#RRGGBB` plus alpha as an rgba() string. */
export function mangoRgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
