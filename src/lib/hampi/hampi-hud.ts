/**
 * hampi-hud.ts — the HUD state every Boulders of Hampi engine reports, and
 * the one message it shows at a time. Pure.
 */
import {
  TIER_ACTION, TIER_NUDGE, TIER_TRACKING, pickMessage, trackingLostMessage, type GameMessage,
} from '@/lib/game/game-message';
import type { BoulderId, LegSide } from './hampi-geometry';
import type { CrossMode } from './hampi-landing';
import type { SettleLevel } from './hampi-settle';

/**
 *   intro    the story card
 *   place    the left boulder glows: stand on it on the left leg, hands on hips
 *   lit      the next boulder glows: step onto it, landing on that foot
 *   hold     three seconds on one leg, free foot off the rock, until it is gold
 *   breath   the rock is gold (or splashed): a moment before the next lights
 *   rest     the halfway breather, or a breather after slides in a row
 *   ending   the sun is up; after a clean level the temple bells ring
 */
export type HampiStage = 'intro' | 'place' | 'lit' | 'hold' | 'breath' | 'rest' | 'ending';
export type HampiHeldReason = 'none' | 'tracking' | 'tooFar' | 'room';
/** A story moment: a caption card. */
export type HampiBeat = 'river' | 'ending' | null;
/** A boulder as it looks right now. */
export type RockState = 'idle' | 'start' | 'lit' | 'hold' | 'gold' | 'dim' | 'splash';

export type HampiCue =
  | 'place' | 'otherLeg' | 'liftFree' | 'step' | 'onto' | 'hold' | 'gold' | 'unsettled'
  | 'footDown' | 'hop' | 'stumble' | 'handsOff' | 'missed' | 'hands'
  | 'rest' | 'restSlides' | 'nextSoon' | 'leapNext'
  | null;

/**
 * One character per filed crossing: `c` still (gold), `u` landed but not
 * still in time, `s` slid off, `m` never landed.
 */
export type HampiPipCode = 'c' | 'u' | 's' | 'm';

export interface HampiHudState {
  /** How the level crosses: a step, or a small leap with both feet in the air. */
  mode: CrossMode;
  stage: HampiStage;
  beat: HampiBeat;
  /** The crossing under way (or next): 1-based. */
  n: number;
  total: number;
  /** The glowing boulder and the foot to land on, while a crossing is open. */
  target: BoulderId | null;
  landLeg: LegSide | null;
  /** The boulder the player is standing on now. */
  on: BoulderId;
  /** Where the boulders are, raw x of each centre, and the floor line (raw y); null before the first one settles. */
  rockAX: number | null;
  rockBX: number | null;
  floorY: number | null;
  /** How each boulder looks. */
  rockA: RockState;
  rockB: RockState;
  /** Effects keys: each bump plays its moment once. */
  litKey: number;
  landKey: number;
  goldKey: number;
  slideKey: number;
  cheerKey: number;
  /** A leap level: bumps when both feet leave the rock. */
  takeoffKey: number;
  /** Filed crossings, in order (`HampiPipCode` each), and the leg each landed on (`l`/`r`). */
  pips: string;
  pipLegs: string;
  /** Still landings so far (the sun rises one step for each). */
  gold: number;
  slides: number;
  /** 0..1 (steps of 0.05) through the three-second hold. */
  holdFrac: number;
  /** This hold's landing is already still (gold). */
  steady: boolean;
  /** The body right now: calm, swaying, wobbling. */
  sway: SettleLevel;
  /** The free foot is off the rock right now. */
  freeUp: boolean;
  /** 0..1 (steps of 0.05) through a rest. */
  restFrac: number;
  restSecs: number;
  msg: HampiCue;
  /** The foot a message is about (to lift, to land on). */
  msgFoot: LegSide | null;
  /** Bumps each time a message is (re)issued. */
  msgId: number;
  held: boolean;
  heldReason: HampiHeldReason;
  /** The ending: every landing still and clean (the temple bells ring). */
  allClean: boolean;
}

export function initialHampiHud(total: number, mode: CrossMode = 'step'): HampiHudState {
  return {
    mode,
    stage: 'intro',
    beat: null,
    n: 0,
    total,
    target: null,
    landLeg: null,
    on: 'A',
    rockAX: null,
    rockBX: null,
    floorY: null,
    rockA: 'idle',
    rockB: 'idle',
    litKey: 0,
    landKey: 0,
    goldKey: 0,
    slideKey: 0,
    cheerKey: 0,
    takeoffKey: 0,
    pips: '',
    pipLegs: '',
    gold: 0,
    slides: 0,
    holdFrac: 0,
    steady: false,
    sway: 'calm',
    freeUp: false,
    restFrac: 0,
    restSecs: 0,
    msg: null,
    msgFoot: null,
    msgId: 0,
    held: false,
    heldReason: 'none',
    allClean: false,
  };
}

