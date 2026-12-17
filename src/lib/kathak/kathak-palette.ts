/**
 * kathak-palette.ts — the story colours of every Kathak level, in one place.
 * Story art only; the HUD keeps its own styles.
 */

export const KATHAK = Object.freeze({
  lampGold: '#F2C14E',
  brass: '#B8892E',
  maroon: '#6E1F2A',
  vermilion: '#D8432E',
  ivory: '#F6EBDD',
  sandstone: '#D9B48F',
  teal: '#1F7A7A',
  indigo: '#1B1E3A',
  marigold: '#F39C2A',
  rose: '#E07A8F',
  /** Only at the instant of a stumble. */
  coral: '#FF8A6B',
});

export type KathakColour = keyof typeof KATHAK;

/** `#RRGGBB` plus an alpha 0..1 as an `rgba()` string. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}
