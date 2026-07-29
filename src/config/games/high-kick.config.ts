import type { GameConfig } from './types';

export const highKickConfig: GameConfig = {
  id: 'high-kick',
  name: 'Smash of a Soldier · Level 3',
  category: 'mobility',
  difficulty: 3,
  durationSeconds: 20,
  isKriya360: true,
  isVisible: true,
  sortOrder: 3,
  description:
    'Kick each leg up through four metal jelly balls stacked from belly to forehead height — 10 seconds per leg. Clear a leg with no wasted kick to drop a titanium helm, and clear both legs cleanly to open the Ayudhashala for a 15-second bonus round of alternating high kicks.',

  basicInfo: {
    tagline:
      'Kick as high as you can, one leg at a time, and burst all four balls from belly to forehead height before the 10-second window closes. A clean pass drops a titanium helm — clean both legs and the armoury opens for a bonus round.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/high-kick/step-1.png',
    highlights: [
      'Standing, full body in frame',
      '10 seconds per leg — clear all four balls',
      'Four ball tiers: belly → forehead',
    ],
    durationLabel: 'About 20 seconds (plus bonus rounds)',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/high-kick/step-1.png', caption: 'Stand tall and steady', stepTag: 'Step 1' },
    { image: '/games/high-kick/step-2.png', caption: 'Kick ONE leg straight up', stepTag: 'Step 2' },
    { image: '/games/high-kick/step-3.png', caption: 'Switch legs and repeat', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Smash of a Soldier · Level 3 — ROM Assessment',
    subtitle: 'Kick your leg up to burst four metal jelly balls stacked from belly to forehead height. Clear a leg with no wasted kick to earn a titanium helm.',
    quickSteps: [
      'Stand about 2 metres from the camera so your full body — head to feet — is visible.',
      'Keep both feet flat on the floor during calibration. The system locks your shoulder width as your body scale reference.',
      'When play begins, kick your front leg straight up. You have 10 seconds to burst all four balls — belly (5 pts), chest (10 pts), shoulder (20 pts), forehead (25 pts).',
      'Keep your trunk upright — leaning sideways triggers a lean penalty and subtracts points.',
      'Clear all four balls on a leg with no missed kick to drop a titanium helm — smash it within 3 seconds to claim it.',
      'After leg 1, a switch prompt appears. Stand level, then kick with your other leg within its own 10-second window.',
      'Clear both legs cleanly and the Ayudhashala opens: a 15-second bonus round of ten alternating high kicks at forehead height.',
      'Your Mobility Age is computed from total ball bursts and lean penalties, age-normalised by cohort.',
    ],
    safetyNotice: 'This level asks for kicks at forehead height, and the bonus round asks for repeated alternating high kicks over 15 seconds. Anyone with hip, hamstring, knee, or lower-back problems, or who is unsteady on one leg, should play Level 1 or 2 instead. Keep a wall or chair within reach. The bonus round is optional and can be stopped at any time with no score penalty. Stop immediately if you feel pain. Consult a physician before starting if you have any existing joint or mobility issues.',
    imageSteps: [
      { image: '/games/high-kick/step-1.png', caption: 'Stand tall and steady', stepTag: 'Step 1' },
      { image: '/games/high-kick/step-2.png', caption: 'Kick ONE leg straight up', stepTag: 'Step 2' },
      { image: '/games/high-kick/step-3.png', caption: 'Switch legs and repeat', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/high-kick/step-1.png', text: 'Stand 2 metres from the camera so your full body is visible — head to feet.' },
    { image: '/games/high-kick/step-1.png', text: 'Keep both feet flat on the floor during calibration. Stay still until the ring fills.' },
    { image: '/games/high-kick/step-2.png', text: 'Kick your front leg straight up — burst the orbs: waist, chest, shoulder, head.' },
    { image: '/games/high-kick/step-2.png', text: 'Keep your trunk upright — leaning sideways gives a lean penalty.' },
    { image: '/games/high-kick/step-3.png', text: 'After 3 kicks, switch legs when prompted. Then kick 3 more reps with the other leg.' },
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
