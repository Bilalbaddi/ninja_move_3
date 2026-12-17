import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/arm-curl/placeholder-black.svg';

// Build Spec B4, the story and Level 2's story moment (written for Kriya on top of Code X p.130).
const HOOK =
  'The seven o\'clock train pulls in at Kozhikode and the platform fills with thirsty travellers. Hold the full jug, your curl weight, and pour as many glasses as you can in thirty seconds, turning your palm up as you lift. Then switch hands for the other side of the platform.';

// Build Spec B4, Level 2 step by step (Code X p.130–131). The phone moving
// between arms is added: seen side-on, the camera reads only the arm nearer it.
const QUICK_STEPS = [
  'Set a firm, armless chair with its back legs against a wall. Have your curl weight ready: 2.3 kg for women, 3.6 kg for men.',
  'Stand your phone on its side at shoulder height, about 1.5 to 2 metres to one side of the chair.',
  'Sit tall, back against the chair, the weight in the hand you write with, on the side nearer the phone. Let the arm hang, palm facing your thigh.',
  'At "Pour!", curl the weight up to your shoulder, turning your palm up, and all the way back down, as many times as you can in 30 seconds. Keep your upper arm still.',
  'At "Time!", put the weight down, move the phone to your other side, the same distance away, and sit back with the weight in your other hand. Then 30 seconds more.',
  'Skip this if your elbow or shoulder hurts.',
];

export const armCurlL2Config: GameConfig = {
  id: 'arm-curl-l2',
  name: 'Arm Curl · Level 2',
  // The Strength Isotropy has no category of its own on the platform yet; the
  // isotropy screens read this activity as Strength (five-activities
  // `activityParam`), "coming soon" until the panel opens it.
  category: 'rom',
  difficulty: 2,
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
      ctaLabel: 'Start The Morning Train',
    },
    briefing: {
      runLabel: '30 SECONDS EACH ARM · THE CURL WEIGHT · ABOUT 2½ MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'Raman Chettan\'s chai stall at Kozhikode as the seven o\'clock train stands at the platform.',
      doTiles: ['KNEE TO SHOULDER', 'EACH ARM IN TURN'],
      movementSentence:
        'Sit side-on to the phone with the curl weight in the hand nearer it and curl from your knee to your shoulder for thirty seconds; then move the phone to your other side and curl with the other arm. Each full lift pours a glass for a traveller.',
      outcomeLine: 'Your curls in 30 seconds, each arm, against the Senior Fitness Test norms. Strength is coming soon: no Strength score yet.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'The morning train is in: 30 seconds of full curls with each arm, using the standard weight.',
      tags: [
        { label: 'ABOUT 2½ MINUTES' },
        { label: 'SEATED' },
        { label: 'CURL WEIGHT' },
      ],
    },
  },
  sortOrder: 292,
  description:
    'The 30-Second Arm Curl (Senior Fitness Test) with the standard weight, 2.3 kg for women or 3.6 kg for men: thirty seconds of full curls with each arm, sitting side-on to the phone. Scored on the mean of both arms, partial curls and how even the arms are; the Strength Isotropy is coming soon.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Curls in 30 s, each arm · Strength coming soon',
    heroImage: PLACEHOLDER,
    highlights: [
      'A firm, armless chair against a wall',
      'Your curl weight: 2.3 kg women, 3.6 kg men',
      'Phone on its side, 1.5 to 2 metres away',
    ],
    durationLabel: 'About 2½ minutes',
    posture: 'seated',
  },
  detailedInstructions: {
    title: 'Arm Curl · Level 2 — The Morning Train',
    subtitle: 'Thirty seconds of full curls with the curl weight, each arm.',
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
  // Senior Fitness Test, 30-second arm curl, the mean of both arms (Code X
  // p.131). The bands are by sex; the shared Arm Curl scorer reads them, not
  // this table, which only carries the band 5 / 4 / 3 / 2 lower edges.
  scoring: {
    metric: 'rep_count',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'male', excellent: 22, good: 18, fair: 14, poor: 11 },
      { ageMin: 18, ageMax: 99, gender: 'female', excellent: 19, good: 16, fair: 13, poor: 10 },
    ],
  },
};
