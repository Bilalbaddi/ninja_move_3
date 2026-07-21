import type { GameConfig } from './types';

export const catStanceConfig: GameConfig = {
  id: 'cat-stance',
  name: 'Cat Stance',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 180,
  isKriya360: false,
  isVisible: true,
  sortOrder: 11,
  description:
    'Single-leg balance — tap the floor disc with front toes while keeping all weight on the back leg.',

  basicInfo: {
    tagline:
      'Balance on your back leg and tap the glowing floor disc with your front toes — two sets, right foot back then left. Walk away with a single-leg balance score plus your balance Muscle Age.',
    outcome: 'Balance score + Muscle Age',
    heroImage: '/games/cat-stance/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'All weight on the back leg',
      'Two sets — right foot back, then left',
    ],
    durationLabel: '180 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/cat-stance/step-1.png', caption: 'Step ONE foot back', stepTag: 'Step 1' },
    { image: '/games/cat-stance/step-2.png', caption: 'Load the BACK leg, front heel up', stepTag: 'Step 2' },
    { image: '/games/cat-stance/step-3.png', caption: 'TAP the disc with front toes', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Cat Stance — Directional Balance',
    subtitle: 'Single-leg balance with front-toe floor taps. Two sets — right foot back, then left.',
    quickSteps: [
      'Stand 2 metres from the camera so your full body is visible from head to feet.',
      'Step your RIGHT foot back about one foot-length. Bend both knees and load your weight onto that back leg.',
      'Rest only the toes of your LEFT foot on the floor — front heel stays lifted throughout.',
      'When the glowing disc appears, tap it with your front toes, then lift back immediately.',
      'Keep all weight on your back leg — avoid leaning, hopping, or planting the front heel.',
    ],
    safetyNotice: 'Stop immediately if you feel off-balance, dizzy, or have knee/ankle pain.',
    imageSteps: [
      { image: '/games/cat-stance/step-1.png', caption: 'Step ONE foot back', stepTag: 'Step 1' },
      { image: '/games/cat-stance/step-2.png', caption: 'Load the BACK leg, front heel up', stepTag: 'Step 2' },
      { image: '/games/cat-stance/step-3.png', caption: 'TAP the disc with front toes', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    {
      image: '/games/cat-stance/step-1.png',
      text: 'Stand 2 metres from the camera so your full body is visible from head to feet.',
    },
    {
      image: '/games/cat-stance/step-1.png',
      text: 'Step your RIGHT foot back. Bend both knees and load all weight onto the back leg.',
    },
    {
      image: '/games/cat-stance/step-2.png',
      text: 'Keep only your left toes touching the floor — front heel lifted at all times.',
    },
    {
      image: '/games/cat-stance/step-3.png',
      text: 'Tap the glowing disc with your front toes when it appears, then lift back immediately.',
    },
    {
      image: '/games/cat-stance/step-3.png',
      text: 'No leaning, hopping, or planting the front heel. All weight stays on the back leg.',
    },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_HEEL', 'RIGHT_HEEL',
      'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Stand so your full body is visible from head to feet.',
    requireDistanceBand: true,
    requireStandingStraight: true,
    requireArmsRelaxed: true,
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
