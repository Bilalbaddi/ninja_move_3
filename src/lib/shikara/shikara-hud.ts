/**
 * shikara-hud.ts — the HUD state every Shikara on Dal Lake engine reports,
 * and the one message it shows at a time. Pure.
 */
import {
  TIER_ACTION, TIER_NUDGE, TIER_TRACKING, pickMessage, trackingLostMessage, type GameMessage,
} from '@/lib/game/game-message';
import type { Side } from './shikara-geometry';
import type { SitState } from './shikara-sit';
import type { CueKind } from './shikara-types';

export type { SitState } from './shikara-sit';

/**
 *   intro    the story card
 *   ready    hands together at the chest, the paddle held (and at Level 2
 *            both feet lifted off the floor, at Level 3 sunk into the held
 *            sit): the trunk's rest position is measured here, fresh before
 *            every stretch
 *   stretch  twenty seconds on the water: an arrow calls each stroke
 *   rest     twenty seconds' rest, hands in the lap (standing, at Level 3);
 *            the boat drifts
 *   ending   the market's first light
 */
export type ShikaraStage = 'intro' | 'ready' | 'stretch' | 'rest' | 'ending';
export type ShikaraHeldReason = 'none' | 'tracking' | 'tooFar' | 'room';
/** A story moment: a caption card. */
export type ShikaraBeat = 'lake' | 'ending' | null;
export type TipLevel = 'calm' | 'sway' | 'tip';
/** Level 2, the feet as the gauge shows them: lifted, hovering low, on the floor, or not seen. */
export type FeetState = 'up' | 'low' | 'down' | 'unseen';

export type ShikaraCue =
  | 'chest' | 'paddle' | 'back' | 'other' | 'made' | 'basket' | 'missed' | 'tall' | 'rest' | 'kingfisher' | 'nextSoon'
  | 'lift' | 'feet'
  | 'sink' | 'stood' | 'thighs'
  | null;

/**
 * One character per filed stroke: `s` steady, `y` swayed, `t` tipped, `x`
 * missed, `f` made with a foot put down (Level 2), `u` made while standing or
 * with the hands on the thighs (Level 3).
 */
export type ShikaraPipCode = 's' | 'y' | 't' | 'x' | 'f' | 'u';

export interface ShikaraHudState {
  stage: ShikaraStage;
  beat: ShikaraBeat;
  /** 1-based stretch under way (or next). */
  stretch: number;
  stretches: number;
  /** The stroke under way: 1-based of all strokes (0 before the first). */
  cueN: number;
  cuesTotal: number;
  cuesPerStretch: number;
  cueSide: Side | null;
  cueKind: CueKind | null;
  cueState: 'pending' | 'made' | 'missed' | null;
  /** Effects keys: each bump plays its moment once. */
  cueKey: number;
  madeKey: number;
  missKey: number;
  wrongKey: number;
  /** Filed strokes, in order (`ShikaraPipCode` each). */
  pips: string;
  /** Flower baskets collected, and planned. */
  baskets: number;
  basketsTotal: number;
  rocks: number;
  /** The trunk now, as the boat shows it. */
  tipLevel: TipLevel;
  tipSide: Side | null;
  /** Steady stretches so far (a kingfisher lands on the bow for each). */
  kingfishers: number;
  /** The kingfisher is on the bow now. */
  kingfisherOn: boolean;
  /** 0..1 through the rest (steps of 0.05). */
  restFrac: number;
  /** 0..1 through holding the paddle at the chest (ready). */
  readyFrac: number;
  msg: ShikaraCue;
  /** Bumps each time a message is (re)issued. */
  msgId: number;
  held: boolean;
  heldReason: ShikaraHeldReason;
  /** The ending: not one rock. */
  allSteady: boolean;
  /** Level 2: the feet must stay off the floor (false at Level 1, and every feet field below stays at rest). */
  feetRule: boolean;
  feetState: FeetState;
  /** Each ankle's lift as a share of a hand's width (0 to 1.5, steps of 0.1); -1 when it cannot be seen. */
  liftL: number;
  liftR: number;
  /** Feet put down so far; the key bumps on each (the splash plays once). */
  footDowns: number;
  footDownKey: number;
  /** Level 3: the held sit must be kept (false at Levels 1 and 2, and every sit field below stays at rest). */
  sitRule: boolean;
  sitState: SitState;
  /** How low the hips are held, as a share of the gauge's "hips at knee height" (0 to 1.3, steps of 0.05); -1 when it cannot be read. */
  sitDepth: number;
  /** Stand-ups and hands rested on the thighs so far; each key bumps on each (the boat rocks once). */
  standUps: number;
  standUpKey: number;
  handsRests: number;
  handsKey: number;
}

export function initialShikaraHud(stretches: number, perStretch: number, basketsTotal: number, feetRule = false, sitRule = false): ShikaraHudState {
  return {
    stage: 'intro',
    beat: null,
    stretch: 1,
    stretches,
    cueN: 0,
    cuesTotal: stretches * perStretch,
    cuesPerStretch: perStretch,
    cueSide: null,
    cueKind: null,
    cueState: null,
    cueKey: 0,
    madeKey: 0,
    missKey: 0,
    wrongKey: 0,
    pips: '',
    baskets: 0,
    basketsTotal,
    rocks: 0,
    tipLevel: 'calm',
    tipSide: null,
    kingfishers: 0,
    kingfisherOn: false,
    restFrac: 0,
    readyFrac: 0,
    msg: null,
    msgId: 0,
    held: false,
    heldReason: 'none',
    allSteady: false,
    feetRule,
    feetState: 'unseen',
    liftL: -1,
    liftR: -1,
    footDowns: 0,
    footDownKey: 0,
    sitRule,
    sitState: 'unseen',
    sitDepth: -1,
    standUps: 0,
    standUpKey: 0,
    handsRests: 0,
    handsKey: 0,
  };
}

