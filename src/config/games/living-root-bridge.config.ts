import type { GameConfig } from './types';

export const livingRootBridgeConfig: GameConfig = {
  id: 'living-root-bridge',
  name: 'The Living Root Bridge',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 20,
  description:
    'A controlled heel-walk crossing — heel down, toes lifted, on every step. 30 seconds, 24 clean-step opportunities, with a building rain-and-mist distraction and wet root marks to avoid.',

  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/living-root-bridge/living-root-bridge-hero.webp',
      heroFit: 'top-blend',
      hook:
        'Deep in the Khasi Hills, tree roots have grown into a bridge strong enough for a whole village to cross. Every crossing starts the same way — heel down, toes lifted, one steady step at a time.',
      ctaLabel: 'Cross the Bridge',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/living-root-bridge/living-root-bridge-scene.webp',
      sceneCaption: 'Wet root-wood underfoot, mist rising off the gorge below.',
      doTiles: ['HEEL DOWN', 'TOES UP'],
      movementSentence:
        'Plant your heel on each glowing mark and hold your toes lifted for a moment — the camera reads the step, you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/living-root-bridge/living-root-bridge-card.webp',
      storyLine: 'One steady crossing — twenty-four heel-down steps, with rain pearls for every clean streak.',
      tags: [
        { label: '30 SECONDS' },
        { label: '24 CLEAN STEPS' },
        { label: 'RAIN PEARLS ON STREAK' },
      ],
    },
  },

  basicInfo: {
    tagline:
      'Deep in the Khasi Hills, villagers have spent centuries guiding the roots of rubber fig trees across gorge rivers, until the roots themselves become a living bridge — jingkieng jri, strong enough to carry a whole village and still growing. Crossing one on wet, uneven root-wood is safest heel-first, toes lifted, weight controlled — the way every Nongriat child learns to walk before they are trusted on the bridge alone, from the dry village steps to a crossing in the full monsoon.',
    outcome: 'Balance score + Muscle Age',
    heroImage: '/games/living-root-bridge/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Heel down, toes lifted — held briefly on every step',
      '24 clean-step opportunities over 30 seconds',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/living-root-bridge/step-1.png', caption: 'Heel down on the glowing mark', stepTag: 'Step 1' },
    { image: '/games/living-root-bridge/step-2.png', caption: 'Lift your toes and HOLD', stepTag: 'Step 2' },
    { image: '/games/living-root-bridge/step-3.png', caption: 'Avoid the darker wet root mark', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Living Root Bridge — Heel Walk',
    subtitle: 'Heel down, toes lifted, held briefly — a steady, unhurried crossing.',
    quickSteps: [
      'Stand so your full body is visible, down to your feet.',
      'As each glowing heel-shaped mark appears, plant your heel on it with your toes lifted clear of the floor.',
      'Hold heel-down, toes-up for a moment before the next mark appears, slightly further along.',
      'A darker, glistening wet-root mark sometimes appears nearby — avoid it. It will not cost you points outright, but it breaks your clean streak.',
      'Five clean steps in a row catches a rain pearl in your gourd.',
      'There is no rush here — take your time. A light rain and mist builds through the crossing, but it never changes your score.',
    ],
    safetyNotice:
      'Avoid if you have active pain. Consult a physician first. This is a standing/walking game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/living-root-bridge/step-1.png', caption: 'Heel down on the glowing mark', stepTag: 'Step 1' },
      { image: '/games/living-root-bridge/step-2.png', caption: 'Lift your toes and HOLD', stepTag: 'Step 2' },
      { image: '/games/living-root-bridge/step-3.png', caption: 'Avoid the darker wet root mark', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/living-root-bridge/step-1.png', text: 'Stand so your full body is visible, down to your feet.' },
    { image: '/games/living-root-bridge/step-1.png', text: 'As each glowing heel mark appears, plant your heel with toes lifted clear of the floor.' },
    { image: '/games/living-root-bridge/step-2.png', text: 'Hold heel-down, toes-up for a moment before the next mark appears.' },
    { image: '/games/living-root-bridge/step-3.png', text: 'Avoid the darker, glistening wet-root mark — it breaks your clean streak.' },
    { image: '/games/living-root-bridge/step-3.png', text: 'Five clean steps in a row catches a rain pearl. No rush — take your time.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_HEEL', 'RIGHT_HEEL',
      'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Step back so your full body is visible, down to your feet.',
    requireDistanceBand: true,
    requireStandingStraight: true,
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
