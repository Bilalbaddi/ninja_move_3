import type { GameConfig } from './types';

export const greatWarriorL1Config: GameConfig = {
  id: 'great-warrior-l1',
  name: 'Smash of a Soldier · Level 1',
  category: 'mobility',
  difficulty: 1,
  durationSeconds: 20,
  isKriya360: true,
  isVisible: true,
  sortOrder: 2.33,
  description:
    'Kick each leg up through four jelly balls stacked from knee to belly height — 10 seconds per leg, kick as many times as you need. Clear all four on one leg with no wasted kick to open the Ayudhashala and claim a Titanium Greave.',

  basicInfo: {
    tagline:
      'Four jelly balls, knee to belly height, 10 seconds per leg. Clear the ladder clean and the Ayudhashala armoury opens — smash the descending greave before it withdraws. Walk away with a mobility score plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/great-warrior-l1/step-1.png',
    highlights: [
      'Standing, full body in frame',
      '10 seconds per leg — four orbs, knee to belly',
      'Clean ladder, no wasted kicks, unlocks a Titanium Greave',
    ],
    durationLabel: 'About 20 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/great-warrior-l1/step-1.png', caption: 'Stand tall and steady', stepTag: 'Step 1' },
    { image: '/games/great-warrior-l1/step-2.png', caption: 'Kick ONE leg straight up', stepTag: 'Step 2' },
    { image: '/games/great-warrior-l1/step-3.png', caption: 'Switch legs and repeat', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Smash of a Soldier · Level 1 — ROM Assessment',
    subtitle: 'Kick your leg up through four jelly balls stacked knee to belly height. Clear all four on one leg with no wasted kick to open the armoury.',
    quickSteps: [
      'Stand about 2 metres from the camera so your full body — head to feet — is visible.',
      'Keep both feet flat on the floor during calibration. The system locks your shoulder width as your body scale reference.',
      'When play begins, kick your front leg up through the four jelly balls — knee height to belly height (10/10/20/20 points).',
      'You have 10 seconds per leg. Kick as many times as you need — an orb once burst stays burst.',
      'Keep your trunk upright — leaning sideways triggers a lean penalty and subtracts points.',
      'Clear all four orbs on a leg with zero wasted kicks and the Ayudhashala armoury opens — smash the descending Titanium Greave within 3 seconds to claim it.',
      'After your first leg, a switch prompt appears. Stand level, then kick with your other leg for another 10-second window.',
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
