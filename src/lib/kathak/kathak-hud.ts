/**
 * kathak-hud.ts — the HUD state every Kathak engine reports, the HUD's
 * properties built from it, and the candidate messages for the one message
 * slot. Pure.
 */
import {
  TIER_NUDGE, TIER_TRACKING, trackingLostMessage, type GameMessage, type MessageCandidate,
} from '@/lib/game/game-message';
import type { ActivityHudChip } from '@/components/games/shared/activity-hud';
import type { TurnDir } from './kathak-geometry';

export type KathakStage =
  | 'calibrating' | 'intro' | 'ready' | 'call' | 'turning' | 'change' | 'hold' | 'return' | 'rest' | 'dizzy' | 'ending';

export type KathakBeatId = 'lesson-begins' | 'from-the-wings' | 'first-stillness' | 'halfway' | 'lesson-ends';

/** The caption card: shown only during story beats, calls and the dizziness pause. */
export interface KathakCaption {
  eyebrow?: string;
  line: string;
  small?: string;
  /** An arrow for a call. */
  arrow?: TurnDir;
}

/** Why the player is not yet ready for the next call. */
export type ReadyProblem = 'face' | 'circle' | 'closer' | null;

export interface KathakRestMessage {
  text: string;
  detail: string;
  /** 0..1, in steps of a hundredth. */
  progress: number;
}

export interface KathakHudState {
  stage: KathakStage;
  beat: KathakBeatId | null;
  /** The current turn slot, 1-based. */
  turn: number;
  turnsTotal: number;
  /** Turn slots completed (one phase dot each). */
  turnsDone: number;
  direction: TurnDir;
  lampsLit: number;
  stumbles: number;
  caption: KathakCaption | null;
  readyProblem: ReadyProblem;
  /** No usable body while the round needs one. */
  trackingLost: boolean;
  rest: KathakRestMessage | null;
  /** Changes for a small reaction (a nod, a murmur). */
  reactionKey: number;
  /** Changes for applause. */
  applauseKey: number;
  /** Changes to start the flower shower. */
  showerKey: number;
  tablaPlaying: boolean;
  dizzy: boolean;
}

export function initialKathakHud(turnsTotal: number): KathakHudState {
  return {
    stage: 'calibrating',
    beat: null,
    turn: 1,
    turnsTotal,
    turnsDone: 0,
    direction: 'left',
    lampsLit: 0,
    stumbles: 0,
    caption: null,
    readyProblem: null,
    trackingLost: false,
    rest: null,
    reactionKey: 0,
    applauseKey: 0,
    showerKey: 0,
    tablaPlaying: false,
    dizzy: false,
  };
}

/** Deep equality for two HUD states (so an update is sent only when a value changes). */
export function kathakHudEqual(a: KathakHudState, b: KathakHudState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export const READY_TEXT: Record<Exclude<ReadyProblem, null>, string> = {
  face: 'Face the camera.',
  circle: 'Step back to the middle of your circle.',
  closer: 'Come a little closer.',
};

export function phaseLabel(hud: KathakHudState): string {
  if (hud.stage === 'rest') return 'Rest';
  return hud.direction === 'left' ? 'Turn to your left' : 'Turn to your right';
}

/** The HUD's properties: no clock number, no score; the turn as the phase, lamps as the tally. */
export function kathakHudProps(hud: KathakHudState): {
  phase: { label: string; count: number; lit: number };
  tally: { value: number; total: number; label: string };
  chips: ActivityHudChip[];
} {
  return {
    phase: { label: phaseLabel(hud), count: hud.turnsTotal, lit: hud.turnsDone },
    tally: { value: hud.lampsLit, total: hud.turnsTotal, label: 'lamps' },
    chips: [{ id: 'stumble', count: hud.stumbles, label: 'Stumble', tone: 'watch' }],
  };
}

/** The candidate messages, highest priority first. Empty while a caption card is up. */
export function kathakMessageCandidates(hud: KathakHudState): MessageCandidate[] {
  if (hud.caption || hud.stage === 'calibrating' || hud.stage === 'dizzy') return [];
  const ready: GameMessage | null = hud.stage === 'ready' && hud.readyProblem
    ? { tier: TIER_TRACKING, key: `ready-${hud.readyProblem}`, text: READY_TEXT[hud.readyProblem], tone: 'alert' }
    : null;
  const rest: GameMessage | null = hud.stage === 'rest' && hud.rest
    ? { tier: TIER_NUDGE, key: `rest-${hud.turn}`, text: hud.rest.text, detail: hud.rest.detail, progress: hud.rest.progress, tone: 'nudge' }
    : null;
  return [hud.trackingLost && trackingLostMessage(), ready, rest];
}
