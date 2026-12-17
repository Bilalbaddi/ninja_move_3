/**
 * tea-hud.ts — the HUD state every Tea Garden of Darjeeling engine reports,
 * and the one message it shows at a time. Pure.
 */
import {
  TIER_ACTION, TIER_NUDGE, TIER_TRACKING, pickMessage, trackingLostMessage, type GameMessage,
} from '@/lib/game/game-message';
import type { Side } from './tea-geometry';
import type { TeaStance } from './tea-types';

/**
 *   intro    the story card
 *   ready    standing tall, feet together, arms by the sides, facing the
 *            front: where the feet stand is taken here, fresh before every
 *            pluck
 *   lift     (the levels on one leg) leaves glow on a bush to one side: lift
 *            the foot farther from them, and stand on the leg nearest them
 *   reach    leaves glow on a bush to one side: reach out and pluck them
 *   turn     look over the same shoulder and drop them into the basket
 *   back     face the front again, feet together
 *   rest     the halfway breather
 *   ending   the mist lifts (and after a clean level, the snows appear)
 *
 * On the Ridge the lifted foot stays up through `turn`, and comes down in
 * `back`.
 */
export type TeaStage = 'intro' | 'ready' | 'lift' | 'reach' | 'turn' | 'back' | 'rest' | 'ending';
export type TeaHeldReason = 'none' | 'tracking' | 'tooFar' | 'room';
/** A story moment: a caption card. */
export type TeaBeat = 'garden' | 'ending' | null;
/** The hips now, as the leaves show it: quiet, swaying, wobbling. */
export type SteadyLevel = 'calm' | 'sway' | 'wobble';
/** The leaves of the pluck under way. */
export type LeafState = 'glow' | 'plucked' | 'dropped' | 'fell' | 'faded' | null;

export type TeaCue =
  | 'stand' | 'reach' | 'further' | 'turn' | 'front' | 'basket' | 'fell' | 'feet' | 'outOfReach' | 'noTurn'
  | 'lift' | 'liftHint' | 'touchDown' | 'twoFeet'
  | 'rest' | 'nextSoon'
  | null;

/**
 * One character per filed pluck: `c` clean and steady, `y` clean but the
 * hips swayed, `w` clean but wobbling, `s` slipped, `n` plucked but the turn
 * to the basket was not seen, `l` plucked with both feet down where the level
 * asks for one leg, `x` out of reach.
 */
export type TeaPipCode = 'c' | 'y' | 'w' | 's' | 'n' | 'l' | 'x';

export interface TeaHudState {
  stage: TeaStage;
  beat: TeaBeat;
  /** The pluck under way (or next): 1-based. */
  n: number;
  total: number;
  /** The side the leaves glow on, while a pluck is under way. */
  side: Side | null;
  leafState: LeafState;
  /** Effects keys: each bump plays its moment once. */
  callKey: number;
  pluckKey: number;
  dropKey: number;
  fallKey: number;
  slipKey: number;
  fadeKey: number;
  /** Filed plucks, in order (`TeaPipCode` each). */
  pips: string;
  /** Leaves in the basket (clean plucks dropped in). */
  basket: number;
  slips: number;
  steady: SteadyLevel;
  /** 0..1.3: how far the nearer hand reaches toward the leaves (1 = at them). */
  reachFrac: number;
  /** 0..1: how far into the turn to the basket. */
  turnFrac: number;
  /** A foot is off its mark right now. */
  feetMoving: boolean;
  /** How the level asks the player to stand. */
  stance: TeaStance;
  /** The levels on one leg: the foot to lift for the pluck under way (the one farther from the leaves). */
  liftFoot: Side | null;
  /** 0..1 (steps of 0.1): how far up that foot is toward a lift that counts. */
  liftFrac: number;
  /** That foot is up now: the player stands on one leg. */
  footUp: boolean;
  /** 0..1 through the halfway rest (steps of 0.05). */
  restFrac: number;
  /** 0..1 through standing ready (steps of 0.1). */
  readyFrac: number;
  msg: TeaCue;
  /** Bumps each time a message is (re)issued. */
  msgId: number;
  held: boolean;
  heldReason: TeaHeldReason;
  /** The ending: every pluck clean (the snow peaks appear). */
  allClean: boolean;
}

