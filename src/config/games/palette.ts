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
  'ghat-akhada': {
    accent: '#B5651D',
    accentHover: '#9F591A',
    accentSoft: 'rgba(181, 101, 29, 0.12)',
    accentBorder: 'rgba(181, 101, 29, 0.3)',
    accentGlow: 'rgba(181, 101, 29, 0.35)',
    secondary: '#E8A33D',
    ctaTint: '#F1D2B3',
  },
  'sonmarg-snow-signal': {
    accent: '#6FA8DC',
    accentHover: '#6294C2',
    accentSoft: 'rgba(111, 168, 220, 0.12)',
    accentBorder: 'rgba(111, 168, 220, 0.3)',
    accentGlow: 'rgba(111, 168, 220, 0.35)',
    secondary: '#E6F0FA',
    ctaTint: '#D6E8F7',
  },
  'flamingo-watch-rann': {
    accent: '#E07A9A',
    accentHover: '#C56B88',
    accentSoft: 'rgba(224, 122, 154, 0.12)',
    accentBorder: 'rgba(224, 122, 154, 0.3)',
    accentGlow: 'rgba(224, 122, 154, 0.35)',
    secondary: '#F4EDE4',
    ctaTint: '#F7D3DE',
  },
  'pugmark-trail': {
    accent: '#C8842E',
    accentHover: '#B07428',
    accentSoft: 'rgba(200, 132, 46, 0.12)',
    accentBorder: 'rgba(200, 132, 46, 0.3)',
    accentGlow: 'rgba(200, 132, 46, 0.35)',
    secondary: '#3E6B3A',
    ctaTint: '#EFD5AE',
  },
  'konark-wheel': {
    accent: '#A9745B',
    accentHover: '#956650',
    accentSoft: 'rgba(169, 116, 91, 0.12)',
    accentBorder: 'rgba(169, 116, 91, 0.3)',
    accentGlow: 'rgba(169, 116, 91, 0.35)',
    secondary: '#D9A441',
    ctaTint: '#EBD3C4',
  },
  'jasmine-stringers-madurai': {
    accent: '#D98E2B',
    accentHover: '#BF7D26',
    accentSoft: 'rgba(217, 142, 43, 0.12)',
    accentBorder: 'rgba(217, 142, 43, 0.3)',
    accentGlow: 'rgba(217, 142, 43, 0.35)',
    secondary: '#F4F1E6',
    ctaTint: '#F6DDB5',
  },
  'ras-lila-manipur': {
    accent: '#C58B3A',
    accentHover: '#AD7A33',
    accentSoft: 'rgba(197, 139, 58, 0.12)',
    accentBorder: 'rgba(197, 139, 58, 0.3)',
    accentGlow: 'rgba(197, 139, 58, 0.35)',
    secondary: '#6B2D5C',
    ctaTint: '#F0DDB8',
  },
  'baisakhi-harvest': {
    accent: '#D4A017',
    accentHover: '#BB8D14',
    accentSoft: 'rgba(212, 160, 23, 0.12)',
    accentBorder: 'rgba(212, 160, 23, 0.3)',
    accentGlow: 'rgba(212, 160, 23, 0.35)',
    secondary: '#C0392B',
    ctaTint: '#F4E2A8',
  },
  'bihu-boat-race': {
    accent: '#2E86AB',
    accentHover: '#287696',
    accentSoft: 'rgba(46, 134, 171, 0.12)',
    accentBorder: 'rgba(46, 134, 171, 0.3)',
    accentGlow: 'rgba(46, 134, 171, 0.35)',
    secondary: '#C1272D',
    ctaTint: '#CFE6F0',
  },
  'net-haulers-neil-island': {
    accent: '#1F8A8A',
    accentHover: '#1B7979',
    accentSoft: 'rgba(31, 138, 138, 0.12)',
    accentBorder: 'rgba(31, 138, 138, 0.3)',
    accentGlow: 'rgba(31, 138, 138, 0.35)',
    secondary: '#E9C46A',
    ctaTint: '#CDEBEA',
  },
  'zanskar-ice-crossing': {
    accent: '#5DA9C9',
    accentHover: '#5295B1',
    accentSoft: 'rgba(93, 169, 201, 0.12)',
    accentBorder: 'rgba(93, 169, 201, 0.3)',
    accentGlow: 'rgba(93, 169, 201, 0.35)',
    secondary: '#EAF3F8',
    ctaTint: '#D3E9F2',
  },
  'mango-orchards-andhra': {
    accent: '#E8912D',
    accentHover: '#CC8028',
    accentSoft: 'rgba(232, 145, 45, 0.12)',
    accentBorder: 'rgba(232, 145, 45, 0.3)',
    accentGlow: 'rgba(232, 145, 45, 0.35)',
    secondary: '#3D7A3A',
    ctaTint: '#F7D9B0',
  },
  'yakshagana-count': {
    accent: '#C8322F',
    accentHover: '#B02C29',
    accentSoft: 'rgba(200, 50, 47, 0.12)',
    accentBorder: 'rgba(200, 50, 47, 0.3)',
    accentGlow: 'rgba(200, 50, 47, 0.35)',
    secondary: '#E3B341',
    ctaTint: '#F3C9C3',
  },
  'gaur-dance-bastar': {
    accent: '#8C5A2B',
    accentHover: '#7B4F26',
    accentSoft: 'rgba(140, 90, 43, 0.12)',
    accentBorder: 'rgba(140, 90, 43, 0.3)',
    accentGlow: 'rgba(140, 90, 43, 0.35)',
    secondary: '#D9A441',
    ctaTint: '#E8D2BC',
  },
  'kandi-bearers-kedarnath': {
    accent: '#7A8FA6',
    accentHover: '#6B7E92',
    accentSoft: 'rgba(122, 143, 166, 0.12)',
    accentBorder: 'rgba(122, 143, 166, 0.3)',
    accentGlow: 'rgba(122, 143, 166, 0.35)',
    secondary: '#E07A2E',
    ctaTint: '#D8E0E8',
  },
};

/** Resolve a game's palette, falling back to a neutral teal/amber pair. */
export function getGamePalette(gameId: string): GamePalette {
  return GAME_PALETTES[gameId] ?? DEFAULT_PALETTE;
}
