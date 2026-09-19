import type { GameConfig } from './types';

export const kabaddiRaidersHaryanaConfig: GameConfig = {
  id: 'kabaddi-raiders-haryana',
  name: 'The Kabaddi Raiders of Haryana',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 32,
  description:
    'A tight, fast reverse-crunch knee-tuck lying on your back — 30 seconds, 20 tuck opportunities, with a rapid 8-second Final Raid at the 20-second mark.',

  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/kabaddi-raiders-haryana/kabaddi-raiders-haryana-hero.webp',
      heroFit: 'top-blend',
      hook:
        "The chalk line waits, and so do the defenders — but the raid is won on your back first. Knees pulled tight to the marker, again and again, until the tuck is instinct.",
      ctaLabel: 'Enter the Raid',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/kabaddi-raiders-haryana/kabaddi-raiders-haryana-scene.webp',
      sceneCaption: 'A village kabaddi ground at dusk, chalk lines pressed into packed earth, dust still hanging from the last raid.',
      doTiles: ['KNEES TO MARKER', 'LOWER WITH CONTROL'],
      movementSentence:
        'Lying on your back, curl your knees up to the glowing marker and lower with control, shoulders flat on the ground — at 0:20 the Final Raid hits, eight rapid tucks in eight seconds.',
      outcomeLine: 'You get a Range of Motion score and a Muscle Age for this raid.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/kabaddi-raiders-haryana/kabaddi-raiders-haryana-card.webp',
      storyLine: 'One raid drill against the clock — twenty tucks, then eight rapid ones in the Final Raid at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 TUCKS' },
        { label: 'FINAL RAID AT 0:20' },
      ],
    },
  },

  basicInfo: {
    tagline:
      "Haryana's village kabaddi grounds fill every evening with raiders and defenders, and the raider's whole routine depends on a tight, fast knee-tuck to slip under a grasping arm and back across the line before the breath runs out. You are training on the mud pitch before your first real raid, drilling the tuck until it's instinct.",
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/kabaddi-raiders-haryana/step-1.png',
    highlights: [
      'Lying on your back, side-on to the camera, full body in frame',
      'Curl your knees up to the glowing marker, then lower with control',
      '20 tucks, with a rapid Final Raid at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/kabaddi-raiders-haryana/step-1.png', caption: 'Lie on your back, side-on to the camera', stepTag: 'Step 1' },
    { image: '/games/kabaddi-raiders-haryana/step-2.png', caption: 'Curl your knees up to the glowing MARKER', stepTag: 'Step 2' },
    { image: '/games/kabaddi-raiders-haryana/step-3.png', caption: 'Lower with control — shoulders stay DOWN', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Kabaddi Raiders of Haryana — Reverse Crunch',
    subtitle: 'A tight, fast knee-tuck. Curl your knees to the marker, then lower with control — no rocking your upper body.',
    quickSteps: [
      'Lie down on your back with your full body visible, legs relaxed.',
      'Angle your camera to see you from the side — this activity reads hip-curl distance, which a side-on view sees far more clearly than a straight-on one.',
      'When the glowing marker lights up above your knees, curl your hips to bring your knees up to meet it.',
      'Keep your shoulders flat on the floor — using your upper body to rock and assist the curl means the tuck won\'t score.',
      'Lower your knees back down with control before the next marker appears.',
      'Five clean tucks in a row earns a raid point — four raid points are on offer in this round.',
      'At 0:20, the match clock winds down for the Final Raid — 8 rapid tucks in 8 seconds, each worth extra.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a floor-based activity — a mat is recommended; position your camera to see you from the side, not head-on.',
    imageSteps: [
      { image: '/games/kabaddi-raiders-haryana/step-1.png', caption: 'Lie on your back, side-on to the camera', stepTag: 'Step 1' },
      { image: '/games/kabaddi-raiders-haryana/step-2.png', caption: 'Curl your knees up to the glowing MARKER', stepTag: 'Step 2' },
      { image: '/games/kabaddi-raiders-haryana/step-3.png', caption: 'Lower with control — shoulders stay DOWN', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/kabaddi-raiders-haryana/step-1.png', text: 'Lie on your back with your full body visible — camera angled to see you from the side.' },
    { image: '/games/kabaddi-raiders-haryana/step-2.png', text: 'When the glowing marker lights up above your knees, curl your hips to bring your knees up to meet it.' },
    { image: '/games/kabaddi-raiders-haryana/step-2.png', text: 'Keep your shoulders flat on the floor — rocking your upper body to assist won\'t score the tuck.' },
    { image: '/games/kabaddi-raiders-haryana/step-3.png', text: 'Lower your knees back down with control. Five clean tucks in a row earns a raid point.' },
    { image: '/games/kabaddi-raiders-haryana/step-3.png', text: 'At 0:20, the Final Raid asks for 8 rapid tucks in 8 seconds, each worth extra.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Lie on your back, side-on to the camera, full body in frame, legs relaxed.',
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
