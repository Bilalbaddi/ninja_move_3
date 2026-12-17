/**
 * stapu-palette.ts — the story-art colours of the Stapu lane. The HUD keeps
 * its own styles; these are only for the scenery and the chalk court.
 */

export const STAPU_CHALK = '#F4EFE6';
export const STAPU_MARIGOLD = '#F5B93A';
export const STAPU_TERRACOTTA = '#C8643C';
export const STAPU_DUSK_INDIGO = '#2B2F55';
export const STAPU_STONE_LIGHT = '#8C8377';
export const STAPU_STONE_DARK = '#5E574E';
export const STAPU_KITE_PINK = '#D94F8A';
export const STAPU_KITE_GREEN = '#3FAE6B';
export const STAPU_KITE_BLUE = '#4FA3D9';
/** Only at the instant of a slip. */
export const STAPU_CORAL = '#FF8A6B';

/** `rgba()` of a `#RRGGBB` palette colour. */
export function stapuRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
