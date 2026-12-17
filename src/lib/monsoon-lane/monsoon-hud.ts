/**
 * monsoon-hud.ts — the HUD state every Monsoon Lane engine reports, and the
 * one message it shows at a time. Pure.
 */
import {
  TIER_ACTION, TIER_NUDGE, TIER_TRACKING, pickMessage, trackingLostMessage, type GameMessage,
} from '@/lib/game/game-message';
import type { Side } from './monsoon-geometry';
import type { SplashType } from './monsoon-types';

/**
 *   intro    the story card
 *   move     walk to the dry step the next crossing starts from (no puddle)
 *   ready    stand still on the dry step: the feet are measured
 *   wait     Level 3 only: the puddle and its bar are there, and a scooter's
 *            wave is rolling down the lane. Lift the near foot and hold it up
 *            on one leg until the wave has passed
 *   cross    the puddle and its bar are there: step over
 *   settle   both feet over: stand still for two seconds
 *   verdict  a short beat to show how it went
 *   march    the march on the spot (monsoon-march-round.ts): two minutes, each
 *            knee over the water line (`ready` there is the stillness before
 *            it, when the knees are measured); at Level 3 the waves come
 *            during it
 *   ending   home
 */
export type MonsoonStage = 'intro' | 'move' | 'ready' | 'wait' | 'cross' | 'settle' | 'verdict' | 'march' | 'ending';
export type MonsoonHeldReason = 'none' | 'tracking' | 'tooFar' | 'room';
/** A story moment: a caption card and a change in the lane. */
export type MonsoonBeat = 'lane' | 'ending' | null;

export type MonsoonCue =
  | 'move' | 'still' | 'cross' | 'crossAgain' | 'trail' | 'allTheWay' | 'hold'
  | 'dry' | 'late' | 'wobbly' | 'clipLead' | 'clipTrail' | 'puddle' | 'stumble'
  | 'outOfPuddle' | 'again' | 'skip'
  /* Level 3: lift and wait, keep holding, the wave has passed, a foot down too soon, lift it again. */
  | 'lift' | 'waitHold' | 'stepNow' | 'footDown' | 'liftAgain'
  /* The march: keep marching, march on after a rest, a knee under the line, off the spot, a lurch; Level 3's wave has passed. */
  | 'march' | 'marchOn' | 'lowKnee' | 'offSpot' | 'marchStumble' | 'wavePassed'
  | null;

/** One character per filed crossing (Levels 1 and 2: per ten-second stretch of the march): `d` dry, `w` splashed, `n` not crossed. */
export type MonsoonPipCode = 'd' | 'w' | 'n';

export interface MonsoonHudState {
  stage: MonsoonStage;
  beat: MonsoonBeat;
  /** 1-based number of the crossing under way (Levels 1 and 2: the stretch of the march under way). */
  crossing: number;
  total: number;
  /** Which way the crossing under way goes, for the player. */
  dir: Side;
  /** The lead foot the crossing asks for (the foot nearer the puddle); Levels 1 and 2: the knee the last cue is about. */
  leadFoot: Side;
  /** Filed crossings, in order (`MonsoonPipCode` each). */
  pips: string;
  /** The jalebi box's dry meter, 0..100. */
  dry: number;
  splashes: number;
  /** The last splash's type, for the cue and the scene. */
  lastSplash: SplashType | null;
  cue: MonsoonCue;
  /** Bumps each time a cue is (re)issued. */
  cueId: number;
  held: boolean;
  heldReason: MonsoonHeldReason;
  /** Effects keys: each bump plays its moment once. */
  appearKey: number;
  clearKey: number;
  splashKey: number;
  landKey: number;
  /** A crossing finished dry and steady: a paper boat bobs past. */
  dryKey: number;
  /** Level 3: a scooter goes by and its wave rolls down the lane (the foot is up, the wait has begun). */
  waveKey: number;
  /** The ending: every crossing dry. */
  allDry: boolean;
}

export function initialMonsoonHud(total: number): MonsoonHudState {
  return {
    stage: 'intro',
    beat: null,
    crossing: 1,
    total,
    dir: 'left',
    leadFoot: 'left',
    pips: '',
    dry: 100,
    splashes: 0,
    lastSplash: null,
    cue: null,
    cueId: 0,
    held: false,
    heldReason: 'none',
    appearKey: 0,
    clearKey: 0,
    splashKey: 0,
    landKey: 0,
    dryKey: 0,
    waveKey: 0,
    allDry: false,
  };
}

export function monsoonHudEqual(a: MonsoonHudState, b: MonsoonHudState): boolean {
  for (const k of Object.keys(a) as (keyof MonsoonHudState)[]) if (a[k] !== b[k]) return false;
  return true;
}

const SIDE_WORD: Record<Side, string> = { left: 'left', right: 'right' };

