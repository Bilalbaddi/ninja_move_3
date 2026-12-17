/**
 * mango-hud.ts — the HUD state every Mango Season engine reports, and the one
 * message it shows at a time. Pure.
 */
import {
  TIER_ACTION, TIER_NUDGE, TIER_TRACKING, pickMessage, trackingLostMessage, type GameMessage,
} from '@/lib/game/game-message';

export type MangoStage = 'intro' | 'ready' | 'pluck' | 'air' | 'landing' | 'basket' | 'breath' | 'ending';
export type MangoHeldReason = 'none' | 'tracking' | 'tooFar' | 'room';
/** A story moment: a caption card and a change in the orchard. */
export type MangoBeat = 'orchard' | 'ending' | null;

export type MangoCue =
  | 'stand' | 'center' | 'jump' | 'jumpAgain' | 'hold' | 'golden' | 'ripe' | 'wobbly' | 'squat' | 'lower'
  | 'standUp' | 'noThighs' | 'snatched' | 'breath' | 'again' | 'breeze'
  | null;

/**
 * One character per filed mango: `g` golden and in the basket, `r` in the
 * basket but not golden, `s` snatched by a monkey.
 */
export type MangoPipCode = 'g' | 'r' | 's';

export interface MangoHudState {
  stage: MangoStage;
  beat: MangoBeat;
  /** 1-based number of the mango being gathered. */
  mango: number;
  total: number;
  /** Filed mangoes, in order (`MangoPipCode` each). */
  pips: string;
  /** Mangoes in the basket now. */
  basket: number;
  snatched: number;
  stumbles: number;
  cue: MangoCue;
  /** Bumps each time a cue is (re)issued. */
  cueId: number;
  held: boolean;
  heldReason: MangoHeldReason;
  /** Seconds left to breathe between mangoes. */
  breathSecs: number;
  /** Effects keys: each bump plays its moment once. */
  pluckKey: number;
  landKey: number;
  goldenKey: number;
  basketKey: number;
  snatchKey: number;
  /** Where the monkey snatches from. */
  snatchFrom: 'hands' | 'basket';
  /** The ending: every mango golden. */
  allGolden: boolean;
}

export function initialMangoHud(total: number): MangoHudState {
  return {
    stage: 'intro',
    beat: null,
    mango: 1,
    total,
    pips: '',
    basket: 0,
    snatched: 0,
    stumbles: 0,
    cue: null,
    cueId: 0,
    held: false,
    heldReason: 'none',
    breathSecs: 0,
    pluckKey: 0,
    landKey: 0,
    goldenKey: 0,
    basketKey: 0,
    snatchKey: 0,
    snatchFrom: 'hands',
    allGolden: false,
  };
}

export function mangoHudEqual(a: MangoHudState, b: MangoHudState): boolean {
  for (const k of Object.keys(a) as (keyof MangoHudState)[]) if (a[k] !== b[k]) return false;
  return true;
}

export const MANGO_CUE_TEXT: Record<Exclude<MangoCue, null>, { text: string; detail?: string }> = {
  stand: { text: 'Stand tall', detail: 'Feet under your hips, under the branch.' },
  center: { text: 'Step to the middle', detail: 'Back under the branch.' },
  jump: { text: 'Jump!', detail: 'Touch the mango with both hands.' },
  jumpAgain: { text: 'Jump with both feet', detail: 'Reach both hands up high.' },
  hold: { text: 'Land soft. Hold still.', detail: 'Two seconds of stillness.' },
  golden: { text: 'Golden!', detail: 'A steady landing.' },
  ripe: { text: 'Plucked', detail: 'Freeze a little sooner next time.' },
  wobbly: { text: 'Plucked', detail: 'Next time, freeze the moment you land.' },
  squat: { text: 'Squat to the basket', detail: 'Hands at your chest. Sit back, as onto a low stool.' },
  lower: { text: 'A little lower', detail: 'Hips down toward your knees.' },
  standUp: { text: 'Stand up tall', detail: 'Into the basket it goes.' },
  noThighs: { text: 'Hands off your legs', detail: 'Rise with your hands at your chest.' },
  snatched: { text: 'A monkey snatched it!', detail: 'Land softly and keep still.' },
  breath: { text: 'Take a breath', detail: 'The next mango is ripening.' },
  again: { text: "Let's try that again", detail: 'The camera lost you for a moment.' },
  breeze: { text: 'A breeze shook it loose', detail: 'Squat and set it in the basket.' },
};

/** Praise never hides a correction. */
const PRAISE: ReadonlySet<MangoCue> = new Set<MangoCue>(['golden', 'ripe', 'standUp']);

export const MSG_TOO_FAR = 'Come a little closer.';
export const MSG_ROOM = 'Step back so the mango fits above you.';

/** The one message for the screen, in priority order. */
export function mangoMessage(hud: MangoHudState, poseLost: boolean): GameMessage | null {
  if (hud.beat !== null) return null;
  const cue = hud.cue;
  const cueText = cue ? MANGO_CUE_TEXT[cue] : null;
  return pickMessage([
    poseLost && trackingLostMessage(),
    hud.held && hud.heldReason === 'tooFar' && { tier: TIER_TRACKING, key: 'too-far', text: MSG_TOO_FAR, tone: 'alert' },
    hud.held && hud.heldReason === 'room' && { tier: TIER_TRACKING, key: 'room', text: MSG_ROOM, tone: 'alert' },
    cue !== null && cueText !== null && !PRAISE.has(cue) && {
      tier: TIER_ACTION, key: `cue-${cue}-${hud.cueId}`, text: cueText.text, detail: cueText.detail, tone: cue === 'snatched' ? 'alert' : 'action',
    },
    cue !== null && cueText !== null && PRAISE.has(cue) && {
      tier: TIER_NUDGE, key: `cue-${cue}-${hud.cueId}`, text: cueText.text, detail: cueText.detail, tone: 'nudge',
    },
  ]);
}
