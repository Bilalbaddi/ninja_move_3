/**
 * five-activities.ts — the one table that says which parameter each of the
 * five activities reads, and the colours the Isotropy screens paint them in.
 *
 * The five are the configs with `usesIsotropySetup: true`. Nothing in this
 * table decides that; it only describes them.
 */
import type { GameCategory, GameConfig } from '@/config/games/types';

/** The six parameters, in the order the reference shows them. */
export type Param = 'Balance' | 'Reflex' | 'Flexibility' | 'Mobility' | 'Posture' | 'Strength' | 'Endurance';

export const PARAMS_ALL: readonly Param[] = Object.freeze([
  'Balance',
  'Reflex',
  'Flexibility',
  'Mobility',
  'Posture',
  'Strength',
  'Endurance',
]);

/** The engine's category → the parameter the product names. `rom` reads Flexibility. */
export const CATEGORY_TO_PARAM: Readonly<Partial<Record<GameCategory, Exclude<Param, 'Posture' | 'Strength' | 'Endurance'>>>> =
  Object.freeze({
    balance: 'Balance',
    reflex: 'Reflex',
    rom: 'Flexibility',
    mobility: 'Mobility',
  });

/** Copied from the reference isotropy.css :root (--balance, --reflex, --flex, --mobility, --posture, --strength). */
export const PARAM_COLOUR: Readonly<Record<Param, string>> = Object.freeze({
  Balance: '#7CC4E8',
  Reflex: '#B49CFF',
  Flexibility: '#F5C542',
  Mobility: '#4FE0B0',
  Posture: '#93A7C4',
  Strength: '#FF8A6B',
  // Endurance (Build Spec A9: "coming soon"): the rose of a dawn sky over the akhada, apart from Strength's coral.
  Endurance: '#F2789F',
});

/** The parameter a config reads, or null when the product has no name for its category. */
export function paramFor(config: Pick<GameConfig, 'category'>): Exclude<Param, 'Posture' | 'Strength' | 'Endurance'> | null {
  return CATEGORY_TO_PARAM[config.category] ?? null;
}

/**
 * Activities that read a parameter no platform category names yet, by id
 * prefix. Arm Curl (SA3) reads Strength and the Push-up Test (EA3) reads
 * Endurance: both Isotropies are "coming soon" (Build Spec A9), so they show
 * their name and no number until launched.
 */
const PARAM_BY_ID_PREFIX: readonly (readonly [string, Exclude<Param, 'Posture'>])[] = Object.freeze([
  ['arm-curl-', 'Strength'] as const,
  ['push-up-test-', 'Endurance'] as const,
]);

/**
 * The parameter an activity is shown under on the Isotropy screens (the
 * deck, the list, the report): Strength for the activities above, otherwise
 * `paramFor`. Score cards keep `paramFor`; no Strength activity has one yet.
 */
export function activityParam(config: Pick<GameConfig, 'category' | 'id'>): Exclude<Param, 'Posture'> | null {
  for (const [prefix, param] of PARAM_BY_ID_PREFIX) if (config.id.startsWith(prefix)) return param;
  return paramFor(config);
}

/**
 * The order the activities are played in (the product's numbering, 1–20).
 * An isotropy-flow activity missing from this list plays after these, by
 * `sortOrder`.
 */
export const PLAY_ORDER: readonly string[] = Object.freeze([
  'nagada-duel',
  'living-root-bridge',
  'mallakhamb-pole',
  'kabaddi-raiders-haryana',
  'bhangra-kickback',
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
]);

function playRank(id: string): number {
  const i = PLAY_ORDER.indexOf(id);
  return i < 0 ? PLAY_ORDER.length : i;
}

/**
 * The isotropy-flow activities in play order (`PLAY_ORDER`, then `sortOrder`).
 *
 * @param games Usually `VISIBLE_GAME_CONFIGS`.
 */
export function fiveInOrder(games: readonly GameConfig[]): GameConfig[] {
  return games
    .filter((g) => g.usesIsotropySetup === true && g.isotropySetup !== undefined)
    .sort((a, b) => playRank(a.id) - playRank(b.id) || a.sortOrder - b.sortOrder);
}

/**
 * The activity after `gameId` in play order, or null after the last one.
 *
 * @param games Usually `VISIBLE_GAME_CONFIGS`.
 * @param gameId The activity that just finished.
 */
export function nextActivity(games: readonly GameConfig[], gameId: string): GameConfig | null {
  const list = fiveInOrder(games);
  const i = list.findIndex((g) => g.id === gameId);
  return i >= 0 && i < list.length - 1 ? list[i + 1] : null;
}
