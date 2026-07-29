import type { GameConfig } from './types';

export const fishTapL2Config: GameConfig = {
  id: 'fish-tap-l2',
  name: 'Pearl Spot Hunt · Level 2',
  category: 'reflex',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  sortOrder: 0.66,
  description:
    'Tap swimming fish with your hands — fish enter from both sides, large grey fish are worth double points, and collecting five of one colour or three large fish releases a bonus pearl. 30 seconds — Level 2.',

  basicInfo: {
    tagline:
      'Fish now swim in from both sides — reach out and tap every one before it slips past. Large grey fish are worth double points, and stacking taps on one colour or on large fish releases pearls. Walk away with an upper-limb reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/fish-tap-l2/step-1.png',
    highlights: [
      'Upper body and both hands in frame',
      'Tap with either hand — reach wide',
      'Constant MEDIUM pace',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/fish-tap-l2/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
    { image: '/games/fish-tap-l2/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
    { image: '/games/fish-tap-l2/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Pearl Spot Hunt · Level 2 — Reflex Assessment',
    subtitle: 'Tap the fish with your hands as they swim across the screen at a constant medium speed.',
    quickSteps: [
      'Stand about 1.5 metres from the camera so your upper body and both arms are visible.',
      'Hold both arms out slightly so your hands are in frame.',
      'Small fish enter from either side — tap yellow, green, and orange fish before they swim off-screen.',
      'Large grey fish enter once every second and are worth double points — tap them too.',
      'Tap 5 fish of one colour, or 3 large fish, to release a bonus pearl.',
      '30 seconds total, in three windows that speed up as you go.',
    ],
    safetyNotice: 'Stop if you feel discomfort. This assessment requires rapid arm movements.',
    imageSteps: [
      { image: '/games/fish-tap-l2/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
      { image: '/games/fish-tap-l2/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
      { image: '/games/fish-tap-l2/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/fish-tap-l2/step-1.png', text: 'Stand 1.5 metres from the camera so your upper body is visible.' },
    { image: '/games/fish-tap-l2/step-1.png', text: 'Hold both arms out — hands must be visible on screen.' },
    { image: '/games/fish-tap-l2/step-2.png', text: 'Tap fish as they swim across the screen — they move from right to left.' },
    { image: '/games/fish-tap-l2/step-3.png', text: 'Fish swim at a constant medium speed throughout — Level 2.' },
    { image: '/games/fish-tap-l2/step-3.png', text: '30 seconds total — score as many taps as you can.' },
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
