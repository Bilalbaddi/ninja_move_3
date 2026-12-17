import type { GameConfig } from './types';

const PLACEHOLDER = '/games/shikara-dal-lake/placeholder-black.svg';

const HOOK =
  'It is first light on Dal Lake in Srinagar. You are the boatman, taking a shikara full of flowers to the floating market before it closes at sunrise. Steer past lotus beds and other boats, and gather the flower baskets on the way, with your paddle.';

const QUICK_STEPS = [
  'Place your phone upright about 2 to 3 metres in front of you. Set a sturdy chair without wheels or armrests against a wall, facing the camera.',
  'Sit on the chair with both feet flat on the floor. Your whole body, feet included, must be in view.',
  'Hold both hands together in front of your chest, as if gripping a paddle. The camera measures you, so every stroke is set fairly for your size.',
  'The boat moves on the lake, and an arrow shows which side to paddle on: left or right.',
  'Sweep both hands down past your hip on that side, then bring them back to your chest. That is one stroke, and it steers the boat. Keep your body tall and steady.',
  'Three stretches of water of about 20 seconds each, with a 20-second rest between them. A stroke that is missed makes the boat rock.',
];

export const shikaraDalLakeL1Config: GameConfig = {
  id: 'shikara-dal-lake-l1',
  name: 'Shikara on Dal Lake · Level 1',
  category: 'balance',
  difficulty: 1,
  durationSeconds: 130,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} You stay seated on a sturdy chair the whole time.`,
      ctaLabel: 'Push Off From the Ghat',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The quiet canals of Dal Lake at first light, houseboats along the bank.',
      doTiles: ['SWEEP TO THE ARROW', 'SIT TALL'],
      movementSentence:
        'Hold the paddle at your chest. When the arrow shows a side, sweep both hands down past your hip on that side and back. The camera reads every stroke; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Calm backwaters at first light: sitting on a chair, both feet flat on the floor.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: 'SEATED' },
        { label: '3 STRETCHES' },
      ],
    },
  },
  sortOrder: 241,
  description:
    'Seated on a chair, feet flat, steer a shikara by sweeping both hands down past the hip on the side the arrow shows, keeping the trunk steady. Three stretches of water with rests between.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Seated on a sturdy chair, no wheels or armrests, against a wall',
      'Whole body and feet in frame',
      'Room either side for the paddle',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'seated',
  },

  detailedInstructions: {
    title: 'Shikara on Dal Lake · Level 1 — Quiet Canals',
    subtitle: 'Paddle where the arrow shows, and keep the boat steady.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a sturdy chair without wheels or armrests, set against a wall so it cannot slide. Keep both feet flat on the floor and sweep at your own pace. Stop if you feel dizzy or unsteady.',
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
    instruction: 'Sit facing the camera with your whole body visible, hands together at your chest.',
    requireDistanceBand: true,
    requireStandingStraight: false,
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
