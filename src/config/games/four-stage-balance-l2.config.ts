import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/four-stage-balance/placeholder-black.svg';

// Build Spec B2, the story and Level 2's story moment (written for Kriya on top of Code X p.13).
const HOOK =
  'A crowd gathers at the Pushkar fair to watch the new apprentice. Start on the sand as before, then step up to the low rope: heel to toe, as if standing on a line, and finally on one foot like the master. Each stance opens only when the last one is held for the full ten beats.';

// Build Spec B2, Level 2 step by step (Code X p.13–14).
const QUICK_STEPS = [
  'Stand barefoot on a firm, flat floor, beside a wall or in a room corner, within arm\'s reach of it.',
  'Stand your phone upright about 2 to 3 metres in front of you, so it sees you from head to feet.',
  'Stand still with your arms by your sides for the camera check.',
  'Stance 1: feet side by side, touching. When the drum starts, hold still for 10 beats without moving your feet or touching the wall. Your arms are free.',
  'Stance 2: slide one foot half forward, so its instep touches the big toe of the other foot. 10 beats.',
  'Stance 3: heel to toe, the heel of the front foot touching the toes of the back foot. 10 beats.',
  'Stance 4: stand on one leg. 10 beats.',
  'Each stance opens only if the one before it was held for all 10 beats. Stop if you need the wall to stay up.',
];

export const fourStageBalanceL2Config: GameConfig = {
  id: 'four-stage-balance-l2',
  name: 'Four-Stage Balance · Level 2',
  category: 'balance',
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
      ctaLabel: 'Step up on the Low Rope',
    },
    briefing: {
      runLabel: 'FOUR STANCES · TEN BEATS EACH · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The Pushkar fair at golden hour: a crowd gathers round the low rope.',
      doTiles: ['SIDE BY SIDE · HALF FORWARD', 'HEEL TO TOE · ONE LEG'],
      movementSentence:
        'Hold four stances for ten beats of the drum each: feet side by side, one foot half forward, heel to toe, then one leg. Each opens only when the last was held. Barefoot, arms free, a wall within reach.',
      outcomeLine: 'How long you held each stance, up to ten seconds each, and how steadily you stood.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'Four stances, each harder than the last: side by side, half forward, heel to toe, then one leg.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: 'FOUR STANCES' },
        { label: 'BAREFOOT' },
      ],
    },
  },
  sortOrder: 282,
  description:
    'All four stages of the 4-Stage Balance Test (CDC STEADI): feet side by side, one foot half forward, heel to toe and one leg, 10 seconds each, each tried only after the one before was held. Scored on the seconds held across all four and how steadily you stood.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Seconds held across four stances · how steady',
    heroImage: PLACEHOLDER,
    highlights: [
      'Barefoot, beside a wall',
      'Phone upright, 2 to 3 metres away',
      'Four stances, ten drum beats each',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },
  detailedInstructions: {
    title: 'Four-Stage Balance · Level 2 — Up on the Low Rope',
    subtitle: 'Side by side, half forward, heel to toe, then one leg: ten drum beats each.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'This level ends on one leg. Stand on a firm, flat, dry floor, barefoot, with a wall or a room corner within arm\'s reach. Stop if you need the wall to stay up, or if anything feels wrong.',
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
  // The scored bands are Code X p.14's (seconds held across all four stages,
  // most 40) in `src/lib/four-stage/fsb-scoring.ts`; this block mirrors their
  // edges for the platform's config shape. The isotropy flow does not read it.
  scoring: {
    metric: 'duration_seconds',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 40, good: 35, fair: 30, poor: 20 },
    ],
  },
};
