/**
 * curl-weight-screen.ts — the equipment check before an Arm Curl level that
 * is done with a weight. Pure.
 *
 * Build Spec A7 (Charter p.4): "Every level names its equipment by exact
 * specification. If an item is missing, the level is skipped, never
 * improvised." The curl weight: 2.3 kg (women) or 3.6 kg (men), within
 * ±0.1 kg: a dumbbell, or a water can with a handle filled and checked on a
 * kitchen scale (1 L of water ≈ 1 kg). Level 3 (Code X p.130): 1.5 × the
 * standard load, 3.4 kg (women) or 5.4 kg (men). The chair: firm, armless,
 * back legs against a wall. Code X p.130, "Stop or skip if": elbow or
 * shoulder pain. The phone that moves between arms is this game's own need
 * [added]. The wording is written for this screen [added].
 */

/** The levels shown this screen first: those done with a curl weight. */
export const CURL_WEIGHT_SCREEN_LEVELS: readonly string[] = Object.freeze(['arm-curl-l2', 'arm-curl-l3']);

export function needsCurlWeightScreen(gameId: string): boolean {
  return CURL_WEIGHT_SCREEN_LEVELS.includes(gameId);
}

/** A level the player may go to instead, when the weight is missing. */
export interface CurlWeightFallback {
  label: string;
  href: string;
}

export interface CurlWeightScreenCopy {
  /** The level's name, over the card once the player says the weight is missing. */
  levelName: string;
  eyebrow: string;
  title: string;
  lead: string;
  weights: readonly { who: string; kg: string }[];
  weightNote: string;
  checks: readonly string[];
  ready: string;
  notToday: string;
  declinedTitle: string;
  declinedLine: string;
  /** The levels offered instead, first the main one. */
  fallbacks: readonly CurlWeightFallback[];
  back: string;
  /** The vessel drawn on the screen: the full jug (Level 2) or the big festival kettle (Level 3). */
  vessel: 'jug' | 'kettle';
}

const CHECKS = Object.freeze([
  'A firm, armless chair with its back legs against a wall.',
  'Your phone on a stand you can move to your other side between the arms.',
  'No pain in your elbows or shoulders today.',
]);

const LEVEL_1: CurlWeightFallback = Object.freeze({ label: 'Go to Level 1', href: '/app/games/arm-curl-l1' });
const LEVEL_2: CurlWeightFallback = Object.freeze({ label: 'Go to Level 2 · the standard weight', href: '/app/games/arm-curl-l2' });

const COPY_L2: CurlWeightScreenCopy = Object.freeze({
  levelName: 'The Morning Train',
  eyebrow: 'Before the morning train',
  title: 'Bring the full jug: your curl weight',
  lead: 'This level is counted with the standard weight of the 30-Second Arm Curl. Is yours ready?',
  weights: Object.freeze([
    Object.freeze({ who: 'Women', kg: '2.3 kg' }),
    Object.freeze({ who: 'Men', kg: '3.6 kg' }),
  ]),
  weightNote: 'A dumbbell, or a water can with a handle, filled and checked on a kitchen scale (1 litre of water weighs about 1 kg). Within 0.1 kg.',
  checks: CHECKS,
  ready: 'I have my weight',
  notToday: 'I do not have it',
  declinedTitle: 'Then skip this level today',
  declinedLine: 'The curls are counted only with the exact weight, never a guess. Learning the Pour, Level 1, needs no weight and is a good place to practise.',
  fallbacks: Object.freeze([LEVEL_1]),
  back: 'Back to the activities',
  vessel: 'jug',
});

const COPY_L3: CurlWeightScreenCopy = Object.freeze({
  levelName: 'The Onam Rush',
  eyebrow: 'Before the Onam rush',
  title: 'Bring the big festival kettle: the heavier weight',
  lead: 'This level is counted with half as much again as the standard curl weight. Is yours ready?',
  weights: Object.freeze([
    Object.freeze({ who: 'Women', kg: '3.4 kg' }),
    Object.freeze({ who: 'Men', kg: '5.4 kg' }),
  ]),
  weightNote: '1.5 times the standard weight. A dumbbell, or a water can with a handle, filled and checked on a kitchen scale (1 litre of water weighs about 1 kg). Within 0.1 kg.',
  checks: CHECKS,
  ready: 'I have the heavier weight',
  notToday: 'I do not have it',
  declinedTitle: 'Then skip this level today',
  declinedLine: 'The curls are counted only with the exact weight, never a guess. The Morning Train, Level 2, is counted with the standard weight; Learning the Pour, Level 1, needs none.',
  fallbacks: Object.freeze([LEVEL_2, LEVEL_1]),
  back: 'Back to the activities',
  vessel: 'kettle',
});

/** The screen's words for a level (Level 2's for any other id). */
export function curlWeightScreenCopy(gameId: string): CurlWeightScreenCopy {
  return gameId === 'arm-curl-l3' ? COPY_L3 : COPY_L2;
}

/** Level 2's words (kept under the old name). */
export const CURL_WEIGHT_SCREEN_COPY = COPY_L2;
