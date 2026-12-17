import type { GameConfig } from './types';

const PLACEHOLDER = '/games/shikara-dal-lake/placeholder-black.svg';

const HOOK =
  'The canals are behind you, and the shikara is out on the open water of Dal Lake. The wind has come down off the mountains, the lake is choppy, and water splashes into the boat. Lift your feet to keep them dry, and steer on toward the floating market with your paddle.';

const QUICK_STEPS = [
  'Place your phone upright about 2 to 3 metres in front of you. Set a sturdy chair without wheels or armrests against a wall, facing the camera.',
  'Sit on the chair with both feet flat on the floor for the camera check. Your whole body, feet included, must be in view.',
  'Hold both hands together in front of your chest, as if gripping a paddle. The camera measures you, so every stroke is set fairly for your size.',
  'Before each stretch, lift both feet a hand’s width off the floor and keep them up. Only the seat holds you now.',
  'An arrow shows which side to paddle on. Sweep both hands down past your hip on that side, then back to your chest. Keep your body tall and your feet up.',
  'Three stretches of water of about 20 seconds each, with a 20-second rest between them, feet down. A missed stroke, or a foot put down, makes the boat rock.',
];

export const shikaraDalLakeL2Config: GameConfig = {
  id: 'shikara-dal-lake-l2',
  name: 'Shikara on Dal Lake · Level 2',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 140,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} You stay seated on a sturdy chair the whole time.`,
      ctaLabel: 'Row Out Onto the Open Lake',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2½ MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The open water of Dal Lake in the morning wind: Char Chinari on the water, Hari Parbat behind it.',
      doTiles: ['FEET UP', 'SWEEP TO THE ARROW'],
      movementSentence:
        'The same strokes as Level 1, with both feet lifted a hand’s width off the floor through every stretch, so only the seat holds you. The camera reads every stroke and your feet; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'The wind picks up and water splashes into the boat: sitting on the chair, both feet lifted off the floor.',
      tags: [
        { label: 'ABOUT 2½ MINUTES' },
        { label: 'SEATED · FEET UP' },
        { label: '3 STRETCHES' },
      ],
    },
  },
  sortOrder: 242,
  description:
    'Seated on a chair with both feet lifted off the floor, steer a shikara across the open lake by sweeping both hands down past the hip on the side the arrow shows, keeping the trunk steady and the feet up. Three stretches of water with rests between.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Seated on a sturdy chair, no wheels or armrests, against a wall',
      'Both feet lifted a hand’s width through each stretch',
      'Whole body and feet in frame',
    ],
    durationLabel: 'About 2½ minutes',
    posture: 'seated',
  },

  detailedInstructions: {
    title: 'Shikara on Dal Lake · Level 2 — Open Lake',
    subtitle: 'Feet up, paddle where the arrow shows, and keep the boat steady.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a sturdy chair without wheels or armrests, set against a wall so it cannot slide. Sit well back on the seat before you lift your feet, and put them down whenever you need to: it is counted, never punished. Stop if you feel dizzy or unsteady.',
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
    instruction: 'Sit facing the camera with your whole body visible, feet flat on the floor, hands together at your chest.',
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
