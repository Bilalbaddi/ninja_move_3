import type { GameConfig } from './types';

export const elephantStanceConfig: GameConfig = {
  id: 'elephant-stance',
  name: 'Elephant Stance',
  category: 'mobility',
  difficulty: 1,
  durationSeconds: 75,
  isKriya360: true,
  isVisible: true,
  sortOrder: 5,
  description:
    'Deep squat assessment: push both knees out over the feet and hold hip depth for 3 cycles — evaluates compound hip, ankle, and knee mobility.',

  basicInfo: {
    tagline:
      'Drop into a wide, deep squat and push both knees out over your feet — hold the bottom, then rise, for 3 cycles. Walk away with a compound hip, knee and ankle mobility score plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/elephant-stance/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Feet 1.5× shoulder width, toes out',
      '3 deep-squat cycles',
    ],
    durationLabel: '75 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/elephant-stance/step-1.png', caption: 'Feet WIDE, toes turned out', stepTag: 'Step 1' },
    { image: '/games/elephant-stance/step-2.png', caption: 'Squat DEEP — push knees out', stepTag: 'Step 2' },
    { image: '/games/elephant-stance/step-3.png', caption: 'Hold, then rise FULLY', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Elephant Stance — Assessment',
    subtitle: 'A wide deep-squat test that measures compound hip, ankle, and knee mobility across 3 cycles.',
    quickSteps: [
      'Stand about 1.5 metres from the camera so your full body is visible from head to feet.',
      'Feet wide — 1.5× shoulder width, toes turned slightly out. Arms relaxed at sides.',
      'Wait for calibration to confirm your standing position (green ring fills up).',
      'Squat as deep as you can, pushing both knees out over your feet.',
      'Hold the bottom for 2 seconds to score the Hip Depth green ball.',
      'Rise back up fully to reset for the next cycle — 3 cycles total.',
      'Faults (cave-in, heel rise, lean) are tracked per cycle but scored once.',
    ],
    safetyNotice:
      'Stop immediately if you feel pain in your knees, hips, or ankles. Warm up thoroughly. Not suitable for acute lower-limb injuries. Consult a physiotherapist if unsure.',
    imageSteps: [
      { image: '/games/elephant-stance/step-1.png', caption: 'Feet WIDE, toes turned out', stepTag: 'Step 1' },
      { image: '/games/elephant-stance/step-2.png', caption: 'Squat DEEP — push knees out', stepTag: 'Step 2' },
      { image: '/games/elephant-stance/step-3.png', caption: 'Hold, then rise FULLY', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/elephant-stance/step-1.png', text: 'Stand 1.5 metres from the camera — full body visible.' },
    { image: '/games/elephant-stance/step-1.png', text: 'Feet 1.5× shoulder width, toes slightly turned out.' },
    { image: '/games/elephant-stance/step-2.png', text: 'Wait for calibration then squat as deep as you can.' },
    { image: '/games/elephant-stance/step-2.png', text: 'Push both knees out over your feet at the bottom.' },
    { image: '/games/elephant-stance/step-2.png', text: 'Hold the deep position for 2 seconds to score the hip ball.' },
    { image: '/games/elephant-stance/step-3.png', text: 'Rise fully between cycles — 3 cycles total.' },
  ],

  calibration: {
    requiredLandmarks: [
      'NOSE',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Stand wide with feet 1.5× shoulder width — full body visible.',
    requireDistanceBand:     true,
    requireStandingStraight: true,
    requireArmsRelaxed:      false,
  },

  scoring: {
    metric: 'accuracy_percent',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 39, gender: 'all', excellent: 90, good: 75, fair: 55, poor: 35 },
      { ageMin: 40, ageMax: 49, gender: 'all', excellent: 85, good: 70, fair: 50, poor: 30 },
      { ageMin: 50, ageMax: 59, gender: 'all', excellent: 80, good: 65, fair: 45, poor: 25 },
      { ageMin: 60, ageMax: 69, gender: 'all', excellent: 75, good: 60, fair: 40, poor: 20 },
      { ageMin: 70, ageMax: 99, gender: 'all', excellent: 70, good: 55, fair: 35, poor: 15 },
    ],
  },
};
