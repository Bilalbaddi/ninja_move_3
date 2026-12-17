/**
 * hampi-palette.ts — the colours of Hampi at sunrise, for every level.
 *
 * The granite of the boulder hills goes rose and apricot in the first light;
 * the plates are dark carved stone, edged in temple gold, with the cream of
 * an old inscription.
 */

/** Carved stone for the plates: deep warm granite in shadow. */
export const STONE_DEEP = '#2A1B17';
export const STONE = '#3D2822';
export const STONE_MID = '#5A3D33';
/** Lit granite: the boulders in the morning sun. */
export const GRANITE = '#C98E6E';
export const GRANITE_LIGHT = '#E8B894';
export const GRANITE_SHADE = '#8C5A47';
export const GRANITE_DARK = '#5E3A2E';
/** Temple gold: the rule round every plate, and a still landing. */
export const GOLD = '#E8B44C';
export const GOLD_LIGHT = '#FFD98A';
export const GOLD_DEEP = '#B9812B';
/** An old inscription's cream, for text on stone. */
export const CREAM = '#F8EBD0';
export const CREAM_DIM = 'rgba(248, 235, 208, 0.72)';
/** The sunrise. */
export const SUN = '#FFC65C';
export const SUN_CORE = '#FFF2C8';
export const SKY_ROSE = '#F2A487';
export const SKY_APRICOT = '#FBC98E';
export const SKY_LILAC = '#B7A3C4';
export const SKY_INDIGO = '#4B4677';
/** The Tungabhadra. */
export const RIVER = '#5E8C96';
export const RIVER_DEEP = '#2F5560';
export const RIVER_LIGHT = '#A8CDD0';
/** Palms and banana groves on the far bank. */
export const PALM = '#4F6B3A';
export const PALM_DARK = '#2E4226';
/** A slide: river splash and the warning terracotta. */
export const TERRACOTTA = '#D9714E';
export const SPLASH = '#D8F0F2';
/** Not yet still: pale ochre. */
export const OCHRE_PALE = '#E3C48E';
/** Temple whitewash and its saffron flag. */
export const WHITEWASH = '#F1E2C6';
export const SAFFRON = '#F08A2B';

/** `#rrggbb` + alpha as an rgba() string. */
export function hampiRgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
