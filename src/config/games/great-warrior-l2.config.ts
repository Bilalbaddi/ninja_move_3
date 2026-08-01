import type { GameConfig } from './types';

export const greatWarriorL2Config: GameConfig = {
  id: 'great-warrior-l2',
  name: 'Smash of a Soldier · Level 2',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 20,
  isKriya360: true,
  isVisible: true,
  isGreatWarriorMission: true,
  sortOrder: 2.66,
  description:
    'Kick each leg up through four wooden jelly balls stacked from thigh to chest height, measuring hip flexion ROM. Ten seconds per leg, kick as many times as you need — clear all four with no wasted kick to open the Ayudhashala and claim a titanium cuirass.',

  basicInfo: {
    tagline:
      'Kick one leg up to burst four orbs stacked from thigh to chest. A clean, wasted-kick-free run within 10 seconds opens the Ayudhashala for a bonus titanium cuirass, plus your mobility Muscle Age.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/great-warrior-l2/step-1.png',
    highlights: [
      'Standing, full body in frame',
      '10 seconds per leg — kick as many times as you need',
      'Four orb tiers: thigh → chest',
    ],
    durationLabel: 'About 20 seconds',
    posture: 'standing',
  },

  missionInfo: {
    about: [
      'This is Level 2 of Smash of a Soldier. It is about 20 seconds of play — 10 seconds on each leg — and you do it standing.',
      'Your camera watches your kicking foot. You burst a ball by kicking through where it sits on screen.',
      'The shape is the same as Level 1, but the ladder is higher and the balls are wooden-coloured.',
      'Four soft jelly balls appear stacked one above the other, scaled to YOUR body: the lowest around thigh height and the highest around chest height.',
      'You kick with one leg first. That leg\'s turn ends after 10 seconds, or as soon as all four balls are burst. Then you recalibrate and do the other leg.',
      'You may kick as many times as you need inside the 10 seconds.',
      'Points are weighted further towards the top of the ladder than in Level 1 — the high balls are worth more because they are harder to reach.',
      'Keep your trunk upright. Leaning back to fake extra height is flagged and taken off your on-screen score.',
      'A CLEAN LADDER means all four balls burst on one leg with no wasted kick.',
      'A clean ladder opens the Ayudhashala and drops a Titanium Cuirass plate on a rope to CHEST height — deliberately higher than Level 1\'s greave, so only a body that has just proved it can get there can claim it.',
      'You get 3 seconds to smash the cuirass. One per leg, two per level at most.',
      'Burst all four balls on BOTH legs in the same game and you earn a perfect-game bonus, whether or not either ladder was clean.',
      'Each leg is scored separately, so a large gap between your left and right side is worth noticing.',
      'At the end you get a score out of 100 and your Muscle Age.',
    ],
    scoring: [
      { label: 'Thigh ball (lowest)', value: '8 points' },
      { label: 'Low ball', value: '12 points' },
      { label: 'Mid ball', value: '18 points' },
      { label: 'Chest ball (top)', value: '22 points' },
      { label: 'All four on one leg', value: '60 points' },
      { label: 'Titanium Cuirass smashed', value: '5 points (max 2)' },
      { label: 'All four balls on both legs', value: '30 bonus points' },
      { label: 'Leaning your trunk back', value: '−5 on-screen' },
      { label: 'Most points from balls', value: '120 (60 × 2 legs)' },
      { label: 'Most bonus points', value: '40' },
    ],
    howToPlay: [
      'Clear about two metres of floor around you and keep a wall or a sturdy chair within reach.',
      'Skip this game if you have an ankle or knee injury. Either leg can be tested on its own.',
      'Stand far enough back that your whole body, head to feet, is in the picture.',
      'Wait for calibration. The four balls appear scaled to your own height, thigh to chest.',
      'Kick straight up through the lowest ball with a controlled leg raise. Do not swing wildly.',
      'Work up the stack: thigh, low, mid, chest. Bring the leg down under control each time.',
      'Keep your trunk upright and your standing leg steady. Leaning back is counted against you.',
      'Aim to clear all four with no wasted kick — that is what opens the armoury.',
      'If the Ayudhashala opens, smash the descending cuirass quickly. It hangs at chest height and you get 3 seconds.',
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
      levelTitle: 'Level 2 — Kolthari',
      levelParas: [
        'Kolthari is the wooden-weapon stage — the point at which the student is finally handed something to hold, and discovers that the weapon only does what the body already could.',
        'Your target is higher and harder than Meythari ever asked for: a chest-rise strike demanding more mobility and more flexibility from the same controlled leg raise.',
        'For your body this level is about greater active hip-flexion range and dynamic hamstring extensibility. What you take away is a deeper, safer range of motion through the hip and hamstring.',
      ],
    },
  },

  swipeSlides: [
    { image: '/games/great-warrior-l2/step-1.png', caption: 'Stand tall and steady', stepTag: 'Step 1' },
    { image: '/games/great-warrior-l2/step-2.png', caption: 'Kick ONE leg straight up', stepTag: 'Step 2' },
    { image: '/games/great-warrior-l2/step-3.png', caption: 'Switch legs and repeat', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Smash of a Soldier · Level 2 — ROM Assessment',
    subtitle: 'Kick your leg up to burst four orbs stacked from thigh to chest. Clear all four with no wasted kick to open the Ayudhashala armoury.',
    quickSteps: [
      'Stand about 2 metres from the camera so your full body — head to feet — is visible.',
      'Keep both feet flat on the floor during calibration. The system locks your shoulder width as your body scale reference.',
      'When play begins, kick your front leg straight up. Burst all four orbs — thigh (8), low (12), mid (18), chest (22 pts).',
      'You have 10 seconds per leg and can kick as many times as you need — an orb once burst stays burst.',
      'Keep your trunk upright — leaning sideways triggers a lean penalty and subtracts points.',
      'Clear all four orbs with no wasted kick and the Ayudhashala opens — smash the titanium cuirass drop within 3 seconds for a bonus.',
      'After your first leg, a switch prompt appears. Stand level, then kick with your other leg.',
      'Your Mobility Age is computed from total orb busts and lean penalties, age-normalised by cohort.',
    ],
    safetyNotice: 'Stop immediately if you feel pain in your hip, knee, or lower back. Ensure clear space around you. Consult a physician before starting if you have any existing joint or mobility issues.',
    imageSteps: [
      { image: '/games/great-warrior-l2/step-1.png', caption: 'Stand tall and steady', stepTag: 'Step 1' },
      { image: '/games/great-warrior-l2/step-2.png', caption: 'Kick ONE leg straight up', stepTag: 'Step 2' },
      { image: '/games/great-warrior-l2/step-3.png', caption: 'Switch legs and repeat', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/great-warrior-l2/step-1.png', text: 'Stand 2 metres from the camera so your full body is visible — head to feet.' },
    { image: '/games/great-warrior-l2/step-1.png', text: 'Keep both feet flat on the floor during calibration. Stay still until the ring fills.' },
    { image: '/games/great-warrior-l2/step-2.png', text: 'Kick your front leg straight up — burst the orbs: waist then chest.' },
    { image: '/games/great-warrior-l2/step-2.png', text: 'Keep your trunk upright — leaning sideways gives a lean penalty.' },
    { image: '/games/great-warrior-l2/step-3.png', text: 'After 3 kicks, switch legs when prompted. Then kick 3 more reps with the other leg.' },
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
