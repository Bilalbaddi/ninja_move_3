import type { GameConfig } from './types';

const PLACEHOLDER = '/games/tea-garden-darjeeling/placeholder-black.svg';

const HOOK =
  'You have joined the tea pluckers on a hillside in Darjeeling. The best leaves, two leaves and a bud, must be picked before the mist rolls in. Pluck from the bush beside you and drop the leaves over your shoulder into the basket on your back.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, with your whole body, feet included, in view and room to reach out on both sides.',
  'Stand a sturdy chair just behind you to one side, its back within reach, so it never blocks your reach.',
  'Stand tall with your feet together and your arms relaxed by your sides. The camera measures your arm length, so the leaves are set fairly for you.',
  'Leaves glow on a bush to your left or right, at waist height, a little beyond your arm’s length. Reach out with that hand and pluck them.',
  'Turn your head and shoulders to look over the same shoulder, and drop the leaves into the basket on your back. Then face the front again.',
  'Ten plucks, five on each side, with both feet together on the ground. Keep your feet still: a foot that slips sends pebbles rolling down the slope.',
];

export const teaGardenDarjeelingL1Config: GameConfig = {
  id: 'tea-garden-darjeeling-l1',
  name: 'Tea Garden of Darjeeling · Level 1',
  category: 'balance',
  difficulty: 1,
  durationSeconds: 110,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} Both feet stay on the ground, together, the whole time.`,
      ctaLabel: 'Walk Down to the Lower Slope',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The lower slope of a Darjeeling tea garden in the morning, the mist rising from the valley.',
      doTiles: ['REACH AND PLUCK', 'OVER THE SHOULDER'],
      movementSentence:
        'Feet together. Reach out with the hand nearest the glowing leaves, pluck them, then turn to look over that shoulder and drop them in the basket. The camera reads every pluck; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Gentle ground near the path: both feet on the ground, feet together, ten plucks.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: 'FEET TOGETHER' },
        { label: '10 PLUCKS' },
      ],
    },
  },
  sortOrder: 251,
  description:
    'Standing with feet together on a Darjeeling tea slope, reach sideways to pluck glowing leaves at waist height, then turn to look over the same shoulder and drop them into the basket. Ten plucks, five each side.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, feet together, both feet on the ground',
      'Whole body and feet in frame, room to reach either side',
      'A sturdy chair back within reach, just behind you',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Tea Garden of Darjeeling · Level 1 — Lower Slope',
    subtitle: 'Pluck the glowing leaves, and drop them over your shoulder.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Keep a sturdy chair back within reach, just behind you to one side. Reach only as far as is comfortable; the leaves are set from your own arm length. If you have been advised to avoid twisting your back, skip this activity. Stop if you feel dizzy or unsteady.',
  },

  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand facing the camera with your whole body visible, feet together, arms relaxed by your sides.',
    requireDistanceBand: true,
    requireStandingStraight: true,
    requireArmsRelaxed: true,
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
