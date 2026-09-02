import type { GameConfig } from './types';

export const bathukammaFlowerStackConfig: GameConfig = {
  id: 'bathukamma-flower-stack',
  name: 'The Bathukamma Flower Stack',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 34,
  description:
    'A standing heel-lift game set at Telangana\'s Bathukamma festival — rise fully onto your toes to meet the glowing height-bar, then lower with control. 30 seconds, with an unconditional rapid-fire Procession Rush at the 20-second mark.',

  basicInfo: {
    tagline:
      "During Telangana's Bathukamma festival, women build tall, tiered stacks of flowers — the bathukamma itself — layer by layer, rising onto their toes to set the topmost blooms before the whole stack is carried out to be floated on water. You are building your first stack this year, learning to rise and settle without ever disturbing a single layer below.",
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/bathukamma-flower-stack/step-1.png',
    highlights: [
      'Standing, facing the camera, full body in frame',
      'Rise fully onto your toes to the glowing height-bar, then a controlled lower — no dropping',
      '24 rises, then an unconditional rapid-fire Procession Rush at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/bathukamma-flower-stack/step-1.png', caption: 'Stand facing the camera, knees soft', stepTag: 'Step 1' },
    { image: '/games/bathukamma-flower-stack/step-2.png', caption: 'Rise UP fully onto your toes', stepTag: 'Step 2' },
    { image: '/games/bathukamma-flower-stack/step-3.png', caption: 'Lower back DOWN with control', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Bathukamma Flower Stack — Standing Heel Lift',
    subtitle: 'Standing heel raises with a controlled lower. Meet the glowing height-bar above your heels, then settle back down before the window closes.',
    quickSteps: [
      'Stand facing the camera, full body in frame, knees soft — not locked straight.',
      'When the glowing height-bar lights up above your heels, rise fully onto your toes to meet it.',
      'Hold briefly, then lower back down with control before the window closes to score the rise.',
      'A shallow rise, or knees straightening to help lift you, does not score.',
      'Five clean rises in a row settles a flower tier onto your stack.',
      'At 0:20 the procession is called — a rapid-fire run of up to 11 rises, unconditional, no streak required, but still settled with control.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a standing game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/bathukamma-flower-stack/step-1.png', caption: 'Stand facing the camera, knees soft', stepTag: 'Step 1' },
      { image: '/games/bathukamma-flower-stack/step-2.png', caption: 'Rise UP fully onto your toes', stepTag: 'Step 2' },
      { image: '/games/bathukamma-flower-stack/step-3.png', caption: 'Lower back DOWN with control', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/bathukamma-flower-stack/step-1.png', text: 'Stand facing the camera with your full body visible, knees soft — not locked.' },
    { image: '/games/bathukamma-flower-stack/step-2.png', text: 'Rise fully onto your toes to meet the glowing height-bar above your heels.' },
    { image: '/games/bathukamma-flower-stack/step-3.png', text: 'Lower back down with control — a shallow rise or locked knees won\'t score.' },
    { image: '/games/bathukamma-flower-stack/step-3.png', text: 'Five clean rises in a row settles a flower tier onto your stack.' },
    { image: '/games/bathukamma-flower-stack/step-2.png', text: 'At 0:20 the procession is called — rise and settle fast, but still controlled.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_HEEL', 'RIGHT_HEEL',
      'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_HIP', 'RIGHT_HIP',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand facing the camera, full body in frame, knees soft, feet flat on the floor.',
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
