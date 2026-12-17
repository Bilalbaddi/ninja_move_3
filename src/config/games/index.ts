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
import { nagadaDuelConfig } from './nagada-duel.config';
import { flamingoWatchRannConfig } from './flamingo-watch-rann.config';
import { ghatAkhadaConfig } from './ghat-akhada.config';
import { sonmargSnowSignalConfig } from './sonmarg-snow-signal.config';
import { livingRootBridgeConfig } from './living-root-bridge.config';
import { pugmarkTrailConfig } from './pugmark-trail.config';
import { konarkWheelConfig } from './konark-wheel.config';
import { jasmineStringersMaduraiConfig } from './jasmine-stringers-madurai.config';
import { rasLilaManipurConfig } from './ras-lila-manipur.config';
import { baisakhiHarvestConfig } from './baisakhi-harvest.config';
import { mallakhambPoleConfig } from './mallakhamb-pole.config';
import { bihuBoatRaceConfig } from './bihu-boat-race.config';
import { netHaulersNeilIslandConfig } from './net-haulers-neil-island.config';
import { zanskarIceCrossingConfig } from './zanskar-ice-crossing.config';
import { mangoOrchardsAndhraConfig } from './mango-orchards-andhra.config';
import { yakshaganaCountConfig } from './yakshagana-count.config';
import { gaurDanceBastarConfig } from './gaur-dance-bastar.config';
import { kandiBearersKedarnathConfig } from './kandi-bearers-kedarnath.config';
import { coralDiversLakshadweepConfig } from './coral-divers-lakshadweep.config';
import { hornbillWatchConfig } from './hornbill-watch.config';
import { slateRoofersNaggarConfig } from './slate-roofers-naggar.config';
import { kabaddiRaidersHaryanaConfig } from './kabaddi-raiders-haryana.config';
import { netMendersGoaConfig } from './net-menders-goa.config';
import { bathukammaFlowerStackConfig } from './bathukamma-flower-stack.config';
import { seraikellaChhauConfig } from './seraikella-chhau.config';
import { kadaiStirChandniChowkConfig } from './kadai-stir-chandni-chowk.config';
import { pottersWheelAurovilleConfig } from './potters-wheel-auroville.config';
import { hojagiriDanceConfig } from './hojagiri-dance.config';
import { cherawBambooDanceConfig } from './cheraw-bamboo-dance.config';
import { yakTrailSikkimConfig } from './yak-trail-sikkim.config';
import { bhangraKickbackConfig } from './bhangra-kickback.config';
import { stapuChampionL1Config } from './stapu-champion-l1.config';
import { stapuChampionL2Config } from './stapu-champion-l2.config';
import { stapuChampionL3Config } from './stapu-champion-l3.config';
import { kathakChakkarL1Config } from './kathak-chakkar-l1.config';
import { kathakChakkarL2Config } from './kathak-chakkar-l2.config';
import { kathakChakkarL3Config } from './kathak-chakkar-l3.config';
import { mangoSeasonL1Config } from './mango-season-l1.config';
import { mangoSeasonL2Config } from './mango-season-l2.config';
import { mangoSeasonL3Config } from './mango-season-l3.config';
import { monsoonLaneL1Config } from './monsoon-lane-l1.config';
import { monsoonLaneL2Config } from './monsoon-lane-l2.config';
import { monsoonLaneL3Config } from './monsoon-lane-l3.config';
import { shikaraDalLakeL1Config } from './shikara-dal-lake-l1.config';
import { shikaraDalLakeL2Config } from './shikara-dal-lake-l2.config';
import { shikaraDalLakeL3Config } from './shikara-dal-lake-l3.config';
import { teaGardenDarjeelingL1Config } from './tea-garden-darjeeling-l1.config';
import { teaGardenDarjeelingL2Config } from './tea-garden-darjeeling-l2.config';
import { teaGardenDarjeelingL3Config } from './tea-garden-darjeeling-l3.config';
import { bouldersHampiL1Config } from './boulders-hampi-l1.config';
import { bouldersHampiL2Config } from './boulders-hampi-l2.config';
import { walkSpeedL1Config } from './walk-speed-l1.config';
import { walkSpeedL2Config } from './walk-speed-l2.config';
import { walkSpeedL3Config } from './walk-speed-l3.config';
import { fourStageBalanceL1Config } from './four-stage-balance-l1.config';
import { fourStageBalanceL2Config } from './four-stage-balance-l2.config';
import { fourStageBalanceL3Config } from './four-stage-balance-l3.config';
import { armCurlL1Config } from './arm-curl-l1.config';
import { armCurlL2Config } from './arm-curl-l2.config';
import { armCurlL3Config } from './arm-curl-l3.config';
import { pushUpTestL1Config } from './push-up-test-l1.config';
import { pushUpTestL2Config } from './push-up-test-l2.config';
import { pushUpTestL3Config } from './push-up-test-l3.config';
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
  nagadaDuelConfig,
  flamingoWatchRannConfig,
  ghatAkhadaConfig,
  sonmargSnowSignalConfig,
  livingRootBridgeConfig,
  pugmarkTrailConfig,
  konarkWheelConfig,
  jasmineStringersMaduraiConfig,
  rasLilaManipurConfig,
  baisakhiHarvestConfig,
  mallakhambPoleConfig,
  bihuBoatRaceConfig,
  netHaulersNeilIslandConfig,
  zanskarIceCrossingConfig,
  mangoOrchardsAndhraConfig,
  yakshaganaCountConfig,
  gaurDanceBastarConfig,
  kandiBearersKedarnathConfig,
  coralDiversLakshadweepConfig,
  hornbillWatchConfig,
  slateRoofersNaggarConfig,
  kabaddiRaidersHaryanaConfig,
  netMendersGoaConfig,
  bathukammaFlowerStackConfig,
  seraikellaChhauConfig,
  kadaiStirChandniChowkConfig,
  pottersWheelAurovilleConfig,
  hojagiriDanceConfig,
  cherawBambooDanceConfig,
  yakTrailSikkimConfig,
  bhangraKickbackConfig,
  stapuChampionL1Config,
  stapuChampionL2Config,
  stapuChampionL3Config,
  kathakChakkarL1Config,
  kathakChakkarL2Config,
  kathakChakkarL3Config,
  mangoSeasonL1Config,
  mangoSeasonL2Config,
  mangoSeasonL3Config,
  monsoonLaneL1Config,
  monsoonLaneL2Config,
  monsoonLaneL3Config,
  shikaraDalLakeL1Config,
  shikaraDalLakeL2Config,
  shikaraDalLakeL3Config,
  teaGardenDarjeelingL1Config,
  teaGardenDarjeelingL2Config,
  teaGardenDarjeelingL3Config,
  bouldersHampiL1Config,
  bouldersHampiL2Config,
  walkSpeedL1Config,
  walkSpeedL2Config,
  walkSpeedL3Config,
  fourStageBalanceL1Config,
  fourStageBalanceL2Config,
  fourStageBalanceL3Config,
  armCurlL1Config,
  armCurlL2Config,
  armCurlL3Config,
  pushUpTestL1Config,
  pushUpTestL2Config,
  pushUpTestL3Config,
];

export function getGameConfig(id: string): GameConfig | undefined {
  return ALL_GAME_CONFIGS.find(c => c.id === id);
}

export const VISIBLE_GAME_CONFIGS: GameConfig[] = ALL_GAME_CONFIGS
  .filter(c => c.isVisible !== false)
  .sort((a, b) => a.sortOrder - b.sortOrder);