/** The cue's words, which name the feet and sides of the crossing under way. */
export function monsoonCueText(cue: Exclude<MonsoonCue, null>, hud: Pick<MonsoonHudState, 'dir' | 'leadFoot'>): { text: string; detail?: string } {
  const lead = SIDE_WORD[hud.leadFoot];
  const trail = SIDE_WORD[hud.leadFoot === 'left' ? 'right' : 'left'];
  const from = SIDE_WORD[hud.dir === 'left' ? 'right' : 'left'];
  switch (cue) {
    case 'move': return { text: `Step to the dry step on your ${from}`, detail: 'No puddle there yet.' };
    case 'still': return { text: 'Stand still a moment', detail: 'Feet down, on the dry step.' };
    case 'cross': return { text: `Lift your ${lead} foot over the bar`, detail: `Step across, then bring your ${trail} foot over too.` };
    case 'crossAgain': return { text: 'Lift high, and step across', detail: `Your ${lead} foot first, over the bar.` };
    case 'trail': return { text: `Now your ${trail} foot`, detail: 'Lift it over the bar too.' };
    case 'allTheWay': return { text: 'All the way over', detail: 'Both feet past the puddle.' };
    case 'hold': return { text: 'Stand still', detail: 'Two seconds, both feet down.' };
    case 'dry': return { text: 'Dry!', detail: 'The jalebis are safe.' };
    case 'late': return { text: 'Across', detail: 'Next time, be still a little sooner.' };
    case 'wobbly': return { text: 'Across', detail: 'Freeze the moment both feet land.' };
    case 'clipLead': return { text: 'Splash!', detail: `Lift your ${lead} foot higher over the bar.` };
    case 'clipTrail': return { text: 'Splash!', detail: `Lift your ${trail} foot over the bar too.` };
    case 'puddle': return { text: 'Splash!', detail: 'Step right over the water.' };
    case 'stumble': return { text: 'Splash!', detail: 'Land, then keep your feet still.' };
    case 'outOfPuddle': return { text: 'Step out of the puddle', detail: `Back onto the dry step on your ${from}.` };
    case 'again': return { text: "Let's try that again", detail: 'The camera lost you for a moment.' };
    case 'skip': return { text: "Let's go on", detail: 'The next puddle is ready.' };
    case 'lift': return { text: `Lift your ${lead} knee, and wait`, detail: 'Hold it up until the wave has passed.' };
    case 'waitHold': return { text: 'Hold it up', detail: 'Steady on one leg. The wave is passing.' };
    case 'stepNow': return { text: 'The wave has passed', detail: `Now step over the bar, ${lead} foot first.` };
    case 'footDown': return { text: 'Splash!', detail: 'Keep your foot up until the wave has passed.' };
    case 'liftAgain': return { text: `Lift your ${lead} knee again`, detail: 'Hold it up until the wave has passed.' };
    case 'march': return { text: 'March on the spot', detail: 'Each knee up above the water line, at your own pace.' };
    case 'marchOn': return { text: 'March on when you are ready', detail: 'Rest a hand on your support if you need to.' };
    case 'lowKnee': return { text: 'Splash!', detail: `Lift your ${lead} knee above the water line.` };
    case 'offSpot': return { text: 'Splash!', detail: 'Come back to your spot, and march there.' };
    case 'marchStumble': return { text: 'Splash!', detail: 'Steady. Keep marching on the spot.' };
    case 'wavePassed': return { text: 'The wave has passed', detail: 'Foot down, and march on.' };
  }
}

/** Praise never hides a correction. */
const PRAISE: ReadonlySet<MonsoonCue> = new Set<MonsoonCue>(['dry', 'late', 'wobbly']);
const SPLASH: ReadonlySet<MonsoonCue> = new Set<MonsoonCue>(['clipLead', 'clipTrail', 'puddle', 'stumble', 'footDown', 'lowKnee', 'offSpot', 'marchStumble']);

export const MSG_TOO_FAR = 'Come a little closer.';
export const MSG_ROOM = 'Stay where the camera can see your feet.';

/** The one message for the screen, in priority order. */
export function monsoonMessage(hud: MonsoonHudState, poseLost: boolean): GameMessage | null {
  if (hud.beat !== null) return null;
  const cue = hud.cue;
  const cueText = cue ? monsoonCueText(cue, hud) : null;
  return pickMessage([
    poseLost && trackingLostMessage(),
    hud.held && hud.heldReason === 'tooFar' && { tier: TIER_TRACKING, key: 'too-far', text: MSG_TOO_FAR, tone: 'alert' },
    hud.held && hud.heldReason === 'room' && { tier: TIER_TRACKING, key: 'room', text: MSG_ROOM, tone: 'alert' },
    cue !== null && cueText !== null && !PRAISE.has(cue) && {
      tier: TIER_ACTION, key: `cue-${cue}-${hud.cueId}`, text: cueText.text, detail: cueText.detail, tone: SPLASH.has(cue) ? 'alert' : 'action',
    },
    cue !== null && cueText !== null && PRAISE.has(cue) && {
      tier: TIER_NUDGE, key: `cue-${cue}-${hud.cueId}`, text: cueText.text, detail: cueText.detail, tone: 'nudge',
    },
  ]);
}
