/**
 * bhangra-kickback.theme.ts — everything Bhangra-specific for the fun and
 * Joint Focus layers (Section 7: "theme config for this game... lives next
 * to its config", not in the shared code). Pure data — no game-engine
 * imports, no DOM, no audio-manager wiring (that happens in game-layer.tsx,
 * which already imports this game's own audio.ts for synth fallbacks).
 *
 * streakWindow/maxCollectibles are IMPORTED from activity.ts's exported
 * GAME rather than hand-copied, for the same drift-risk reason established
 * in Phase 1 (test-helpers.ts does the same thing).
 */
import { GAME, REACHABLE_DHOL_BEATS } from '@/games/bhangra-kickback/activity';
import type { BodyRegion } from '@/lib/joint-focus/body-map';
import { AUDIO_SPECS } from './audio-manifests';
import { BHANGRA_SCENE } from './bhangra-kickback.scene';

export interface BhangraActDef {
  index: number;
  label: string;
  startMs: number;
}

export interface BhangraJointMapEntry {
  spotlightJointIds: string[];
  bodyRegions: BodyRegion[];
  bodyLabel: string;
}

export const BHANGRA_KICKBACK_THEME = {
  /** Section 5.2 — visual-only acts, switching at 10s/20s by time. No
   *  timing here changes the frozen cue schedule. */
  acts: [
    { index: 0, label: 'At the back of the akhara', startMs: 0 },
    { index: 1, label: 'Working up through the middle row', startMs: 10000 },
    { index: 2, label: 'In the front row now', startMs: 20000 },
  ] as BhangraActDef[],

  /** Section 6's joint map table. */
  jointMap: {
    LEFT: {
      spotlightJointIds: ['leftHip', 'leftKnee'],
      bodyRegions: ['left-hip', 'left-leg'] as BodyRegion[],
      bodyLabel: 'Glutes · Back thigh',
    } as BhangraJointMapEntry,
    RIGHT: {
      spotlightJointIds: ['rightHip', 'rightKnee'],
      bodyRegions: ['right-hip', 'right-leg'] as BodyRegion[],
      bodyLabel: 'Glutes · Back thigh',
    } as BhangraJointMapEntry,
  },
  /** Section 6's "between cues" row. */
  idleBodyMap: { bodyRegions: ['core'] as BodyRegion[], bodyLabel: 'Core steady' },

  /** Section 5.3 — mirrors the game's own streak-of-N/collectible cap so
   *  the fun layer's meter fills in step with the real dhol-beat rule.
   *  Imported, not duplicated. */
  streakWindow: GAME.STREAK_WINDOW,
  maxCollectibles: REACHABLE_DHOL_BEATS,

  /** Section 5.6 — cosmetic-only surprise pool, picked between cue windows only. */
  cosmeticsPool: ['tractor', 'mustard-field-sway', 'peacock', 'kite', 'child-copying', 'jalebi-stall'],

  /** Section 5.5 — earned in any run with at least 1 dhol beat (Q4, agreed
   *  after Phase 0). */
  turbanPinThreshold: 1,
  /** The keepsake the end screen presents when the run earned it. */
  earnedItem: { name: 'The Bhangra Turban Pin', spriteId: 'pin' },

  /** The painted world: palettes, backdrop, the rows you dance forward through, the finale, cosmetics. */
  /** The audio asset map: real files for every cue, rep, collectible, special moment and voice line. */
  audio: AUDIO_SPECS['bhangra-kickback'],

  scene: BHANGRA_SCENE,

  /** Section 5.7 — voice lines, few and non-overlapping. No assetUrl for
   *  any of these yet (Q5: no pre-recorded audio exists in this repo) — the
   *  asset map built in game-layer.tsx leaves `assetUrl` undefined so every
   *  key falls back to the existing synthesized tone/speech call. Swapping
   *  in a real recording later only needs an `assetUrl` added here. */
  voiceLineKeys: {
    start: 'voice-start',
    actChange: 'voice-act-change',
    baisakhiStart: 'voice-baisakhi-start',
    baisakhiEnd: 'voice-baisakhi-end',
    swayReminder: 'voice-sway-reminder',
  },
} as const;

export type BhangraSide = 'LEFT' | 'RIGHT';
