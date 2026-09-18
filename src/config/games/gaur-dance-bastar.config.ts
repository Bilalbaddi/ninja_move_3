import type { GameConfig } from './types';

export const gaurDanceBastarConfig: GameConfig = {
  id: 'gaur-dance-bastar',
  name: 'The Gaur Dance of Bastar',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/gaur-dance-bastar/gaur-dance-bastar-hero.png',
      hook:
        'The drums are rising and the horned headdresses are on. Kick each straight leg back and up to the glowing mark, lower it with control, and join the circle.',
      ctaLabel: 'Join the Circle',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/gaur-dance-bastar/gaur-dance-bastar-hero.png',
      sceneCaption: 'A night gathering in Bastar, dancers in bison-horn headdresses around the fire.',
      doTiles: ['KICK BACK AND UP', 'LOWER WITH CONTROL'],
      movementSentence:
        'Stand facing the camera, kick one straight leg back and up to the glowing mark, then lower it with control — the camera reads the kick, you never touch the phone.',
      outcomeLine: 'You get a Range of Motion score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/gaur-dance-bastar/gaur-dance-bastar-hero.png',
      storyLine: 'One night of dancing — twenty clean kicks, then the Festival Circle at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 KICKS' },
        { label: 'FESTIVAL CIRCLE AT 0:20' },
      ],
    },
  },
  sortOrder: 27,
  description:
    'Straight-leg kicks driven back and up to a glowing mark behind the heel — 30 seconds, 20 kick opportunities, with a rapid 8-second Festival Circle at the 20-second mark.',

  basicInfo: {
    tagline:
      "In the villages of Bastar, the Gaur dance is performed with towering horned headdresses in honour of the gaur — the Indian bison — dancers mimicking the animal's kick with a straight leg driven back and up. You are learning the step ahead of the village's festival night, when the whole circle dances together under the drums.",
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/gaur-dance-bastar/step-1.png',
    highlights: [
      'Standing, hips, legs and shoulders in frame',
      'Kick the straight leg back and up, then lower with control',
      '20 kicks, with a rapid Festival Circle at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/gaur-dance-bastar/step-1.png', caption: 'Stand tall — hips, legs and shoulders in frame', stepTag: 'Step 1' },
    { image: '/games/gaur-dance-bastar/step-2.png', caption: 'Kick the straight leg back and up to the mark', stepTag: 'Step 2' },
    { image: '/games/gaur-dance-bastar/step-3.png', caption: 'Lower with control to complete the kick', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Gaur Dance of Bastar — Back Leg Lift',
    subtitle: 'Straight-leg kicks driven back and up to a glowing mark behind the heel. A rapid Festival Circle hits in the final ten seconds.',
    quickSteps: [
      'Stand facing the camera with your hips, legs and shoulders clearly visible.',
      'A glowing mark lights up behind and slightly above one heel.',
      'Kick that leg straight back and up to meet the mark.',
      'Lower the leg back down with control to complete the kick.',
      'Five clean kicks in a row clicks a feather bead loose on your headdress.',
      'At 0:20, the drums pick up for the Festival Circle — 8 rapid kicks in 8 seconds, each worth extra.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a standing game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/gaur-dance-bastar/step-1.png', caption: 'Stand tall — hips, legs and shoulders in frame', stepTag: 'Step 1' },
      { image: '/games/gaur-dance-bastar/step-2.png', caption: 'Kick the straight leg back and up to the mark', stepTag: 'Step 2' },
      { image: '/games/gaur-dance-bastar/step-3.png', caption: 'Lower with control to complete the kick', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/gaur-dance-bastar/step-1.png', text: 'Stand facing the camera, hips, legs and shoulders clearly visible.' },
    { image: '/games/gaur-dance-bastar/step-2.png', text: 'When the glowing mark lights up behind a heel, kick that leg straight back and up to meet it.' },
    { image: '/games/gaur-dance-bastar/step-3.png', text: 'Lower the leg back down with control — both parts together complete a clean kick.' },
    { image: '/games/gaur-dance-bastar/step-3.png', text: 'Five clean kicks in a row clicks a feather bead loose on your headdress.' },
    { image: '/games/gaur-dance-bastar/step-3.png', text: 'At 0:20, the Festival Circle asks for 8 rapid kicks in 8 seconds, each worth extra.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand facing the camera, hips, legs and shoulders in frame, feet level.',
    requireDistanceBand: true,
    requireStandingStraight: true,
    requireArmsRelaxed: false,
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
