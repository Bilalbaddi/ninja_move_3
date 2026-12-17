/**
 * The clip registry — one row per activity that has a 3D demonstration.
 *
 * `clipFor` answering null for every other game id is the normal case, not a
 * gap: `DemonstrationBackdrop` renders every other activity's existing 2D
 * backdrop exactly as it did before this file existed.
 */

import type { InstructionClip } from '../clip-types';
import { NAGADA_DUEL_CLIP } from './nagada-duel';
import { KABADDI_RAIDERS_HARYANA_CLIP } from './kabaddi-raiders-haryana';
import { BIHU_BOAT_RACE_CLIP } from './bihu-boat-race';
import { BHANGRA_KICKBACK_CLIP } from './bhangra-kickback';
import { ZANSKAR_ICE_CROSSING_CLIP } from './zanskar-ice-crossing';
import { STAPU_CHAMPION_L1_CLIP } from './stapu-champion-l1';
import { STAPU_CHAMPION_L2_CLIP } from './stapu-champion-l2';
import { STAPU_CHAMPION_L3_CLIP } from './stapu-champion-l3';
import { KATHAK_CHAKKAR_L1_CLIP } from './kathak-chakkar-l1';
import { KATHAK_CHAKKAR_L2_CLIP } from './kathak-chakkar-l2';
import { KATHAK_CHAKKAR_L3_CLIP } from './kathak-chakkar-l3';
import { MANGO_SEASON_L1_CLIP } from './mango-season-l1';
import { MANGO_SEASON_L2_CLIP } from './mango-season-l2';
import { MANGO_SEASON_L3_CLIP } from './mango-season-l3';
import { MONSOON_LANE_L1_CLIP } from './monsoon-lane-l1';
import { MONSOON_LANE_L2_CLIP } from './monsoon-lane-l2';
import { MONSOON_LANE_L3_CLIP } from './monsoon-lane-l3';
import { SHIKARA_DAL_LAKE_L1_CLIP } from './shikara-dal-lake-l1';
import { SHIKARA_DAL_LAKE_L2_CLIP } from './shikara-dal-lake-l2';
import { SHIKARA_DAL_LAKE_L3_CLIP } from './shikara-dal-lake-l3';
import { TEA_GARDEN_DARJEELING_L1_CLIP } from './tea-garden-darjeeling-l1';
import { TEA_GARDEN_DARJEELING_L2_CLIP } from './tea-garden-darjeeling-l2';
import { TEA_GARDEN_DARJEELING_L3_CLIP } from './tea-garden-darjeeling-l3';
import { BOULDERS_HAMPI_L1_CLIP } from './boulders-hampi-l1';

/** Every clip that exists. Keyed by `gameId`. */
export const CLIPS: Readonly<Record<string, InstructionClip>> = Object.freeze({
  [NAGADA_DUEL_CLIP.id]: NAGADA_DUEL_CLIP,
  [KABADDI_RAIDERS_HARYANA_CLIP.id]: KABADDI_RAIDERS_HARYANA_CLIP,
  [BIHU_BOAT_RACE_CLIP.id]: BIHU_BOAT_RACE_CLIP,
  [BHANGRA_KICKBACK_CLIP.id]: BHANGRA_KICKBACK_CLIP,
  [ZANSKAR_ICE_CROSSING_CLIP.id]: ZANSKAR_ICE_CROSSING_CLIP,
  [STAPU_CHAMPION_L1_CLIP.id]: STAPU_CHAMPION_L1_CLIP,
  [STAPU_CHAMPION_L2_CLIP.id]: STAPU_CHAMPION_L2_CLIP,
  [STAPU_CHAMPION_L3_CLIP.id]: STAPU_CHAMPION_L3_CLIP,
  [KATHAK_CHAKKAR_L1_CLIP.id]: KATHAK_CHAKKAR_L1_CLIP,
  [KATHAK_CHAKKAR_L2_CLIP.id]: KATHAK_CHAKKAR_L2_CLIP,
  [KATHAK_CHAKKAR_L3_CLIP.id]: KATHAK_CHAKKAR_L3_CLIP,
  [MANGO_SEASON_L1_CLIP.id]: MANGO_SEASON_L1_CLIP,
  [MANGO_SEASON_L2_CLIP.id]: MANGO_SEASON_L2_CLIP,
  [MANGO_SEASON_L3_CLIP.id]: MANGO_SEASON_L3_CLIP,
  [MONSOON_LANE_L1_CLIP.id]: MONSOON_LANE_L1_CLIP,
  [MONSOON_LANE_L2_CLIP.id]: MONSOON_LANE_L2_CLIP,
  [MONSOON_LANE_L3_CLIP.id]: MONSOON_LANE_L3_CLIP,
  [SHIKARA_DAL_LAKE_L1_CLIP.id]: SHIKARA_DAL_LAKE_L1_CLIP,
  [SHIKARA_DAL_LAKE_L2_CLIP.id]: SHIKARA_DAL_LAKE_L2_CLIP,
  [SHIKARA_DAL_LAKE_L3_CLIP.id]: SHIKARA_DAL_LAKE_L3_CLIP,
  [TEA_GARDEN_DARJEELING_L1_CLIP.id]: TEA_GARDEN_DARJEELING_L1_CLIP,
  [TEA_GARDEN_DARJEELING_L2_CLIP.id]: TEA_GARDEN_DARJEELING_L2_CLIP,
  [TEA_GARDEN_DARJEELING_L3_CLIP.id]: TEA_GARDEN_DARJEELING_L3_CLIP,
  [BOULDERS_HAMPI_L1_CLIP.id]: BOULDERS_HAMPI_L1_CLIP,
});

/** The clip for an activity, or null. */
export function clipFor(gameId: string): InstructionClip | null {
  return CLIPS[gameId] ?? null;
}
