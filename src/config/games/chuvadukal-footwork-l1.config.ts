import type { GameConfig } from './types';

export const chuvadukalFootworkL1Config: GameConfig = {
  id: 'chuvadukal-footwork-l1',
  name: 'Boots on Ground · Level 1',
  category: 'reflex',
  difficulty: 1,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isGreatWarriorMission: true,
  sortOrder: 5.33,
  description:
    'Green targets appear in a ring around your feet — step on each within 3 seconds before it closes. The pace rises through the 30-second run: 1 target a second at first, then 2, then 3. Five clean steps in a row releases a titanium orb into your Kosha. Feet only — never bend down to use your hands. Easiest level — a great entry point.',

  // ── Layer 2a: Basic-info (summary + base/home photo) ───────────────────────
  basicInfo: {
    tagline:
      'How fast are your feet when the floor lights up? Green targets appear in a ring around you — step on each before it closes. The tempo rises across the 30 seconds, and five clean steps in a row earns a titanium orb for your Kosha. Walk away with a footwork reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/chuvadukal-footwork/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Both feet active the whole time',
      'Slowest tempo · easiest level',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  missionInfo: {
    about: [
      'This is Level 1 of Boots on Ground. It runs for 30 seconds, you play it standing, and it measures how fast your feet react.',
      'Your camera watches your feet. You pop a target by stepping onto it on screen — you never touch the phone.',
      'Green glowing balls appear on the floor in a ring around where you are standing, on a kalari floor of packed red laterite earth.',
      'Targets do NOT move in this level. Each one sits where it appears, holds for 3 seconds, then disappears. Step on it inside those 3 seconds or the chance is gone.',
      'There are 60 green targets across the level, on a rising ramp: one a second for the first 10 seconds, two a second for the next 10, three a second for the last 10.',
      'At most 9 targets can be on the floor at the same time.',
      'Feet only. Use either foot, but you may not bend down and touch a target with your hands.',
      'Every 5 clean pops in a row releases a titanium orb. Miss one green target and the streak resets to zero.',
      'Titanium orbs also live for 3 seconds. Missing an orb never breaks your streak.',
      'Orbs you collect drop into the Kosha — the brass chest in the top-right corner.',
      '12 orbs is the most anyone can earn in this level.',
      'At the end you get a Reflex score out of 100 and your Reflex Muscle Age.',
    ],
    scoring: [
      { label: 'Green target popped', value: '2 points' },
      { label: 'Titanium orb popped', value: '5 points' },
      { label: 'Green target missed', value: '0 — streak resets' },
      { label: 'Titanium orb missed', value: '0 — streak unaffected' },
      { label: 'Most points from green targets', value: '120 (60 × 2)' },
      { label: 'Most points from orbs', value: '60 (12 × 5)' },
    ],
    howToPlay: [
      'Clear about two metres of floor around you and move any furniture out of the way.',
      'Keep a wall or a sturdy chair within reach in case you need a hand.',
      'Stand back far enough that your whole body, feet included, is in the picture.',
      'Wear shoes or go barefoot on a non-slip floor. Do not play on a rug that slides.',
      'Wait for calibration, then the targets start appearing around you.',
      'Step onto each green ball with either foot. Do not bend down to touch it with your hand — the game will not count it.',
      'Return to your centre after each step. Staying centred is the actual skill this level is testing.',
      'Chain 5 clean pops in a row to release a titanium orb, then go and step on the orb too.',
      'If a target is already fading, let it go and take the next one. Do not lunge.',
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
      levelTitle: 'Level 1 — Vatta Chuvadu, the circular step',
      levelParas: [
        'Vatta Chuvadu is the circular step — the pattern fighters used to defend from every angle while staying centred, so that no matter which way the threat came, the body had already turned to meet it.',
        'Targets rotate around you in a steady ring, and your job is to reach each one without ever losing your centre.',
        'For your body this level is about multi-directional weight transfer, single-leg loading and agility. What you take away is better footwork and more confident weight-shifting.',
      ],
    },
  },

  // ── Layer 2b: Swipeable instruction carousel (all three photos) ─────────────
  swipeSlides: [
    { image: '/games/chuvadukal-footwork/step-1.png', caption: 'Stand ready at your home base', stepTag: 'Step 1' },
    { image: '/games/chuvadukal-footwork/step-2.png', caption: 'Step onto the GREEN tile', stepTag: 'Step 2' },
    { image: '/games/chuvadukal-footwork/step-3.png', caption: 'Move at an easy pace — avoid the RED tiles', stepTag: 'Step 3' },
  ],

  // ── Layer 2c: Detailed instructions (opt-in) — imageSteps use all three ─────
  detailedInstructions: {
    title: 'Boots on Ground · Level 1 — Reflex Assessment',
    subtitle: 'Step on green targets as they appear in a ring around you, within 3 seconds of each one showing up. The pace rises through the 30 seconds — five clean steps in a row releases a titanium orb.',
    quickSteps: [
      'Stand about 1.5–2 metres from the camera so your full body is visible from head to feet.',
      'Stand with feet roughly shoulder-width apart, flat on the floor.',
      'A 3-second countdown will start — get ready!',
      'Green targets appear in a ring around you — step on each within 3 seconds before it closes.',
      'The pace rises every 10 seconds: 1 target a second, then 2, then 3 — 60 targets across 30 seconds.',
      'Five clean steps in a row releases a titanium orb — pop it for a bonus in your Kosha.',
      'Feet only — never bend down to use your hands.',
    ],
    safetyNotice: 'Ensure a clear, non-slip floor with space to step in all directions. Stop if you feel dizzy or lose balance. Consult a physician before starting if you have balance or lower-limb issues.',
    imageSteps: [
      { image: '/games/chuvadukal-footwork/step-1.png', caption: 'Stand ready at your home base', stepTag: 'Step 1' },
      { image: '/games/chuvadukal-footwork/step-2.png', caption: 'Step onto the GREEN tile', stepTag: 'Step 2' },
      { image: '/games/chuvadukal-footwork/step-3.png', caption: 'Move at an easy pace — avoid the RED tiles', stepTag: 'Step 3' },
    ],
  },

  // ── Legacy text-first instructions (unused when swipeSlides present; images filled for completeness) ──
  instructions: [
    { image: '/games/chuvadukal-footwork/step-1.png', text: 'Stand 1.5–2 metres from the camera so your full body is visible, including feet.' },
    { image: '/games/chuvadukal-footwork/step-1.png', text: 'Stand with feet shoulder-width apart, flat on the floor, for calibration.' },
    { image: '/games/chuvadukal-footwork/step-2.png', text: 'When the countdown ends, step on green targets as they appear at your feet.' },
    { image: '/games/chuvadukal-footwork/step-3.png', text: 'Avoid red trap discs — they appear during the rest interval between targets.' },
    { image: '/games/chuvadukal-footwork/step-3.png', text: 'Three tiers, slowest tempo: Warm-up (2.8s window) → Build (2.0s) → Surge (1.3s). 24 targets total, 75 seconds.' },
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
