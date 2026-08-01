import type { GameConfig } from './types';

export const chuvadukalFootworkConfig: GameConfig = {
  id: 'chuvadukal-footwork',
  name: 'Boots on Ground · Level 3',
  category: 'reflex',
  difficulty: 3,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isGreatWarriorMission: true,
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

  missionInfo: {
    about: [
      'This is Level 3 of Boots on Ground, the hardest of the three. It runs for 30 seconds and you play it standing.',
      'Your camera watches your feet. You pop a target by stepping onto it on screen — you never touch the phone.',
      'Everything from Level 2 still applies: 60 green targets, 12 red traps (2, then 4, then 6), a 3-second life on each target, feet only, a one-then-two-then-three per second ramp, and at most 9 targets on the floor at once.',
      'The one big change is that targets no longer sit still. Every green ball, every red ball and every titanium orb drifts along a 45-degree diagonal for the whole 3 seconds it is alive.',
      'You now have to intercept a moving target rather than step onto a fixed one. Aim where it is going, not where it is.',
      'About four out of every five targets now land on the diagonals rather than straight in front of or beside you.',
      'Red balls behave exactly as in Level 2 — no points lost, but your streak resets to zero. Ignoring one costs nothing.',
      'Every 5 clean green pops in a row still releases a titanium orb, and the orb drifts too.',
      'Orbs you collect drop into the Kosha — the brass chest in the top-right corner. 12 orbs is the maximum.',
      'There is deliberately no final rush in this level. A crowd of simultaneous foot targets would raise the risk of a fall in someone\'s living room, so the step up in difficulty comes from movement instead.',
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
      'Wait for calibration, then the targets start appearing and drifting around you.',
      'Step onto each GREEN ball with either foot. Feet only — bending down to use a hand will not count.',
      'Because targets drift on a diagonal, step to where the ball is heading rather than where you first saw it.',
      'Leave every RED ball alone. It will drift away and expire by itself.',
      'Return to your centre after each step. Recovering your balance quickly is exactly what this level measures.',
      'Chain 5 clean green pops in a row to release a titanium orb — and remember the orb drifts too.',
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
      levelTitle: 'Level 3 — Kon Chuvadu, the diagonal step',
      levelParas: [
        'Kon Chuvadu is the diagonal step, and this is the diagonal duel. Targets flash erratically across sharp 45-degree angles at speed, built specifically to break your rhythm — because a warrior with rhythm is a warrior who can be timed.',
        'Evade, re-centre, and go again. Boots on Ground ends without a rush, and that is a deliberate choice: a hoard of simultaneous foot targets is the one place in this mission set where a rush would genuinely raise the risk of a fall. The escalation comes from moving targets instead.',
        'For your body this level is about diagonal-plane agility, rapid re-stabilisation and reactive control. What you take away is sharper directional agility and quicker recovery of balance.',
      ],
    },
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
