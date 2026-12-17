/**
 * deck-copy.ts — what each landing-deck card says.
 *
 * The deck card (ported from kriya-v3 `screens/deck.tsx`) answers two
 * questions and nothing else: DO THIS (one sentence) and TELLS YOU (two
 * chips). The sentences are cut down from each level's `description`; the
 * chips come from "What the doctor sees" in the Seven Camera-Ready Balance
 * Activities brief. Two chips, never three — the card's chip row does not wrap.
 */

export interface DeckCopy {
  /** What you will physically do. One sentence. */
  does: string;
  /** What the reading tells you. Two, never three. */
  benefits: readonly [string, string];
}

export const DECK_COPY: Readonly<Record<string, DeckCopy>> = Object.freeze({
  'stapu-champion-l1': {
    does: 'Stand on one leg and tap each chalk box with your other foot.',
    benefits: ['One-leg control', 'Left vs right'],
  },
  'stapu-champion-l2': {
    does: 'Tap chalk boxes that move farther out after every clean tap.',
    benefits: ['Farthest reach', 'Left vs right'],
  },
  'stapu-champion-l3': {
    does: 'Hop on one leg into each chalk box and hold the landing.',
    benefits: ['Landing control', 'Left vs right'],
  },
  'kathak-chakkar-l1': {
    does: 'Turn half way round, then stand still when the tabla stops.',
    benefits: ['Turn control', 'Settling time'],
  },
  'kathak-chakkar-l2': {
    does: 'Turn all the way round, then stand still when the tabla stops.',
    benefits: ['Turn control', 'Settling time'],
  },
  'kathak-chakkar-l3': {
    does: 'Turn all the way round one way, then straight back the other.',
    benefits: ['Left vs right turn', 'Settling time'],
  },
  'mango-season-l1': {
    does: 'Jump for a mango, land softly, then squat to the basket. Three mangoes.',
    benefits: ['Landing control', 'Squat control'],
  },
  'mango-season-l2': {
    does: 'Jump for a mango, land softly, then squat to the basket. Five mangoes.',
    benefits: ['Landing control', 'Squat control'],
  },
  'mango-season-l3': {
    does: 'Jump for a mango, land softly, then squat to the basket. Eight mangoes.',
    benefits: ['Landing control', 'Staying power'],
  },
  'monsoon-lane-l1': {
    does: 'March on the spot, lifting each knee above the water line.',
    benefits: ['Step height', 'Step rhythm'],
  },
  'monsoon-lane-l2': {
    does: 'March on the spot, lifting each knee halfway to your hip.',
    benefits: ['Step height', 'Step rhythm'],
  },
  'monsoon-lane-l3': {
    does: 'March on the spot, and hold one knee up while each wave passes.',
    benefits: ['Time on one leg', 'Step rhythm'],
  },
  'shikara-dal-lake-l1': {
    does: 'Sit on a chair and sweep both hands down on the side the arrow shows.',
    benefits: ['Trunk steadiness', 'Left vs right'],
  },
  'shikara-dal-lake-l2': {
    does: 'Sit with your feet lifted and sweep both hands to the arrow’s side.',
    benefits: ['Trunk steadiness', 'Seated balance'],
  },
  'shikara-dal-lake-l3': {
    does: 'Hold a sitting position with no chair and keep paddling to the arrow.',
    benefits: ['Trunk steadiness', 'Leg hold'],
  },
  'tea-garden-darjeeling-l1': {
    does: 'Reach out to pluck the leaves, then drop them over your shoulder.',
    benefits: ['Sideways reach', 'Sway on the turn'],
  },
  'tea-garden-darjeeling-l2': {
    does: 'Lift the far foot and pluck the leaves standing on one leg.',
    benefits: ['Time on one leg', 'Left vs right'],
  },
  'tea-garden-darjeeling-l3': {
    does: 'Keep the far foot up through the pluck, the turn and the basket.',
    benefits: ['One-leg sway', 'Left vs right'],
  },
  'boulders-hampi-l1': {
    does: 'Step sideways onto the next rock, land on one foot and hold still.',
    benefits: ['Settling time', 'Left vs right'],
  },
  'boulders-hampi-l2': {
    does: 'Leap sideways onto the next boulder, land on one foot and hold still.',
    benefits: ['Settling time', 'Landing control'],
  },
  'walk-speed-l1': {
    does: 'Walk the river path once at your everyday pace, past both lamp posts.',
    benefits: ['Camera check', 'Practice walk'],
  },
  'walk-speed-l2': {
    does: 'Carry the flame along the river path twice at your everyday pace; the faster walk counts.',
    benefits: ['Usual walking speed', 'Steady walking'],
  },
  'walk-speed-l3': {
    does: 'Walk the river path once at your everyday pace, then twice as fast as is safe to light the lamps before the bells ring.',
    benefits: ['Fast walking speed', 'Speed in reserve'],
  },
  'four-stage-balance-l1': {
    does: 'Stand with your feet side by side for ten drum beats, then with one foot half forward for ten more.',
    benefits: ['Standing balance', 'Steady stance'],
  },
  'four-stage-balance-l2': {
    does: 'Hold four stances for ten drum beats each: side by side, half forward, then up on the low rope, heel to toe and one leg.',
    benefits: ['Standing balance', 'One-leg balance'],
  },
  'four-stage-balance-l3': {
    does: 'On the high rope at the night show: heel to toe with your arms crossed for thirty drum beats, with each foot in front.',
    benefits: ['Standing balance', 'Left–right evenness'],
  },
  'arm-curl-l1': {
    does: 'Sit side-on and curl your arm from knee to shoulder for thirty seconds with no weight; every full lift pours a glass of chai.',
    benefits: ['Camera check', 'Practice curls'],
  },
  'arm-curl-l2': {
    does: 'The morning train is in: with your curl weight, curl from knee to shoulder for thirty seconds with each arm; every full lift pours a glass for a traveller.',
    benefits: ['Arm strength', 'Left–right evenness'],
  },
  'arm-curl-l3': {
    does: 'It is Onam: with the heavier weight, the big festival kettle, curl from knee to shoulder for thirty seconds with each arm; every full lift pours a glass for a traveller going home.',
    benefits: ['Arm strength', 'Left–right evenness'],
  },
  'push-up-test-l1': {
    does: 'At the old mud wall of a Kolhapur akhada: as many wall push-ups as you can, elbows to a right angle; every clean one beats the big dhol.',
    benefits: ['Upper-body endurance', 'Push-up depth'],
  },
  'push-up-test-l2': {
    does: 'On the mat in a Kolhapur akhada: kneeling dands without stopping, body straight from head to knees; every clean one beats the big dhol, and a sag or a rest ends the set.',
    benefits: ['Upper-body endurance', 'Push-up depth'],
  },
  'push-up-test-l3': {
    does: 'On the mat in a Kolhapur akhada as the sun comes up: full dands on your toes without stopping, body straight from head to heels; every clean one beats the big dhol, and a sag, the knees coming down or a rest ends the set.',
    benefits: ['Upper-body endurance', 'Push-up depth'],
  },
});
