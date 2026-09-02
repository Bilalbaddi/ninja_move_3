import type { GameConfig } from './types';

export const hojagiriDanceConfig: GameConfig = {
  id: 'hojagiri-dance',
  name: 'The Hojagiri Dance',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 36,
  description:
    'A standing, single-leg circle game set to the Hojagiri dance of the Tripuri Reang community — trace the leg forward, up, back and down through a glowing ring beside it. 30 seconds, with an unconditional rapid-fire Pitcher Turn at the 20-second mark.',

  basicInfo: {
    tagline:
      'Hojagiri, danced by the Tripuri Reang community, is performed balanced on top of an upturned earthen pitcher, hands often occupied with a bottle or lamp, all the real work carried in slow, circling movements of the hips and legs. You are training the leg-circle on solid ground first — the same shape the pitcher dance demands, without the pitcher yet.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/hojagiri-dance/step-1.png',
    highlights: [
      'Standing, full body in frame — choose which leg you are circling',
      'Trace the straight leg forward, up, back and down through the glowing ring',
      '15 circles, then an unconditional rapid-fire Pitcher Turn at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/hojagiri-dance/step-1.png', caption: 'Stand tall, choose your leg', stepTag: 'Step 1' },
    { image: '/games/hojagiri-dance/step-2.png', caption: 'Circle it forward, up, back, down', stepTag: 'Step 2' },
    { image: '/games/hojagiri-dance/step-3.png', caption: 'Keep the standing leg planted', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Hojagiri Dance — Standing Leg Circle',
    subtitle: 'Standing single-leg circles tracing a full forward-up-back-down path through a glowing ring. Choose your leg before you begin.',
    quickSteps: [
      'Stand about 2 metres from the camera so your full body is visible from head to feet.',
      'Choose which leg you will be circling for this session.',
      'When the glowing ring lights up beside that leg, trace your straight leg through it — forward, up, back, then down.',
      'Keep the standing leg planted and stable throughout — no wobbling, hopping, or leaning.',
      'Five clean circles in a row collects a pitcher ring.',
      'At 0:20 the drummers quicken — the Pitcher Turn calls up to 6 rapid circles, still controlled.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a standing, single-leg-control game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/hojagiri-dance/step-1.png', caption: 'Stand tall, choose your leg', stepTag: 'Step 1' },
      { image: '/games/hojagiri-dance/step-2.png', caption: 'Circle it forward, up, back, down', stepTag: 'Step 2' },
      { image: '/games/hojagiri-dance/step-3.png', caption: 'Keep the standing leg planted', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/hojagiri-dance/step-1.png', text: 'Choose which leg you are circling, then stand tall with your full body visible.' },
    { image: '/games/hojagiri-dance/step-2.png', text: 'Trace the glowing ring beside that leg — forward, up, back, then down.' },
    { image: '/games/hojagiri-dance/step-3.png', text: 'Keep the standing leg planted and stable the whole time.' },
    { image: '/games/hojagiri-dance/step-2.png', text: 'Five clean circles in a row collects a pitcher ring.' },
    { image: '/games/hojagiri-dance/step-3.png', text: 'At 0:20 the drummers quicken — circle fast, but still controlled, for the Pitcher Turn.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Choose which leg you are circling, then stand tall so your full body is visible from head to feet.',
    requireDistanceBand: true,
    requireStandingStraight: true,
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
