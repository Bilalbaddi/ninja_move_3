import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/push-up-test/placeholder-black.svg';

// Build Spec B5, the story and Level 1's story moment (written for Kriya on top of Code X p.159).
const HOOK =
  'Before sunrise in Kolhapur, the wrestlers are already training in the red-earth akhada. New wrestlers start at the old mud wall: stand an arm\'s length away, hands on the wall at shoulder height, and lean in and push away with your body straight, as many times as you can. Every push that bends your elbows to a right angle beats the big dhol.';

// Build Spec B5, Level 1 step by step (Code X p.159–160). Where the phone
// stands is added: Code X gives Level 1 a side view at the wall.
const QUICK_STEPS = [
  'Find a clear wall with a firm, dry floor in front of it. Stand your phone on its side about two and a half metres to one side, so it sees you from head to feet.',
  'Stand side-on to the phone, an arm\'s length from the wall. Put your hands flat on the wall at shoulder height and shoulder width, arms straight.',
  'Keep your body straight from head to heels, like a plank.',
  'At "Dand!", bend your elbows to bring your chest towards the wall until they make a right angle, then push back to straight arms.',
  'Repeat as many times as you can. When you rest, or step back from the wall, the set ends.',
  'Skip this if your wrist or shoulder hurts. Breathe throughout.',
];

export const pushUpTestL1Config: GameConfig = {
  id: 'push-up-test-l1',
  name: 'Push-up Test · Level 1',
  // The Endurance Isotropy has no category of its own on the platform yet;
  // the isotropy screens read this activity as Endurance (five-activities
  // `activityParam`), "coming soon" until the panel opens it.
  category: 'rom',
  difficulty: 1,
  durationSeconds: 90,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: HOOK,
      ctaLabel: 'Start the Warm-Up',
    },
    briefing: {
      runLabel: 'AS MANY AS YOU CAN · AT A WALL · ABOUT 1½ MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The old mud wall of a red-earth akhada in Kolhapur, before sunrise, the wrestlers watching from the wall.',
      doTiles: ['HANDS ON THE WALL', 'ELBOWS TO A RIGHT ANGLE'],
      movementSentence:
        'Stand side-on to the phone, hands on the wall at shoulder height, and bend your elbows to bring your chest towards the wall, then push back, as many times as you can with your body straight. Each push to a right angle beats the dhol.',
      outcomeLine: 'Your wall push-ups to a right angle, and how many of them went that deep. Endurance is coming soon: no Endurance score yet.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Warm-up at the akhada wall: as many wall push-ups as you can, elbows to a right angle.',
      tags: [
        { label: 'ABOUT 1½ MINUTES' },
        { label: 'STANDING' },
        { label: 'A WALL' },
      ],
    },
  },
  sortOrder: 301,
  description:
    'Wall push-ups, the first level of the Push-Up Test (CSEP): standing an arm\'s length from a wall, as many push-ups as you can with the elbows reaching a right angle and the body straight, seen side-on. Scored on the push-ups to a right angle and the share that went that deep; the Endurance Isotropy is coming soon.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Wall push-ups to 90° · Endurance coming soon',
    heroImage: PLACEHOLDER,
    highlights: [
      'A clear wall and a firm, dry floor',
      'Phone on its side, about 2½ metres away',
      'Fitted clothes that show the elbows',
    ],
    durationLabel: 'About 1½ minutes',
    posture: 'standing',
  },
  detailedInstructions: {
    title: 'Push-up Test · Level 1 — Warm-Up at the Akhada Wall',
    subtitle: 'As many wall push-ups as you can, elbows to a right angle.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a clear wall and a firm, dry floor. Skip this level if your wrist or shoulder hurts, breathe throughout, and stop if anything feels wrong.',
  },
  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),
  calibration: {
    requiredLandmarks: [
      'NOSE',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Stand side-on to the phone, hands flat on the wall at shoulder height, arms straight.',
    requireDistanceBand: false,
    requireStandingStraight: false,
    requireArmsRelaxed: false,
  },
  // Wall push-ups to 90° (Code X p.160, Isotropy target 20). The shared
  // Push-up scorer reads the bands, not this table, which only carries the
  // band 5 / 4 / 3 / 2 lower edges.
  scoring: {
    metric: 'rep_count',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 20, good: 16, fair: 12, poor: 8 },
    ],
  },
};