export function initialTeaHud(total: number, stance: TeaStance = 'twoFeet'): TeaHudState {
  return {
    stage: 'intro',
    beat: null,
    n: 0,
    total,
    side: null,
    leafState: null,
    callKey: 0,
    pluckKey: 0,
    dropKey: 0,
    fallKey: 0,
    slipKey: 0,
    fadeKey: 0,
    pips: '',
    basket: 0,
    slips: 0,
    steady: 'calm',
    reachFrac: 0,
    turnFrac: 0,
    feetMoving: false,
    stance,
    liftFoot: null,
    liftFrac: 0,
    footUp: false,
    restFrac: 0,
    readyFrac: 0,
    msg: null,
    msgId: 0,
    held: false,
    heldReason: 'none',
    allClean: false,
  };
}

export function teaHudEqual(a: TeaHudState, b: TeaHudState): boolean {
  for (const k of Object.keys(a) as (keyof TeaHudState)[]) if (a[k] !== b[k]) return false;
  return true;
}

/** The message's words. `side` names the side the leaves are on; on one leg, `liftFoot` the foot to lift. */
export function teaCueText(
  cue: Exclude<TeaCue, null>, hud: Pick<TeaHudState, 'side' | 'n' | 'total'> & Partial<Pick<TeaHudState, 'stance' | 'liftFoot'>>,
): { text: string; detail?: string } {
  const side = hud.side ?? 'left';
  const oneLeg = hud.stance !== undefined && hud.stance !== 'twoFeet';
  /** The Ridge: the foot stays up through the turn and the basket. */
  const ridge = hud.stance === 'oneLeg';
  const other = hud.liftFoot ?? (side === 'left' ? 'right' : 'left');
  if (ridge) {
    switch (cue) {
      case 'lift': return { text: `Lift your ${other} foot`, detail: `Stand on your ${side} leg, and keep the foot up until the leaves are in the basket.` };
      case 'turn': return { text: `Foot up, over your ${side} shoulder`, detail: 'Still on one leg, turn your head and shoulders, and drop the leaves in.' };
      case 'front': return { text: 'Foot down, face the front', detail: 'The leaves are in. Both feet down and together, arms by your sides.' };
      case 'fell': return { text: 'The leaves fell short', detail: 'Keep the foot up until the leaves are in the basket.' };
      case 'touchDown': return { text: 'Foot down too soon', detail: `Keep your ${other} foot up until the leaves are in the basket.` };
      case 'noTurn': return { text: 'Foot down, face the front', detail: 'Next time, look over your shoulder to drop them in.' };
      default: break;
    }
  }
  switch (cue) {
    case 'stand': return oneLeg
      ? { text: 'Both feet down, face the front', detail: 'Feet together, arms relaxed by your sides.' }
      : { text: 'Feet together, face the front', detail: 'Stand tall, arms relaxed by your sides.' };
    case 'lift': return { text: `Lift your ${other} foot`, detail: `Stand on your ${side} leg, nearest the leaves. Then reach.` };
    case 'liftHint': return { text: `${other === 'left' ? 'Left' : 'Right'} foot off the ground`, detail: `Bend your ${other} knee and lift that foot about a hand's height off the slope.` };
    case 'reach': return oneLeg
      ? { text: `Pluck ${side}`, detail: `On your ${side} leg, reach your ${side} hand out to the glowing leaves.` }
      : { text: `Pluck ${side}`, detail: `Reach out with your ${side} hand to the glowing leaves.` };
    case 'further': return oneLeg
      ? { text: 'A little further', detail: `Reach your ${side} hand out to the leaves. Keep your ${other} foot up.` }
      : { text: 'A little further', detail: `Reach your ${side} hand out to the glowing leaves. Keep your feet still.` };
    case 'turn': return oneLeg
      ? { text: `Foot down, over your ${side} shoulder`, detail: 'Both feet on the slope, then turn your head and shoulders, and drop the leaves in.' }
      : { text: `Over your ${side} shoulder`, detail: 'Turn your head and shoulders, and drop the leaves in the basket.' };
    case 'front': return oneLeg
      ? { text: 'Face the front', detail: 'Both feet down and together, arms by your sides.' }
      : { text: 'Face the front', detail: 'Feet together, arms by your sides.' };
    case 'basket': return { text: 'Into the basket!', detail: 'Two leaves and a bud.' };
    case 'fell': return oneLeg
      ? { text: 'The leaves fell short', detail: 'Stay steady on one leg until the leaves are in your hand.' }
      : { text: 'The leaves fell short', detail: 'Keep your feet together and still, and the next will land.' };
    case 'feet': return oneLeg
      ? { text: 'Standing foot still', detail: `Keep your ${side} foot planted on the slope.` }
      : { text: 'Feet still', detail: 'Keep both feet together on the slope.' };
    case 'touchDown': return { text: 'Foot down too soon', detail: `Keep your ${other} foot up until the leaves are in your hand.` };
    case 'twoFeet': return { text: 'Pluck on both feet', detail: `This time, reach with both feet down. Next time, lift your ${other} foot first.` };
    case 'outOfReach': return { text: 'Out of reach', detail: 'On to the next bush.' };
    case 'noTurn': return { text: 'Face the front', detail: 'Next time, turn to look over your shoulder to drop them in.' };
    case 'rest': return { text: 'Halfway', detail: 'Arms down, breathe. The basket is filling.' };
    case 'nextSoon': return { text: oneLeg ? 'Both feet together' : 'Feet together', detail: hud.n < hud.total ? 'The next leaves are coming.' : 'The last leaves are coming.' };
  }
}

