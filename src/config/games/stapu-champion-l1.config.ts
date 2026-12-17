import type { GameConfig } from './types';

const PLACEHOLDER = '/games/stapu-champion/placeholder-black.svg';

const HOOK =
  'It is the summer holidays and the whole lane is playing stapu. The lane champion has challenged you: one foot stays planted, the other slides the stone into each chalk box. A small court to warm up.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, with your whole body in view.',
  "Keep a chair back within arm's reach, a little behind you, on the side of your tapping foot.",
  'Stand on both feet with your hands on your hips while the camera measures you.',
  'Stand on your right leg. Lift your left foot, tap the glowing box lightly with your toes, and bring the foot back.',
  'Put no weight on the tapping foot. You may rest it between taps.',
  'Five rounds of the two boxes, then swap legs.',
];

export const stapuChampionL1Config: GameConfig = {
  id: 'stapu-champion-l1',
  name: 'Stapu Champion · Level 1',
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
      hook: HOOK,
      ctaLabel: 'Start Lane Practice',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'A chalk stapu court in a quiet lane on a summer afternoon.',
      doTiles: ['TAP THE CHALK BOX', 'STAND ON ONE LEG'],
      movementSentence:
        'Stand on one leg with your hands on your hips and tap each glowing chalk box with your other foot. The camera reads the tap; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Five rounds of two chalk boxes on your right leg, then five on your left.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: '2 CHALK BOXES' },
        { label: 'RIGHT LEG, THEN LEFT' },
      ],
    },
  },
  sortOrder: 201,
  description:
    'Stand on one leg and tap two chalk boxes with your other foot. Five rounds on each leg.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, whole body in frame',
      'Hands on your hips',
      'A chair back within reach',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Stapu Champion · Level 1 — Lane Practice',
    subtitle: 'Stand on one leg and tap each chalk box with your other foot.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      "Keep a chair back within arm's reach, a little behind you. Stop if anything feels sore.",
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
    instruction: 'Stand so your whole body is visible, hands on your hips.',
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