export function shikaraHudEqual(a: ShikaraHudState, b: ShikaraHudState): boolean {
  for (const k of Object.keys(a) as (keyof ShikaraHudState)[]) if (a[k] !== b[k]) return false;
  return true;
}

const KIND_WORD: Record<CueKind, string> = {
  basket: 'A flower basket',
  lotus: 'A lotus bed',
  boat: 'A boat',
};

/** The message's words. `cueSide` names the side to paddle on. */
export function shikaraCueText(
  cue: Exclude<ShikaraCue, null>, hud: Pick<ShikaraHudState, 'cueSide' | 'cueKind' | 'stretch' | 'stretches'> & { feetRule?: boolean; sitRule?: boolean },
): { text: string; detail?: string } {
  const side = hud.cueSide ?? 'left';
  const feet = hud.feetRule === true;
  const sit = hud.sitRule === true;
  switch (cue) {
    case 'chest': return {
      text: 'Hands together at your chest',
      detail: sit ? 'Like holding the paddle, hips back and low. Back tall.' : feet ? 'Like holding the paddle, both feet lifted. Sit tall.' : 'Like holding the paddle. Sit tall.',
    };
    case 'sink': return { text: 'Sink into the sit', detail: 'Hips back and down, knees bent, as if sitting on a low stool. Hold it the whole stretch.' };
    case 'stood': return { text: 'Sink back down', detail: 'You stood up, and that is fine. Hips back and low when you are ready.' };
    case 'thighs': return { text: 'Hands off your thighs', detail: 'Back to your chest, like holding the paddle. Let your legs hold you.' };
    case 'lift': return { text: 'Lift both feet', detail: 'A hand’s width off the floor, out in front. Keep them up the whole stretch.' };
    case 'feet': return { text: 'Feet up!', detail: 'A foot touched the floor. Lift both feet to keep them dry.' };
    case 'paddle': return {
      text: `Paddle ${side}`,
      detail: hud.cueKind ? `${KIND_WORD[hud.cueKind]} on your ${side}. Sweep both hands down past your ${side} hip.` : undefined,
    };
    case 'back': return { text: 'Back to your chest', detail: 'Then sweep down on the side the arrow shows.' };
    case 'other': return { text: `Other side: paddle ${side}`, detail: 'Back to your chest, then down on the arrow’s side.' };
    case 'made': return { text: 'Smooth stroke', detail: 'The boat glides on.' };
    case 'basket': return { text: 'Basket aboard!', detail: 'Flowers for the market.' };
    case 'missed': return { text: 'The boat rocks', detail: `Sweep down on the ${side} side when the arrow shows.` };
    case 'tall': return { text: sit ? 'Back tall' : 'Sit tall', detail: 'Let your arms do the work; keep your body still.' };
    case 'rest': return {
      text: 'Rest',
      detail: sit ? 'Stand up tall and shake out your legs. Breathe. The boat drifts.' : feet ? 'Feet down, hands in your lap. Breathe. The boat drifts.' : 'Hands in your lap. Breathe. The boat drifts.',
    };
    case 'kingfisher': return { text: 'A kingfisher on the bow!', detail: 'A steady stretch of water.' };
    case 'nextSoon': return {
      text: sit ? 'Paddle to your chest, then sink' : feet ? 'Paddle to your chest, feet up' : 'Hands back to your chest',
      detail: hud.stretch < hud.stretches ? `Stretch ${hud.stretch} of ${hud.stretches} is coming.` : 'The last stretch is coming.',
    };
  }
}

const PRAISE: ReadonlySet<ShikaraCue> = new Set<ShikaraCue>(['made', 'basket', 'kingfisher']);
const ALERT: ReadonlySet<ShikaraCue> = new Set<ShikaraCue>(['missed', 'other', 'feet']);

export const MSG_TOO_FAR = 'Come a little closer.';
export const MSG_ROOM = 'Sit back where the camera can see you.';
/** Level 3, on the player's feet: the same message for someone standing. */
export const MSG_ROOM_STANDING = 'Step back where the camera can see you.';

/** The one message for the screen, in priority order. */
export function shikaraMessage(hud: ShikaraHudState, poseLost: boolean): GameMessage | null {
  if (hud.beat !== null) return null;
  const cue = hud.msg;
  const t = cue ? shikaraCueText(cue, hud) : null;
  return pickMessage([
    poseLost && { ...trackingLostMessage(), text: hud.sitRule ? 'Step back into view of the camera' : 'Sit back in view of the camera' },
    hud.held && hud.heldReason === 'tooFar' && { tier: TIER_TRACKING, key: 'too-far', text: MSG_TOO_FAR, tone: 'alert' },
    hud.held && hud.heldReason === 'room' && { tier: TIER_TRACKING, key: 'room', text: hud.sitRule ? MSG_ROOM_STANDING : MSG_ROOM, tone: 'alert' },
    cue !== null && t !== null && !PRAISE.has(cue) && {
      tier: TIER_ACTION,
      key: `cue-${cue}-${hud.msgId}`,
      text: t.text,
      detail: t.detail,
      tone: ALERT.has(cue) ? 'alert' : 'action',
      payload: { cue, side: hud.cueSide },
    },
    cue !== null && t !== null && PRAISE.has(cue) && {
      tier: TIER_NUDGE, key: `cue-${cue}-${hud.msgId}`, text: t.text, detail: t.detail, tone: 'nudge', payload: { cue, side: hud.cueSide },
    },
  ]);
}
