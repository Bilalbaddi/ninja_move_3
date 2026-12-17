/**
 * zanskar-ice-crossing.theme.ts — everything Zanskar-specific for the fun
 * and Joint Focus layers ("Stay warm on the ice" / Section 6's joint map).
 * Pure data — no game-engine imports beyond the exported GAME constants, no
 * DOM, no audio-manager wiring (that happens in game-layer.tsx, which
 * already imports this game's own audio.ts for synth fallbacks).
 *
 * streakWindow/maxCollectibles are IMPORTED from activity.ts's exported
 * GAME rather than hand-copied, for the same drift-risk reason established
 * in bhangra-kickback.theme.ts.
 *
 * This file keeps the MECHANICAL values only (thresholds, joint map, scene,
 * audio manifest, `acts[].startMs`). The words — act names/beats, the finale
 * cards, the miss line, the voice lines, the camera/calibration copy — live
 * in `zanskar-ice-crossing.narrative.ts`; the colours (the light ramp
 * included) in `zanskar-ice-crossing.scene.ts`.
 */
import { GAME } from '@/games/zanskar-ice-crossing/activity';
import type { BodyRegion } from '@/lib/joint-focus/body-map';
import { AUDIO_SPECS } from './audio-manifests';
import { ZANSKAR_SCENE } from './zanskar-ice-crossing.scene';

export interface ZanskarActDef {
  index: number;
  label: string;
  startMs: number;
}

export interface ZanskarJointMapEntry {
  spotlightJointIds: string[];
  bodyRegions: BodyRegion[];
  bodyLabel: string;
}

export const ZANSKAR_ICE_CROSSING_THEME = {
  /** Three visual-only acts, switching at 10s/20s by time. No timing here
   *  changes the frozen cue schedule. */
  acts: [
    { index: 0, label: 'Blue before dawn', startMs: 0 },
    { index: 1, label: 'Grey morning', startMs: 10000 },
    { index: 2, label: 'The wind rises', startMs: 20000 },
  ] as ZanskarActDef[],

  /** Section 6's joint map table — a march called left/right spotlights that
   *  knee (the hip line is always shown regardless, drawn separately). */
  jointMap: {
    left: {
      spotlightJointIds: ['leftKnee'],
      bodyRegions: ['left-hip', 'core'] as BodyRegion[],
      bodyLabel: 'Glutes · Core',
    } as ZanskarJointMapEntry,
    right: {
      spotlightJointIds: ['rightKnee'],
      bodyRegions: ['right-hip', 'core'] as BodyRegion[],
      bodyLabel: 'Glutes · Core',
    } as ZanskarJointMapEntry,
  },
  /** Hips below the bridge line: both hips pulse amber, body map glutes
   *  highlighted amber. */
  hipsDownBodyMap: { bodyRegions: ['left-hip', 'right-hip'] as BodyRegion[], bodyLabel: 'Lift your hips' },
  /** Between cues, no fault active. */
  idleBodyMap: { bodyRegions: ['core'] as BodyRegion[], bodyLabel: 'Core steady' },

  /** Mirrors the game's own streak-of-N/collectible cap so the fun layer's
   *  meter fills in step with the real ice-crystal rule. Imported, not
   *  duplicated. */
  streakWindow: GAME.STREAK_WINDOW,
  maxCollectibles: GAME.MAX_CRYSTALS,

  /** Cosmetic-only surprise pool, picked between cue windows only, never in
   *  the Frozen Crossing, never at screen centre, never loud. The frozen
   *  waterfall, the ibex ledge and the porters are no longer surprises — they
   *  are the gorge's act-scoped furniture (see the scene's `propKindFor`) —
   *  and the vulture is gone: nothing crosses overhead, the strip of sky is
   *  the point. */
  cosmeticsPool: ['prayer-flags', 'thermos-steam'],

  /** The Chadar Scarf — earned in any run with at least 1 ice crystal. */
  chadarScarfThreshold: 1,
  /** The keepsake the end screen presents when the run earned it. */
  earnedItem: { name: 'The Chadar Scarf', spriteId: 'scarf' },

  /** The painted world: frozen gorge, creeping frost, warmth, first light. */
  /** The audio asset map: real files for every cue, rep, collectible, special moment and voice line. */
  audio: AUDIO_SPECS['zanskar-ice-crossing'],

  scene: ZANSKAR_SCENE,

  /** Voice lines, few and non-overlapping. No assetUrl for any of these yet
   *  (no pre-recorded audio exists in this repo) — the asset map built in
   *  game-layer.tsx leaves `assetUrl` undefined so every key falls back to
   *  the existing synthesized tone/speech call. */
  voiceLineKeys: {
    start: 'voice-start',
    actChange: 'voice-act-change',
    hipsDropped: 'voice-hips-dropped',
    frozenCrossingStart: 'voice-frozen-crossing-start',
    frozenCrossingEnd: 'voice-frozen-crossing-end',
  },
} as const;

export type ZanskarSide = 'left' | 'right';