export function hampiHudEqual(a: HampiHudState, b: HampiHudState): boolean {
  for (const k of Object.keys(a) as (keyof HampiHudState)[]) if (a[k] !== b[k]) return false;
  return true;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The message's words. */
export function hampiCueText(
  cue: Exclude<HampiCue, null>,
  hud: Pick<HampiHudState, 'landLeg' | 'msgFoot' | 'n' | 'total' | 'restSecs'> & { mode?: CrossMode },
): { text: string; detail?: string } {
  const land = hud.landLeg ?? 'right';
  const free = land === 'left' ? 'right' : 'left';
  const foot = hud.msgFoot ?? free;
  const leap = hud.mode === 'leap';
  switch (cue) {
    case 'place': return { text: 'Onto the glowing boulder', detail: 'Stand on your left leg on the glowing rock, hands on your hips.' };
    case 'otherLeg': return { text: 'Other leg', detail: 'Stand on your left leg, and lift your right foot.' };
    case 'liftFree': return { text: `Lift your ${foot} foot`, detail: `Stand on your ${foot === 'left' ? 'right' : 'left'} leg alone, hands on your hips.` };
    case 'step': return leap
      ? { text: `Leap ${land}`, detail: `A small leap onto the glowing rock, both feet off the ground. Land on your ${land} foot only.` }
      : { text: `Step ${land}`, detail: `Onto the glowing rock. Land on your ${land} foot only, then lift your ${free} foot.` };
    case 'leapNext': return { text: 'Make it a little leap', detail: 'Push off so both feet leave the rock for a moment, then land on one foot.' };
    case 'onto': return { text: 'Onto the boulder', detail: `Bring your ${foot} foot right onto the glowing rock.` };
    case 'hold': return { text: 'Hold still', detail: `On your ${land} leg. ${cap(free)} foot off the rock, hands on hips.` };
    case 'gold': return { text: 'Still as stone', detail: 'The boulder turns gold.' };
    case 'unsettled': return { text: 'Not quite still', detail: 'Breathe out, soften the knee, and let the body go quiet.' };
    case 'footDown': return { text: 'Foot touched down', detail: 'Keep the free foot off the rock until it turns gold.' };
    case 'hop': return { text: 'One step, then still', detail: 'Land once, and keep the standing foot planted.' };
    case 'stumble': return { text: 'Stay on the rock', detail: 'Keep the standing foot where it landed.' };
    case 'handsOff': return { text: 'Hands on your hips', detail: 'Keep both hands on your hips through the hold.' };
    case 'hands': return { text: 'Hands on your hips', detail: 'Both hands back on your hips.' };
    case 'missed': return { text: 'On to the next rock', detail: leap ? 'Take your time. Leap across when you are ready.' : 'Take your time. Step across when you are ready.' };
    case 'rest': return { text: 'Halfway across', detail: 'Both feet down, hands loose. Breathe.' };
    case 'restSlides': return { text: 'Take a breath', detail: leap ? 'Both feet down. Then one calm leap at a time.' : 'Both feet down. Then one calm step at a time.' };
    case 'nextSoon': return { text: 'Back on one leg', detail: hud.n < hud.total ? 'The next rock is about to glow.' : 'The last rock is about to glow.' };
  }
}

const PRAISE: ReadonlySet<HampiCue> = new Set<HampiCue>(['gold']);
const ALERT: ReadonlySet<HampiCue> = new Set<HampiCue>(['footDown', 'hop', 'stumble', 'handsOff']);

export const MSG_TOO_FAR = 'Come a little closer.';
export const MSG_ROOM = 'Step back to the middle, where both rocks fit the picture.';

/** The one message for the screen, in priority order. */
export function hampiMessage(hud: HampiHudState, poseLost: boolean): GameMessage | null {
  if (hud.beat !== null) return null;
  const cue = hud.msg;
  const t = cue ? hampiCueText(cue, hud) : null;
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
      payload: { cue, landLeg: hud.landLeg, foot: hud.msgFoot },
    },
    cue !== null && t !== null && PRAISE.has(cue) && {
      tier: TIER_NUDGE, key: `cue-${cue}-${hud.msgId}`, text: t.text, detail: t.detail, tone: 'nudge', payload: { cue, landLeg: hud.landLeg, foot: hud.msgFoot },
    },
  ]);
}
