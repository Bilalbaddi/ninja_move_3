import type { GameConfig } from './types';

export const reachAndRiseConfig: GameConfig = {
  id: 'reach-and-rise',
  name: 'Reach & Rise',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 120,
  isKriya360: true,
  isVisible: true,
  sortOrder: 14,
  description:
    'Reach forward-and-down, then rise up-and-gently-back — measures sagittal spinal reach (flexion and extension) and your flexion/extension balance, up to 10 reaches per direction.',

  basicInfo: {
    tagline:
      'Reach forward-and-down toward the floor, then sweep up and reach tall with a gentle backward lean — up to 10 reaches each way. Walk away with a spinal flexion/extension score plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/reach-and-rise/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Knees mostly straight on the way down',
      'Up to 10 reaches per direction',
    ],
    durationLabel: '120 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/reach-and-rise/step-1.png', caption: 'Stand tall, arms relaxed', stepTag: 'Step 1' },
    { image: '/games/reach-and-rise/step-2.png', caption: 'Reach DOWN toward the floor', stepTag: 'Step 2' },
    { image: '/games/reach-and-rise/step-3.png', caption: 'Rise UP and reach tall', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Reach & Rise — Assessment',
    subtitle: 'Reach forward-and-down, then rise up-and-gently-back. Up to 10 reaches per direction.',
    quickSteps: [
      'Place your device so the camera can see you from head to feet — stand back about 2–3 metres, facing the camera.',
      'Stand tall, feet about hip-width apart, arms relaxed by your sides.',
      'When prompted, reach both hands down toward your shins or the floor. Hold for 2 seconds, keeping your knees mostly straight. Up to 10 forward reaches.',
      'The timer pauses for a short changeover while your stance is re-checked.',
      'Sweep both arms up overhead and reach as tall as you can, allowing only a small, gentle backward lean — never force it. Hold for 2 seconds. Up to 10 rise-and-extend reaches.',
      'Keep your knees mostly straight on the way down, and don’t hold onto anything for support.',
    ],
    safetyNotice:
      'Move slowly and only within a comfortable range — never force the backward reach. Bend your knees slightly if reaching down feels tight. Stop if you feel any back pain or dizziness. This is a wellness check, not a medical diagnosis.',
    imageSteps: [
      { image: '/games/reach-and-rise/step-1.png', caption: 'Stand tall, arms relaxed', stepTag: 'Step 1' },
      { image: '/games/reach-and-rise/step-2.png', caption: 'Reach DOWN toward the floor', stepTag: 'Step 2' },
      { image: '/games/reach-and-rise/step-3.png', caption: 'Rise UP and reach tall', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/reach-and-rise/step-1.png', text: 'Stand 2–3 metres from the camera, facing it, so you are visible from head to feet.' },
    { image: '/games/reach-and-rise/step-1.png', text: 'Stand tall, feet hip-width apart, arms relaxed by your sides.' },
    { image: '/games/reach-and-rise/step-2.png', text: 'Reach both hands down toward your shins or the floor — hold 2 seconds. Up to 10 reps.' },
    { image: '/games/reach-and-rise/step-2.png', text: 'Short changeover pause while your stance is re-checked.' },
    { image: '/games/reach-and-rise/step-3.png', text: 'Reach up tall overhead with a gentle backward lean — hold 2 seconds. Up to 10 reps. Never force it.' },
  ],

  calibration: {
    requiredLandmarks: [
      'NOSE',
      'LEFT_SHOULDER',   'RIGHT_SHOULDER',
      'LEFT_WRIST',      'RIGHT_WRIST',
      'LEFT_HIP',        'RIGHT_HIP',
      'LEFT_KNEE',       'RIGHT_KNEE',
      'LEFT_ANKLE',      'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.35,
    instruction:
      'Step back so I can see you from head to feet, then stand tall and still, arms relaxed by your sides.',
    requireDistanceBand:     true,
    requireStandingStraight: true,
    requireArmsRelaxed:      true,
  },

  scoring: {
    metric: 'accuracy_percent',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 39, gender: 'all', excellent: 90, good: 75, fair: 55, poor: 35 },
      { ageMin: 40, ageMax: 49, gender: 'all', excellent: 85, good: 70, fair: 50, poor: 30 },
      { ageMin: 50, ageMax: 59, gender: 'all', excellent: 80, good: 65, fair: 45, poor: 25 },
      { ageMin: 60, ageMax: 69, gender: 'all', excellent: 75, good: 60, fair: 40, poor: 22 },
      { ageMin: 70, ageMax: 99, gender: 'all', excellent: 70, good: 55, fair: 35, poor: 18 },
    ],
  },
};
