import type { GameConfig } from './types';

const PLACEHOLDER = '/games/shikara-dal-lake/placeholder-black.svg';

const HOOK =
  'The last stretch of the journey: the floating market of Dal Lake, in the blue light before sunrise. Lanterns glow on the vegetable boats, and the water is so crowded that you rise off your seat to see over them. Hold a sitting position in the air, keep paddling, and bring the flowers in before the market closes at sunrise.';

const QUICK_STEPS = [
  'Place your phone upright about 2 to 3 metres in front of you. No chair this time: clear a space with a wall or counter within reach to one side.',
  'Stand tall facing the camera for the camera check, feet hip-width apart. Your whole body, feet included, must be in view.',
  'Hold both hands together in front of your chest, as if gripping a paddle. The camera measures you, so every stroke and the sit are set fairly for your size.',
  'Before each stretch, sink into a sitting position in the air: hips back and down, knees bent, as if sitting on a low stool. Hold it through the stretch.',
  'An arrow shows which side to paddle on. Sweep both hands down past your hip on that side, then back to your chest. Keep your back tall and your hips low.',
  'Three stretches of water of about 20 seconds each, with a 20-second rest between them, standing. A missed stroke, standing up, or resting your hands on your thighs makes the boat rock.',
];

export const shikaraDalLakeL3Config: GameConfig = {
  id: 'shikara-dal-lake-l3',
  name: 'Shikara on Dal Lake · Level 3',
  category: 'balance',
  difficulty: 3,
  durationSeconds: 150,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} You may stand up at any time: it is counted, never punished.`,
      ctaLabel: 'Paddle Into the Floating Market',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2½ MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The floating market of Dal Lake before sunrise: lanterns on the vegetable boats, the Zabarwan hills dark behind.',
      doTiles: ['SIT LOW, NO CHAIR', 'SWEEP TO THE ARROW'],
      movementSentence:
        'The same strokes as Levels 1 and 2, with no chair at all: you hold a sitting position in the air, hips back and knees bent, through every stretch. The camera reads every stroke and how low your hips stay; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'The market is crowded, so you rise off your seat to see over the other boats: no chair, a sitting position held in the air.',
      tags: [
        { label: 'ABOUT 2½ MINUTES' },
        { label: 'NO CHAIR · HELD SIT' },
        { label: '3 STRETCHES' },
      ],
    },
  },
  sortOrder: 243,
  description:
    'With no chair, holding a sitting position in the air with the hips back and the knees bent, steer a shikara through the floating market by sweeping both hands down past the hip on the side the arrow shows, keeping the trunk steady and the hips low. Three stretches of water with rests between.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'No chair: a sitting position held in the air, hips back, knees bent',
      'A wall or counter within reach; stand up whenever you need to',
      'Whole body and feet in frame',
    ],
    durationLabel: 'About 2½ minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Shikara on Dal Lake · Level 3 — Floating Market',
    subtitle: 'Sit low in the air, paddle where the arrow shows, and keep the boat steady.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Clear the floor around you, with no chair behind you, and keep a wall or counter within reach. Sink only as low as is comfortable, and stand up whenever you need to: it is counted, never punished. Anyone with knee pain should play Levels 1 and 2 only. Stop if you feel dizzy or unsteady.',
  },

  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand tall facing the camera with your whole body visible, feet hip-width apart, hands together at your chest.',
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
