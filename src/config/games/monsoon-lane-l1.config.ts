import type { GameConfig } from './types';

const PLACEHOLDER = '/games/monsoon-lane/placeholder-black.svg';

const HOOK =
  'It is the first big rain of the Mumbai monsoon. You are walking home with a box of hot jalebis for your family, and the lane is filling with water. March on the spot, lift each knee above the water, and get home without a splash.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, with your whole body, feet included, in view.',
  'Put a counter or sturdy chair back in front of you within reach, a little to one side, so it never hides your legs from the camera.',
  'Stand facing the camera with your feet hip-width apart. The camera measures your leg length, so the water line is set fairly for your height.',
  'A water line appears across your legs on the screen, showing how high to lift your knees: about a quarter of the way from your kneecap to your hip. Nothing real is on the floor.',
  'When the drum starts, march on the spot at your own comfortable pace, lifting each knee above the water line in turn. Stay on the spot: the lane moves toward you with every clean step.',
  'March for 2 minutes. A clean step keeps the jalebi box dry; a knee that stays below the water line, a stumble, or feet that wander off the spot is a splash.',
];

export const monsoonLaneL1Config: GameConfig = {
  id: 'monsoon-lane-l1',
  name: 'Monsoon Lane · Level 1',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 120,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} The water exists only on the screen; keep a sturdy support within reach.`,
      ctaLabel: 'Head Home Through the Rain',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'A Mumbai chawl lane in the first big rain of the monsoon, at dusk.',
      doTiles: ['KNEES ABOVE THE WATER', 'STAY ON THE SPOT'],
      movementSentence:
        'March on the spot at your own pace, lifting each knee above the water line drawn across your legs. The camera reads every step; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Small puddles as the rain begins: shallow water, each knee a quarter of the way from kneecap to hip.',
      tags: [
        { label: '2 MINUTES' },
        { label: 'MARCH ON THE SPOT' },
        { label: 'SHALLOW WATER' },
      ],
    },
  },
  sortOrder: 231,
  description:
    'March on the spot for 2 minutes, lifting each knee above an on-screen water line a quarter of the way from kneecap to hip.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, whole body and feet in frame',
      'About 3 metres from the phone',
      'A sturdy chair back or counter within reach',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Monsoon Lane · Level 1 — First Showers',
    subtitle: 'March on the spot, each knee above the water line. Home without a splash.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'The water exists only on the screen, and you march on the spot, so there is nothing to trip over. Keep the support in front of you throughout. The lane reaches home when the 2 minutes are up however fast you march, so rushing earns nothing. Slow down or rest a hand on the support at any time. Stop if you feel unsteady.',
  },

  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand facing the camera with your whole body visible, feet hip-width apart.',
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
