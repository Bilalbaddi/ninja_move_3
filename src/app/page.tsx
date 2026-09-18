/**
 * Landing page — Kriya Move launcher.
 *
 * Ported to match the Kriya V3 /app/move launcher design: ambient background
 * blobs + "the Isotropy Games page (The five)" title block, then the interactive category filter +
 * animated game-card grid (GameCatalog client island). Driven by
 * VISIBLE_GAME_CONFIGS so the grid and the registry never drift.
 *
 * Styles: globals.css, scoped under `.rdx-move` / `.rdx-page` / `.rdx-screen`
 * (ported from V3's src/styles/redesign/move.css + tokens.css).
 */
import { VISIBLE_GAME_CONFIGS } from '@/config/games';
import FiveGamesScreen from '@/components/isotropy/screens/five-games';
import { buildFiveGamesModel } from '@/lib/isotropy/five-games-model';

// BRANCH-ONLY DEMO SCOPING — feat/new_games-ui-chagned
// Restricts the visible game catalogue to the 5 games under review.
// REVERT THIS BEFORE MERGING TO main.
const DEMO_VISIBLE_GAMES = [
  'nagada-duel',
  'kabaddi-raiders-haryana',
  'bhangra-kickback',
  'mallakhamb-pole',
  'living-root-bridge',
  'ghat-akhada',
  'sonmarg-snow-signal',
  'flamingo-watch-rann',
  'pugmark-trail',
  'konark-wheel',
  'jasmine-stringers-madurai',
  'ras-lila-manipur',
  'baisakhi-harvest',
  'bihu-boat-race',
  'net-haulers-neil-island',
  'zanskar-ice-crossing',
  'mango-orchards-andhra',
  'yakshagana-count',
  'gaur-dance-bastar',
  'kandi-bearers-kedarnath',
] as const;

const DEMO_GAME_CONFIGS = VISIBLE_GAME_CONFIGS.filter((game) =>
  (DEMO_VISIBLE_GAMES as readonly string[]).includes(game.id),
);

export default function LandingPage() {
  return <FiveGamesScreen model={buildFiveGamesModel(DEMO_GAME_CONFIGS)} />;
}
