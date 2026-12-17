import type { GameConfig } from './types';

const PLACEHOLDER = '/games/walk-speed/placeholder-black.svg';

const HOOK =
  'It is evening on the ghats of Varanasi, and the Ganga glows orange in the setting sun. Before the aarti begins, take one easy walk along the river path at your everyday pace, so you know where the two lamp posts stand.';

// Build Spec B1, Level 1 step by step (Code X p.100–101).
const QUICK_STEPS = [
  'Find about 3.5 metres of clear, flat floor. Nothing needs to be marked on it.',
  'Stand your phone (or laptop) on its side at waist height, and tell the game your height.',
  'Wear your usual shoes, and use any walking aid you usually use.',
  'Step about 3 metres back and stand still in the middle of the picture: two lamp posts rise 2 metres apart, with a glowing start mark beside the first.',
  'Stand on the glowing start mark, just left of the first lamp post. At the bell, walk the whole path once at your usual pace.',
  'This is practice: the camera checks it can see you, and nothing is scored.',
];

export const walkSpeedL1Config: GameConfig = {
  id: 'walk-speed-l1',
  name: 'Walk Speed · Level 1',
  category: 'mobility',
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
      ctaLabel: 'Start First Look at the Ghat',
    },
    briefing: {
      runLabel: 'PRACTICE · ABOUT 1 MINUTE',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The stone path along the Ganga at Varanasi, as the sun sets.',
      doTiles: ['WALK THE PATH', 'YOUR USUAL PACE'],
      movementSentence:
        'Walk the whole path once at your everyday pace, past both lamp posts. The camera watches from the side; you never touch the phone.',
      outcomeLine: 'Practice: the camera checks it can see the path and you. Nothing is scored.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Your first walk by the river: one easy stroll along the path at your everyday pace.',
      tags: [
        { label: 'ABOUT 1 MINUTE' },
        { label: 'ONE WALK' },
        { label: 'PRACTICE' },
      ],
    },
  },
  sortOrder: 271,
  description:
    'Walk the short river path once at your usual pace. A practice walk: the camera checks it can see the path and you, and nothing is scored.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Practice · camera check, not scored',
    heroImage: PLACEHOLDER,
    highlights: [
      'About 3.5 metres of clear floor, nothing to mark',
      'Phone on its side, about 3 metres away',
      'Your usual shoes and walking aid',
    ],
    durationLabel: 'About 1 minute',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Walk Speed · Level 1 — First Look at the Ghat',
    subtitle: 'Walk the whole path once at your everyday pace.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a firm, flat, dry floor with nothing on it to trip over. Walk, never run. Stop if anything feels wrong.',
  },

  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),

  calibration: {
    requiredLandmarks: [
      'NOSE',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Stand still in the middle of the picture, whole body in view.',
    requireDistanceBand: false,
    requireStandingStraight: false,
    requireArmsRelaxed: false,
  },

  // Practice level: recorded, not scored (Code X p.101). The metric is the walk
  // time, but these bands are never read for this level; Level 2 carries the
  // published usual-gait-speed bands.
  scoring: {
    metric: 'duration_seconds',
    higherIsBetter: false,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 100, good: 100, fair: 100, poor: 100 },
    ],
  },
};
