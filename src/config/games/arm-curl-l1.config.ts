import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/arm-curl/placeholder-black.svg';

// Build Spec B4, the story and Level 1's story moment (written for Kriya on top of Code X p.130).
const HOOK =
  'It is the morning rush at Kozhikode railway station, and the best chai on the platform comes from Raman Chettan\'s stall. His wrist is sore today, so you are in charge. Before the first train arrives, practise his pour with an empty hand: lift from your knee up to your shoulder and back down for thirty seconds. Nothing is counted yet: Chettan just watches your elbow.';

// Build Spec B4, Level 1 step by step (Code X p.130–131).
const QUICK_STEPS = [
  'Set a firm, armless chair with its back legs against a wall.',
  'Stand your phone on its side at shoulder height, about 1.5 to 2 metres away, and sit side-on to it.',
  'Sit tall with your back against the chair, the arm nearer the phone hanging straight down by your side. No weight.',
  'At "Pour!", curl that arm fully up to your shoulder and all the way back down, as many times as is comfortable for 30 seconds. Keep your elbow by your side: only the forearm moves.',
  'This is practice: the camera checks it can read your elbow, and nothing is scored.',
  'Skip this if your elbow or shoulder hurts.',
];

export const armCurlL1Config: GameConfig = {
  id: 'arm-curl-l1',
  name: 'Arm Curl · Level 1',
  // The Strength Isotropy has no category of its own on the platform yet; the
  // isotropy screens read this activity as Strength (five-activities
  // `paramFor`). Level 1 checks the elbow's range, straight to fully bent.
  category: 'rom',
  difficulty: 1,
  durationSeconds: 60,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: HOOK,
      ctaLabel: 'Start Learning the Pour',
    },
    briefing: {
      runLabel: 'PRACTICE · 30 SECONDS OF CURLS · ABOUT 1 MINUTE',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'Raman Chettan\'s chai stall on the platform at Kozhikode, in the first light before the trains.',
      doTiles: ['KNEE TO SHOULDER', 'ELBOW BY YOUR SIDE'],
      movementSentence:
        'Sit side-on to the phone and curl the arm nearer it from your knee up to your shoulder and back down, for thirty seconds, with no weight. Each full lift pours a glass of chai.',
      outcomeLine: 'Practice: the camera checks it can read your elbow. Nothing is scored.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Practise the pour before the trains arrive: full curls with no weight.',
      tags: [
        { label: 'ABOUT 1 MINUTE' },
        { label: 'SEATED' },
        { label: 'PRACTICE' },
      ],
    },
  },
  sortOrder: 291,
  description:
    'Practise the 30-Second Arm Curl (Senior Fitness Test) with no weight: thirty seconds of full curls with the arm nearer the phone, sitting side-on. A practice level: the camera checks it can read the elbow angle, and nothing is scored.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Practice · camera check, not scored',
    heroImage: PLACEHOLDER,
    highlights: [
      'A firm, armless chair against a wall',
      'Phone on its side, 1.5 to 2 metres away',
      'No weight: an empty hand',
    ],
    durationLabel: 'About 1 minute',
    posture: 'seated',
  },
  detailedInstructions: {
    title: 'Arm Curl · Level 1 — Learning the Pour',
    subtitle: 'Full curls with no weight, knee to shoulder, for thirty seconds.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a firm, armless chair with its back legs against a wall. Skip this activity if your elbow or shoulder hurts, and stop if anything feels wrong.',
  },
  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),
  calibration: {
    requiredLandmarks: [
      'NOSE',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Sit side-on to the phone, your arm hanging straight down by your side.',
    requireDistanceBand: false,
    requireStandingStraight: false,
    requireArmsRelaxed: true,
  },
  // Practice level: recorded, not scored (Code X p.131). The metric is the
  // curl count, but these bands are never read for this level; Level 2 carries
  // the published Senior Fitness Test bands.
  scoring: {
    metric: 'rep_count',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 100, good: 100, fair: 100, poor: 100 },
    ],
  },
};
