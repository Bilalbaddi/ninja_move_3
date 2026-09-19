/**
 * bihu-boat-race.theme.ts — everything Bihu-Boat-Race-specific for the fun
 * and Joint Focus layers ("Win the race" / the joint map). Pure data — no
 * DOM, no audio-manager wiring (that happens in game-layer.tsx, which
 * already imports this game's own audio.ts for synth fallbacks).
 *
 * streakWindow/maxCollectibles are IMPORTED from activity.ts's exported GAME
 * and REACHABLE_REEDS rather than hand-copied, for the same drift-risk
 * reason established in kabaddi-raiders-haryana.theme.ts.
 */
import { GAME, REACHABLE_REEDS } from '@/games/bihu-boat-race/activity';
import type { BodyRegion } from '@/lib/joint-focus/body-map';
import { AUDIO_SPECS } from './audio-manifests';
import { BIHU_SCENE } from './bihu-boat-race.scene';

export interface BihuActDef {
  index: number;
  label: string;
  startMs: number;
}

export interface BihuJointMapEntry {
  spotlightJointIds: string[];
  bodyRegions: BodyRegion[];
  bodyLabel: string;
}

export const BIHU_BOAT_RACE_THEME = {
  /** Three visual-only acts, switching at 10s/20s by time. No timing here
   *  changes the frozen cue schedule. */
  acts: [
    { index: 0, label: 'Morning mist', startMs: 0 },
    { index: 1, label: 'Open water', startMs: 10000 },
    { index: 2, label: 'Race finale', startMs: 20000 },
  ] as BihuActDef[],

  /**
   * The joint map. This activity is SYMMETRIC — both arms stroke together —
   * so there is no left/right call; the rows are the two halves of the
   * stroke instead. Side-on prone the two arms overlap in image space, so
   * the spotlight draws ONE merged ring per joint pair, never four jittering
   * rings.
   */
  jointMap: {
    reach: {
      spotlightJointIds: ['wristPair', 'shoulderPair'],
      bodyRegions: ['left-shoulder', 'right-shoulder'] as BodyRegion[],
      bodyLabel: 'Shoulders · Reach',
    } as BihuJointMapEntry,
    pull: {
      spotlightJointIds: ['elbowPair', 'shoulderPair'],
      bodyRegions: ['left-shoulder', 'right-shoulder', 'core'] as BodyRegion[],
      bodyLabel: 'Upper back · Shoulder blades',
    } as BihuJointMapEntry,
  },
  /** Between cues, no stroke active. */
  idleBodyMap: { bodyRegions: ['core'] as BodyRegion[], bodyLabel: 'Ready position' },

  /** Mirrors the game's own streak-of-N/collectible cap so the fun layer's
   *  streak meter fills in step with the real river-reed rule. Imported,
   *  not duplicated. */
  streakWindow: GAME.STREAK_TARGET,
  /** The REACHABLE cap, not the engine's nominal MAX_REEDS — the meter must
   *  never promise a reed this round cannot contain (here they happen to be
   *  equal: 15 base strokes / 5-stroke streak = 3 = MAX_REEDS). */
  maxCollectibles: REACHABLE_REEDS,

  /** Cosmetic-only surprise pool, picked between cue windows only, never in
   *  the Final Stretch, never at screen centre, never loud. */
  cosmeticsPool: [
    'river-dolphin', 'egrets-taking-off', 'ferry-crossing-far-behind',
    'tea-garden-hills', 'fisherman-casting-net', 'rhino-grazing-far-bank',
  ],

  /** The Bihu Oar — earned in any run with at least 1 river reed. */
  bihuOarThreshold: 1,
  /** The keepsake the end screen presents when the run earned it. */
  earnedItem: { name: 'The Bihu Oar', spriteId: 'oar' },

  /** The painted world: the Brahmaputra, the rival boat, the riverbank crowd, the Final Stretch. */
  /** The audio asset map: real files for every cue, rep, collectible, special moment and voice line. */
  audio: AUDIO_SPECS['bihu-boat-race'],

  scene: BIHU_SCENE,

  /** Voice lines, few and non-overlapping. No assetUrl for any of these yet
   *  (no pre-recorded audio exists in this repo) — the asset map built in
   *  game-layer.tsx leaves `assetUrl` undefined so every key falls back to
   *  the existing synthesized tone/speech call. Swapping in a real recording
   *  later only needs an `assetUrl` added here. */
  voiceLineKeys: {
    start: 'voice-start',
    actChange: 'voice-act-change',
    reedCollected: 'voice-reed-collected',
    finalStretchStart: 'voice-final-stretch-start',
    finalStretchEnd: 'voice-final-stretch-end',
    reachAndPull: 'voice-reach-and-pull',
  },

  /** Encouraging miss copy — never "OUT", never "Wrong", never "Fail". */
  missLine: 'The rival edges ahead — catch the next stroke!',
} as const;

export type BihuCuePhase = 'reach' | 'pull';
