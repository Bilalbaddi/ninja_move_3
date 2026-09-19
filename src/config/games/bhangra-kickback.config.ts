import type { GameConfig } from './types';

export const bhangraKickbackConfig: GameConfig = {
  id: 'bhangra-kickback',
  name: 'The Bhangra Kickback',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 43,
  description:
    'Standing side-on, one bent leg kicks backward to a glowing marker behind the hip, then lowers with control — alternating sides, 10 kickbacks over 30 seconds, with an unconditional rapid-fire Baisakhi Beat at the 20-second mark.',

  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/bhangra-kickback/bhangra-kickback-hero.webp',
      heroFit: 'top-blend',
      hook:
        'The dhol picks up, and the circle answers — feet quick, arms high, one sharp kick thrown back on every beat. Land it clean and the circle roars for you.',
      ctaLabel: 'Join the Circle',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/bhangra-kickback/bhangra-kickback-scene.webp',
      sceneCaption: 'A village ground strung with lights, the dhol driving a bhangra circle already at full tilt.',
      doTiles: ['KICK TO THE MARKER', 'LOWER WITH CONTROL'],
      movementSentence:
        'Turn side-on to the camera, then kick the bent leg back to the glowing marker and lower it with control, alternating sides — the camera reads the kick, you never touch the phone.',
      outcomeLine: 'You get a Range of Motion score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/bhangra-kickback/bhangra-kickback-card.webp',
      storyLine: 'One run to the dhol — ten kickbacks, then a rapid-fire Baisakhi Beat at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '10 KICKBACKS' },
        { label: 'BAISAKHI BEAT AT 0:20' },
      ],
    },
  },

  basicInfo: {
    tagline:
      "In a Punjab village akhara, bhangra dancers drill a sharp backward leg-kick to the beat of the dhol long before Baisakhi, the harvest festival the dance is built to celebrate — a clean kickback that snaps the leg back in time with the drum. You are new to the akhara, matching the kick to the beat before you're allowed to dance in the front row.",
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/bhangra-kickback/step-1.png',
    highlights: [
      'Standing side-on with support, tracked at the hips, knees and ankles',
      'Kick the bent leg backward to meet the marker, then lower it with control',
      '10 kickbacks, alternating sides, then an unconditional rapid-fire Baisakhi Beat at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/bhangra-kickback/step-1.png', caption: 'Stand side-on, wall or chair within reach', stepTag: 'Step 1' },
    { image: '/games/bhangra-kickback/step-2.png', caption: 'Kick the bent leg back to the marker', stepTag: 'Step 2' },
    { image: '/games/bhangra-kickback/step-3.png', caption: 'Lower it with control to complete and score', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Bhangra Kickback — Alternating Hip Extension',
    subtitle: 'A beat sounds in time only on a full, controlled kickback. One is caught for every three clean kicks in a row.',
    quickSteps: [
      'Turn side-on to the camera, with a wall or chair nearby for support, hips, knees and ankles clearly visible.',
      'A glowing marker lights up behind the working hip.',
      'Kick that bent leg backward to meet the marker, then lower it with control to complete and score the kick.',
      'The kicking leg alternates on every cue — right, then left. Three clean kicks in a row catches a dhol beat, up to 3 in the first 10 kicks.',
      'At 0:20, the dhol builds to the Baisakhi Beat — up to 6 rapid, still-controlled kicks in 8 seconds, unconditional, no streak required.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a standing activity — clear a two-metre space; keep a wall or a chair within reach. The kickback is a backward movement performed while standing on one leg momentarily, so keep support within reach throughout.',
    imageSteps: [
      { image: '/games/bhangra-kickback/step-1.png', caption: 'Stand side-on, wall or chair within reach', stepTag: 'Step 1' },
      { image: '/games/bhangra-kickback/step-2.png', caption: 'Kick the bent leg back to the marker', stepTag: 'Step 2' },
      { image: '/games/bhangra-kickback/step-3.png', caption: 'Lower it with control to complete and score', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/bhangra-kickback/step-1.png', text: 'Turn side-on to the camera, with a wall or chair nearby for support, hips, knees and ankles clearly visible.' },
    { image: '/games/bhangra-kickback/step-2.png', text: 'When a marker lights up behind the working hip, kick that bent leg backward to meet it.' },
    { image: '/games/bhangra-kickback/step-3.png', text: 'Lower the leg back down with control to complete the kickback, before the window closes.' },
    { image: '/games/bhangra-kickback/step-3.png', text: 'The kicking leg alternates on every cue — right, then left. Three clean kicks in a row catches a dhol beat, up to 3 in the first 10 kicks.' },
    { image: '/games/bhangra-kickback/step-2.png', text: 'At 0:20, the dhol builds — the Baisakhi Beat — rapid kickbacks, still controlled, alternating sides.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Turn side-on to the camera, facing the left edge of your screen, with support like a wall or chair nearby — hips, knees and ankles in frame.',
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
