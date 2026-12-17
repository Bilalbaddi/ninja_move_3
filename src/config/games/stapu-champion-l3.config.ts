import type { GameConfig } from './types';

const PLACEHOLDER = '/games/stapu-champion/placeholder-black.svg';

const HOOK =
  'The real stapu, with the whole lane watching. Hop into each chalk box on one leg, land, and hold still before you hop back. Skip this level if your leg, knee or ankle has been sore lately, unless your clinician has cleared you.';

/** The poster hook's first two sentences. */
const TAGLINE =
  'The real stapu, with the whole lane watching. Hop into each chalk box on one leg, land, and hold still before you hop back.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, with your whole body in view.',
  "Keep a chair back within arm's reach, a little behind you.",
  'Stand on both feet with your hands on your hips while the camera measures you.',
  'Stand on your right leg with your left foot in the air. Hop into the glowing box.',
  'Hold the landing still for two seconds, then hop back to the middle.',
  'Five rounds of the two boxes, then swap legs.',
];

export const stapuChampionL3Config: GameConfig = {
  id: 'stapu-champion-l3',
  name: 'Stapu Champion · Level 3',
  category: 'balance',
  difficulty: 3,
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
      ctaLabel: 'Start the Final',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 3 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The lane at dusk, string lights on, everyone out to watch the final.',
      doTiles: ['HOP INTO THE BOX', 'LAND AND HOLD'],
      movementSentence:
        'Hop on one leg into the glowing chalk box, hold the landing still, then hop back to the middle. The camera reads the landing.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Hop in, hold the landing, hop back: five rounds on your right leg, then five on your left.',
      tags: [
        { label: 'ABOUT 3 MINUTES' },
        { label: '2 CHALK BOXES' },
        { label: 'RIGHT LEG, THEN LEFT' },
      ],
    },
  },
  sortOrder: 203,
  description:
    'Hop on one leg into each chalk box, hold the landing still, and hop back. Five rounds on each leg.',

  basicInfo: {
    tagline: TAGLINE,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, whole body in frame',
      'One leg, the other foot in the air',
      'A chair back within reach',
    ],
    durationLabel: 'About 3 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Stapu Champion · Level 3 — The Final',
    subtitle: 'Hop into each chalk box on one leg and hold the landing still.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      "Keep a chair back within arm's reach, a little behind you. Perform this on a floor that is not slippery, barefoot or in shoes, never in socks. Skip this level if your leg, knee or ankle has been sore lately, unless your clinician has cleared you.",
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
