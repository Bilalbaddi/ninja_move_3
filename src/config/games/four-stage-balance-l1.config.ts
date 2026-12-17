import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/four-stage-balance/placeholder-black.svg';

// Build Spec B2, the story and Level 1's story moment (written for Kriya on top of Code X p.13).
const HOOK =
  'It is fair time in Pushkar. The famous rope-walking family needs a new apprentice, and your first lesson happens on the sand, not the rope. Stand with your feet side by side while the drum counts ten, then put one foot half forward and hold for ten more. Hold both, and Dadi Nat ties on your first red turban.';

// Build Spec B2, Level 1 step by step (Code X p.13–14).
const QUICK_STEPS = [
  'Stand barefoot on a firm, flat floor, beside a wall or in a room corner, within arm\'s reach of it.',
  'Stand your phone upright about 2 to 3 metres in front of you, so it sees you from head to feet.',
  'Stand still with your arms by your sides for the camera check.',
  'Stance 1: put your feet side by side, touching. When the drum starts, hold still for 10 beats without moving your feet or touching the wall. Your arms are free.',
  'Stance 2 opens only if stance 1 was held for all 10 beats: slide one foot half forward, so its instep touches the big toe of the other foot, and hold for 10 more.',
  'Stop if you need the wall to stay up.',
];

export const fourStageBalanceL1Config: GameConfig = {
  id: 'four-stage-balance-l1',
  name: 'Four-Stage Balance · Level 1',
  category: 'balance',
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
      ctaLabel: 'Start the Lesson on the Sand',
    },
    briefing: {
      runLabel: 'TWO STANCES · TEN BEATS EACH · ABOUT 1 MINUTE',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The Pushkar fair at golden hour, the rope-walkers\' rope strung above the sand.',
      doTiles: ['FEET SIDE BY SIDE', 'ONE FOOT HALF FORWARD'],
      movementSentence:
        'Stand with your feet side by side and hold still for ten beats of the drum, then slide one foot half forward and hold for ten more. Barefoot, arms free, a wall within reach.',
      outcomeLine: 'How long you held each stance, up to ten seconds each, and how steadily you stood.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Two stances on the sand: feet side by side, then one foot half forward, ten drum beats each.',
      tags: [
        { label: 'ABOUT 1 MINUTE' },
        { label: 'TWO STANCES' },
        { label: 'BAREFOOT' },
      ],
    },
  },
  sortOrder: 281,
  description:
    'The first two stages of the 4-Stage Balance Test (CDC STEADI): feet side by side for 10 seconds, then one foot half forward for 10 seconds. Scored on the seconds held across both stances and how steadily you stood.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Seconds held across two stances · how steady',
    heroImage: PLACEHOLDER,
    highlights: [
      'Barefoot, beside a wall',
      'Phone upright, 2 to 3 metres away',
      'Two stances, ten drum beats each',
    ],
    durationLabel: 'About 1 minute',
    posture: 'standing',
  },
  detailedInstructions: {
    title: 'Four-Stage Balance · Level 1 — Lesson on the Sand',
    subtitle: 'Feet side by side, then one foot half forward: ten drum beats each.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Stand on a firm, flat, dry floor, barefoot, with a wall or a room corner within arm\'s reach. Stop if you need the wall to stay up, or if anything feels wrong.',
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
    instruction: 'Stand where the camera sees you from head to feet, arms by your sides.',
    requireDistanceBand: false,
    requireStandingStraight: true,
    requireArmsRelaxed: true,
  },
  // The scored bands are Code X p.14's (seconds held across stages, most 20)
  // in `src/lib/four-stage/fsb-scoring.ts`; this block mirrors their edges
  // for the platform's config shape. The isotropy flow does not read it.
  scoring: {
    metric: 'duration_seconds',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 20, good: 17.5, fair: 15, poor: 10 },
    ],
  },
};
