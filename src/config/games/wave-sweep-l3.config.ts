import type { GameConfig } from './types';

export const waveSweepL3Config: GameConfig = {
  id: 'wave-sweep-l3',
  name: 'Wave Sweep · Level 3',
  category: 'mobility',
  difficulty: 3,
  durationSeconds: 90,
  isKriya360: true,
  isVisible: true,
  sortOrder: 17,
  description:
    'Level 3 — Rising & Falling Sweep. Sweep both hands up through five body zones, then back down, then up again — three passes that reverse direction each wave. Scores in-order sequencing and smoothness in both directions.',

  basicInfo: {
    tagline:
      'Sweep both hands up through five zones, then back down, then up again — reversing direction each wave. Walk away with a coordination score plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/wave-sweep-l3/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Both hands sweep together, in order',
      'Vertical, up & down · 3 passes',
    ],
    durationLabel: '90 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/wave-sweep-l3/step-1.png', caption: 'Sweep UP through the zones', stepTag: 'Step 1' },
    { image: '/games/wave-sweep-l3/step-2.png', caption: 'Reach the TOP', stepTag: 'Step 2' },
    { image: '/games/wave-sweep-l3/step-3.png', caption: 'Then sweep back DOWN', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title:    'Wave Sweep · Level 3 — Assessment',
    subtitle: 'Sweep both hands up through five body zones in order, then back down, then up again. Score is based on how many zones you activate in sequence and how smoothly you connect them in each direction.',
    quickSteps: [
      'Stand about 1.5–2 metres from the camera; full body visible; overhead room clear.',
      'During calibration, keep your arms relaxed — wrists below your hips.',
      'Wave 1 — sweep up: knee → hip → chest → shoulder → overhead.',
      'Wave 2 — sweep down: overhead → shoulder → chest → hip → knee.',
      'Wave 3 — sweep up again. Keep both wrists together throughout.',
      '3 passes · 90 seconds · smooth, in-order sweeps score highest.',
    ],
    safetyNotice:
      'Stop if you feel shoulder, neck, or back discomfort. Do not force the overhead reach. This assessment involves repeated overhead arm movement.',
    imageSteps: [
      { image: '/games/wave-sweep-l3/step-1.png', caption: 'Sweep UP through the zones', stepTag: 'Step 1' },
      { image: '/games/wave-sweep-l3/step-2.png', caption: 'Reach the TOP', stepTag: 'Step 2' },
      { image: '/games/wave-sweep-l3/step-3.png', caption: 'Then sweep back DOWN', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/wave-sweep-l3/step-1.png', text: 'Stand 1.5–2 m from the camera; full body visible; overhead room clear.' },
    { image: '/games/wave-sweep-l3/step-1.png', text: 'Arms relaxed at your sides during calibration — wrists below your hips.' },
    { image: '/games/wave-sweep-l3/step-2.png', text: 'Wave 1 — sweep up: knee → hip → chest → shoulder → overhead.' },
    { image: '/games/wave-sweep-l3/step-2.png', text: 'Wave 2 — sweep down: overhead → shoulder → chest → hip → knee.' },
    { image: '/games/wave-sweep-l3/step-3.png', text: 'Wave 3 — sweep up again. Keep both wrists together throughout.' },
    { image: '/games/wave-sweep-l3/step-3.png', text: '3 passes · 90 seconds · smooth, in-order sweeps score highest.' },
  ],

  calibration: {
    requiredLandmarks: [
      'NOSE',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_WRIST',    'RIGHT_WRIST',
      'LEFT_HIP',      'RIGHT_HIP',
      'LEFT_KNEE',     'RIGHT_KNEE',
    ],
    confidenceThreshold: 0.35,
    instruction: 'Stand so your full body is visible from head to knees, arms relaxed at your sides.',
    requireDistanceBand:     true,
    requireStandingStraight: true,
    requireArmsRelaxed:      false,
  },

  scoring: {
    metric: 'accuracy_percent',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 39, gender: 'all', excellent: 93, good: 78, fair: 58, poor: 38 },
      { ageMin: 40, ageMax: 49, gender: 'all', excellent: 88, good: 73, fair: 53, poor: 33 },
      { ageMin: 50, ageMax: 59, gender: 'all', excellent: 83, good: 68, fair: 48, poor: 28 },
      { ageMin: 60, ageMax: 69, gender: 'all', excellent: 78, good: 63, fair: 43, poor: 23 },
      { ageMin: 70, ageMax: 99, gender: 'all', excellent: 73, good: 58, fair: 38, poor: 18 },
    ],
  },
};
