import type { GameConfig } from './types';

export const highKickConfig: GameConfig = {
  id: 'high-kick',
  name: 'Smash of a Soldier · Level 3',
  category: 'mobility',
  difficulty: 3,
  durationSeconds: 20,
  isKriya360: true,
  isVisible: true,
  isGreatWarriorMission: true,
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

  missionInfo: {
    about: [
      'This is Level 3 of Smash of a Soldier, the hardest of the three, and the only one with a rush. You do it standing.',
      'Base play is about 20 seconds — 10 seconds on each leg — but the level can run up to about 41 seconds if you unlock everything.',
      'Your camera watches your kicking foot. You burst a ball by kicking through where it sits on screen.',
      'Four metal-coloured jelly balls appear stacked one above the other, scaled to YOUR body: the lowest around belly height and the highest at FOREHEAD height.',
      'Points are weighted hard towards the top of the ladder. The forehead ball is worth five times the belly ball.',
      'You kick with one leg first. That leg\'s turn ends after 10 seconds, or as soon as all four balls are burst. Then you recalibrate and do the other leg.',
      'Keep your trunk upright. Leaning back to fake extra height is flagged and taken off your on-screen score.',
      'A CLEAN LADDER means all four balls burst on one leg with no wasted kick.',
      'A clean ladder opens the Ayudhashala and drops a Titanium Helm on a rope to forehead height. You get 3 seconds to smash it. One per leg.',
      'THE ARMOURY RUSH is unlocked only by a clean ladder on BOTH legs in the same game. Nothing less unlocks it.',
      'When it triggers, a war horn sounds, the kalari lamps flare and an alert reads "THE AYUDHASHALA IS OPEN".',
      'A 15-second bonus window then opens. Ten pieces of titanium war gear descend one after another at forehead height, about 1.5 seconds apart.',
      'The pieces alternate to the left and to the right of your body centre-line, so you are forced to alternate legs and cannot farm the window on your strong side.',
      'Each piece must be smashed before the next one descends.',
      'Burst all four balls on BOTH legs and you earn a perfect-game bonus, whether or not either ladder was clean.',
      'Each leg is scored separately, so a large gap between your left and right side is worth noticing.',
      'At the end you get a score out of 100 and your Muscle Age.',
    ],
    scoring: [
      { label: 'Belly ball (lowest)', value: '5 points' },
      { label: 'Chest ball', value: '10 points' },
      { label: 'Shoulder ball', value: '20 points' },
      { label: 'Forehead ball (top)', value: '25 points' },
      { label: 'All four on one leg', value: '60 points' },
      { label: 'Titanium Helm smashed', value: '5 points (max 2)' },
      { label: 'Each Armoury Rush piece smashed', value: '10 points (max 10)' },
      { label: 'All four balls on both legs', value: '30 bonus points' },
      { label: 'Leaning your trunk back', value: '−5 on-screen' },
      { label: 'Most points from balls', value: '120 (60 × 2 legs)' },
      { label: 'Most bonus points', value: '140' },
    ],
    howToPlay: [
      'Clear about two metres of floor around you and keep a wall or a sturdy chair within reach.',
      'Skip this game if you have an ankle or knee injury. Either leg can be tested on its own.',
      'Stand far enough back that your whole body, head to feet, is in the picture.',
      'Wait for calibration. The four balls appear scaled to your own height, belly to forehead.',
      'Kick straight up through the lowest ball with a controlled leg raise. Do not swing wildly and do not throw yourself at the top ball.',
      'Work up the stack: belly, chest, shoulder, forehead. Bring the leg down under control each time.',
      'Keep your trunk upright and your standing leg steady. Leaning back is counted against you.',
      'Aim to clear all four with no wasted kick, then do the same on the other leg. Both clean ladders unlock the Armoury Rush.',
      'If the Ayudhashala opens, smash the descending helm quickly — you get 3 seconds.',
      'If the Armoury Rush starts, expect the pieces to alternate sides. Take each one with whichever leg is nearer.',
      'Stop immediately if you feel a pull in the hamstring, hip or groin. Reaching forehead height is not worth an injury.',
    ],
    story: {
      missionLine: 'The Great Warrior Mission · Mission 4 of 5 · ROM / Flexibility',
      missionTitle: 'Smash of a Soldier',
      missionParas: [
        'Every kingdom keeps one legend it cannot afford to lose — that somewhere, inside ordinary bodies going about ordinary days, a Great Warrior is still possible. The Great Warrior Mission is the forging of that warrior. The warrior is you.',
        'Behind the poothara of every kalari stands the Ayudhashala, the armour hall. The Gurukkal does not open it for enthusiasm, and does not open it for effort. Armour is never issued to a body that cannot yet reach the height it is meant to protect, because armour on a body that cannot move is not protection — it is weight.',
        'Clear a ladder of targets cleanly, floor to forehead, on one leg, and the doors slide back. That is the whole bargain of this mission.',
      ],
      collects: 'Titanium war gear, released from the Ayudhashala. Unlike pearls and arrows it cannot be earned by volume — only by a clean ladder, meaning all four targets smashed on one leg inside that leg\'s window with no wasted kick. It is the rarest collectible in the whole mission set: sixteen pieces against eighty-six pearls.',
      forges: 'The Varman, the body armour, in three pieces. The greaves come off Level 1, the cuirass off Level 2 and the helm off Level 3 — the same floor-to-forehead progression the levels themselves follow. A user who can only ever forge greaves is being told something specific and useful about their hip flexion, in a language that does not sound like a diagnosis.',
      levelTitle: 'Level 3 — Angathari',
      levelParas: [
        'Angathari is the lethal advanced stage, where the metal weapons come out and the margin for error goes to nothing.',
        'A zenith kick to smash a target at forehead level is the mark of a true Gurukkal, and the height at which the Ayudhashala will finally release a helm. This is also the level where the armoury is emptied: hold a clean ladder at forehead height on both legs and the Gurukkal stops testing you and starts equipping you.',
        'For your body this level is about peak hip-flexion range, posterior-chain flexibility and balance held at full range. What you take away is elite flexibility with control at the end of your range.',
      ],
    },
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
