import type { GameConfig } from './types';

export const chuvadukalFootworkL2Config: GameConfig = {
  id: 'chuvadukal-footwork-l2',
  name: 'Boots on Ground · Level 2',
  category: 'reflex',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isGreatWarriorMission: true,
  sortOrder: 5.66,
  description:
    'Step on green floor targets the instant they appear — density ramps from 1 per second to 3 per second over 30 seconds, 60 targets total in wide straight-line patterns. Avoid red traps: they cost no points but break your streak. Five clean steps in a row releases a titanium orb for bonus points.',

  // ── Layer 2a: Basic-info (summary + base/home photo) ───────────────────────
  basicInfo: {
    tagline:
      'How fast are your feet when the floor lights up? Step on the green tiles the instant they appear in wide straight-line patterns — the pace climbs from 1 target a second to 3 a second over just 30 seconds. Dodge the red traps (no point penalty, but they snap your streak) and chain five clean steps to release a titanium orb. Walk away with a footwork reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/chuvadukal-footwork/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Both feet active the whole time',
      'Medium tempo · faster than Level 1, slower than Level 3',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  missionInfo: {
    about: [
      'This is Level 2 of Boots on Ground. It runs for 30 seconds and you play it standing.',
      'Your camera watches your feet. You pop a target by stepping onto it on screen — you never touch the phone.',
      'Everything from Level 1 still applies: static green targets, a 3-second life on each one, feet only, 60 green targets on a one-then-two-then-three per second ramp, and at most 9 targets on the floor at once.',
      'What is new is RED balls. There are 12 across the level — 2 in the first 10 seconds, 4 in the next 10, 6 in the last 10.',
      'Red balls are traps. Do not step on them.',
      'Stepping on a red costs you no points at all. What it does is reset your streak to zero — and the streak is what pays you in titanium orbs.',
      'If you simply ignore a red ball it expires on its own and costs you nothing.',
      'Target placement is wider now. About four out of every five targets land on the straight lines out from you — front, back, left, right — and they sit further out, so you have to genuinely stride to reach them.',
      'Every 5 clean green pops in a row still releases a titanium orb, which also lives for 3 seconds.',
      'Orbs you collect drop into the Kosha — the brass chest in the top-right corner. 12 orbs is the maximum.',
      'At the end you get a Reflex score out of 100 and your Reflex Muscle Age.',
    ],
    scoring: [
      { label: 'Green target popped', value: '2 points' },
      { label: 'Titanium orb popped', value: '5 points' },
      { label: 'Red ball stepped on', value: '0 lost — streak resets' },
      { label: 'Red ball ignored', value: 'no effect at all' },
      { label: 'Green target missed', value: '0 — streak resets' },
      { label: 'Most points from green targets', value: '120 (60 × 2)' },
      { label: 'Most points from orbs', value: '60 (12 × 5)' },
    ],
    howToPlay: [
      'Clear about two metres of floor around you and move any furniture out of the way.',
      'Keep a wall or a sturdy chair within reach in case you need a hand.',
      'Stand back far enough that your whole body, feet included, is in the picture.',
      'Wear shoes or go barefoot on a non-slip floor. Do not play on a rug that slides.',
      'Wait for calibration, then the targets start appearing around you.',
      'Step onto each GREEN ball with either foot. Feet only — bending down to use a hand will not count.',
      'Leave every RED ball alone. It will expire by itself and cost you nothing.',
      'Expect to stride further than in Level 1. Targets sit further out, mostly straight in front, behind, left and right.',
      'Return to your centre after each step so you are ready for the next direction.',
      'Chain 5 clean green pops in a row to release a titanium orb, then step on the orb too.',
      'Stop if you feel unsteady or dizzy, or if you get any pain in a knee, hip or ankle.',
    ],
    story: {
      missionLine: 'The Great Warrior Mission · Mission 3 of 5 · Reflex',
      missionTitle: 'Boots on Ground',
      missionParas: [
        'Every kingdom keeps one legend it cannot afford to lose — that somewhere, inside ordinary bodies going about ordinary days, a Great Warrior is still possible. The Great Warrior Mission is the forging of that warrior. The warrior is you.',
        'You have money and you have a shield. Neither is any use to a warrior who cannot get to where the fighting is. This mission puts you on the sacred training ground of a Kerala kalari, in the Chuvadukal footwork tradition.',
        'The floor is packed red laterite earth, sunk four feet below ground level so the air stays cool. Every master will tell you the same thing: the hands are taught last, because the feet are taught first.',
      ],
      collects: 'Titanium ground orbs — metal drawn up out of the kalari floor itself by the pressure of correct footwork. One appears after every five clean steps in a row, so an orb is a receipt for an unbroken streak and never a lucky drop.',
      forges: 'The Paduka, the titanium boots. They are the piece that makes the final mission possible: nothing else in the armoury will hold a grip on a wet Himalayan rock at four in the morning.',
      levelTitle: 'Level 2 — Neeta Chuvadu, the straight step',
      levelParas: [
        'Neeta Chuvadu is the straight step — the explosive, long-reaching linear stride used to close distance fast, cross the pit in two movements and arrive inside the other fighter\'s guard.',
        'Targets now expand into wide, deep vertical and horizontal patterns, and the ground is no longer entirely friendly: the enemy has seeded the training floor. Touching a red seed costs you nothing in points, but it breaks the streak, and the streak is the real currency here.',
        'For your body this level is about long-lunge range, hip mobility under speed and anticipatory balance. What you take away is greater stride length, hip power and reactive balance.',
      ],
    },
  },

  // ── Layer 2b: Swipeable instruction carousel (all three photos) ─────────────
  swipeSlides: [
    { image: '/games/chuvadukal-footwork/step-1.png', caption: 'Stand ready at your home base', stepTag: 'Step 1' },
    { image: '/games/chuvadukal-footwork/step-2.png', caption: 'Step onto the GREEN tile', stepTag: 'Step 2' },
    { image: '/games/chuvadukal-footwork/step-3.png', caption: 'Move at a medium pace — avoid the RED tiles', stepTag: 'Step 3' },
  ],

  // ── Layer 2c: Detailed instructions (opt-in) — imageSteps use all three ─────
  detailedInstructions: {
    title: 'Boots on Ground · Level 2 — Reflex Assessment',
    subtitle: 'Green targets appear around you in wide straight-line patterns — step on each within 3 seconds. Avoid red traps. Pace climbs from 1 target a second to 3 a second over 30 seconds.',
    quickSteps: [
      'Stand about 1.5–2 metres from the camera so your full body is visible from head to feet.',
      'Stand with feet roughly shoulder-width apart, flat on the floor.',
      'A 3-second countdown will start — get ready!',
      'Green targets appear around you in wide straight-line patterns — step on each within 3 seconds.',
      'The pace climbs from 1 target a second to 3 a second over 30 seconds — 60 targets total.',
      'Red targets must be avoided — they cost no points but break your streak.',
      'Five clean steps in a row releases a titanium orb for bonus points.',
      'Feet only — never bend down to use your hands.',
    ],
    safetyNotice: 'Ensure a clear, non-slip floor with space to step in all directions. Stop if you feel dizzy or lose balance. Consult a physician before starting if you have balance or lower-limb issues.',
    imageSteps: [
      { image: '/games/chuvadukal-footwork/step-1.png', caption: 'Stand ready at your home base', stepTag: 'Step 1' },
      { image: '/games/chuvadukal-footwork/step-2.png', caption: 'Step onto the GREEN tile', stepTag: 'Step 2' },
      { image: '/games/chuvadukal-footwork/step-3.png', caption: 'Move at a medium pace — avoid the RED tiles', stepTag: 'Step 3' },
    ],
  },

  // ── Legacy text-first instructions (unused when swipeSlides present; images filled for completeness) ──
  instructions: [
    { image: '/games/chuvadukal-footwork/step-1.png', text: 'Stand 1.5–2 metres from the camera so your full body is visible, including feet.' },
    { image: '/games/chuvadukal-footwork/step-1.png', text: 'Stand with feet shoulder-width apart, flat on the floor, for calibration.' },
    { image: '/games/chuvadukal-footwork/step-2.png', text: 'When the countdown ends, step on green targets as they appear at your feet.' },
    { image: '/games/chuvadukal-footwork/step-3.png', text: 'Avoid red trap discs — they appear during the rest interval between targets.' },
    { image: '/games/chuvadukal-footwork/step-3.png', text: 'Three tiers, medium tempo: Warm-up (2.4s window) → Build (1.7s) → Surge (1.1s). 24 targets total, 75 seconds.' },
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
