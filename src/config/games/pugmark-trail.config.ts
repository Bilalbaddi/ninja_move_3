import type { GameConfig } from './types';

export const pugmarkTrailConfig: GameConfig = {
  id: 'pugmark-trail',
  name: 'The Pugmark Trail',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/pugmark-trail/pugmark-trail-hero.png',
      hook:
        'Fresh pugmarks in the sal forest. Move low and quiet, reach out and hold dead still — and when the langur calls, do not flinch.',
      ctaLabel: 'Follow the Trail',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/pugmark-trail/pugmark-trail-hero.png',
      sceneCaption: 'Kanha\'s sal forest at dawn, a line of fresh pugmarks in the soft earth.',
      doTiles: ['REACH AND HOLD', 'HIPS STAY SQUARE'],
      movementSentence:
        'On hands and knees, reach one hand forward and the opposite leg back to the glowing marks, and hold — the camera reads the hold, you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/pugmark-trail/pugmark-trail-hero.png',
      storyLine: 'One dawn round — fifteen reach-and-holds, side to side, with a langur alarm call at any moment.',
      tags: [
        { label: '30 SECONDS' },
        { label: '15 HOLDS' },
        { label: 'LANGUR ALARM CALL' },
      ],
    },
  },
  sortOrder: 20,
  description:
    'Down on hands and knees, reach one arm forward and the opposite leg back, and hold — an unpredictable langur alarm call tests whether you can hold your ground. 30 seconds, no rush, alternating sides.',

  basicInfo: {
    tagline:
      'A tracker reading fresh pugmarks in Kanha\'s sal forest moves low and quiet — down on hands and knees, one arm reaching forward to measure a print while the opposite leg extends back for balance, holding dead still before easing to the next mark. You are shadowing a senior ranger on a dawn round, learning to move through the forest without ever announcing yourself, all the way to the moment a langur\'s alarm call tells you something bigger than a pugmark is close.',
    outcome: 'Balance score + Muscle Age',
    heroImage: '/games/pugmark-trail/step-1.png',
    highlights: [
      'Hands and knees, full body in frame',
      'Reach opposite hand and foot, hold for 3 seconds',
      'An unpredictable langur alarm call tests your composure',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/pugmark-trail/step-1.png', caption: 'Down on HANDS AND KNEES, back flat', stepTag: 'Step 1' },
    { image: '/games/pugmark-trail/step-2.png', caption: 'Reach opposite hand and foot to the marks', stepTag: 'Step 2' },
    { image: '/games/pugmark-trail/step-3.png', caption: 'HOLD for 3 seconds — even through the alarm call', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Pugmark Trail — Bird Dog Reach',
    subtitle: 'Reach one arm forward and the opposite leg back, then hold dead still for 3 seconds.',
    quickSteps: [
      'Get down onto hands and knees with your full body visible — back flat like a tabletop.',
      'When the glowing marks appear ahead of one hand and behind the opposite foot, reach out to both.',
      'Hold the reach for a full 3 seconds — keep your hips level and square, no rotating or sagging.',
      'Ease back to the start before the next pair of marks appears on the other side.',
      'Every 3 clean holds in a row on the same side earns a pugmark cast, capped at one cast per side.',
      'Stay ready for a langur alarm call at any moment — hold your form through it without reacting.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a hands-and-knees game — skip it if you have a wrist or knee injury; clear a two-metre space on a padded or carpeted surface if possible.',
    imageSteps: [
      { image: '/games/pugmark-trail/step-1.png', caption: 'Down on HANDS AND KNEES, back flat', stepTag: 'Step 1' },
      { image: '/games/pugmark-trail/step-2.png', caption: 'Reach opposite hand and foot to the marks', stepTag: 'Step 2' },
      { image: '/games/pugmark-trail/step-3.png', caption: 'HOLD for 3 seconds — even through the alarm call', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/pugmark-trail/step-1.png', text: 'Get down onto hands and knees, full body visible, back flat.' },
    { image: '/games/pugmark-trail/step-2.png', text: 'Reach the opposite hand and foot out to the glowing marks.' },
    { image: '/games/pugmark-trail/step-3.png', text: 'Hold for 3 seconds — hips level, no rotating or sagging.' },
    { image: '/games/pugmark-trail/step-3.png', text: 'Ease back to start, then reach again on the other side.' },
    { image: '/games/pugmark-trail/step-3.png', text: 'A langur alarm call may sound at any moment — hold your form through it.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Get down onto hands and knees — full body in frame, back flat like a tabletop.',
    requireDistanceBand: true,
    requireStandingStraight: false,
    requireArmsRelaxed: false,
  },

  scoring: {
    metric: 'tap_score',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 39, gender: 'all', excellent: 95, good: 80, fair: 60, poor: 40 },
      { ageMin: 40, ageMax: 49, gender: 'all', excellent: 90, good: 75, fair: 55, poor: 35 },
      { ageMin: 50, ageMax: 59, gender: 'all', excellent: 85, good: 70, fair: 50, poor: 30 },
      { ageMin: 60, ageMax: 69, gender: 'all', excellent: 80, good: 65, fair: 45, poor: 25 },
      { ageMin: 70, ageMax: 99, gender: 'all', excellent: 75, good: 60, fair: 40, poor: 20 },
    ],
  },
};
