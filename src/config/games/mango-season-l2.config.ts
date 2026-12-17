import type { GameConfig } from './types';

const PLACEHOLDER = '/games/mango-season/placeholder-black.svg';

const HOOK =
  "Morning in Grandfather's orchard in Ratnagiri. The best branch is bending under ripe Alphonsos, and the monkeys on the wall have noticed. Jump to pluck five mangoes from the heavy bough, land softly and hold still, and squat to set each one in the basket before the troop makes its move.";

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, on a floor that is not slippery. Your feet and your raised hands must both be in view.',
  'Stand tall for the camera check, then raise both arms once, as high as you can, so the camera learns your reach.',
  'A mango on the heavy bough glows just above your reach. Jump straight up from both feet, touch it with both hands, and land softly on both feet with your knees slightly bent.',
  'Hold the landing still for 2 seconds. The mango turns golden when the landing is steady. A stumble, and a monkey snatches it.',
  'Hold the mango at your chest and squat down, as if sitting back onto a low stool, until your hips are about level with your knees. It drops into the basket. Stand back up tall.',
  'One jump and one squat make one mango. Take a breath, then go for the next one. Five mangoes in all, the same jump and the same squat as Level 1.',
];

export const mangoSeasonL2Config: GameConfig = {
  id: 'mango-season-l2',
  name: 'Mango Season · Level 2',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 120,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} This is a jumping activity: skip it if you have knee, hip, ankle or back pain, or have been advised not to jump or squat deeply.`,
      ctaLabel: 'Climb to the Heavy Bough',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The best branch in the orchard, loaded with ripe Alphonsos, and a troop of monkeys watching from the wall.',
      doTiles: ['JUMP FOR THE MANGO', 'SQUAT TO THE BASKET'],
      movementSentence:
        'The same jump and squat as Level 1, now five times: jump to touch the glowing mango, land softly and hold still, then squat to set it in the basket. The camera reads every move; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'The best branch is loaded, and the monkeys have noticed. Five mangoes: five jumps and five squats.',
      tags: [
        { label: 'ABOUT 2 MINUTES' },
        { label: '5 MANGOES' },
        { label: 'JUMP, LAND, SQUAT' },
      ],
    },
  },
  sortOrder: 222,
  description:
    'Jump to pluck a mango from the heavy bough, land softly and hold still, then squat to set it in the basket. Five mangoes.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, whole body and raised hands in frame',
      'A floor that is not slippery, barefoot or in shoes',
      'No knee, hip, ankle or back pain',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Mango Season · Level 2 — The Heavy Bough',
    subtitle: 'Five mangoes: jump to pluck each one, land softly and hold still, then squat to set it in the basket.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'This is a jumping activity for people with no current knee, hip, ankle or back pain. Skip it if you have been advised to avoid jumping or deep squatting. The floor must not be slippery; be barefoot or in shoes, never in socks. Stop and rest whenever you need to; the round waits for you.',
  },

  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_WRIST', 'RIGHT_WRIST',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand tall with your whole body visible, then raise both arms once.',
    requireDistanceBand: true,
    requireStandingStraight: true,
    requireArmsRelaxed: true,
  },

  scoring: {
    metric: 'tap_score',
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