const PRAISE: ReadonlySet<TeaCue> = new Set<TeaCue>(['basket']);
const ALERT: ReadonlySet<TeaCue> = new Set<TeaCue>(['feet', 'fell', 'touchDown']);

export const MSG_TOO_FAR = 'Come a little closer.';
export const MSG_ROOM = 'Step back to the middle, where the camera can see you.';

/** The one message for the screen, in priority order. */
export function teaMessage(hud: TeaHudState, poseLost: boolean): GameMessage | null {
  if (hud.beat !== null) return null;
  const cue = hud.msg;
  const t = cue ? teaCueText(cue, hud) : null;
  return pickMessage([
    poseLost && { ...trackingLostMessage(), text: 'Step back into view of the camera' },
    hud.held && hud.heldReason === 'tooFar' && { tier: TIER_TRACKING, key: 'too-far', text: MSG_TOO_FAR, tone: 'alert' },
    hud.held && hud.heldReason === 'room' && { tier: TIER_TRACKING, key: 'room', text: MSG_ROOM, tone: 'alert' },
    cue !== null && t !== null && !PRAISE.has(cue) && {
      tier: TIER_ACTION,
      key: `cue-${cue}-${hud.msgId}`,
      text: t.text,
      detail: t.detail,
      tone: ALERT.has(cue) ? 'alert' : 'action',
      payload: { cue, side: hud.side, liftFoot: hud.liftFoot, stance: hud.stance },
    },
    cue !== null && t !== null && PRAISE.has(cue) && {
      tier: TIER_NUDGE, key: `cue-${cue}-${hud.msgId}`, text: t.text, detail: t.detail, tone: 'nudge', payload: { cue, side: hud.side, liftFoot: hud.liftFoot, stance: hud.stance },
    },
  ]);
}
