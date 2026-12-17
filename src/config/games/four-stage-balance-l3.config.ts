import type { GameConfig } from './types';

// No film yet: a black screen holds the place of the landing film and the 3D
// how-it-works film until they arrive.
const PLACEHOLDER = '/games/four-stage-balance/placeholder-black.svg';

// Build Spec B2, the story and Level 3's story moment (written for Kriya on top of Code X p.13).
const HOOK =
  'Lanterns light up the Pushkar fairground for the night show, and you are on the high rope. Stand heel to toe with your arms crossed while the drummer plays a long roll of thirty beats. Then swap feet and do it again: the crowd loves a performer who is steady both ways.';

// Build Spec B2, Level 3 step by step (Code X p.13–14).
const QUICK_STEPS = [
  'Stand barefoot on a firm, flat floor, beside a wall or in a room corner, within arm\'s reach of it.',
  'Stand your phone upright about 2 to 3 metres in front of you, so it sees you from head to feet.',
  'Stand still with your arms by your sides for the camera check.',
  'Put your left foot in front: its heel touching the toes of your right foot, as if on a rope. Cross your arms on your chest.',
  'When the drum starts, hold still for up to 30 beats. The hold stops if a foot moves, your arms uncross or you touch the wall.',
  'Swap feet: your right foot in front, and hold again for up to 30 beats.',
  'A foot that was not held for all 30 beats gets a second try. The better try of each foot counts.',
  'Stop if you need the wall to stay up.',
];

export const fourStageBalanceL3Config: GameConfig = {
  id: 'four-stage-balance-l3',
  name: 'Four-Stage Balance · Level 3',
  category: 'balance',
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
      ctaLabel: 'Step onto the High Rope',
    },
    briefing: {
      runLabel: 'HEEL TO TOE · ARMS CROSSED · ABOUT 2½ MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The Pushkar fair by lantern light: the high rope, the moon over the lake, and a crowd below.',
      doTiles: ['LEFT FOOT IN FRONT · 30 BEATS', 'RIGHT FOOT IN FRONT · 30 BEATS'],
      movementSentence:
        'Stand heel to toe with your arms crossed on your chest and hold still for up to thirty drum beats, first with your left foot in front, then with your right. A foot not held all the way gets a second try. Barefoot, a wall within reach.',
      outcomeLine: 'How long you held heel to toe with each foot in front, how steadily you stood, and how even the two sides were.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'The night show on the high rope: heel to toe, arms crossed, up to 30 seconds with each foot in front.',
      tags: [
        { label: 'ABOUT 2½ MINUTES' },
        { label: 'ARMS CROSSED' },
        { label: 'BAREFOOT' },
      ],
    },
  },
  sortOrder: 283,
  description:
    'The long tandem stand of the 4-Stage Balance Test (CDC STEADI, with the Health ABC extension): heel to toe with the arms crossed, up to 30 seconds with each foot in front, the better of two tries. Scored on the mean hold of both feet, how steadily you stood, and how even the two sides were.',
  basicInfo: {
    tagline: HOOK,
    outcome: 'Heel-to-toe hold · how steady · how even',
    heroImage: PLACEHOLDER,
    highlights: [
      'Barefoot, beside a wall',
      'Phone upright, 2 to 3 metres away',
      'Heel to toe, arms crossed, each foot in front',
    ],
    durationLabel: 'About 2½ minutes',
    posture: 'standing',
  },
  detailedInstructions: {
    title: 'Four-Stage Balance · Level 3 — The Night Show',
    subtitle: 'Heel to toe, arms crossed: thirty drum beats with each foot in front.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'Your arms are crossed in this level, so keep a wall or a room corner within arm\'s reach and uncross them to steady yourself whenever you need to. Stand on a firm, flat, dry floor, barefoot. Stop if you need the wall to stay up, or if anything feels wrong.',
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
  // The scored bands are Code X p.14's (heel-to-toe hold, the mean of both
  // feet in front, most 30) in `src/lib/four-stage/fsb-scoring.ts`; this block
  // mirrors their edges for the platform's config shape. The isotropy flow
  // does not read it.
  scoring: {
    metric: 'duration_seconds',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 99, gender: 'all', excellent: 30, good: 24, fair: 18, poor: 12 },
    ],
  },
};
