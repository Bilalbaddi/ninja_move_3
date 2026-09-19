import type { GameConfig } from './types';

export const zanskarIceCrossingConfig: GameConfig = {
  id: 'zanskar-ice-crossing',
  name: 'The Zanskar Ice Crossing',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png',
      hook:
        'The frozen river is the only road out of the valley. Lift your hips, hold them level, and march your knees one at a time — steady on the ice, all the way across.',
      ctaLabel: 'Start the Crossing',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png',
      sceneCaption: 'The frozen Zanskar river in winter, a line of travellers resting on the ice.',
      doTiles: ['HIPS UP, HELD LEVEL', 'MARCH TO THE MARK'],
      movementSentence:
        'Lie on your back side-on to the camera, lift your hips into a bridge, and march each knee toward its glowing mark — the camera reads the march, you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png',
      storyLine: 'One crossing — twenty clean marches, then the Frozen Crossing at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 MARCHES' },
        { label: 'FROZEN CROSSING AT 0:20' },
      ],
    },
  },
  sortOrder: 24,
  description:
    'A supine hip-raised bridge with alternating knee marches — hips lifted and held level while the legs move. 30 seconds, 20 march opportunities, with a rapid 8-second Frozen Crossing at the 20-second mark.',

  basicInfo: {
    tagline:
      'The Chadar — the frozen sheet of the Zanskar river — is walked in the depths of winter by traders and trekkers alike, the only route into the valley once the passes close. At a rest stop on the ice, the guide has everyone lie back and hold their hips raised, knees marching, to keep the blood moving through legs that have been still too long in the cold. You are on that crossing, learning to trust your body\'s warmth to your own effort.',
    outcome: 'Balance score + Muscle Age',
    heroImage: '/games/zanskar-ice-crossing/step-1.png',
    highlights: [
      'Lying on your back, side-on to the camera, hips lifted into a bridge',
      'March your knees, one at a time, without letting your hips sag',
      '20 marches, with a rapid Frozen Crossing at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/zanskar-ice-crossing/step-1.png', caption: 'Lie on your back, knees bent, feet planted', stepTag: 'Step 1' },
    { image: '/games/zanskar-ice-crossing/step-2.png', caption: 'Lift your hips into a bridge and hold', stepTag: 'Step 2' },
    { image: '/games/zanskar-ice-crossing/step-3.png', caption: 'March the glowing knee marks, hips level', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Zanskar Ice Crossing — Bridge March',
    subtitle: 'A hip-raised bridge with alternating knee marches. Lift, hold level, and march toward each glowing mark.',
    quickSteps: [
      'Lie on your back with your knees bent and feet planted on the floor, full body visible.',
      'Angle your camera to see you from the side — this activity reads hip height, which a side-on view sees far more clearly than a straight-on one.',
      'Lift your hips into a bridge and hold them raised and level throughout.',
      'A glowing mark lights above one knee — lift that knee toward it, then the mark moves to the other knee.',
      'Keep your hips level — sagging below the bridge line at any point during a march means that march is not scored.',
      'Five clean marches in a row earns an ice crystal.',
      'At 0:20, the wind picks up across the ice — the Frozen Crossing — 8 seconds of rapid marches, hips held raised throughout, each worth extra for staying warm through the wind.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a floor-based activity — a mat or soft flooring is recommended; position your camera to see you from the side, not head-on.',
    imageSteps: [
      { image: '/games/zanskar-ice-crossing/step-1.png', caption: 'Lie on your back, knees bent, feet planted', stepTag: 'Step 1' },
      { image: '/games/zanskar-ice-crossing/step-2.png', caption: 'Lift your hips into a bridge and hold', stepTag: 'Step 2' },
      { image: '/games/zanskar-ice-crossing/step-3.png', caption: 'March the glowing knee marks, hips level', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/zanskar-ice-crossing/step-1.png', text: 'Lie on your back with your knees bent and feet planted, full body visible — camera angled to see you from the side.' },
    { image: '/games/zanskar-ice-crossing/step-2.png', text: 'Lift your hips into a bridge and hold them raised and level.' },
    { image: '/games/zanskar-ice-crossing/step-3.png', text: 'A glowing mark lights above one knee — lift that knee toward it, then the other.' },
    { image: '/games/zanskar-ice-crossing/step-3.png', text: 'Keep your hips level — sagging during a march means it is not scored. Five clean marches earns an ice crystal.' },
    { image: '/games/zanskar-ice-crossing/step-3.png', text: 'At 0:20, the Frozen Crossing calls rapid marches for 8 seconds, worth extra.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Lie on your back facing sideways to the camera, knees bent, feet planted, and lift your hips into a bridge.',
    requireDistanceBand: true,
    requireStandingStraight: false,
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
