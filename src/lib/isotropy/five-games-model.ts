/**
 * five-games-model.ts — the Games page model, built on the server.
 *
 * Same job as kriya-v3-main/src/lib/isotropy/all-games-model.ts: derive the
 * card list and the six filter capsules once, and hand the client screen
 * plain objects. The cards are the isotropy-flow activities in play order.
 */
import type { GameConfig } from '@/config/games/types';
import {
  PARAMS_ALL,
  PARAM_COLOUR,
  fiveInOrder,
  activityParam,
  type Param,
} from '@/config/isotropy/five-activities';

/** One activity, as the list shows it. */
export interface GameCardModel {
  id: string;
  name: string;
  param: Param;
  colour: string;
  /** The config's own round length, in seconds. */
  secs: number;
  /** The config's difficulty, in words ("Intermediate"). These activities have no levels. */
  levelLabel: string;
  href: string;
  /** What the player does, from the briefing's two tiles ("Forearms down"). */
  reads: string[];
}

/** One filter capsule. Zero is shown as "soon", never hidden. */
export interface GameFilter {
  param: Param;
  colour: string;
  count: number;
}

export interface FiveGamesModel {
  games: GameCardModel[];
  filters: GameFilter[];
}

const DIFFICULTY_LABEL: Readonly<Record<1 | 2 | 3, string>> = Object.freeze({
  1: 'Beginner',
  2: 'Intermediate',
  3: 'Advanced',
});

/** "FOREARMS DOWN" → "Forearms down". */
function sentenceCase(s: string): string {
  const lower = s.trim().toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * Build the page model.
 *
 * @param configs The visible game configs.
 */
export function buildFiveGamesModel(configs: readonly GameConfig[]): FiveGamesModel {
  const games: GameCardModel[] = [];
  for (const config of fiveInOrder(configs)) {
    const param = activityParam(config);
    if (!param || config.durationSeconds <= 0 || !config.isotropySetup) continue;
    games.push({
      id: config.id,
      name: config.name,
      param,
      colour: PARAM_COLOUR[param],
      secs: config.durationSeconds,
      levelLabel: DIFFICULTY_LABEL[config.difficulty],
      href: `/app/games/${config.id}`,
      reads: config.isotropySetup.briefing.doTiles.map(sentenceCase),
    });
  }
  return {
    games,
    filters: PARAMS_ALL.map((param) => ({
      param,
      colour: PARAM_COLOUR[param],
      count: games.filter((g) => g.param === param).length,
    })),
  };
}
