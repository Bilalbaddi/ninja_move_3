import type { GameConfig } from './types';

const PLACEHOLDER = '/games/tea-garden-darjeeling/placeholder-black.svg';

const HOOK =
  'You have climbed with the tea pluckers to the very top of the garden, the ridge, where the finest leaves grow. The path here is a ledge wide enough for only one foot, the valleys full of cloud on both sides. Every leaf is picked on one leg, from the bush all the way to the basket.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, with your whole body, feet included, in view and room to reach out on both sides.',
  'Stand a sturdy chair just behind you to one side, its back within reach, so it never blocks your reach.',
  'Stand tall with both feet together and your arms relaxed by your sides. The camera measures your arm and leg length, so the leaves are set fairly for you.',
  'Leaves glow on a bush to your left or right. First lift the foot farther from them, knee bent a little, so you stand on the leg nearest the leaves.',
  'Keep that foot up. Reach out with the near hand and pluck the leaves, then turn your head and shoulders to look over the same shoulder and drop them into the basket on your back.',
  'Only once the leaves are in the basket, put your foot down and face the front, both feet together.',
  'Ten plucks, five on each side. A lifted foot that touches down before the leaves are in the basket sends pebbles rolling off the ledge.',
];

export const teaGardenDarjeelingL3Config: GameConfig = {
  id: 'tea-garden-darjeeling-l3',
  name: 'Tea Garden of Darjeeling · Level 3',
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
      hook: `${HOOK} Lift one foot for each pluck, and keep it up until the leaves are in the basket.`,
      ctaLabel: 'Climb to the Ridge',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 3 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The top of a Darjeeling tea garden: a narrow ridge above a sea of cloud, a chorten and prayer flags on the knoll, the snows behind.',
      doTiles: ['LIFT THE FAR FOOT', 'KEEP IT UP TO THE BASKET'],
      movementSentence:
        'Lift the foot farther from the glowing leaves and stand on the other leg. Keep it up while you reach out and pluck, look over that shoulder and drop the leaves in the basket; then put it down and face the front. The camera reads every pluck; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'A ledge wide enough for one foot: the foot stays lifted through the pluck, the turn and the basket.',
      tags: [
        { label: 'ABOUT 3 MINUTES' },
        { label: 'ONE LEG TO THE BASKET' },
        { label: '10 PLUCKS' },
      ],
    },
  },
  sortOrder: 253,
  description:
    'On the narrow ridge at the top of a Darjeeling tea garden, lift the foot farther from the glowing leaves and keep it up while you pluck them, turn to look over the same shoulder and drop them into the basket; then put it down and face the front. Ten plucks, five each side.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, one foot lifted from the pluck to the basket',
      'Whole body and feet in frame, room to reach either side',
      'A sturdy chair back within reach, just behind you',
    ],
    durationLabel: 'About 3 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Tea Garden of Darjeeling · Level 3 — The Ridge',
    subtitle: 'Lift the far foot, and keep it up: pluck, turn and drop the leaves in on one leg.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Keep a sturdy chair back within reach, just behind you to one side, and use it whenever you need to. Lift the foot only as high as is comfortable, and put it down whenever you feel unsteady: that is counted, never a fall. Reach and turn only as far as is comfortable; the leaves are set from your own arm length. This level opens only after a clean Steep Terrace. If you have a recent leg injury, or have been advised to avoid twisting your back or standing on one leg, skip this level. Stop if you feel dizzy or unsteady.',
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
