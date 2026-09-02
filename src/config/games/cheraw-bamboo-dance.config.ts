import type { GameConfig } from './types';

export const cherawBambooDanceConfig: GameConfig = {
  id: 'cheraw-bamboo-dance',
  name: 'The Cheraw Bamboo Dance',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 34,
  description:
    'A supported seated-or-kneeling knee-hover game inspired by Mizoram’s bamboo dance — lift both knees evenly to the glowing bamboo lines, hold briefly, then lower with control. 30 seconds, with an unconditional rapid-fire Bamboo Quickstep at the 20-second mark.',

  basicInfo: {
    tagline:
      'Cheraw, Mizoram’s famous bamboo dance, is danced between long horizontal poles that clap open and shut in time to the music — a dancer’s knees have to hover and clear the poles at exactly the right instant, or the dance ends with a very public catch. You are practising the hover on open ground, timing the lift before you ever step between real bamboo.',
    outcome: 'Balance score + Muscle Age',
    heroImage: '/games/cheraw-bamboo-dance/step-1.png',
    highlights: [
      'Seated or kneeling, facing the camera, full body in frame',
      'Lift both knees evenly to the glowing bamboo lines, then a controlled lower — no dropping',
      '15 hovers, then an unconditional rapid-fire Bamboo Quickstep at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'seated',
  },

  swipeSlides: [
    { image: '/games/cheraw-bamboo-dance/step-1.png', caption: 'Sit or kneel, facing the camera', stepTag: 'Step 1' },
    { image: '/games/cheraw-bamboo-dance/step-2.png', caption: 'Lift both knees evenly to the glowing lines', stepTag: 'Step 2' },
    { image: '/games/cheraw-bamboo-dance/step-3.png', caption: 'Lower back DOWN with control', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Cheraw Bamboo Dance — Knee Hover',
    subtitle: 'Supported seated-or-kneeling knee hovers with a controlled lower. Meet the glowing bamboo lines at knee height, then lower with control before the window closes.',
    quickSteps: [
      'Sit or kneel on a mat or soft flooring, facing the camera, full body in frame.',
      'When the glowing bamboo lines light up at knee height, lift both knees up to meet them evenly.',
      'Hold briefly, then lower back down with control before the window closes to score the hover.',
      'A lopsided lift, where one knee rises noticeably more than the other, or a quick, uncontrolled drop, does not score.',
      'Five clean hovers in a row threads a bamboo bead.',
      'At 0:20 the pole-clappers speed up for the Bamboo Quickstep — a rapid-fire run of up to 6 hovers, unconditional, no streak required, but still lifted evenly.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a floor-based game, seated or kneeling — a mat is recommended; no standing balance is required.',
    imageSteps: [
      { image: '/games/cheraw-bamboo-dance/step-1.png', caption: 'Sit or kneel, facing the camera', stepTag: 'Step 1' },
      { image: '/games/cheraw-bamboo-dance/step-2.png', caption: 'Lift both knees evenly to the glowing lines', stepTag: 'Step 2' },
      { image: '/games/cheraw-bamboo-dance/step-3.png', caption: 'Lower back DOWN with control', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/cheraw-bamboo-dance/step-1.png', text: 'Sit or kneel on the floor, facing the camera, with your full body visible.' },
    { image: '/games/cheraw-bamboo-dance/step-2.png', text: 'Lift both knees evenly up to meet the glowing bamboo lines.' },
    { image: '/games/cheraw-bamboo-dance/step-3.png', text: 'Lower back down with control — a lopsided lift or a quick drop does not score.' },
    { image: '/games/cheraw-bamboo-dance/step-3.png', text: 'Five clean hovers in a row threads a bamboo bead.' },
    { image: '/games/cheraw-bamboo-dance/step-2.png', text: 'At 0:20 the Bamboo Quickstep begins — hover fast, but still even.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Sit or kneel on the floor, facing the camera, full body in frame.',
    requireDistanceBand: true,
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
