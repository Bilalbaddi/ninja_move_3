import type { GameConfig } from './types';

const PLACEHOLDER = '/games/walk-speed/placeholder-black.svg';

// Build Spec B1, Level 2 story moment (written for Kriya on top of Code X p.100).
const HOOK =
  'The priest hands you a burning taper. Walk along the river the way you walk every day, not faster and not slower, and the lamps light as you pass between the two posts. Walk the path twice; the river remembers your better walk.';

// Build Spec B1, Level 2 step by step (Code X p.100–101).
const QUICK_STEPS = [
  'Find about 3.5 metres of clear, flat floor. Nothing needs to be marked on it.',
  'Stand your phone (or laptop) on its side at waist height, and tell the game your height.',
  'Wear your usual shoes, and use any walking aid you usually use.',
  'Step about 3 metres back and stand still in the middle of the picture: two lamp posts rise 2 metres apart, with a glowing start mark beside the first.',
  'Stand on the glowing start mark, just left of the first lamp post, and wait for the bell.',
  'Walk at your usual pace past both lines and keep going to the end of the path. The walk is timed between the lines.',
  'Walk back to the start and do the second walk. The faster of the two walks is scored.',
];

export const walkSpeedL2Config: GameConfig = {
  id: 'walk-speed-l2',
  name: 'Walk Speed · Level 2',
  category: 'mobility',
  difficulty: 1,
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
      ctaLabel: "Start The Lamp Lighter's Walk",
    },
    briefing: {
      runLabel: 'TIMED · TWO WALKS · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The ghats of Varanasi at the evening aarti, the lamps waiting to be lit.',
      doTiles: ['WALK THE PATH TWICE', 'YOUR USUAL PACE'],
      movementSentence:
        'Walk the whole path at your everyday pace, past both lamp posts, then walk it once more. The camera times each walk between the two lamp posts; you never touch the phone.',
      outcomeLine: 'Your usual walking speed, from the faster of the two walks, and any stops along the way.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Carry the flame past both lamp posts at your everyday pace: two walks, the better one counts.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: 'TWO WALKS' },
        { label: 'TIMED' },
      ],
    },
  },
  sortOrder: 272,
  description:
    'The usual-pace walk, timed over 2 metres: walk the river path twice at your everyday pace. Each walk is timed between the two lamp posts and the faster one is scored as your usual gait speed.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Usual gait speed · better of two walks',
    heroImage: PLACEHOLDER,
    highlights: [
      'About 3.5 metres of clear floor, nothing to mark',
      'Phone on its side, about 3 metres away',
      'Your usual shoes and walking aid',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: "Walk Speed · Level 2 — The Lamp Lighter's Walk",
    subtitle: 'Walk the path twice at your everyday pace. The faster walk counts.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a firm, flat, dry floor with nothing on it to trip over. Walk at your everyday pace, never run. Stop if anything feels wrong.',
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

  // The scored bands are the published usual-gait-speed bands of Code X p.101,
  // in `src/lib/walk-speed/walk-scoring.ts`. This block mirrors their edges as
  // the time over the 2 m (2 / 1.30, 1.15, 1.00, 0.80 m/s) for the platform's
  // config shape; the isotropy flow does not read it.
  scoring: {
    metric: 'duration_seconds',
    higherIsBetter: false,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 1.54, good: 1.74, fair: 2.0, poor: 2.5 },
    ],
  },
};
