import type { GameConfig } from './types';

export const fishTapConfig: GameConfig = {
  id: 'fish-tap',
  name: 'Pearl Spot Hunt · Level 3',
  category: 'reflex',
  difficulty: 3,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  sortOrder: 1,
  description:
    'Fish dart in from all four sides in six colours — tap them with your hands, catch double-value grey fish, and collect pearls. Between 15s and 25s, three black fish appear that must be popped with your head, not your hands.',

  basicInfo: {
    tagline:
      'Fish swim in from every side of the screen in six colours — reach out and tap each one before it escapes. Large grey fish are worth double. Five fish of one colour, or three large fish, releases a pearl. Midway through, three black fish appear — pop those with your head, not your hands. Walk away with an upper-limb reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/fish-tap/step-1.png',
    highlights: [
      'Upper body, both hands, and head in frame',
      'Fish enter from all four sides',
      'Three black fish (15s–25s): pop with your head only',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/fish-tap/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
    { image: '/games/fish-tap/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
    { image: '/games/fish-tap/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Pearl Spot Hunt · Level 3 — Reflex Assessment',
    subtitle: 'Tap fish entering from all four sides with your hands. Between 15s and 25s, pop three black fish with your head instead.',
    quickSteps: [
      'Stand about 1.5 metres from the camera so your upper body, both arms, and your head are visible.',
      'Hold both arms out slightly so your hands are in frame.',
      'Fish enter from any of the four edges of the screen in six colours — tap each one with your hands before it swims off-screen.',
      'Large grey fish are worth double points. Tapping 5 fish of one colour, or 3 large fish, releases a pearl — tap the pearl to collect it.',
      'Between 15 and 25 seconds, three black fish appear — pop these with your head, not your hands, for a big pearl bonus.',
      'Each tap earns points — more points for catching fish later in the round.',
    ],
    safetyNotice: 'Stop if you feel discomfort. This assessment requires rapid arm movements. The head-pop sequence (15–25s) requires a controlled head movement — skip it if you have neck pain or a neck condition.',
    imageSteps: [
      { image: '/games/fish-tap/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
      { image: '/games/fish-tap/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
      { image: '/games/fish-tap/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/fish-tap/step-1.png', text: 'Stand 1.5 metres from the camera so your upper body is visible.' },
    { image: '/games/fish-tap/step-1.png', text: 'Hold both arms out — hands must be visible on screen.' },
    { image: '/games/fish-tap/step-2.png', text: 'Tap fish as they swim across the screen — they move from right to left.' },
    { image: '/games/fish-tap/step-3.png', text: 'Constant fast speed for the full 30 seconds. Stay sharp!' },
    { image: '/games/fish-tap/step-3.png', text: '30 seconds total — score as many taps as you can.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_WRIST', 'RIGHT_WRIST',
    ],
    confidenceThreshold: 0.3,
    instruction: 'Stand so your upper body and both arms are visible.',
    requireDistanceBand:     true,
    requireStandingStraight: false,
    requireArmsRelaxed:      false,
  },

  scoring: {
    metric: 'accuracy_percent',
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
