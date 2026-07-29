import type { GameConfig } from './types';

export const chuvadukalFootworkConfig: GameConfig = {
  id: 'chuvadukal-footwork',
  name: 'Boots on Ground · Level 3',
  category: 'reflex',
  difficulty: 3,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  sortOrder: 6,
  description:
    'Targets appear on sharp diagonals and slide as you approach — step onto moving floor targets, avoid red traps, and chain five clean steps in a row to release a titanium orb. A time-driven density ramp (1/s, then 2/s, then 3/s) tests lower-limb reaction speed across 60 targets.',

  // ── Layer 2a: Basic-info (summary + base/home photo) ───────────────────────
  basicInfo: {
    tagline:
      'The floor moves under sharp diagonal angles now. Step onto green tiles before they slide away, dodge the red traps, and chain clean steps to earn titanium orbs — walk away with a footwork reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/chuvadukal-footwork/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Both feet active the whole time',
      'Targets drift — intercept, don’t chase',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  // ── Layer 2b: Swipeable instruction carousel (all three photos) ─────────────
  swipeSlides: [
    { image: '/games/chuvadukal-footwork/step-1.png', caption: 'Stand ready at your home base', stepTag: 'Step 1' },
    { image: '/games/chuvadukal-footwork/step-2.png', caption: 'Step onto the GREEN tile', stepTag: 'Step 2' },
    { image: '/games/chuvadukal-footwork/step-3.png', caption: 'Move FAST — avoid the RED tiles', stepTag: 'Step 3' },
  ],

  // ── Layer 2c: Detailed instructions (opt-in) — imageSteps use all three ─────
  detailedInstructions: {
    title: 'Boots on Ground · Level 3 — Reflex Assessment',
    subtitle: 'Targets appear on sharp diagonals and slide as you approach — intercept a moving target, not a fixed one. Avoid red traps. A rising density ramp tests your lower-limb reaction.',
    quickSteps: [
      'Stand about 1.5–2 metres from the camera so your full body is visible from head to feet.',
      'Stand with feet roughly shoulder-width apart, flat on the floor.',
      'A 3-second countdown will start — get ready!',
      'Step onto green targets as they appear and slide along a diagonal — you must intercept them, not just step where they first appeared.',
      'Each target lives for 3 seconds before it closes.',
      'Avoid red traps — they cost no points, but stepping on one breaks your clean-step streak.',
      'Five clean steps in a row releases a titanium orb — step on it for bonus points.',
      'Feet only — never bend down to use your hands.',
      'Density ramps up in three windows (1 target/second, then 2, then 3) — 60 total targets across 30 seconds.',
    ],
    safetyNotice: 'Ensure a clear, non-slip floor with space to step in all directions. This level asks you to step onto moving targets — anyone unsteady on their feet should play Level 1 or 2 instead, and keep a wall or chair within reach. Stop if you feel dizzy or lose balance. Consult a physician before starting if you have balance or lower-limb issues.',
    imageSteps: [
      { image: '/games/chuvadukal-footwork/step-1.png', caption: 'Stand ready at your home base', stepTag: 'Step 1' },
      { image: '/games/chuvadukal-footwork/step-2.png', caption: 'Step onto the GREEN tile', stepTag: 'Step 2' },
      { image: '/games/chuvadukal-footwork/step-3.png', caption: 'Move FAST — avoid the RED tiles', stepTag: 'Step 3' },
    ],
  },

  // ── Legacy text-first instructions (unused when swipeSlides present; images filled for completeness) ──
  instructions: [
    { image: '/games/chuvadukal-footwork/step-1.png', text: 'Stand 1.5–2 metres from the camera so your full body is visible, including feet.' },
    { image: '/games/chuvadukal-footwork/step-1.png', text: 'Stand with feet shoulder-width apart, flat on the floor, for calibration.' },
    { image: '/games/chuvadukal-footwork/step-2.png', text: 'When the countdown ends, step on green targets as they appear at your feet.' },
    { image: '/games/chuvadukal-footwork/step-3.png', text: 'Avoid red trap discs — they appear during the rest interval between targets.' },
    { image: '/games/chuvadukal-footwork/step-3.png', text: 'Three tiers: Warm-up (2s window) → Build (1.4s) → Surge (0.9s). 24 targets total, 75 seconds.' },
  ],

  // ⚠️ DO NOT TOUCH — calibration block is game logic
  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Stand so your full body is visible from head to feet, feet shoulder-width apart.',
    requireDistanceBand:     true,
    requireStandingStraight: true,
    requireArmsRelaxed:      false,
  },

  // ⚠️ DO NOT TOUCH — scoring block is game logic
  scoring: {
    metric: 'accuracy_percent',
    higherIsBetter: true,
    bands: [
      { ageMin: 18, ageMax: 39, gender: 'all', excellent: 92, good: 78, fair: 60, poor: 40 },
      { ageMin: 40, ageMax: 49, gender: 'all', excellent: 88, good: 74, fair: 55, poor: 35 },
      { ageMin: 50, ageMax: 59, gender: 'all', excellent: 83, good: 69, fair: 50, poor: 30 },
      { ageMin: 60, ageMax: 69, gender: 'all', excellent: 78, good: 63, fair: 44, poor: 25 },
      { ageMin: 70, ageMax: 99, gender: 'all', excellent: 72, good: 57, fair: 38, poor: 20 },
    ],
  },
};
