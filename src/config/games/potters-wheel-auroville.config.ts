import type { GameConfig } from './types';

export const pottersWheelAurovilleConfig: GameConfig = {
  id: 'potters-wheel-auroville',
  name: "The Potter's Wheel of Auroville",
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 27,
  description:
    'Lift one knee straight up to the glowing mark above it, then lower with control — the wheel never quite slowing. 30 seconds, alternating knees, with an unconditional Firing Deadline of rapid kicks in the final 8 seconds.',

  basicInfo: {
    tagline:
      "In a potter's studio in Auroville, a traditional foot-powered wheel is kept spinning by a steady knee-lift kick, timed to keep the clay turning at exactly the speed a bowl needs to rise. You are seated at the wheel for your first real session, learning the kick before you're allowed to touch the clay itself.",
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/potters-wheel-auroville/step-1.png',
    highlights: [
      'Seated, hips, knees and ankles in frame',
      'Lift one knee straight up to the mark, then lower with control',
      'The Firing Deadline — the clay starts to dry for a rapid-kick sprint at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'seated',
  },

  swipeSlides: [
    { image: '/games/potters-wheel-auroville/step-1.png', caption: 'Sit facing the camera, hips level, feet near the floor', stepTag: 'Step 1' },
    { image: '/games/potters-wheel-auroville/step-2.png', caption: 'Lift the knee FULLY UP to the mark, then lower with control', stepTag: 'Step 2' },
    { image: '/games/potters-wheel-auroville/step-3.png', caption: 'The Firing Deadline — quick, controlled kicks', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: "The Potter's Wheel of Auroville — Alternating Seated Knee Lift",
    subtitle: 'Lift one knee fully up to the glowing mark above it, then lower it back down with control.',
    quickSteps: [
      'Sit on a stable chair facing the camera, hips, knees and ankles visible.',
      'When a mark lights up above one knee, lift that knee straight up to meet it, then lower it back down with control.',
      'A kick only scores at a full lift — a shallow lift that never rises far enough does not count, and a fast drop on the way down does not count either.',
      'The mark then lights up above the other knee — keep kicking, knee to knee.',
      'Every 5 clean, full lifts in a row — either knee, counted together — throws a coil of clay, up to 4.',
      'At 0:20, the clay starts to dry — the Firing Deadline. Marks come every second; lift fully and lower with control for up to 8 rapid kicks.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a seated game — a stable chair is recommended; keep the hips and knees clearly in frame.',
    imageSteps: [
      { image: '/games/potters-wheel-auroville/step-1.png', caption: 'Sit facing the camera, hips level, feet near the floor', stepTag: 'Step 1' },
      { image: '/games/potters-wheel-auroville/step-2.png', caption: 'Lift the knee FULLY UP to the mark, then lower with control', stepTag: 'Step 2' },
      { image: '/games/potters-wheel-auroville/step-3.png', caption: 'The Firing Deadline — quick, controlled kicks', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/potters-wheel-auroville/step-1.png', text: 'Sit on a stable chair facing the camera, hips, knees and ankles visible.' },
    { image: '/games/potters-wheel-auroville/step-2.png', text: 'Lift the marked knee fully up to the glowing mark above it, then lower it back down with control.' },
    { image: '/games/potters-wheel-auroville/step-2.png', text: 'A shallow lift that never rises far enough, or a fast drop on the way down, does not count and breaks the streak.' },
    { image: '/games/potters-wheel-auroville/step-2.png', text: 'Every 5 clean, full lifts in a row — counted across both knees — throws a coil of clay, up to 4.' },
    { image: '/games/potters-wheel-auroville/step-3.png', text: 'At 0:20 the clay starts to dry — lift fully and lower with control for the Firing Deadline.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Sit facing the camera — hips, knees and ankles visible.',
    requireDistanceBand: false,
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
