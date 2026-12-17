/**
 * akhada-palette.ts — the colours of The Akhada (Push-up Test): the red earth
 * of a Kolhapur wrestling pit (tambdi mati), its lime-washed mud walls, the
 * saffron of the akhada's flag and the wrestlers' langot cloth, turmeric and
 * marigold, teak, and a sky going from indigo to rose before the sun is up.
 */

export const SKY_NIGHT = '#161A36';
export const SKY_INDIGO = '#2B2A55';
export const SKY_PLUM = '#5B3458';
export const SKY_ROSE = '#C25A63';
export const SKY_GLOW = '#F4A256';
export const SKY_SUN = '#FFD48A';

export const EARTH = '#A84A2C';
export const EARTH_DEEP = '#6A2414';
export const EARTH_DARK = '#3E140A';
export const EARTH_LIGHT = '#CF6E44';
export const EARTH_DUST = '#E59A6A';

export const MUD = '#B98455';
export const MUD_DEEP = '#7C4C2C';
export const MUD_DARK = '#4A2A16';
export const LIME = '#EBD9B6';
export const LIME_SHADE = '#CDB48A';

export const SAFFRON = '#F07A1A';
export const SAFFRON_LIGHT = '#FFB35C';
export const SAFFRON_DEEP = '#B9520A';
export const TURMERIC = '#E9B425';
export const MARIGOLD = '#FF9F1C';
export const MARIGOLD_LIGHT = '#FFC94A';
export const MAROON = '#7E1D22';
export const MAROON_DEEP = '#4E0F14';

export const TEAK = '#7A4622';
export const TEAK_DEEP = '#40220F';
export const TEAK_LIGHT = '#A86B38';
export const BRASS = '#D2A043';
export const BRASS_LIGHT = '#F4D07A';
export const BRASS_DEEP = '#8A6220';

export const KHADI = '#F5E9D2';
export const KHADI_SHADE = '#E6D2AE';
export const INK = '#2A140C';
export const SKIN = '#9A5B36';
export const SKIN_DEEP = '#6E3B1E';
export const SKIN_LIGHT = '#B9774A';
export const LEAF = '#2E5B3A';
export const LEAF_DEEP = '#16301E';
export const GOOD = '#3E8E4E';
export const WARN = '#C8432B';

/** `#RRGGBB` → `rgba(r, g, b, a)`. */
export function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
