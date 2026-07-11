import type { GameConfig } from './types';

export const waveSweepL2Config: GameConfig = {
  id: 'wave-sweep-l2',
  name: 'Wave Sweep · Level 2',
  category: 'mobility',
  difficulty: 3,
  durationSeconds: 90,
  isKriya360: true,
  isVisible: true,
  sortOrder: 16,
  description:
    'Level 2 — Horizontal Sweep. Sweep both hands across your body left→right, then right→left, then left→right — three passes through five points in order. Scores sequencing and smoothness across the horizontal plane.',

  basicInfo: {
    tagline:
      'Sweep both hands sideways across your body through five points in order — the direction flips each wave. Walk away with a coordination score plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/wave-sweep-l2/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Both hands sweep together, in order',
      'Horizontal: side to side · 3 passes',
    ],
    durationLabel: '90 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/wave-sweep-l2/step-1.png', caption: 'Start LOW, hands down', stepTag: 'Step 1' },
    { image: '/games/wave-sweep-l2/step-2.png', caption: 'Sweep both hands UP in order', stepTag: 'Step 2' },
    { image: '/games/wave-sweep-l2/step-3.png', caption: 'Finish TALL — reach overhead', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title:    'Wave Sweep · Level 2 — Assessment',
    subtitle: 'Sweep both hands sideways across your body through five points in order, alternating direction each wave. Score is based on how many points you activate in sequence and how smoothly you connect them.',
    quickSteps: [
      'Stand about 1.5–2 metres from the camera so your full body is visible.',
      'During calibration, keep your arms relaxed — wrists below your hips.',
      'On GO, sweep both hands across your body at chest height, passing each glowing point in order: far-left → left → centre → right → far-right.',
      'Keep both wrists at the same height as you move sideways.',
      'The direction flips each wave — watch the banner (→, then ←, then →).',
      '3 passes · 90 seconds · smooth, in-order sweeps score highest.',
    ],
    safetyNotice:
      'Stop if you feel shoulder, neck, or back discomfort. Move within a comfortable range; do not force the reach.',
    imageSteps: [
      { image: '/games/wave-sweep-l2/step-1.png', caption: 'Start LOW, hands down', stepTag: 'Step 1' },
      { image: '/games/wave-sweep-l2/step-2.png', caption: 'Sweep both hands UP in order', stepTag: 'Step 2' },
      { image: '/games/wave-sweep-l2/step-3.png', caption: 'Finish TALL — reach overhead', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/wave-sweep-l2/step-1.png', text: 'Stand 1.5–2 m from the camera so your full body is visible.' },
    { image: '/games/wave-sweep-l2/step-1.png', text: 'Arms relaxed at your sides during calibration — wrists below your hips.' },
    { image: '/games/wave-sweep-l2/step-2.png', text: 'On GO, sweep both hands sideways at chest height: far-left → left → centre → right → far-right.' },
    { image: '/games/wave-sweep-l2/step-2.png', text: 'Keep both wrists at the same height as you move sideways through each glowing disc.' },
    { image: '/games/wave-sweep-l2/step-3.png', text: 'The direction flips each wave — watch the banner (→, then ←, then →).' },
    { image: '/games/wave-sweep-l2/step-3.png', text: '3 waves · 90 seconds · smooth, sequential sweeps score highest.' },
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
