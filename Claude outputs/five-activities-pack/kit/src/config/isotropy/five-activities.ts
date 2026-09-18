/**
 * five-activities.ts — the one table that says which parameter each of the
 * five activities reads, and the colours the Isotropy screens paint them in.
 *
 * The five are the configs with `usesIsotropySetup: true`. Nothing in this
 * table decides that; it only describes them.
 */
import type { GameCategory, GameConfig } from '@/config/games/types';

/** The six parameters, in the order the reference shows them. */
export type Param = 'Balance' | 'Reflex' | 'Flexibility' | 'Mobility' | 'Posture' | 'Strength';

export const PARAMS_ALL: readonly Param[] = Object.freeze([
  'Balance',
  'Reflex',
  'Flexibility',
  'Mobility',
  'Posture',
  'Strength',
]);

/** The engine's category → the parameter the product names. `rom` reads Flexibility. */
export const CATEGORY_TO_PARAM: Readonly<Partial<Record<GameCategory, Exclude<Param, 'Posture' | 'Strength'>>>> =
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
});

/** The parameter a config reads, or null when the product has no name for its category. */
export function paramFor(config: Pick<GameConfig, 'category'>): Exclude<Param, 'Posture' | 'Strength'> | null {
  return CATEGORY_TO_PARAM[config.category] ?? null;
}

/**
 * The isotropy-flow activities in play order (by `sortOrder`).
 *
 * @param games Usually `VISIBLE_GAME_CONFIGS`.
 */
export function fiveInOrder(games: readonly GameConfig[]): GameConfig[] {
  return games
    .filter((g) => g.usesIsotropySetup === true && g.isotropySetup !== undefined)
    .sort((a, b) => a.sortOrder - b.sortOrder);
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
