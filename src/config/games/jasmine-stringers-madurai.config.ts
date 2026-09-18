import type { GameConfig } from './types';

export const jasmineStringersMaduraiConfig: GameConfig = {
  id: 'jasmine-stringers-madurai',
  name: 'The Jasmine Stringers of Madurai',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/jasmine-stringers-madurai/jasmine-stringers-madurai-hero.png',
      hook:
        'Dawn at the Madurai flower market, baskets of tight jasmine buds waiting. Spread your fingers wide to catch each one, close them to a full fist to gather — the first garland is due at the temple.',
      ctaLabel: 'Take a Basket',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/jasmine-stringers-madurai/jasmine-stringers-madurai-hero.png',
      sceneCaption: 'The flower market beside Meenakshi Temple before dawn, baskets heaped with jasmine.',
      doTiles: ['SPREAD TO CATCH', 'FIST TO GATHER'],
      movementSentence:
        'Hold your hands up to the camera, spread your fingers wide as each bud falls, then close to a full fist to catch it — the camera reads your hands, you never touch the phone.',
      outcomeLine: 'You get a Range of Motion score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/jasmine-stringers-madurai/jasmine-stringers-madurai-hero.png',
      storyLine: 'One morning at the market — twenty clean catches, then the Thousand-Petal Rush at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 CATCHES' },
        { label: 'THOUSAND-PETAL RUSH AT 0:20' },
      ],
    },
  },
  sortOrder: 20,
  description:
    'Fingers spread wide to catch a falling jasmine bud, then close to a full fist to gather it — 20 catches, with a rapid-fire Thousand-Petal Rush in the final 8 seconds.',

  basicInfo: {
    tagline:
      'Before dawn, the flower market outside Meenakshi Temple in Madurai fills with baskets of malli — jasmine — picked while still tight buds, ready to be opened and strung into garlands before the day\'s heat closes them for good. A stringer\'s hands work fast: fingers spread wide to catch a falling handful, then close fully to gather it, over and over, all morning until the day\'s first full garland is ready for the temple\'s dawn ceremony. You are apprenticed to one of the market\'s fastest stringers, learning the hand speed the trade actually runs on.',
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/jasmine-stringers-madurai/step-1.png',
    highlights: [
      'Hands only — sit or stand, whatever keeps them steady',
      'Full finger spread to catch, full fist to gather',
      '20 catches, with a rapid-fire Thousand-Petal Rush at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/jasmine-stringers-madurai/step-1.png', caption: 'Fingers wide — a full SPREAD to catch the falling bud', stepTag: 'Step 1' },
    { image: '/games/jasmine-stringers-madurai/step-2.png', caption: 'Close to a full FIST to gather it', stepTag: 'Step 2' },
    { image: '/games/jasmine-stringers-madurai/step-3.png', caption: 'The Thousand-Petal Rush — fast, full-range catches', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Jasmine Stringers of Madurai — Finger Bloom',
    subtitle: 'Spread your fingers wide as the bud falls, then close to a full fist as it lands, before the window closes.',
    quickSteps: [
      'Hold one or both hands up where the camera can see them clearly — sitting or standing both work.',
      'When a glowing jasmine bud appears above your hand, spread your fingers to full extension as it falls.',
      'Close your hand to a full fist as it lands, before the shrinking window runs out, to catch it.',
      'A duller, wilted bud sometimes falls alongside the fresh one — leave it uncaught. Catching it breaks your streak.',
      'Five clean catches in a row gathers a jasmine bud toward the day\'s garland, up to 4.',
      'At 0:20 the basket upends — the Thousand-Petal Rush. Full spread-to-close catches, fast, for 8 seconds.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a seated or standing hand game — no floor space needed; make sure one or both hands are clearly lit and in frame.',
    imageSteps: [
      { image: '/games/jasmine-stringers-madurai/step-1.png', caption: 'Fingers wide — a full SPREAD to catch the falling bud', stepTag: 'Step 1' },
      { image: '/games/jasmine-stringers-madurai/step-2.png', caption: 'Close to a full FIST to gather it', stepTag: 'Step 2' },
      { image: '/games/jasmine-stringers-madurai/step-3.png', caption: 'The Thousand-Petal Rush — fast, full-range catches', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/jasmine-stringers-madurai/step-1.png', text: 'Hold one or both hands up where the camera can see them clearly — sitting or standing both work.' },
    { image: '/games/jasmine-stringers-madurai/step-1.png', text: 'When a glowing jasmine bud appears, spread your fingers to full extension as it falls.' },
    { image: '/games/jasmine-stringers-madurai/step-2.png', text: 'Close your hand to a full fist as it lands, before the window runs out, to catch it.' },
    { image: '/games/jasmine-stringers-madurai/step-2.png', text: 'Ignore the duller, wilted decoy bud. Five clean catches in a row gathers a jasmine bud.' },
    { image: '/games/jasmine-stringers-madurai/step-3.png', text: 'At 0:20 the basket upends — full spread-to-close catches, fast, for the Thousand-Petal Rush.' },
  ],

  calibration: {
    requiredLandmarks: [
      'WRIST', 'THUMB_TIP',
      'INDEX_FINGER_TIP', 'MIDDLE_FINGER_TIP', 'RING_FINGER_TIP', 'PINKY_TIP',
      'MIDDLE_FINGER_MCP',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Hold one or both hands up, clearly lit and in frame — this game tracks hands, not your full body. You may sit or stand.',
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
