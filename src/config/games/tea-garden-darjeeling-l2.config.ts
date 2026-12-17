import type { GameConfig } from './types';

const PLACEHOLDER = '/games/tea-garden-darjeeling/placeholder-black.svg';

const HOOK =
  'You have climbed with the tea pluckers to a steep terrace high above the valley. The best leaves, two leaves and a bud, must be picked before the mist rolls in. Here the ground falls away on one side, so you pluck standing on one leg.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, with your whole body, feet included, in view and room to reach out on both sides.',
  'Stand a sturdy chair just behind you to one side, its back within reach, so it never blocks your reach.',
  'Stand tall with both feet together and your arms relaxed by your sides. The camera measures your arm and leg length, so the leaves are set fairly for you.',
  'Leaves glow on a bush to your left or right. First lift the foot farther from them, knee bent a little, so you stand on the leg nearest the leaves.',
  'On one leg, reach out with the near hand and pluck the leaves. Keep the lifted foot up until the leaves are in your hand.',
  'Put the foot down, turn your head and shoulders to look over the same shoulder, and drop the leaves into the basket on your back. Then face the front, both feet down.',
  'Ten plucks, five on each side. A lifted foot that touches down early sends pebbles rolling down the slope.',
];

export const teaGardenDarjeelingL2Config: GameConfig = {
  id: 'tea-garden-darjeeling-l2',
  name: 'Tea Garden of Darjeeling · Level 2',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 130,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} Lift one foot for each pluck, and put it down to drop the leaves in the basket.`,
      ctaLabel: 'Climb to the Steep Terrace',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'A steep tea terrace high above a Darjeeling valley, the slope falling away into the morning mist.',
      doTiles: ['LIFT THE FAR FOOT', 'PLUCK ON ONE LEG'],
      movementSentence:
        'Lift the foot farther from the glowing leaves and stand on the other leg. Reach out with the near hand and pluck, then put the foot down, look over that shoulder and drop them in the basket. The camera reads every pluck; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'The ground falls away on one side: one foot lifted for each pluck, both feet down for the basket.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: 'ONE LEG TO PLUCK' },
        { label: '10 PLUCKS' },
      ],
    },
  },
  sortOrder: 252,
  description:
    'On a steep Darjeeling tea terrace, lift the foot farther from the glowing leaves and pluck them standing on the other leg, then put the foot down and drop the leaves over the same shoulder into the basket. Ten plucks, five each side.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, one foot lifted for each pluck',
      'Whole body and feet in frame, room to reach either side',
      'A sturdy chair back within reach, just behind you',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Tea Garden of Darjeeling · Level 2 — Steep Terrace',
    subtitle: 'Lift the far foot, pluck on one leg, then drop the leaves over your shoulder.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Keep a sturdy chair back within reach, just behind you to one side. Lift the foot only as high as is comfortable, and put it down whenever you need to. Reach only as far as is comfortable; the leaves are set from your own arm length. If you have a recent leg injury, or have been advised to avoid twisting your back or standing on one leg, skip this level. Stop if you feel dizzy or unsteady.',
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
