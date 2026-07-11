import type { GameConfig } from './types';

export const greatWarriorL1Config: GameConfig = {
  id: 'great-warrior-l1',
  name: 'Great Warrior · Level 1',
  category: 'mobility',
  difficulty: 1,
  durationSeconds: 75,
  isKriya360: true,
  isVisible: true,
  sortOrder: 2.33,
  description:
    'Kick each leg up to burst the single waist-height orb — an easier entry point into hip flexion ROM training. Three kicks per leg, both sides, with automatic leg-switch calibration.',

  basicInfo: {
    tagline:
      'Kick one leg up to burst the waist-height orb — the easiest tier and a great warm-up for hip-flexion mobility. Walk away with a mobility score plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/great-warrior-l1/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Kick each leg 3 times — both sides',
      'Single waist-height orb (easiest tier)',
    ],
    durationLabel: 'About 75 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/great-warrior-l1/step-1.png', caption: 'Stand tall and steady', stepTag: 'Step 1' },
    { image: '/games/great-warrior-l1/step-2.png', caption: 'Kick ONE leg straight up', stepTag: 'Step 2' },
    { image: '/games/great-warrior-l1/step-3.png', caption: 'Switch legs and repeat', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Great Warrior · Level 1 — Assessment',
    subtitle: 'Kick your leg up to burst the waist-height orb. This is the easiest tier — a great warm-up for hip flexion ROM.',
    quickSteps: [
      'Stand about 2 metres from the camera so your full body — head to feet — is visible.',
      'Keep both feet flat on the floor during calibration. The system locks your shoulder width as your body scale reference.',
      'When play begins, kick your front leg straight up to burst the waist-height orb (3 pts).',
      'Keep your trunk upright — leaning sideways triggers a lean penalty and subtracts points.',
      'After 3 kicks on your first leg, a switch prompt appears. Stand level, then kick with your other leg for 3 more reps.',
      'Your Mobility Age is computed from total orb busts and lean penalties, age-normalised by cohort.',
    ],
    safetyNotice: 'Stop immediately if you feel pain in your hip, knee, or lower back. Ensure clear space around you. Consult a physician before starting if you have any existing joint or mobility issues.',
    imageSteps: [
      { image: '/games/great-warrior-l1/step-1.png', caption: 'Stand tall and steady', stepTag: 'Step 1' },
      { image: '/games/great-warrior-l1/step-2.png', caption: 'Kick ONE leg straight up', stepTag: 'Step 2' },
      { image: '/games/great-warrior-l1/step-3.png', caption: 'Switch legs and repeat', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/great-warrior-l1/step-1.png', text: 'Stand 2 metres from the camera so your full body is visible — head to feet.' },
    { image: '/games/great-warrior-l1/step-1.png', text: 'Keep both feet flat on the floor during calibration. Stay still until the ring fills.' },
    { image: '/games/great-warrior-l1/step-2.png', text: 'Kick your front leg straight up — burst the single waist-height orb.' },
    { image: '/games/great-warrior-l1/step-2.png', text: 'Keep your trunk upright — leaning sideways gives a lean penalty.' },
    { image: '/games/great-warrior-l1/step-3.png', text: 'After 3 kicks, switch legs when prompted. Then kick 3 more reps with the other leg.' },
  ],

  calibration: {
    requiredLandmarks: [
      'NOSE',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.35,
    instruction: 'Stand so your full body is visible from head to feet, with both feet flat on the floor.',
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
