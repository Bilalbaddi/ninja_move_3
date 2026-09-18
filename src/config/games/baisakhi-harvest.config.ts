import type { GameConfig } from './types';

export const baisakhiHarvestConfig: GameConfig = {
  id: 'baisakhi-harvest',
  name: 'The Baisakhi Harvest',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/baisakhi-harvest/baisakhi-harvest-hero.png',
      hook:
        'The wheat is in and the dhol has started between the stacks. Slide low from side to side, full depth every time, as the drummers close in.',
      ctaLabel: 'Join the Harvest',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/baisakhi-harvest/baisakhi-harvest-hero.png',
      sceneCaption: 'A Punjab wheat field at sunset, sheaves stacked high and the dhol already playing.',
      doTiles: ['SLIDE LOW TO THE MARK', 'SHOULDERS STILL'],
      movementSentence:
        'Stand facing the camera and slide low toward each glowing mark, full depth, side to side — the camera reads the slide, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/baisakhi-harvest/baisakhi-harvest-hero.png',
      storyLine: 'One harvest dance — twenty full-depth slides, then the Golden Harvest Rush at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 SIDE-SLIDES' },
        { label: 'GOLDEN HARVEST RUSH AT 0:20' },
      ],
    },
  },
  sortOrder: 21,
  description:
    'Low, driving side-to-side squats between the wheat stacks — full depth to one side, then the other, as the dhol drums close in. 30 seconds, with an unconditional Golden Harvest Rush of double-reps in the final 8 seconds.',

  basicInfo: {
    tagline:
      'Baisakhi marks the wheat harvest across Punjab, and by tradition the fields empty into dancing before the grain is even fully in — dhol drums start up between the stacked sheaves, and Bhangra\'s low, driving side-to-side steps are as much a part of harvest work as the cutting was. You are a farmer\'s daughter or son joining the dance between the wheat stacks, sliding low from side to side as the drummers close in, all the way to the mela at full tempo once the grain is safely in.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/baisakhi-harvest/step-1.png',
    highlights: [
      'Standing tall, full body in frame',
      'Slide low, full depth, toward the glowing mark',
      'The Golden Harvest Rush — dhol drums and a rapid double-rep sprint at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/baisakhi-harvest/step-1.png', caption: 'Stand TALL, full body in frame', stepTag: 'Step 1' },
    { image: '/games/baisakhi-harvest/step-2.png', caption: 'Slide low, FULL DEPTH, to the glowing mark', stepTag: 'Step 2' },
    { image: '/games/baisakhi-harvest/step-3.png', caption: 'The Golden Harvest Rush — both sides, rapid double-reps', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Baisakhi Harvest — Side Slide',
    subtitle: 'Slide low from side to side, full squat depth toward the glowing floor mark, shoulders level and still.',
    quickSteps: [
      'Stand tall, full body visible, feet apart, facing the camera.',
      'When a mark lights up at squat depth on one side, slide low toward it — full depth, shoulders level and still.',
      'A rep only scores at full depth — a shallow, half-bent slide lands on the dimmer decoy mark instead and does not count.',
      'The mark then lights up on the other side — keep sliding, side to side.',
      'Every 5 clean, full-depth side-slides in a row bundles a wheat sheaf, up to 4.',
      'At 0:20, the dhol drums roll — the Golden Harvest Rush. Marks appear on both sides at once; slide fully from one side to the other, full depth, for up to 8 double-reps.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a standing game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/baisakhi-harvest/step-1.png', caption: 'Stand TALL, full body in frame', stepTag: 'Step 1' },
      { image: '/games/baisakhi-harvest/step-2.png', caption: 'Slide low, FULL DEPTH, to the glowing mark', stepTag: 'Step 2' },
      { image: '/games/baisakhi-harvest/step-3.png', caption: 'The Golden Harvest Rush — both sides, rapid double-reps', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/baisakhi-harvest/step-1.png', text: 'Stand tall, full body visible, feet apart, facing the camera.' },
    { image: '/games/baisakhi-harvest/step-2.png', text: 'Slide low toward the glowing floor mark — full squat depth, shoulders level and still.' },
    { image: '/games/baisakhi-harvest/step-2.png', text: 'A shallow, half-bent slide lands on the dimmer decoy mark instead and breaks the streak.' },
    { image: '/games/baisakhi-harvest/step-2.png', text: 'Every 5 clean, full-depth side-slides in a row bundles a wheat sheaf, up to 4.' },
    { image: '/games/baisakhi-harvest/step-3.png', text: 'At 0:20 the dhol drums roll — slide fully from side to side, full depth, for the Golden Harvest Rush.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand tall — full body in frame, feet apart, facing the camera.',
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
