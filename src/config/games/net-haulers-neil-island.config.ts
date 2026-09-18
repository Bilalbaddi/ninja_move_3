import type { GameConfig } from './types';

export const netHaulersNeilIslandConfig: GameConfig = {
  id: 'net-haulers-neil-island',
  name: 'The Net-Haulers of Neil Island',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/net-haulers-neil-island/net-haulers-neil-island-hero.png',
      hook:
        'The morning catch is coming in on a hand-hauled rope. Pull your elbows back with every heave, reach forward, and pull again until the anchor breaks the surface.',
      ctaLabel: 'Grab the Rope',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/net-haulers-neil-island/net-haulers-neil-island-hero.png',
      sceneCaption: 'A fishing crew hauling nets onto the beach at Neil Island at sunrise.',
      doTiles: ['ELBOWS BACK', 'REACH TO RESET'],
      movementSentence:
        'Face the camera, pull both elbows back past your sides on each glowing rope-loop, then reach forward to reset — the camera reads the pull, you never touch the phone.',
      outcomeLine: 'You get a Range of Motion score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/net-haulers-neil-island/net-haulers-neil-island-hero.png',
      storyLine: 'One morning haul — twenty clean pulls, then the Tide Turn at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 PULLS' },
        { label: 'TIDE TURN AT 0:20' },
      ],
    },
  },
  sortOrder: 23,
  description:
    'Hand-over-hand rope pulls, elbows driving back with every heave — 30 seconds, 20 pull opportunities, with a rapid 8-second Tide Turn at the 20-second mark.',

  basicInfo: {
    tagline:
      'On Neil Island, the morning catch comes in on a hand-hauled rope — no winch, just the crew pulling hand over hand, elbows driving back with every heave until the anchor breaks the surface. You are the newest hand on the boat, learning the rhythm of the pull before you are trusted with the net itself.',
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/net-haulers-neil-island/step-1.png',
    highlights: [
      'Standing or seated, shoulders and arms in frame',
      'Pull both elbows back, then reach forward to reset',
      '20 pulls, with a rapid Tide Turn at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/net-haulers-neil-island/step-1.png', caption: 'Arms resting forward — shoulders and arms in frame', stepTag: 'Step 1' },
    { image: '/games/net-haulers-neil-island/step-2.png', caption: 'Pull both elbows back, past your side', stepTag: 'Step 2' },
    { image: '/games/net-haulers-neil-island/step-3.png', caption: 'Reach forward again to RESET', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Net-Haulers of Neil Island — Anchor Pull',
    subtitle: 'Hand-over-hand rope pulls, elbows driving back with every heave. A rapid Tide Turn hits in the final ten seconds.',
    quickSteps: [
      'Stand or sit facing the camera with your shoulders and arms clearly visible.',
      'Rest your arms forward, ready to reach for the rope.',
      'When the glowing rope-loop lights up, pull both elbows back past your sides.',
      'Then reach forward again to reset — both parts complete the pull.',
      'Five clean pulls in a row threads a shell bead onto your cord.',
      'At 0:20, the anchor catches coral and the crew calls the Tide Turn — 8 rapid heaves in 8 seconds, each worth extra.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This game may be played standing or seated — keep the shoulders and arms clearly in frame.',
    imageSteps: [
      { image: '/games/net-haulers-neil-island/step-1.png', caption: 'Arms resting forward — shoulders and arms in frame', stepTag: 'Step 1' },
      { image: '/games/net-haulers-neil-island/step-2.png', caption: 'Pull both elbows back, past your side', stepTag: 'Step 2' },
      { image: '/games/net-haulers-neil-island/step-3.png', caption: 'Reach forward again to RESET', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/net-haulers-neil-island/step-1.png', text: 'Stand or sit facing the camera, shoulders and arms clearly visible, arms resting forward.' },
    { image: '/games/net-haulers-neil-island/step-2.png', text: 'When the glowing rope-loop lights up, pull both elbows back past your sides.' },
    { image: '/games/net-haulers-neil-island/step-3.png', text: 'Reach forward again to reset — both parts together complete a clean pull.' },
    { image: '/games/net-haulers-neil-island/step-3.png', text: 'Five clean pulls in a row threads a shell bead onto your cord.' },
    { image: '/games/net-haulers-neil-island/step-3.png', text: 'At 0:20, the Tide Turn asks for 8 rapid heaves in 8 seconds, each worth extra.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand or sit facing the camera, shoulders and arms in frame, arms relaxed.',
    requireDistanceBand: true,
    requireStandingStraight: false,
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
