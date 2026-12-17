import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/push-up-test/placeholder-black.svg';

// Build Spec B5, the story and Level 3's story moment (written for Kriya on top of Code X p.159).
const HOOK =
  'Before sunrise in Kolhapur, the wrestlers are already training in the red-earth akhada. On the mat, the full dand starts in a plank on your toes, hands under your shoulders, body straight from head to heels. Lower until your elbows reach a right angle, push all the way up, and keep going without stopping.';

// Build Spec B5, Level 3 step by step (Code X p.159–160).
const QUICK_STEPS = [
  'Lay an exercise mat on a firm floor. Stand your phone sideways on the floor about two metres from the side of the mat, facing it.',
  'Take a plank on your toes on the mat, side-on to the phone, hands under your shoulders, body straight from head to heels.',
  'At "Dand!", lower until your elbows reach a right angle, then push up to straight arms.',
  'Keep going without stopping, as many as you can.',
  'The set ends at the first push-up with your hips sagging or piking, your knees coming down, or a rest.',
  'Skip this if your wrist or shoulder hurts. Breathe throughout.',
];

export const pushUpTestL3Config: GameConfig = {
  id: 'push-up-test-l3',
  name: 'Push-up Test · Level 3',
  // Read as Endurance by the isotropy screens (five-activities `activityParam`), "coming soon".
  category: 'rom',
  difficulty: 3,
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
      ctaLabel: 'Start the Full Dands',
    },
    briefing: {
      runLabel: 'AS MANY AS YOU CAN · ON A MAT · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The champions\' indigo mat on the red earth of a Kolhapur akhada as the sun comes up, the big dhol on its stand and the wrestlers watching from the wall.',
      doTiles: ['UP ON THE TOES', 'ELBOWS TO A RIGHT ANGLE'],
      movementSentence:
        'Take a plank side-on to the phone, hands under your shoulders, and lower until your elbows make a right angle, then push all the way up, as many as you can without stopping, your body straight from head to heels. Each clean dand beats the dhol.',
      outcomeLine: 'Your full push-ups to a right angle, and how many of them went that deep. Endurance is coming soon: no Endurance score yet.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Full dands on the mat: as many as you can without stopping, body straight from head to heels.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: 'ON THE TOES' },
        { label: 'A MAT' },
      ],
    },
  },
  sortOrder: 303,
  description:
    'Full push-ups, the Push-Up Test (CSEP) standard for men: in a plank on the toes on a mat, as many push-ups as you can without stopping, the elbows reaching a right angle and the body straight from head to heels, seen side-on from the floor. The test ends at the first push-up with the hips sagging or piking, the knees coming down, or a rest. Scored on the push-ups to a right angle and the share that went that deep; the Endurance Isotropy is coming soon.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Full push-ups to 90° · Endurance coming soon',
    heroImage: PLACEHOLDER,
    highlights: [
      'An exercise mat on a firm floor',
      'Phone standing sideways on the floor, about 2 metres away',
      'Fitted clothes that show the elbows, hips and knees',
    ],
    durationLabel: 'About 2 minutes',
    // On the mat: the platform has no floor posture, so 'any'.
    posture: 'any',
  },
  detailedInstructions: {
    title: 'Push-up Test · Level 3 — Full Dands',
    subtitle: 'As many full push-ups as you can without stopping, elbows to a right angle.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a non-slip exercise mat on a firm floor. Skip this level if your wrist or shoulder hurts, breathe throughout, and stop if anything feels wrong.',
  },
  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),
  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Take a plank side-on to the phone, up on your toes, hands under your shoulders, arms straight, body straight from head to heels.',
    requireDistanceBand: false,
    requireStandingStraight: false,
    requireArmsRelaxed: false,
  },
  // Full push-ups (Code X p.160, CSEP men). The shared Push-up scorer reads
  // the bands, not this table, which only carries the band 5 / 4 / 3 / 2
  // lower edges.
  scoring: {
    metric: 'rep_count',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 29, good: 20, fair: 12, poor: 6 },
    ],
  },
};
