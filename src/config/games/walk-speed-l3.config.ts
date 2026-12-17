import type { GameConfig } from './types';

const PLACEHOLDER = '/games/walk-speed/placeholder-black.svg';

// Build Spec B1, Level 3 story moment (written for Kriya on top of Code X p.100).
const HOOK =
  'The conch has sounded and the aarti is about to begin, but the last lamps are still dark. First walk the path once at your everyday pace, then walk it as fast as you safely can to light the lamps before the bells ring. Quick feet, but no running on the wet steps.';

// Build Spec B1, Level 3 step by step (Code X p.100–101).
const QUICK_STEPS = [
  'Find about 3.5 metres of clear, flat floor. Nothing needs to be marked on it.',
  'Stand your phone (or laptop) on its side at waist height, and tell the game your height.',
  'Wear your usual shoes, and use any walking aid you usually use.',
  'Step about 3 metres back and stand still in the middle of the picture: two lamp posts rise 2 metres apart, with a glowing start mark beside the first.',
  'Stand on the glowing start mark, just left of the first lamp post, and walk the path once at your usual pace.',
  'Return to the start. At the bell, walk as fast as is safe, without running, past both lines to the end.',
  'Do the fast walk once more. The better fast walk counts, and your reserve is the fast speed minus the usual one.',
];

export const walkSpeedL3Config: GameConfig = {
  id: 'walk-speed-l3',
  name: 'Walk Speed · Level 3',
  category: 'mobility',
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
      ctaLabel: 'Start Before the Bells Ring',
    },
    briefing: {
      runLabel: 'TIMED · ONE EVERYDAY WALK, TWO FAST · ABOUT 2½ MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The ghats of Varanasi at the blue hour, the conch sounded and the last lamps still dark.',
      doTiles: ['ONE EVERYDAY WALK', 'TWO FAST WALKS · NO RUNNING'],
      movementSentence:
        'Walk the whole path once at your everyday pace, then twice as fast as you safely can, past both lamp posts each time. The camera times each walk between the two lamp posts; you never touch the phone.',
      outcomeLine: 'Your fast walking speed, from the better fast walk, and your reserve: how much faster than your everyday pace you can walk.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'The aarti is about to begin: one everyday walk, then two fast walks to light the lamps in time. No running.',
      tags: [
        { label: 'ABOUT 2½ MINUTES' },
        { label: 'THREE WALKS' },
        { label: 'TIMED' },
      ],
    },
  },
  sortOrder: 273,
  description:
    'The fast walk, timed over 2 metres: one walk along the river path at your everyday pace, then two walks as fast as is safe, without running. Each walk is timed between the two lamp posts; the better fast walk is scored with your gait speed reserve.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Fast gait speed · gait speed reserve',
    heroImage: PLACEHOLDER,
    highlights: [
      'About 3.5 metres of clear floor, nothing to mark',
      'Phone on its side, about 3 metres away',
      'Fast, but never running',
    ],
    durationLabel: 'About 2½ minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Walk Speed · Level 3 — Before the Bells Ring',
    subtitle: 'One walk at your everyday pace, then two as fast as is safe. No running.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Use a firm, flat, dry floor with nothing on it to trip over, and room to slow down past the end of the path. Walk fast, never run: one foot always on the ground. Stop if anything feels wrong.',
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

  // The scored bands are the fast-gait-speed bands of Code X p.101, in
  // `src/lib/walk-speed/walk-scoring.ts`. This block mirrors their edges as
  // the time over the 2 m (2 / 2.00, 1.60, 1.20, 0.80 m/s) for the platform's
  // config shape; the isotropy flow does not read it.
  scoring: {
    metric: 'duration_seconds',
    higherIsBetter: false,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 1.0, good: 1.25, fair: 1.67, poor: 2.5 },
    ],
  },
};
