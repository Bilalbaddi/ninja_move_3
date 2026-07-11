import type { GameConfig } from './types';

export const waveSweepL4Config: GameConfig = {
  id: 'wave-sweep-l4',
  name: 'Wave Sweep · Level 4',
  category: 'mobility',
  difficulty: 3,
  durationSeconds: 120,
  isKriya360: true,
  isVisible: true,
  sortOrder: 18,
  description:
    'Level 4 — Compass Sweep. Four passes, each a different direction — down, across (left→right), up, across (right→left). The axis changes every wave, testing multi-planar sequencing and coordination. Scores in-order activation and smoothness across all four sweeps.',

  basicInfo: {
    tagline:
      'Four passes, four directions — down, across, up, across — five points each, the axis changing every wave. Walk away with a multi-planar coordination score plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/wave-sweep-l4/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Both hands sweep together, in order',
      'Compass: 4 directions · 4 waves',
    ],
    durationLabel: '120 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/wave-sweep-l4/step-1.png', caption: 'Wave 1 — Sweep DOWN (top to bottom)', stepTag: 'Step 1' },
    { image: '/games/wave-sweep-l4/step-2.png', caption: 'Wave 2 — Sweep ACROSS (left to right)', stepTag: 'Step 2' },
    { image: '/games/wave-sweep-l4/step-3.png', caption: 'Wave 3 — Sweep UP (bottom to top)', stepTag: 'Step 3' },
    { image: '/games/wave-sweep-l4/step-4.png', caption: 'Wave 4 — Sweep BACK (right to left)', stepTag: 'Step 4' },
  ],

  detailedInstructions: {
    title:    'Wave Sweep · Level 4 — Assessment',
    subtitle: 'Sweep both hands through four different directions in order — down, across, up, across again — five points each. Score is based on how many points you activate in sequence and how smoothly you connect them in each direction.',
    quickSteps: [
      'Stand about 1.5–2 metres from the camera; full body visible; overhead and side room clear.',
      'Calibration: arms relaxed, wrists below hips.',
      'Wave 1 — sweep down: overhead → knee.',
      'Wave 2 — sweep across at chest height: far-left → far-right.',
      'Wave 3 — sweep up: knee → overhead.',
      'Wave 4 — sweep across back: far-right → far-left. Watch the banner for the next direction each time.',
    ],
    safetyNotice:
      'Stop if you feel shoulder, neck, or back discomfort. Do not force the overhead reach or side stretch. This assessment involves repeated overhead and sideways arm movement.',
    imageSteps: [
      { image: '/games/wave-sweep-l4/step-1.png', caption: 'Wave 1 — Sweep DOWN (top to bottom)', stepTag: 'Step 1' },
      { image: '/games/wave-sweep-l4/step-2.png', caption: 'Wave 2 — Sweep ACROSS (left to right)', stepTag: 'Step 2' },
      { image: '/games/wave-sweep-l4/step-3.png', caption: 'Wave 3 — Sweep UP (bottom to top)', stepTag: 'Step 3' },
      { image: '/games/wave-sweep-l4/step-4.png', caption: 'Wave 4 — Sweep BACK (right to left)', stepTag: 'Step 4' },
    ],
  },

  instructions: [
    { image: '/games/wave-sweep-l4/step-1.png', text: 'Stand 1.5–2 m from the camera; full body visible; overhead and side room clear.' },
    { image: '/games/wave-sweep-l4/step-1.png', text: 'Arms relaxed at your sides during calibration — wrists below your hips.' },
    { image: '/games/wave-sweep-l4/step-1.png', text: 'Wave 1 — sweep down: overhead → knee.' },
    { image: '/games/wave-sweep-l4/step-2.png', text: 'Wave 2 — sweep across at chest height: far-left → far-right.' },
    { image: '/games/wave-sweep-l4/step-3.png', text: 'Wave 3 — sweep up: knee → overhead.' },
    { image: '/games/wave-sweep-l4/step-4.png', text: 'Wave 4 — sweep across back: far-right → far-left. 4 passes · 120 seconds · smooth, in-order sweeps score highest.' },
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
