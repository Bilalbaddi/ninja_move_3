/**
 * Per-activity colour palette for the isotropy-styled pre-game reskin
 * (see `IsotropySetupContent` in `./types`). One shared lookup so every
 * reskinned activity's screens are driven from here — no hard-coded hex
 * in any component.
 */

export interface GamePalette {
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentBorder: string;
  accentGlow: string;
  secondary: string;
  /**
   * Pale, near-constant-contrast fill for the primary CTA pill — matches
   * REFERENCE's periwinkle `.ibtn` (a pale tint, never the raw accent).
   * Always paired with `#0B0E11` text. Chosen by eye per activity, not
   * derived by lightening `accent` — a formulaic tint turns teak and
   * crimson muddy. `accent` itself keeps doing its own job everywhere else
   * (eyebrow, card border/glow, tick, progress bar) — unchanged.
   */
  ctaTint: string;
}

/** Fallback used only if a game id is missing from the map below. */
const DEFAULT_PALETTE: GamePalette = {
  accent: '#00E5CC',
  accentHover: '#00CEB7',
  accentSoft: 'rgba(0, 229, 204, 0.12)',
  accentBorder: 'rgba(0, 229, 204, 0.3)',
  accentGlow: 'rgba(0, 229, 204, 0.35)',
  secondary: '#FFB547',
  ctaTint: '#B8F2E8',
};

export const GAME_PALETTES: Record<string, GamePalette> = {
  'nagada-duel': {
    accent: '#C2352B',
    accentHover: '#A82C23',
    accentSoft: 'rgba(194, 53, 43, 0.12)',
    accentBorder: 'rgba(194, 53, 43, 0.3)',
    accentGlow: 'rgba(194, 53, 43, 0.35)',
    secondary: '#D9A441',
    ctaTint: '#F5C6C0',
  },
  'kabaddi-raiders-haryana': {
    accent: '#C97B3C',
    accentHover: '#B06A30',
    accentSoft: 'rgba(201, 123, 60, 0.12)',
    accentBorder: 'rgba(201, 123, 60, 0.3)',
    accentGlow: 'rgba(201, 123, 60, 0.35)',
    secondary: '#8C3A2B',
    ctaTint: '#F3D9BC',
  },
  'bhangra-kickback': {
    accent: '#F2A81D',
    accentHover: '#D8930F',
    accentSoft: 'rgba(242, 168, 29, 0.12)',
    accentBorder: 'rgba(242, 168, 29, 0.3)',
    accentGlow: 'rgba(242, 168, 29, 0.35)',
    secondary: '#E0457B',
    ctaTint: '#FBE4B0',
  },
  'mallakhamb-pole': {
    accent: '#8B5A2B',
    accentHover: '#7A4F26',
    accentSoft: 'rgba(139, 90, 43, 0.12)',
    accentBorder: 'rgba(139, 90, 43, 0.3)',
    accentGlow: 'rgba(139, 90, 43, 0.35)',
    secondary: '#E8DCC8',
    ctaTint: '#E8D3AE',
  },
  'living-root-bridge': {
    accent: '#4A9D6E',
    accentHover: '#418A61',
    accentSoft: 'rgba(74, 157, 110, 0.12)',
    accentBorder: 'rgba(74, 157, 110, 0.3)',
    accentGlow: 'rgba(74, 157, 110, 0.35)',
    secondary: '#D9B24C',
    ctaTint: '#C9E8D3',
  },
};

/** Resolve a game's palette, falling back to a neutral teal/amber pair. */
export function getGamePalette(gameId: string): GamePalette {
  return GAME_PALETTES[gameId] ?? DEFAULT_PALETTE;
}
