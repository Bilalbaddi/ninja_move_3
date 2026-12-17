import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/push-up-test/placeholder-black.svg';

// Build Spec B5, the story and Level 2's story moment (written for Kriya on top of Code X p.159).
const HOOK =
  'Before sunrise in Kolhapur, the wrestlers are already training in the red-earth akhada. On the mat, Ustad teaches the kneeling dand: hands under your shoulders, knees on the mat, ankles crossed, body straight from head to knees. Lower until your elbows reach a right angle, push back up, and keep going without stopping.';

// Build Spec B5, Level 2 step by step (Code X p.159–160).
const QUICK_STEPS = [
  'Lay an exercise mat on a firm floor. Stand your phone sideways on the floor about two metres from the side of the mat, facing it.',
  'Kneel on the mat side-on to the phone, hands under your shoulders, knees on the mat, ankles crossed, body straight from head to knees.',
  'At "Dand!", lower until your elbows reach a right angle, then push up to straight arms.',
  'Keep going without stopping, as many as you can.',
  'The set ends at the first push-up with your hips sagging or piking, or when you rest.',
  'Skip this if your wrist or shoulder hurts. Breathe throughout.',
];

export const pushUpTestL2Config: GameConfig = {
  id: 'push-up-test-l2',
  name: 'Push-up Test · Level 2',
  // Read as Endurance by the isotropy screens (five-activities `activityParam`), "coming soon".
  category: 'rom',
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
      hook: HOOK,
      ctaLabel: 'Start the Kneeling Dands',
    },
    briefing: {
      runLabel: 'AS MANY AS YOU CAN · ON A MAT · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'A woven mat on the red earth of a Kolhapur akhada before sunrise, the big dhol on its stand and the wrestlers watching from the wall.',
      doTiles: ['KNEES ON THE MAT', 'ELBOWS TO A RIGHT ANGLE'],
      movementSentence:
        'Kneel side-on to the phone, hands under your shoulders, and lower until your elbows make a right angle, then push all the way up, as many as you can without stopping, your body straight from head to knees. Each clean dand beats the dhol.',
      outcomeLine: 'Your knee push-ups to a right angle, and how many of them went that deep. Endurance is coming soon: no Endurance score yet.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Kneeling dands on the mat: as many as you can without stopping, body straight from head to knees.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: 'ON THE KNEES' },
        { label: 'A MAT' },
      ],
    },
  },
  sortOrder: 302,
  description:
    'Knee push-ups, the Push-Up Test (CSEP) standard for women: kneeling on a mat with the ankles crossed, as many push-ups as you can without stopping, the elbows reaching a right angle and the body straight from head to knees, seen side-on from the floor. The test ends at the first push-up with the hips sagging or piking, or a rest. Scored on the push-ups to a right angle and the share that went that deep; the Endurance Isotropy is coming soon.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Knee push-ups to 90° · Endurance coming soon',
    heroImage: PLACEHOLDER,
    highlights: [
      'An exercise mat on a firm floor',
      'Phone standing sideways on the floor, about 2 metres away',
      'Fitted clothes that show the elbows and hips',
    ],
    durationLabel: 'About 2 minutes',
    // On the mat: the platform has no floor posture, so 'any'.
    posture: 'any',
  },
  detailedInstructions: {
    title: 'Push-up Test · Level 2 — Kneeling Dands',
    subtitle: 'As many knee push-ups as you can without stopping, elbows to a right angle.',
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
    instruction: 'Kneel side-on to the phone, hands under your shoulders, arms straight, body straight from head to knees.',
    requireDistanceBand: false,
    requireStandingStraight: false,
    requireArmsRelaxed: false,
  },
  // Knee push-ups (Code X p.160, CSEP women). The shared Push-up scorer reads
  // the bands, not this table, which only carries the band 5 / 4 / 3 / 2
  // lower edges.
  scoring: {
    metric: 'rep_count',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 21, good: 15, fair: 9, poor: 5 },
    ],
  },
};
