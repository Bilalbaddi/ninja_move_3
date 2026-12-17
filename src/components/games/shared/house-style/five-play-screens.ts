// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT).
/** The five play screens this house-treatment pass covers, and only these. */
export const FIVE_PLAY_SCREENS = [
  'nagada-duel',
  'kabaddi-raiders-haryana',
  'bihu-boat-race',
  'zanskar-ice-crossing',
  'bhangra-kickback',
] as const;

export type FivePlayScreen = (typeof FIVE_PLAY_SCREENS)[number];
