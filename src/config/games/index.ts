/**
 * Master game registry — all 11 Kriya Move assessments.
 * Add each config here as Phase B games are ported.
 * Order matches the index.html launcher order (sortOrder field).
 */

import { catStanceConfig } from './cat-stance.config';
import { peacockStanceConfig } from './peacock-stance.config';
import { fishTapL1Config } from './fish-tap-l1.config';
import { fishTapL2Config } from './fish-tap-l2.config';
import { fishTapConfig } from './fish-tap.config';
import { fishTapL4Config } from './fish-tap-l4.config';
import { flamingoShoulderSunriseConfig } from './flamingo-shoulder-sunrise.config';
import { greatWarriorL1Config } from './great-warrior-l1.config';
import { greatWarriorL2Config } from './great-warrior-l2.config';
import { highKickConfig } from './high-kick.config';
import { horseStanceSidebendConfig } from './horse-stance-sidebend.config';
import { elephantStanceConfig } from './elephant-stance.config';
import { chuvadukalFootworkL1Config } from './chuvadukal-footwork-l1.config';
import { chuvadukalFootworkL2Config } from './chuvadukal-footwork-l2.config';
import { chuvadukalFootworkConfig } from './chuvadukal-footwork.config';
import { snakeStrikeL1Config } from './snake-strike-l1.config';
import { snakeStrikeL2Config } from './snake-strike-l2.config';
import { snakeStrikeConfig } from './snake-strike.config';
import { meipayattuBodywaveConfig } from './meipayattu-bodywave.config';
import { snakeCoilConfig } from './snake-coil.config';
import { ankleRockerConfig } from './ankle-rocker.config';
import { standingHipOpenerConfig } from './standing-hip-opener.config';
import { reachAndRiseConfig } from './reach-and-rise.config';
import { crossBodyReachConfig } from './cross-body-reach.config';
import { waveSweepL2Config } from './wave-sweep-l2.config';
import { waveSweepL3Config } from './wave-sweep-l3.config';
import { waveSweepL4Config } from './wave-sweep-l4.config';
import type { GameConfig } from './types';

export type { GameConfig };
export * from './types';

// All registered game configs — add each new game here when its config is created.
export const ALL_GAME_CONFIGS: GameConfig[] = [
  catStanceConfig,
  peacockStanceConfig,
  fishTapL1Config,
  fishTapL2Config,
  fishTapConfig,
  fishTapL4Config,
  flamingoShoulderSunriseConfig,
  greatWarriorL1Config,
  greatWarriorL2Config,
  highKickConfig,
  horseStanceSidebendConfig,
  elephantStanceConfig,
  chuvadukalFootworkL1Config,
  chuvadukalFootworkL2Config,
  chuvadukalFootworkConfig,
  snakeStrikeL1Config,
  snakeStrikeL2Config,
  snakeStrikeConfig,
  meipayattuBodywaveConfig,
  snakeCoilConfig,
  ankleRockerConfig,
  standingHipOpenerConfig,
  reachAndRiseConfig,
  crossBodyReachConfig,
  waveSweepL2Config,
  waveSweepL3Config,
  waveSweepL4Config,
];

export function getGameConfig(id: string): GameConfig | undefined {
  return ALL_GAME_CONFIGS.find(c => c.id === id);
}

export const VISIBLE_GAME_CONFIGS: GameConfig[] = ALL_GAME_CONFIGS
  .filter(c => c.isVisible !== false)
  .sort((a, b) => a.sortOrder - b.sortOrder);
