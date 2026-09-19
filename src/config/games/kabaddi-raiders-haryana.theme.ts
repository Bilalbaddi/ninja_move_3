/**
 * kabaddi-raiders-haryana.theme.ts — everything Kabaddi-specific for the fun
 * and Joint Focus layers ("Slip the defenders" / the joint map). Pure data —
 * no DOM, no audio-manager wiring (that happens in game-layer.tsx, which
 * already imports this game's own audio.ts for synth fallbacks).
 *
 * streakWindow/maxCollectibles are IMPORTED from activity.ts's exported GAME
 * rather than hand-copied, for the same drift-risk reason established in
 * bhangra-kickback.theme.ts.
 */
import { GAME, REACHABLE_RAID_POINTS } from '@/games/kabaddi-raiders-haryana/activity';
import type { BodyRegion } from '@/lib/joint-focus/body-map';
import { AUDIO_SPECS } from './audio-manifests';
import { KABADDI_SCENE } from './kabaddi-raiders-haryana.scene';

export interface KabaddiActDef {
  index: number;
  label: string;
  startMs: number;
}

export interface KabaddiJointMapEntry {
  spotlightJointIds: string[];
  bodyRegions: BodyRegion[];
  bodyLabel: string;
}

export const KABADDI_RAIDERS_HARYANA_THEME = {
  /** Three visual-only acts, switching at 10s/20s by time. No timing here
   *  changes the frozen cue schedule. */
  acts: [
    { index: 0, label: 'Warm-up at dusk', startMs: 0 },
    { index: 1, label: 'Floodlights on', startMs: 10000 },
    { index: 2, label: 'Match point', startMs: 20000 },
  ] as KabaddiActDef[],

  /**
   * The joint map. This activity is SYMMETRIC — both legs tuck together — so
   * there is no left/right call; the rows are the two halves of the rep
   * instead. Side-on the two knees overlap in image space, so the spotlight
   * draws ONE merged ring at the knee pair and ONE at the hip pair, never
   * four jittering rings.
   */
  jointMap: {
    RISE: {
      spotlightJointIds: ['hipPair', 'kneePair'],
      bodyRegions: ['core', 'left-hip', 'right-hip'] as BodyRegion[],
      bodyLabel: 'Core · Front hip',
    } as KabaddiJointMapEntry,
    LOWER: {
      spotlightJointIds: ['kneePair'],
      bodyRegions: ['core'] as BodyRegion[],
      bodyLabel: 'Lower slowly',
    } as KabaddiJointMapEntry,
  },
  /** Between cues, no rep active. */
  idleBodyMap: { bodyRegions: ['core'] as BodyRegion[], bodyLabel: 'Belly steady' },

  /** Mirrors the game's own streak-of-N/collectible cap so the fun layer's
   *  breath meter fills in step with the real raid-point rule. Imported, not
   *  duplicated. */
  streakWindow: GAME.STREAK_WINDOW,
  /** The REACHABLE cap, not the engine's nominal MAX_RAID_POINTS — the meter
   *  must never promise a raid point this round cannot contain. */
  maxCollectibles: REACHABLE_RAID_POINTS,

  /** Cosmetic-only surprise pool, picked between cue windows only, never in
   *  the Final Raid, never at screen centre, never loud. */
  cosmeticsPool: [
    'tractor-passing', 'distant-fireworks', 'village-dog', 'kite',
    'kid-drumming-on-a-tin', 'lassi-stall',
  ],

  /** The Raider's Kambal — earned in any run with at least 1 raid point. */
  raidersKambalThreshold: 1,
  /** The keepsake the end screen presents when the run earned it. */
  earnedItem: { name: 'The Raider’s Kambal', spriteId: 'kambal' },

  /** The painted world: floodlit mud pitch, the defender line, the crowd, the Final Raid. */
  /** The audio asset map: real files for every cue, rep, collectible, special moment and voice line. */
  audio: AUDIO_SPECS['kabaddi-raiders-haryana'],

  scene: KABADDI_SCENE,

  /** Voice lines, few and non-overlapping. No assetUrl for any of these yet
   *  (no pre-recorded audio exists in this repo) — the asset map built in
   *  game-layer.tsx leaves `assetUrl` undefined so every key falls back to
   *  the existing synthesized tone/speech call. Swapping in a real recording
   *  later only needs an `assetUrl` added here. */
  voiceLineKeys: {
    start: 'voice-start',
    actChange: 'voice-act-change',
    raidPoint: 'voice-raid-point',
    finalRaidStart: 'voice-final-raid-start',
    finalRaidEnd: 'voice-final-raid-end',
    lowerSlowly: 'voice-lower-slowly',
  },

  /** Encouraging miss copy — never "OUT", never "Wrong", never "Fail". */
  missLine: 'Close one — go again!',
} as const;

export type KabaddiCuePhase = 'RISE' | 'LOWER';
