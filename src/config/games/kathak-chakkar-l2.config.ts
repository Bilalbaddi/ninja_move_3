import type { GameConfig } from './types';

const PLACEHOLDER = '/games/kathak-chakkar/placeholder-black.svg';

const HOOK =
  'Dress rehearsal. Ankle bells on, and my teacher is watching closely. Today the turn goes all the way round, and the stillness after must be perfect. If you have active vertigo, perform this only when your clinician has cleared you.';

const TAGLINE =
  'Dress rehearsal. Ankle bells on, and my teacher is watching closely. Today the turn goes all the way round, and the stillness after must be perfect.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you and clear a circle of floor about 1 metre wide.',
  'Keep a chair back within reach.',
  'Stand facing the camera with your arms relaxed while it measures you.',
  'When the tabla calls, turn on the spot in small steps, in the direction called, all the way round until you face the phone again.',
  'When the tabla stops, bring your feet together, join your hands at your chest and hold still for 3 seconds.',
  'Rest, then the next turn. Three start to the left, three to the right.',
];

export const kathakChakkarL2Config: GameConfig = {
  id: 'kathak-chakkar-l2',
  name: 'Kathak Chakkar · Level 2',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 180,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: HOOK,
      ctaLabel: 'Tie the Ankle Bells',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 3 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The rehearsal hall in the late afternoon, ankle bells on, the teacher watching.',
      doTiles: ['TURN ALL THE WAY ROUND', 'STAND STILL AFTER'],
      movementSentence:
        'Turn all the way round on the spot in small steps when the tabla calls, then join your hands and hold still. The camera reads the turn; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Six full turns, three starting each way, each ending in stillness.',
      tags: [
        { label: 'ABOUT 3 MINUTES' },
        { label: 'FULL TURNS' },
        { label: 'LEFT AND RIGHT' },
      ],
    },
  },
  sortOrder: 212,
  description:
    'Turn all the way round on the spot, and stand perfectly still, hands joined, when the tabla stops. Three turns start to the left and three to the right.',

  basicInfo: {
    tagline: TAGLINE,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, whole body in frame',
      'A clear circle of floor about 1 metre wide',
      'A chair back within reach',
    ],
    durationLabel: 'About 3 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Kathak Chakkar · Level 2 — Dress Rehearsal',
    subtitle: 'Turn all the way round on the spot, then stand perfectly still when the tabla stops.',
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
