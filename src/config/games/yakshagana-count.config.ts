import type { GameConfig } from './types';

export const yakshaganaCountConfig: GameConfig = {
  id: 'yakshagana-count',
  name: 'The Yakshagana Count',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/yakshagana-count/yakshagana-count-hero.png',
      hook:
        'Backstage, the performers count the beat on their fingers before the drums begin. Touch your thumb to each glowing fingertip, in order, as fast and clean as you can.',
      ctaLabel: 'Take Your Place',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/yakshagana-count/yakshagana-count-hero.png',
      sceneCaption: 'A lamplit Yakshagana stage in coastal Karnataka, performers readying for the night.',
      doTiles: ['THUMB TO FINGERTIP', 'KEEP THE ORDER'],
      movementSentence:
        'Hold one hand up to the camera and touch your thumb to each fingertip as it glows — index, middle, ring, little — the camera reads your hand, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/yakshagana-count/yakshagana-count-hero.png',
      storyLine: 'One night backstage — twenty-four clean touches, then the performance beat at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '24 TOUCHES' },
        { label: 'PERFORMANCE BEAT AT 0:20' },
      ],
    },
  },
  sortOrder: 26,
  description:
    'Touch your thumb to each fingertip in sequence — index, middle, ring, little — as it lights up. 24 touches, with an unconditional performance-beat rush of rapid touches in the final 8 seconds.',

  basicInfo: {
    tagline:
      'Yakshagana, the elaborately costumed dance-drama of coastal Karnataka, runs all night, and every mudra a performer flashes at the audience has to be exact — learned first not on stage but backstage, counting talam by touching the thumb to each fingertip in sequence until the rhythm is automatic. You are a young performer counting beats before the oil lamps are even lit, hours before your first entrance.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/yakshagana-count/step-1.png',
    highlights: [
      'One hand only — sit or stand, whatever keeps it steady',
      'Thumb to each fingertip, in order: index, middle, ring, little',
      '24 touches, with a rapid-fire performance beat at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/yakshagana-count/step-1.png', caption: 'One hand up — thumb ready at the base of the fingers', stepTag: 'Step 1' },
    { image: '/games/yakshagana-count/step-2.png', caption: 'Touch the glowing fingertip with your thumb, in order', stepTag: 'Step 2' },
    { image: '/games/yakshagana-count/step-3.png', caption: 'The performance beat — fast thumb-to-fingertip touches', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Yakshagana Count — Thumb Touch',
    subtitle: 'Touch your thumb to each glowing fingertip in sequence — index, middle, ring, little — before the light dims.',
    quickSteps: [
      'Hold one hand up where the camera can see it clearly — sitting or standing both work.',
      'When a fingertip glows, touch it with your thumb before the light dims.',
      'The sequence always runs in order: index, middle, ring, little, then repeats from index.',
      'Touching the wrong fingertip, or missing the window, breaks your position in the sequence — that touch doesn\'t score, and it breaks your streak.',
      'Five clean touches in a row earns a beat count toward the night\'s crown, up to 4.',
      'At 0:20 the night\'s first drumbeat sounds — the performance beat. Fast thumb-to-fingertip touches for 8 seconds.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a seated or standing hand game — no floor space needed; feet flat on the floor if seated, back neutral; make sure one hand is clearly lit and in frame.',
    imageSteps: [
      { image: '/games/yakshagana-count/step-1.png', caption: 'One hand up — thumb ready at the base of the fingers', stepTag: 'Step 1' },
      { image: '/games/yakshagana-count/step-2.png', caption: 'Touch the glowing fingertip with your thumb, in order', stepTag: 'Step 2' },
      { image: '/games/yakshagana-count/step-3.png', caption: 'The performance beat — fast thumb-to-fingertip touches', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/yakshagana-count/step-1.png', text: 'Hold one hand up where the camera can see it clearly — sitting or standing both work.' },
    { image: '/games/yakshagana-count/step-2.png', text: 'When a fingertip glows, touch it with your thumb before the light dims.' },
    { image: '/games/yakshagana-count/step-2.png', text: 'The sequence always runs index, middle, ring, little, then repeats.' },
    { image: '/games/yakshagana-count/step-2.png', text: 'Touching the wrong fingertip, or missing the window, breaks your streak. Five clean touches in a row earns a beat count.' },
    { image: '/games/yakshagana-count/step-3.png', text: 'At 0:20 the first drumbeat sounds — fast thumb-to-fingertip touches for the performance beat.' },
  ],

  calibration: {
    requiredLandmarks: [
      'WRIST', 'THUMB_TIP',
      'INDEX_FINGER_TIP', 'MIDDLE_FINGER_TIP', 'RING_FINGER_TIP', 'PINKY_TIP',
      'MIDDLE_FINGER_MCP',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Hold one hand up, clearly lit and in frame — this game tracks one hand, not your full body. You may sit or stand.',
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
