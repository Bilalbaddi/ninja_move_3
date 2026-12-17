/**
 * stapu-hud.ts — the HUD state every Stapu engine reports, and the one message
 * it shows at a time. Pure.
 */
import {
  TIER_ACTION, TIER_NUDGE, TIER_TRACKING, pickMessage, tooFarMessage, trackingLostMessage, type GameMessage,
} from '@/lib/game/game-message';
import type { LegSide } from './stapu-geometry';

export type StapuHeldReason = 'none' | 'tracking' | 'tooFar' | 'courtRoom';
export type StapuCue =
  | 'tap' | 'otherFoot' | 'lightTap' | 'hands' | 'steady' | 'nice'
  // Level 3 (the hop).
  | 'standRight' | 'standLeft' | 'liftLeft' | 'liftRight' | 'otherLeg' | 'hold' | 'hopBack' | 'hopBackMiddle'
  | null;

/** One character per filed attempt: c clean, s slipped, m missed. */
export type StapuOutcomeCode = 'c' | 's' | 'm';

export interface StapuHudState {
  stage: 'playing' | 'switch';
  /** 1 or 2: which leg of the round. */
  leg: 1 | 2;
  /** The leg the player is standing on. */
  standing: LegSide;
  /** 'Left foot' or 'Right foot': the tapping foot. */
  footLabel: string;
  cleanTaps: number;
  totalTaps: number;
  slips: number;
  held: boolean;
  heldReason: StapuHeldReason;
  cue: StapuCue;
  /** Bumps each time a cue is (re)issued, so the message re-announces. */
  cueId: number;
  /** Leg one's filed attempts, in order (`StapuOutcomeCode` per attempt). */
  outcomesLeg1: string;
  /** Leg two's filed attempts, in order. */
  outcomesLeg2: string;
  /** Seconds left on the switch card. */
  switchSecs: number;
  /** Clean taps on leg one, for the switch card. */
  switchGemsLit: number;
  switchGemsTotal: number;
  cheerKey: number;
  slipKey: number;
}

export const STAPU_CUE_TEXT: Record<Exclude<StapuCue, null>, string> = {
  tap: 'Tap the glowing box.',
  otherFoot: 'Other foot.',
  lightTap: 'Light tap. Foot back.',
  hands: 'Hands on your hips.',
  steady: 'Stay steady.',
  nice: 'Nice tap!',
  standRight: 'Stand on your right leg.',
  standLeft: 'Stand on your left leg.',
  liftLeft: 'Lift your left foot.',
  liftRight: 'Lift your right foot.',
  otherLeg: 'Other leg.',
  hold: 'Hold.',
  hopBack: 'Hop back.',
  hopBackMiddle: 'Hop back to the middle.',
};

export const MSG_TOO_FAR = 'Come a little closer.';
export const MSG_COURT_ROOM = 'Step back to the middle.';

export function initialStapuHud(totalTaps: number): StapuHudState {
  return {
    stage: 'playing',
    leg: 1,
    standing: 'right',
    footLabel: 'Left foot',
    cleanTaps: 0,
    totalTaps,
    slips: 0,
    held: false,
    heldReason: 'none',
    cue: null,
    cueId: 0,
    outcomesLeg1: '',
    outcomesLeg2: '',
    switchSecs: 0,
    switchGemsLit: 0,
    switchGemsTotal: totalTaps / 2,
    cheerKey: 0,
    slipKey: 0,
  };
}

export function stapuHudEqual(a: StapuHudState, b: StapuHudState): boolean {
  for (const k of Object.keys(a) as (keyof StapuHudState)[]) if (a[k] !== b[k]) return false;
  return true;
}

/** The one message for the screen, in priority order. */
export function stapuMessages(hud: StapuHudState, poseLost: boolean): GameMessage | null {
  const tooFar: GameMessage = { ...tooFarMessage(), text: MSG_TOO_FAR, detail: undefined };
  const cue = hud.stage === 'playing' ? hud.cue : null;
  return pickMessage([
    poseLost && trackingLostMessage(),
    hud.held && hud.heldReason === 'tooFar' && tooFar,
    hud.held && hud.heldReason === 'courtRoom' && {
      tier: TIER_TRACKING, key: 'court-room', text: MSG_COURT_ROOM, tone: 'alert',
    },
    cue !== null && cue !== 'nice' && {
      tier: TIER_ACTION, key: `cue-${cue}-${hud.cueId}`, text: STAPU_CUE_TEXT[cue], tone: 'action',
    },
    // Praise is the lowest tier: it never hides a correction.
    cue === 'nice' && {
      tier: TIER_NUDGE, key: `cue-nice-${hud.cueId}`, text: STAPU_CUE_TEXT.nice, tone: 'nudge',
    },
  ]);
}
