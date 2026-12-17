import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/arm-curl/placeholder-black.svg';

// Build Spec B4, the story and Level 3's story moment (written for Kriya on top of Code X p.130).
const HOOK =
  'It is Onam, and the whole state is travelling home for the festival. Chettan brings out the big festival kettle, half as heavy again as the usual jug. Pour as many glasses as you can in thirty seconds with each arm.';

// Build Spec B4, Level 3 step by step (Code X p.130–131: as Level 2, with the
// heavier weight). The phone moving between arms is added: seen side-on, the
// camera reads only the arm nearer it.
const QUICK_STEPS = [
  'Set a firm, armless chair with its back legs against a wall. Have the heavier weight ready: 3.4 kg for women, 5.4 kg for men, one and a half times the standard.',
  'Stand your phone on its side at shoulder height, about 1.5 to 2 metres to one side of the chair.',
  'Sit tall, back against the chair, the weight in the hand you write with, on the side nearer the phone. Let the arm hang, palm facing your thigh.',
  'At "Pour!", curl the weight up to your shoulder, turning your palm up, and all the way back down, as many times as you can in 30 seconds. Keep your upper arm still.',
  'At "Time!", put the weight down, move the phone to your other side, the same distance away, and sit back with the weight in your other hand. Then 30 seconds more.',
  'Skip this if your elbow or shoulder hurts.',
];

export const armCurlL3Config: GameConfig = {
  id: 'arm-curl-l3',
  name: 'Arm Curl · Level 3',
  // The Strength Isotropy has no category of its own on the platform yet; the
  // isotropy screens read this activity as Strength (five-activities
  // `activityParam`), "coming soon" until the panel opens it.
  category: 'rom',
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
      hook: HOOK,
      ctaLabel: 'Start The Onam Rush',
    },
    briefing: {
      runLabel: '30 SECONDS EACH ARM · THE HEAVIER WEIGHT · ABOUT 2½ MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'Raman Chettan\'s chai stall at Kozhikode, dressed for Onam, as the festival specials fill the platform.',
      doTiles: ['KNEE TO SHOULDER', 'EACH ARM IN TURN'],
      movementSentence:
        'Sit side-on to the phone with the heavier weight in the hand nearer it and curl from your knee to your shoulder for thirty seconds; then move the phone to your other side and curl with the other arm. Each full lift pours a glass for a traveller going home for Onam.',
      outcomeLine: 'Your curls in 30 seconds with the heavier weight, each arm, against the Isotropy target of 20. Strength is coming soon: no Strength score yet.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'The Onam rush with the big kettle: 30 seconds of full curls per arm with the heavier weight.',
      tags: [
        { label: 'ABOUT 2½ MINUTES' },
        { label: 'SEATED' },
        { label: 'HEAVIER WEIGHT' },
      ],
    },
  },
  sortOrder: 293,
  description:
    'The 30-Second Arm Curl (Senior Fitness Test) with 1.5 times the standard weight, 3.4 kg for women or 5.4 kg for men: thirty seconds of full curls with each arm, sitting side-on to the phone. Scored on the mean of both arms against the Isotropy target of 20, partial curls and how even the arms are; the Strength Isotropy is coming soon.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Curls in 30 s with the heavier weight, each arm · Strength coming soon',
    heroImage: PLACEHOLDER,
    highlights: [
      'A firm, armless chair against a wall',
      'The heavier weight: 3.4 kg women, 5.4 kg men',
      'Phone on its side, 1.5 to 2 metres away',
    ],
    durationLabel: 'About 2½ minutes',
    posture: 'seated',
  },
  detailedInstructions: {
    title: 'Arm Curl · Level 3 — The Onam Rush',
    subtitle: 'Thirty seconds of full curls with the heavier weight, each arm.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a firm, armless chair with its back legs against a wall, and the exact weight: if you do not have it, skip this level. Skip it if your elbow or shoulder hurts, breathe throughout, and stop if anything feels wrong.',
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
    instruction: 'Sit side-on to the phone, the weight in the hand nearer it, your arm hanging straight down.',
    requireDistanceBand: false,
    requireStandingStraight: false,
    requireArmsRelaxed: true,
  },
  // Curls in 30 s with the heavier load, the mean of both arms, against the
  // Isotropy target (Code X p.131, T): band 5 / 4 / 3 / 2 lower edges 20 / 16
  // / 12 / 8, the same for men and women. The shared Arm Curl scorer reads
  // its own table; this one only carries the edges.
  scoring: {
    metric: 'rep_count',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'male', excellent: 20, good: 16, fair: 12, poor: 8 },
      { ageMin: 18, ageMax: 99, gender: 'female', excellent: 20, good: 16, fair: 12, poor: 8 },
    ],
  },
};
