/**
 * chai-palette.ts — the colours of Raman Chettan's chai stall on the platform
 * at Kozhikode, early morning, for every Arm Curl level: the cream and gold of
 * a kasavu mundu, teak and brass, banana-leaf green, red laterite and roof
 * tiles, the yellow of a railway station board, and the caramel of pulled tea
 * under its froth.
 */
export const KASAVU = '#F8F0DC';
export const KASAVU_DEEP = '#EADBB6';
export const GOLD = '#D4A63A';
export const GOLD_LIGHT = '#F3D488';
export const GOLD_DEEP = '#9C7322';
export const TEAK = '#6E4024';
export const TEAK_DEEP = '#3D2314';
export const TEAK_LIGHT = '#A06A3C';
export const LEAF = '#2F7D4F';
export const LEAF_DEEP = '#1B4D33';
export const LEAF_LIGHT = '#78BE6E';
export const LATERITE = '#B4532F';
export const LATERITE_DEEP = '#7C3320';
export const TILE = '#A9442A';
export const RAIL_YELLOW = '#F4C531';
export const INK = '#1F1611';
export const CHAI = '#C98B55';
export const CHAI_DEEP = '#93592C';
export const FROTH = '#F6E7CB';
export const BRASS = '#C99A40';
export const BRASS_LIGHT = '#F2D48A';
export const BRASS_DEEP = '#86601F';
export const STALL_TEAL = '#1E6B6E';
export const STALL_TEAL_DEEP = '#124548';
export const MIST = '#E9EEE6';
export const NIGHT = '#16110D';

export function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
