import type { GameConfig } from './types';

export const snakeStrikeL2Config: GameConfig = {
  id: 'snake-strike-l2',
  name: 'Snake Strike · Level 2',
  category: 'reflex',
  difficulty: 2,
  durationSeconds: 35,
  isKriya360: false,
  isVisible: true,
  sortOrder: 6.66,
  description:
    'From a low snake coil stance, strike green targets and avoid red traps across two speed tiers (Coil → Strike) — 35 seconds, 8 total targets test upper-limb reaction reflex.',

  basicInfo: {
    tagline:
      'Drop into a low snake-coil stance and strike the green targets the instant they appear — recoil fast and never hit red. Two tiers at a medium pace. Walk away with an upper-limb reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/snake-strike-l2/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Low coil stance — strike then recoil',
      'Two speed tiers · 8 targets',
    ],
    durationLabel: '35 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/snake-strike-l2/step-1.png', caption: 'Coil LOW, hands ready', stepTag: 'Step 1' },
    { image: '/games/snake-strike-l2/step-2.png', caption: 'STRIKE the green target', stepTag: 'Step 2' },
    { image: '/games/snake-strike-l2/step-3.png', caption: 'Recoil — don’t hit RED', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Snake Strike · Level 2 — Assessment',
    subtitle: 'Adopt a low snake coil stance and strike the green targets as they appear. Avoid red traps. Stay low throughout.',
    quickSteps: [
      'Stand so your FULL BODY (head to ankles) is visible in frame.',
      'Adopt a low coil stance — bend your knees deeply, keep both hands at your sides.',
      'When a green disc appears, strike it with your wrist or hand, then RECOIL back to your sides.',
      'If a red disc appears, DO NOT strike it — wait for it to disappear.',
      'Stay in the low coil stance throughout; rising up triggers a red penalty.',
      'Two speed tiers: Coil (slow) → Strike (medium) — 4 targets each.',
      '35 seconds total. Score is based on clean strikes and red events avoided.',
    ],
    safetyNotice:
      'Clear the space around you before striking. Move within a comfortable range; do not over-extend. Skip if you have shoulder, back, hip, or knee pain. Consult a physician before starting.',
    imageSteps: [
      { image: '/games/snake-strike-l2/step-1.png', caption: 'Coil LOW, hands ready', stepTag: 'Step 1' },
      { image: '/games/snake-strike-l2/step-2.png', caption: 'STRIKE the green target', stepTag: 'Step 2' },
      { image: '/games/snake-strike-l2/step-3.png', caption: 'Recoil — don’t hit RED', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/snake-strike-l2/step-1.png', text: 'Stand so your full body is visible — head to ankles in frame.' },
    { image: '/games/snake-strike-l2/step-1.png', text: 'Adopt the snake coil stance: knees bent low, both hands at your sides.' },
    { image: '/games/snake-strike-l2/step-2.png', text: 'Strike green discs with your wrist or hand, then recoil immediately.' },
    { image: '/games/snake-strike-l2/step-3.png', text: 'Avoid red trap discs — striking them costs you points.' },
    { image: '/games/snake-strike-l2/step-1.png', text: '35 seconds, 8 targets, Coil then Strike. Stay low and recoil between every strike.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER',  'RIGHT_SHOULDER',
      'LEFT_WRIST',     'RIGHT_WRIST',
      'LEFT_HIP',       'RIGHT_HIP',
      'LEFT_KNEE',      'RIGHT_KNEE',
      'LEFT_ANKLE',     'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.35,
    instruction: 'Adopt a low coiled stance — knees bent, hands at sides, ready to strike.',
    requireDistanceBand:     true,
    requireStandingStraight: false,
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
