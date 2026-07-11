import type { GameConfig } from './types';

export const meipayattuBodywaveConfig: GameConfig = {
  id: 'meipayattu-bodywave',
  name: 'Meipayattu Body Wave',
  category: 'mobility',
  difficulty: 3,
  durationSeconds: 90,
  isKriya360: true,
  isVisible: true,
  sortOrder: 8,
  description:
    'Sweep both arms up through five body zones in order (KNEE → HIP → CHEST → SHOULDER → OVERHEAD) — three waves of sequential full-body coordination.',

  basicInfo: {
    tagline:
      'Sweep both hands smoothly up through five body zones — knee to overhead — three times in a row. Walk away with a full-body coordination score plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/meipayattu-bodywave/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Both hands sweep together, in order',
      'Vertical: knee → overhead · 3 waves',
    ],
    durationLabel: '90 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/meipayattu-bodywave/step-1.png', caption: 'Start LOW, hands down', stepTag: 'Step 1' },
    { image: '/games/meipayattu-bodywave/step-2.png', caption: 'Sweep both hands UP in order', stepTag: 'Step 2' },
    { image: '/games/meipayattu-bodywave/step-3.png', caption: 'Finish TALL — reach overhead', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title:    'Meipayattu Body Wave — Assessment',
    subtitle: 'Sweep both hands upward through five body zones in order, three times. Score is based on how many zones you activate in sequence and how smoothly you connect them.',
    quickSteps: [
      'Stand about 1.5–2 metres from the camera so your full body is visible from head to feet.',
      'Keep your arms relaxed at your sides during calibration — wrists must be below your hips.',
      'When the countdown ends, begin sweeping both hands upward: KNEE → HIP → CHEST → SHOULDER → OVERHEAD.',
      'Keep both wrists close together as you rise through each zone — the system detects when you hit each disc.',
      'After reaching OVERHEAD, lower your arms back to the start position for the next wave.',
      'Three waves total — you have 90 seconds. Higher zones per wave and smoother transitions earn a better score.',
    ],
    safetyNotice:
      'Stop if you feel shoulder, neck, or back discomfort. Do not force the overhead reach. This assessment involves repeated overhead arm movement.',
    imageSteps: [
      { image: '/games/meipayattu-bodywave/step-1.png', caption: 'Start LOW, hands down', stepTag: 'Step 1' },
      { image: '/games/meipayattu-bodywave/step-2.png', caption: 'Sweep both hands UP in order', stepTag: 'Step 2' },
      { image: '/games/meipayattu-bodywave/step-3.png', caption: 'Finish TALL — reach overhead', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/meipayattu-bodywave/step-1.png', text: 'Stand 1.5–2 m from the camera so your full body is visible, head to feet.' },
    { image: '/games/meipayattu-bodywave/step-1.png', text: 'Arms relaxed at your sides during calibration — wrists below your hips.' },
    { image: '/games/meipayattu-bodywave/step-2.png', text: 'On GO, sweep both hands upward: KNEE → HIP → CHEST → SHOULDER → OVERHEAD.' },
    { image: '/games/meipayattu-bodywave/step-2.png', text: 'Keep both wrists close together as you rise through each glowing disc.' },
    { image: '/games/meipayattu-bodywave/step-3.png', text: 'After OVERHEAD, lower arms and start the next wave from KNEE.' },
    { image: '/games/meipayattu-bodywave/step-3.png', text: '3 waves · 90 seconds · smooth, sequential sweeps score highest.' },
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
