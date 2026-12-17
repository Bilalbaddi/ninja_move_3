import type { GameConfig } from './types';

const PLACEHOLDER = '/games/boulders-hampi/placeholder-black.svg';

const HOOK =
  'You are exploring the ruins of Hampi at sunrise. The old temple across the river can be reached only by crossing a field of giant boulders. Go from boulder to boulder, landing on one foot and holding still. If you wobble, you slide off the rock.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, with your whole body, feet included, in view and about 2 metres of clear floor across. The floor must not be slippery: barefoot or in shoes, never in socks.',
  'Keep a sturdy chair back within reach, just behind you to one side, so it never stands in your way.',
  'Stand tall with your feet under your hips and your hands on your hips. The camera measures your leg length, so the gap between the boulders is set fairly for your height.',
  'Step onto the glowing boulder and stand on your left leg, hands on hips.',
  'The next boulder lights up to your right. Take a wide sideways step onto it, landing on your right foot only, then lift your left foot. One foot is always on the ground.',
  'Hold the landing still for 3 seconds, free foot off the floor. The boulder turns gold when you are steady. Then step back the other way: five landings on each leg.',
];

export const bouldersHampiL1Config: GameConfig = {
  id: 'boulders-hampi-l1',
  name: 'Boulders of Hampi · Level 1',
  category: 'balance',
  difficulty: 1,
  durationSeconds: 120,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} Flat rocks close together at the water’s edge: a wide step, one foot always on the ground.`,
      ctaLabel: 'Walk Down to the River Bank',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The bank of the Tungabhadra at Hampi at sunrise, the old temple across the water.',
      doTiles: ['STEP ONTO THE ROCK', 'LAND AND HOLD STILL'],
      movementSentence:
        'Hands on hips. Take a wide sideways step onto the glowing rock, landing on that foot only, lift the other foot, and hold still for three seconds. The camera reads every landing; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Flat rocks close together at the water’s edge: a wide sideways step onto one leg, five landings on each.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: 'ONE FOOT ALWAYS DOWN' },
        { label: '10 LANDINGS' },
      ],
    },
  },
  sortOrder: 261,
  description:
    'On the river bank at Hampi, step sideways from one flat rock to the next, landing on one foot only, and hold the landing still for three seconds with the free foot off the floor. Ten landings, five on each leg.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, hands on hips, a wide sideways step each time',
      'Whole body and feet in frame, about 2 metres of clear floor across',
      'A sturdy chair back within reach, just behind you',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Boulders of Hampi · Level 1 — The River Bank',
    subtitle: 'Step onto the glowing rock, land on one foot, and hold still.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Keep a sturdy chair back within reach, just behind you to one side; touching it is counted, never punished. The floor must not be slippery: barefoot or in shoes, never in socks. Step only as wide as is comfortable. If you have a recent leg injury, ask a clinician before you play. Stop if you feel dizzy or unsteady.',
  },

  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_WRIST', 'RIGHT_WRIST',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand so your whole body is visible, feet under your hips, hands on your hips.',
    requireDistanceBand: true,
    requireStandingStraight: true,
    requireArmsRelaxed: false,
  },

  scoring: {
    metric: 'tap_score',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 39, gender: 'all', excellent: 95, good: 80, fair: 60, poor: 40 },
      { ageMin: 40, ageMax: 49, gender: 'all', excellent: 90, good: 75, fair: 55, poor: 35 },
      { ageMin: 50, ageMax: 59, gender: 'all', excellent: 85, good: 70, fair: 50, poor: 30 },
      { ageMin: 60, ageMax: 69, gender: 'all', excellent: 80, good: 65, fair: 45, poor: 25 },
      { ageMin: 70, ageMax: 99, gender: 'all', excellent: 75, good: 60, fair: 40, poor: 20 },
    ],
  },
};
