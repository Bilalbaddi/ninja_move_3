/**
 * pushkar-palette.ts — the colours of the Pushkar fair at golden hour, for
 * every Four-Stage Balance level: marigold and rani pink, indigo block print,
 * the copper of the nagara, the cream of hand-printed cotton.
 */
export const MARIGOLD = '#F6A21E';
export const MARIGOLD_LIGHT = '#FFC85A';
export const MARIGOLD_DEEP = '#D9780F';
export const RANI = '#D6266E';
export const RANI_DEEP = '#A3154F';
export const SINDOOR = '#C8281E';
export const TURBAN_RED = '#C81D25';
export const INDIGO = '#1F2C5C';
export const INDIGO_DEEP = '#141C3D';
export const TURQUOISE = '#1FA6A0';
export const COPPER = '#B5653A';
export const COPPER_LIGHT = '#E09A66';
export const BRASS = '#D9A84E';
export const BRASS_LIGHT = '#F3D58D';
export const CREAM = '#FBF0D9';
export const CREAM_DEEP = '#EFD9AE';
export const SAND = '#E9B872';
export const SAND_DEEP = '#B97A44';
export const DUSK = '#2E2F63';
export const INK = '#2A1A14';

export function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
