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
  'stapu-champion-l1': {
    accent: '#F5B93A',
    accentHover: '#DDA42F',
    accentSoft: 'rgba(245, 185, 58, 0.12)',
    accentBorder: 'rgba(245, 185, 58, 0.3)',
    accentGlow: 'rgba(245, 185, 58, 0.35)',
    secondary: '#C8643C',
    ctaTint: '#FBE3A8',
  },
  'stapu-champion-l2': {
    accent: '#F5B93A',
    accentHover: '#DDA42F',
    accentSoft: 'rgba(245, 185, 58, 0.12)',
    accentBorder: 'rgba(245, 185, 58, 0.3)',
    accentGlow: 'rgba(245, 185, 58, 0.35)',
    secondary: '#C8643C',
    ctaTint: '#FBE3A8',
  },
  'stapu-champion-l3': {
    accent: '#F5B93A',
    accentHover: '#DDA42F',
    accentSoft: 'rgba(245, 185, 58, 0.12)',
    accentBorder: 'rgba(245, 185, 58, 0.3)',
    accentGlow: 'rgba(245, 185, 58, 0.35)',
    secondary: '#C8643C',
    ctaTint: '#FBE3A8',
  },
  'kathak-chakkar-l1': {
    accent: '#E46A55',
    accentHover: '#CC5A47',
    accentSoft: 'rgba(228, 106, 85, 0.12)',
    accentBorder: 'rgba(228, 106, 85, 0.3)',
    accentGlow: 'rgba(228, 106, 85, 0.35)',
    secondary: '#F2C14E',
    ctaTint: '#F7D2C8',
  },
  'kathak-chakkar-l2': {
    accent: '#E46A55',
    accentHover: '#CC5A47',
    accentSoft: 'rgba(228, 106, 85, 0.12)',
    accentBorder: 'rgba(228, 106, 85, 0.3)',
    accentGlow: 'rgba(228, 106, 85, 0.35)',
    secondary: '#F2C14E',
    ctaTint: '#F7D2C8',
  },
  'kathak-chakkar-l3': {
    accent: '#E46A55',
    accentHover: '#CC5A47',
    accentSoft: 'rgba(228, 106, 85, 0.12)',
    accentBorder: 'rgba(228, 106, 85, 0.3)',
    accentGlow: 'rgba(228, 106, 85, 0.35)',
    secondary: '#F2C14E',
    ctaTint: '#F7D2C8',
  },
  'mango-season-l1': {
    accent: '#F4A228',
    accentHover: '#DB8E1C',
    accentSoft: 'rgba(244, 162, 40, 0.12)',
    accentBorder: 'rgba(244, 162, 40, 0.3)',
    accentGlow: 'rgba(244, 162, 40, 0.35)',
    secondary: '#3E7D3A',
    ctaTint: '#FCE3B4',
  },
  'mango-season-l2': {
    accent: '#F4A228',
    accentHover: '#DB8E1C',
    accentSoft: 'rgba(244, 162, 40, 0.12)',
    accentBorder: 'rgba(244, 162, 40, 0.3)',
    accentGlow: 'rgba(244, 162, 40, 0.35)',
    secondary: '#3E7D3A',
    ctaTint: '#FCE3B4',
  },
  'mango-season-l3': {
    accent: '#F4A228',
    accentHover: '#DB8E1C',
    accentSoft: 'rgba(244, 162, 40, 0.12)',
    accentBorder: 'rgba(244, 162, 40, 0.3)',
    accentGlow: 'rgba(244, 162, 40, 0.35)',
    secondary: '#3E7D3A',
    ctaTint: '#FCE3B4',
  },
  'monsoon-lane-l1': {
    accent: '#5DA9E9',
    accentHover: '#4A94D4',
    accentSoft: 'rgba(93, 169, 233, 0.12)',
    accentBorder: 'rgba(93, 169, 233, 0.3)',
    accentGlow: 'rgba(93, 169, 233, 0.35)',
    secondary: '#FFB547',
    ctaTint: '#D3E8FA',
  },
  'monsoon-lane-l2': {
    accent: '#5DA9E9',
    accentHover: '#4A94D4',
    accentSoft: 'rgba(93, 169, 233, 0.12)',
    accentBorder: 'rgba(93, 169, 233, 0.3)',
    accentGlow: 'rgba(93, 169, 233, 0.35)',
    secondary: '#FFB547',
    ctaTint: '#D3E8FA',
  },
  'monsoon-lane-l3': {
    accent: '#5DA9E9',
    accentHover: '#4A94D4',
    accentSoft: 'rgba(93, 169, 233, 0.12)',
    accentBorder: 'rgba(93, 169, 233, 0.3)',
    accentGlow: 'rgba(93, 169, 233, 0.35)',
    secondary: '#FFB547',
    ctaTint: '#D3E8FA',
  },
  'shikara-dal-lake-l1': {
    accent: '#F0C25A',
    accentHover: '#DDAC42',
    accentSoft: 'rgba(240, 194, 90, 0.12)',
    accentBorder: 'rgba(240, 194, 90, 0.32)',
    accentGlow: 'rgba(240, 194, 90, 0.35)',
    secondary: '#F29BB4',
    ctaTint: '#FBEBC6',
  },
  // The open lake: the same boatman's gold, with the morning-sky blue beside it.
  'shikara-dal-lake-l2': {
    accent: '#F0C25A',
    accentHover: '#DDAC42',
    accentSoft: 'rgba(240, 194, 90, 0.12)',
    accentBorder: 'rgba(240, 194, 90, 0.32)',
    accentGlow: 'rgba(240, 194, 90, 0.35)',
    secondary: '#6FB0D8',
    ctaTint: '#FBEBC6',
  },
  // The floating market: the boatman's gold, with the lantern amber of the blue hour beside it.
  'shikara-dal-lake-l3': {
    accent: '#F0C25A',
    accentHover: '#DDAC42',
    accentSoft: 'rgba(240, 194, 90, 0.12)',
    accentBorder: 'rgba(240, 194, 90, 0.32)',
    accentGlow: 'rgba(240, 194, 90, 0.35)',
    secondary: '#F59A3C',
    ctaTint: '#FBEBC6',
  },
  // The tea garden: the fresh green of a new flush, with the gold of the morning light beside it.
  'tea-garden-darjeeling-l1': {
    accent: '#7CC35A',
    accentHover: '#68AE48',
    accentSoft: 'rgba(124, 195, 90, 0.12)',
    accentBorder: 'rgba(124, 195, 90, 0.32)',
    accentGlow: 'rgba(124, 195, 90, 0.35)',
    secondary: '#F5D36B',
    ctaTint: '#E3F2D2',
  },
  // The steep terrace: the same fresh flush, with the high-valley blue of the far ranges beside it.
  'tea-garden-darjeeling-l2': {
    accent: '#7CC35A',
    accentHover: '#68AE48',
    accentSoft: 'rgba(124, 195, 90, 0.12)',
    accentBorder: 'rgba(124, 195, 90, 0.32)',
    accentGlow: 'rgba(124, 195, 90, 0.35)',
    secondary: '#8FB8D8',
    ctaTint: '#E3F2D2',
  },
  // The ridge: the same fresh flush, with the alpenglow on the snows beside it.
  'tea-garden-darjeeling-l3': {
    accent: '#7CC35A',
    accentHover: '#68AE48',
    accentSoft: 'rgba(124, 195, 90, 0.12)',
    accentBorder: 'rgba(124, 195, 90, 0.32)',
    accentGlow: 'rgba(124, 195, 90, 0.35)',
    secondary: '#F2B89C',
    ctaTint: '#E3F2D2',
  },
  // The river bank at Hampi: temple gold at sunrise, with the rose of the granite in the first light beside it.
  'boulders-hampi-l1': {
    accent: '#E8B44C',
    accentHover: '#D49E36',
    accentSoft: 'rgba(232, 180, 76, 0.12)',
    accentBorder: 'rgba(232, 180, 76, 0.32)',
    accentGlow: 'rgba(232, 180, 76, 0.35)',
    secondary: '#F2A487',
    ctaTint: '#FBEBCB',
  },
  // The boulder field at Hampi: the same temple gold, with the warm ochre of the granite in the morning sun beside it.
  'boulders-hampi-l2': {
    accent: '#E8B44C',
    accentHover: '#D49E36',
    accentSoft: 'rgba(232, 180, 76, 0.12)',
    accentBorder: 'rgba(232, 180, 76, 0.32)',
    accentGlow: 'rgba(232, 180, 76, 0.35)',
    secondary: '#D99A6C',
    ctaTint: '#FBEBCB',
  },
  // Evening on the ghats: the saffron of the aarti lamps, with the rose of the sky over the Ganga beside it.
  'walk-speed-l1': {
    accent: '#F29A2E',
    accentHover: '#DE8620',
    accentSoft: 'rgba(242, 154, 46, 0.12)',
    accentBorder: 'rgba(242, 154, 46, 0.32)',
    accentGlow: 'rgba(242, 154, 46, 0.35)',
    secondary: '#E06A6A',
    ctaTint: '#FFE7C2',
  },
  // The aarti: marigold flame against the violet of the sky just after sunset.
  'walk-speed-l2': {
    accent: '#FFB627',
    accentHover: '#EBA017',
    accentSoft: 'rgba(255, 182, 39, 0.12)',
    accentBorder: 'rgba(255, 182, 39, 0.32)',
    accentGlow: 'rgba(255, 182, 39, 0.35)',
    secondary: '#8A5BB0',
    ctaTint: '#FFEBC0',
  },
  // Before the bells ring: the ember of a lamp just lit, against the blue hour over the Ganga.
  'walk-speed-l3': {
    accent: '#FF9548',
    accentHover: '#EE7F30',
    accentSoft: 'rgba(255, 149, 72, 0.12)',
    accentBorder: 'rgba(255, 149, 72, 0.32)',
    accentGlow: 'rgba(255, 149, 72, 0.35)',
    secondary: '#5B78D6',
    ctaTint: '#FFE6CF',
  },
  // The Pushkar fair at golden hour: marigold thrown by the crowd, with the rani pink of a bandhani odhni beside it.
  'four-stage-balance-l1': {
    accent: '#F6A21E',
    accentHover: '#E08C0E',
    accentSoft: 'rgba(246, 162, 30, 0.12)',
    accentBorder: 'rgba(246, 162, 30, 0.32)',
    accentGlow: 'rgba(246, 162, 30, 0.35)',
    secondary: '#D6266E',
    ctaTint: '#FFEBC2',
  },
  // Up on the low rope: the rani pink of the crowd's odhnis, with the marigold of their garland beside it.
  'four-stage-balance-l2': {
    accent: '#E8407A',
    accentHover: '#D02C66',
    accentSoft: 'rgba(232, 64, 122, 0.12)',
    accentBorder: 'rgba(232, 64, 122, 0.32)',
    accentGlow: 'rgba(232, 64, 122, 0.35)',
    secondary: '#F6A21E',
    ctaTint: '#FFE0EA',
  },
  // The night show: the glow of a paper lantern rising into the indigo sky over the high rope.
  'four-stage-balance-l3': {
    accent: '#FFB547',
    accentHover: '#F09E2A',
    accentSoft: 'rgba(255, 181, 71, 0.12)',
    accentBorder: 'rgba(255, 181, 71, 0.32)',
    accentGlow: 'rgba(255, 181, 71, 0.38)',
    secondary: '#6C7BE0',
    ctaTint: '#FFF0D2',
  },
  // The chai stall at dawn: the caramel of pulled tea under its froth, with the banana-leaf green of the stall beside it.
  'arm-curl-l1': {
    accent: '#E0A15E',
    accentHover: '#CC8A45',
    accentSoft: 'rgba(224, 161, 94, 0.12)',
    accentBorder: 'rgba(224, 161, 94, 0.32)',
    accentGlow: 'rgba(224, 161, 94, 0.36)',
    secondary: '#2F7D4F',
    ctaTint: '#FCE6CC',
  },
  // The seven o'clock train: the brass of the full jug, with the blue of the coaches at the platform.
  'arm-curl-l2': {
    accent: '#E6B04F',
    accentHover: '#D29A38',
    accentSoft: 'rgba(230, 176, 79, 0.12)',
    accentBorder: 'rgba(230, 176, 79, 0.32)',
    accentGlow: 'rgba(230, 176, 79, 0.36)',
    secondary: '#3A6FA8',
    ctaTint: '#FCEBCB',
  },
  // The Onam rush: the orange of the marigold garlands, with the crimson of the festival banner.
  'arm-curl-l3': {
    accent: '#F28A1B',
    accentHover: '#DA7610',
    accentSoft: 'rgba(242, 138, 27, 0.12)',
    accentBorder: 'rgba(242, 138, 27, 0.32)',
    accentGlow: 'rgba(242, 138, 27, 0.38)',
    secondary: '#B5173A',
    ctaTint: '#FFE6C8',
  },
  // The akhada before sunrise: the saffron of the flag and the pheta, with the red earth of the Kolhapur pit.
  'push-up-test-l1': {
    accent: '#F07A1A',
    accentHover: '#D6680E',
    accentSoft: 'rgba(240, 122, 26, 0.12)',
    accentBorder: 'rgba(240, 122, 26, 0.32)',
    accentGlow: 'rgba(240, 122, 26, 0.38)',
    secondary: '#A84A2C',
    ctaTint: '#FFE3C6',
  },
  // On the mat: the maroon of the woven dhurrie with the saffron of its bands.
  'push-up-test-l2': {
    accent: '#F07A1A',
    accentHover: '#D6680E',
    accentSoft: 'rgba(240, 122, 26, 0.12)',
    accentBorder: 'rgba(240, 122, 26, 0.32)',
    accentGlow: 'rgba(240, 122, 26, 0.38)',
    secondary: '#7E1D22',
    ctaTint: '#FFE3C6',
  },
  // At sunrise: the saffron of the flag, with the indigo of the champions' dhurrie.
  'push-up-test-l3': {
    accent: '#F07A1A',
    accentHover: '#D6680E',
    accentSoft: 'rgba(240, 122, 26, 0.12)',
    accentBorder: 'rgba(240, 122, 26, 0.32)',
    accentGlow: 'rgba(240, 122, 26, 0.38)',
    secondary: '#22306A',
    ctaTint: '#FFE3C6',
  },
};

/** Resolve a game's palette, falling back to a neutral teal/amber pair. */
export function getGamePalette(gameId: string): GamePalette {
  return GAME_PALETTES[gameId] ?? DEFAULT_PALETTE;
}
