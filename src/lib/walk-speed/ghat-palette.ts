/**
 * ghat-palette.ts — the colours of Evening on the Ghats: the Ganga at sunset
 * in Varanasi. Saffron and marigold for the lamps and the flowers, the rose
 * and violet of the evening sky, the sandstone of the ghat steps, brass for
 * the lamp posts and the bells, and the deep maroon-indigo of the temples
 * against the sky.
 */
export const SAFFRON = '#F29A2E';
export const MARIGOLD = '#FFB627';
export const MARIGOLD_LIGHT = '#FFD36E';
export const VERMILION = '#D2471F';
export const ROSE = '#E06A6A';
export const DUSK_VIOLET = '#5B3A73';
export const DUSK_INDIGO = '#1C1A3A';
export const NIGHT = '#120F26';
export const TEMPLE = '#3A1830';
export const TEMPLE_DEEP = '#24102A';
export const MAROON = '#5A1A22';
export const SANDSTONE = '#D9A877';
export const SANDSTONE_DEEP = '#8E5A3A';
export const BRASS = '#C9A045';
export const BRASS_LIGHT = '#F0D488';
export const BRASS_DEEP = '#7A5A1E';
export const IRON = '#1E1A22';
export const CREAM = '#FFF3DC';
export const CREAM_DIM = 'rgba(255, 243, 220, 0.72)';
export const FLAME = '#FFE7A3';
export const FLAME_CORE = '#FFFDF2';
export const CLAY = '#B5562F';
export const CLAY_DEEP = '#6E2E18';
export const RIVER_DEEP = '#231D3D';

/** `#RRGGBB` with an alpha, as rgba(). */
export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
