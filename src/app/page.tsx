/**
 * Landing page — "Pick an activity".
 *
 * The deployed kriya-v3 activity deck (src/components/isotropy/screens/deck.tsx
 * there): one card at a time, each wearing its level's film, thrown aside to
 * see the next, with "Pick one for me" and "See all activities" under it.
 *
 * Only the seven camera-ready balance activities are offered here, one card
 * per level — twenty in all (Boulders of Hampi has no Level 3 yet) — and the
 * five standard tests built so far: Walk Speed Levels 1-3, Four-Stage
 * Balance Levels 1-3 and Arm Curl Levels 1-3 (their films still black
 * placeholders). Every other
 * game stays registered and playable at /app/games/<id>; it is only left off
 * this page.
 */
import { VISIBLE_GAME_CONFIGS } from '@/config/games';
import LandingScreen from '@/components/isotropy/screens/landing';
import { buildDeckCards } from '@/lib/isotropy/deck-model';
import { buildFiveGamesModel } from '@/lib/isotropy/five-games-model';

const LANDING_GAMES = [
  'stapu-champion-l1',
  'stapu-champion-l2',
  'stapu-champion-l3',
  'kathak-chakkar-l1',
  'kathak-chakkar-l2',
  'kathak-chakkar-l3',
  'mango-season-l1',
  'mango-season-l2',
  'mango-season-l3',
  'monsoon-lane-l1',
  'monsoon-lane-l2',
  'monsoon-lane-l3',
  'shikara-dal-lake-l1',
  'shikara-dal-lake-l2',
  'shikara-dal-lake-l3',
  'tea-garden-darjeeling-l1',
  'tea-garden-darjeeling-l2',
  'tea-garden-darjeeling-l3',
  'boulders-hampi-l1',
  'boulders-hampi-l2',
  'walk-speed-l1',
  'walk-speed-l2',
  'walk-speed-l3',
  'four-stage-balance-l1',
  'four-stage-balance-l2',
  'four-stage-balance-l3',
  'arm-curl-l1',
  'arm-curl-l2',
  'arm-curl-l3',
  'push-up-test-l1',
  'push-up-test-l2',
  'push-up-test-l3',
] as const;

const LANDING_GAME_CONFIGS = VISIBLE_GAME_CONFIGS.filter((game) =>
  (LANDING_GAMES as readonly string[]).includes(game.id),
);

export default function LandingPage() {
  return (
    <LandingScreen
      cards={buildDeckCards(LANDING_GAME_CONFIGS)}
      list={buildFiveGamesModel(LANDING_GAME_CONFIGS)}
    />
  );
}
