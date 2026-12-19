/**
 * Home page — Ayu Plus.
 *
 * Two screens that each fit the window: a landing screen, then a paged
 * catalogue of every registered (Next.js) game, levels folded into one card
 * each. The levelled programmes below lead the catalogue and have their own
 * tab. The screen, filter, search and page come from the query string
 * (`?view=browse&filter=Balance&q=&page=2`), read here so the first paint is
 * already the right screen. The legacy HTML launcher (`/index.html`) is not
 * shown here.
 *
 * The old swipe deck (`components/isotropy/screens/deck.tsx`) and its list
 * screen are kept in the codebase but no longer mounted here.
 */
import { VISIBLE_GAME_CONFIGS } from '@/config/games';
import AyuHomeScreen from '@/components/ayu/home-screen';
import { buildAyuHome } from '@/lib/ayu/home-model';
import { ayuStateFrom } from '@/lib/ayu/home-types';

/** The levelled programmes, in the order they lead the page (one id per level). */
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

type SearchParams = Record<string, string | string[] | undefined>;

export default function HomePage({ searchParams = {} }: { searchParams?: SearchParams }) {
  const one = (k: string): string | undefined => {
    const v = searchParams[k];
    return Array.isArray(v) ? v[0] : v;
  };
  return (
    <AyuHomeScreen model={buildAyuHome(VISIBLE_GAME_CONFIGS, LANDING_GAMES)} initial={ayuStateFrom(one)} />
  );
}
