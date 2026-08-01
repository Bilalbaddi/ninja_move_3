import type { GameConfig } from './types';

export const greatWarriorL1Config: GameConfig = {
  id: 'great-warrior-l1',
  name: 'Smash of a Soldier · Level 1',
  category: 'mobility',
  difficulty: 1,
  durationSeconds: 20,
  isKriya360: true,
  isVisible: true,
  isGreatWarriorMission: true,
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

  missionInfo: {
    about: [
      'This is Level 1 of Smash of a Soldier. It is about 20 seconds of play — 10 seconds on each leg — and you do it standing.',
      'Your camera watches your kicking foot. You burst a ball by kicking through where it sits on screen.',
      'After calibration, four soft jelly balls appear stacked one above the other in front of you, on a kalari arena with red mud ground.',
      'The stack is scaled to YOUR body: the lowest ball sits around knee height and the highest around belly height.',
      'You kick with one leg first. That leg\'s turn ends after 10 seconds, or as soon as all four balls are burst.',
      'Then you recalibrate and do exactly the same thing with the other leg.',
      'You may kick as many times as you need inside the 10 seconds. There is no limit on attempts.',
      'Keep your trunk upright. If you lean back to reach higher, the game flags it and takes points off your on-screen score.',
      'A CLEAN LADDER means all four balls burst on one leg with no wasted kick — every kick you made burst at least one ball.',
      'A clean ladder opens the Ayudhashala. The armoury doors slide back and a Titanium Greave descends on a rope to knee height. Smash it within 3 seconds to claim it.',
      'One greave per leg, so two per level at most. If the ladder is not clean the doors do not open at all — there is no partial credit and no consolation drop.',
      'Burst all four balls on BOTH legs in the same game and you earn a perfect-game bonus, whether or not either ladder was clean.',
      'Each leg is scored separately, so a large gap between your left and right side is worth noticing.',
      'At the end you get a score out of 100 and your Muscle Age.',
    ],
    scoring: [
      { label: 'Knee ball (lowest)', value: '10 points' },
      { label: 'Low ball', value: '10 points' },
      { label: 'Mid ball', value: '20 points' },
      { label: 'Belly ball (top)', value: '20 points' },
      { label: 'All four on one leg', value: '60 points' },
      { label: 'Titanium Greave smashed', value: '5 points (max 2)' },
      { label: 'All four balls on both legs', value: '30 bonus points' },
      { label: 'Leaning your trunk back', value: '−5 on-screen' },
      { label: 'Most points from balls', value: '120 (60 × 2 legs)' },
      { label: 'Most bonus points', value: '40' },
    ],
    howToPlay: [
      'Clear about two metres of floor around you and keep a wall or a sturdy chair within reach.',
      'Skip this game if you have an ankle or knee injury. Either leg can be tested on its own.',
      'Stand far enough back that your whole body, head to feet, is in the picture.',
      'Wait for calibration. The four balls appear scaled to your own height.',
      'Kick straight up through the lowest ball with a controlled leg raise. Do not swing wildly.',
      'Work up the stack: knee, low, mid, belly. Bring the leg down under control each time.',
      'Keep your trunk upright and your standing leg steady. Leaning back is counted against you.',
      'Aim to clear all four with no wasted kick. That, and only that, opens the armoury.',
      'If the Ayudhashala opens, smash the descending greave quickly — you get 3 seconds.',
      'When prompted, switch to the other leg, recalibrate and repeat.',
      'Stop immediately if you feel a pull in the hamstring, hip or groin.',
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
      levelTitle: 'Level 1 — Meythari',
      levelParas: [
        'Meythari is the foundational body-conditioning stage of Kalaripayattu — months of it, before a student is permitted to touch a weapon at all.',
        'Strike a core-height target at belly level with a straight, controlled leg raise. Nothing here is fast. Everything here is honest.',
        'For your body this level is about hip-flexion range, hamstring length and single-leg stability while standing. What you take away is improved hip flexibility and better control on your standing leg.',
      ],
    },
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
