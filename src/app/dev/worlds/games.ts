/**
 * Registry for the dev world harness: what the harness needs to know about each game
 * that is not in a timeline. Everything is read from the game's own theme.
 */
import type { SceneDescription } from '@/lib/fun/scene/types';
import { BODY_MAP_IDLE, bodyMapStateFor, type BodyMapState } from '@/lib/joint-focus/body-map';
import { BHANGRA_KICKBACK_THEME } from '@/config/games/bhangra-kickback.theme';
import { ZANSKAR_ICE_CROSSING_THEME } from '@/config/games/zanskar-ice-crossing.theme';

export interface HarnessGame {
  slug: string;
  name: string;
  scene: SceneDescription;
  streakWindow: number;
  streakLabel: string;
  maxCollectibles: number;
  tallyLabel: string;
  earned: { name: string; spriteId: string } | null;
  /** The body-map state after an event, or null to leave it unchanged. */
  bodyMapFor: (name: string, payload: Record<string, unknown>) => BodyMapState | null;
  /** How the layer reads the working joint's spotlight colour etc. lives in the scene. */
  actLabels: readonly string[];
}

export const HARNESS_GAMES: Record<string, HarnessGame> = {
  'bhangra-kickback': {
    slug: 'bhangra-kickback', name: 'The Bhangra Kickback', scene: BHANGRA_KICKBACK_THEME.scene,
    streakWindow: BHANGRA_KICKBACK_THEME.streakWindow, streakLabel: 'Streak', maxCollectibles: BHANGRA_KICKBACK_THEME.maxCollectibles,
    tallyLabel: 'kicks', earned: BHANGRA_KICKBACK_THEME.earnedItem,
    bodyMapFor: (name, p) => {
      if (name === 'sideCalled') {
        const m = BHANGRA_KICKBACK_THEME.jointMap[p.side as 'LEFT' | 'RIGHT'];
        return bodyMapStateFor(m.bodyRegions, m.bodyLabel);
      }
      if (name === 'specialEnd') return BODY_MAP_IDLE;
      return null;
    },
    actLabels: BHANGRA_KICKBACK_THEME.acts.map((a) => a.label),
  },
  'zanskar-ice-crossing': {
    slug: 'zanskar-ice-crossing', name: 'The Zanskar Ice Crossing', scene: ZANSKAR_ICE_CROSSING_THEME.scene,
    streakWindow: ZANSKAR_ICE_CROSSING_THEME.streakWindow, streakLabel: 'Warmth', maxCollectibles: ZANSKAR_ICE_CROSSING_THEME.maxCollectibles,
    tallyLabel: 'marches', earned: ZANSKAR_ICE_CROSSING_THEME.earnedItem,
    bodyMapFor: (name, p) => {
      if (name === 'sideCalled') {
        const m = ZANSKAR_ICE_CROSSING_THEME.jointMap[String(p.side).toLowerCase() as 'left' | 'right'];
        return bodyMapStateFor([...m.bodyRegions], m.bodyLabel);
      }
      if (name === 'specialEnd') return BODY_MAP_IDLE;
      return null;
    },
    actLabels: ZANSKAR_ICE_CROSSING_THEME.acts.map((a) => a.label),
  },
};
