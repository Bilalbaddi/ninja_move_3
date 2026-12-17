/**
 * Registry for the dev world harness: what the harness needs to know about each game
 * that is not in a timeline. Everything is read from the game's own theme.
 */
import type { SceneDescription } from '@/lib/fun/scene/types';
import type { WorldOptions } from '@/lib/fun/scene/world-runtime';
import { createGorgePainter } from '@/components/games/zanskar-ice-crossing/gorge-painter';
import { ZANSKAR_FROST, ZANSKAR_LIGHT } from '@/config/games/zanskar-ice-crossing.scene';
import { BODY_MAP_IDLE, bodyMapStateFor, type BodyMapState } from '@/lib/joint-focus/body-map';
import { BHANGRA_KICKBACK_THEME } from '@/config/games/bhangra-kickback.theme';
import { ZANSKAR_ICE_CROSSING_THEME } from '@/config/games/zanskar-ice-crossing.theme';
import { KABADDI_RAIDERS_HARYANA_THEME } from '@/config/games/kabaddi-raiders-haryana.theme';
import { BIHU_BOAT_RACE_THEME } from '@/config/games/bihu-boat-race.theme';
import { NAGADA_DUEL_THEME } from '@/config/games/nagada-duel.theme';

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
  /** Extra world-runtime options the real play screen passes (e.g. a game's own painter), given
   *  the harness's run progress 0..1. */
  worldExtras?: (progress: () => number) => Partial<WorldOptions>;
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
    // The light ramp and the frost, as the play screen paints them (no live hip signal here).
    worldExtras: (progress) => ({
      progress,
      collectBurst: false,
      painter: createGorgePainter({
        light: ZANSKAR_LIGHT, frost: ZANSKAR_FROST, hipLineDown: () => false, liveLiftFrac: () => null,
      }),
    }),
  },
  'kabaddi-raiders-haryana': {
    slug: 'kabaddi-raiders-haryana', name: 'The Kabaddi Raiders of Haryana', scene: KABADDI_RAIDERS_HARYANA_THEME.scene,
    streakWindow: KABADDI_RAIDERS_HARYANA_THEME.streakWindow, streakLabel: 'Breath', maxCollectibles: KABADDI_RAIDERS_HARYANA_THEME.maxCollectibles,
    tallyLabel: 'tucks', earned: KABADDI_RAIDERS_HARYANA_THEME.earnedItem,
    bodyMapFor: (name, p) => {
      const j = KABADDI_RAIDERS_HARYANA_THEME.jointMap;
      if (name === 'cue') return bodyMapStateFor([...j.RISE.bodyRegions], j.RISE.bodyLabel);
      if (name === 'repStage' && p.stage === 'lower') return bodyMapStateFor([...j.LOWER.bodyRegions], j.LOWER.bodyLabel);
      if (name === 'specialEnd') return BODY_MAP_IDLE;
      return null;
    },
    actLabels: KABADDI_RAIDERS_HARYANA_THEME.acts.map((a) => a.label),
  },
  'bihu-boat-race': {
    slug: 'bihu-boat-race', name: 'The Bihu Boat Race', scene: BIHU_BOAT_RACE_THEME.scene,
    streakWindow: BIHU_BOAT_RACE_THEME.streakWindow, streakLabel: 'Rhythm', maxCollectibles: BIHU_BOAT_RACE_THEME.maxCollectibles,
    tallyLabel: 'strokes', earned: BIHU_BOAT_RACE_THEME.earnedItem,
    bodyMapFor: (name, p) => {
      const j = BIHU_BOAT_RACE_THEME.jointMap;
      if (name === 'cue') return bodyMapStateFor([...j.reach.bodyRegions], j.reach.bodyLabel);
      if (name === 'repStage' && p.stage === 'pull') return bodyMapStateFor([...j.pull.bodyRegions], j.pull.bodyLabel);
      if (name === 'specialEnd') return BODY_MAP_IDLE;
      return null;
    },
    actLabels: BIHU_BOAT_RACE_THEME.acts.map((a) => a.label),
  },
  'nagada-duel': {
    slug: 'nagada-duel', name: 'The Nagada Duel', scene: NAGADA_DUEL_THEME.scene,
    streakWindow: NAGADA_DUEL_THEME.streakWindow, streakLabel: 'Ember charge', maxCollectibles: NAGADA_DUEL_THEME.maxCollectibles,
    tallyLabel: 'answers', earned: NAGADA_DUEL_THEME.earnedItem,
    bodyMapFor: (name) => {
      const j = NAGADA_DUEL_THEME.jointMap;
      if (name === 'cue') return bodyMapStateFor([...j.low.bodyRegions], j.low.bodyLabel);
      if (name === 'specialEnd') return BODY_MAP_IDLE;
      return null;
    },
    actLabels: NAGADA_DUEL_THEME.acts.map((a) => a.label),
  },
};
