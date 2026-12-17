/**
 * nagada-duel.theme.ts — everything Nagada-Duel-specific for the fun and
 * Joint Focus layers ("Out-drum the champion" / the joint map). Pure data —
 * no DOM, no audio-manager wiring (that happens in game-layer.tsx, which
 * already imports this game's own audio.ts for synth fallbacks).
 *
 * streakWindow/maxCollectibles are IMPORTED from activity.ts's exported GAME
 * and REACHABLE_EMBERS rather than hand-copied, for the same drift-risk
 * reason established in bihu-boat-race.theme.ts.
 *
 * This file keeps the MECHANICAL values only (thresholds, joint map, scene,
 * audio manifest, `acts[].startMs`). The words — act names/beats, the finale
 * card copy, the miss/steady lines, the voice lines — live in
 * `nagada-duel.narrative.ts`.
 */
import { GAME, REACHABLE_EMBERS } from '@/games/nagada-duel/activity';
import type { BodyRegion } from '@/lib/joint-focus/body-map';
import { AUDIO_SPECS } from './audio-manifests';
import { NAGADA_SCENE } from './nagada-duel.scene';

export interface NagadaActDef {
  index: number;
  label: string;
  startMs: number;
}

export interface NagadaJointMapEntry {
  spotlightJointIds: string[];
  bodyRegions: BodyRegion[];
  bodyLabel: string;
}

export const NAGADA_DUEL_THEME = {
  /** Three visual-only acts, switching at 10s/20s by time. No timing here
   *  changes the frozen cue schedule. */
  acts: [
    { index: 0, label: 'Dusk over the fort walls', startMs: 0 },
    { index: 1, label: 'First stars — the storm arrives', startMs: 10000 },
    { index: 2, label: 'Full night — the final exchange', startMs: 20000 },
  ] as NagadaActDef[],

  /**
   * The joint map. DHA (forearms) and TA (hands) each light a different
   * pair of joints; a decoy shows NO spotlight — the body map alone says
   * "Hold still". Side-on plank: both arms overlap in image space, so the
   * spotlight draws ONE merged ring per joint pair, never four jittering
   * rings (see game-layer.tsx's funRenderLoop).
   */
  jointMap: {
    low: {
      spotlightJointIds: ['elbowPair'],
      bodyRegions: ['left-arm', 'right-arm', 'core'] as BodyRegion[],
      bodyLabel: 'Chest · Arms · Core',
    } as NagadaJointMapEntry,
    high: {
      spotlightJointIds: ['wristPair', 'shoulderPair'],
      bodyRegions: ['left-shoulder', 'right-shoulder', 'left-arm', 'right-arm'] as BodyRegion[],
      bodyLabel: 'Chest · Triceps · Shoulders',
    } as NagadaJointMapEntry,
  },
  /** A decoy: no spotlight, body map reads "Hold still". Between cues, no
   *  cue active either. */
  idleBodyMap: { bodyRegions: ['core'] as BodyRegion[], bodyLabel: 'Ready position' },
  decoyBodyMap: { bodyRegions: [] as BodyRegion[], bodyLabel: 'Hold still' },

  /** Mirrors the game's own streak-of-N/collectible cap so the fun layer's
   *  streak meter fills in step with the real ember rule. Imported, not
   *  duplicated. */
  streakWindow: GAME.STREAK_TARGET,
  /** The REACHABLE cap, not the engine's nominal MAX_EMBERS — the meter
   *  must never promise an ember this round cannot contain (here they
   *  happen to be equal: 30 live cues / 5-answer streak = 6 = MAX_EMBERS). */
  maxCollectibles: REACHABLE_EMBERS,

  /** Cosmetic-only surprise pool, picked between cue windows only, never in
   *  the Chingari Toofan storm, never at screen centre, never loud. */
  cosmeticsPool: [
    'camel-caravan', 'shooting-star', 'sky-lantern', 'desert-fox', 'sand-ripples', 'fort-wall-peacock',
  ],

  /** The Ranga Tilak — earned in any run with at least 1 ember. */
  rangaTilakThreshold: 1,
  /** The keepsake the end screen presents when the run earned it. */
  earnedItem: { name: 'The Ranga Tilak', spriteId: 'tilak' },
  /** Spotlight colour for the high (TA) cue; the low (DHA) cue uses scene.spotlightColor. */
  spotlightHigh: '#9CD9FF',

  /** The painted world: dunes, fort wall, the fire tug-of-war, the champion, the Spark Storm. */
  /** The audio asset map: real files for every cue, rep, collectible, special moment and voice line. */
  audio: AUDIO_SPECS['nagada-duel'],

  scene: NAGADA_SCENE,

  /** Voice lines, few and non-overlapping. No assetUrl for any of these yet
   *  (no pre-recorded audio exists in this repo) — the asset map built in
   *  game-layer.tsx leaves `assetUrl` undefined so every key falls back to
   *  the existing synthesized tone/speech call. Swapping in a real recording
   *  later only needs an `assetUrl` added here. */
  voiceLineKeys: {
    start: 'voice-start',
    actChange: 'voice-act-change',
    emberCollected: 'voice-ember-collected',
    stormStart: 'voice-storm-start',
    stormEnd: 'voice-storm-end',
  },
} as const;

export type NagadaCuePhase = 'low' | 'high';
