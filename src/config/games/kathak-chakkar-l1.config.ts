import type { GameConfig } from './types';

const PLACEHOLDER = '/games/kathak-chakkar/placeholder-black.svg';

const HOOK =
  'I have joined a Kathak class in Lucknow. My teacher says anyone can spin; a dancer is known by the stillness after. Today, in the classroom, I learn the half turn. If you have active vertigo, perform this only when your clinician has cleared you.';

const TAGLINE =
  'I have joined a Kathak class in Lucknow. My teacher says anyone can spin; a dancer is known by the stillness after. Today, in the classroom, I learn the half turn.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you and clear a circle of floor about 1 metre wide.',
  'Keep a chair back within reach.',
  'Stand facing the camera with your arms relaxed while it measures you.',
  'When the tabla calls, turn on the spot in small steps, in the direction called, until your back faces the phone.',
  'When the tabla stops, bring your feet together, join your hands at your chest and hold still for 3 seconds.',
  'On the next call, turn on round to the front. Rest, then the next turn.',
];

export const kathakChakkarL1Config: GameConfig = {
  id: 'kathak-chakkar-l1',
  name: 'Kathak Chakkar · Level 1',
  category: 'balance',
  difficulty: 1,
  durationSeconds: 210,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: HOOK,
      ctaLabel: 'Begin the First Lesson',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 3½ MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'A Kathak classroom in Lucknow, morning light through a carved stone lattice.',
      doTiles: ['TURN ON THE SPOT', 'STAND STILL AFTER'],
      movementSentence:
        'Turn on the spot in small steps when the tabla calls, then bring your feet together and hold still. The camera reads the turn; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Six half turns, three starting each way, each ending in stillness.',
      tags: [
        { label: 'ABOUT 3½ MINUTES' },
        { label: 'HALF TURNS' },
        { label: 'LEFT AND RIGHT' },
      ],
    },
  },
  sortOrder: 211,
  description:
    'Turn on the spot, half way round, and stand perfectly still when the tabla stops. Three turns start to the left and three to the right.',

  basicInfo: {
    tagline: TAGLINE,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, whole body in frame',
      'A clear circle of floor about 1 metre wide',
      'A chair back within reach',
    ],
    durationLabel: 'About 3½ minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Kathak Chakkar · Level 1 — First Lesson',
    subtitle: 'Turn half way round on the spot, then stand perfectly still when the tabla stops.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Turn slowly; speed never scores. If you feel dizzy, raise a hand above your head and the activity pauses. If you have active vertigo, perform this only when your clinician has cleared you.',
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
    instruction: 'Stand facing the camera with your arms relaxed.',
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
