import type { GameConfig } from './types';

export const mallakhambPoleConfig: GameConfig = {
  id: 'mallakhamb-pole',
  name: 'The Mallakhamb Pole',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 21,
  description:
    'A flat, raised, motionless table hold — the isometric base every Mallakhamb pole position is built from. 30 seconds, 15 table-hold opportunities, with a rapid 8-second Kolhapur Exhibition at the 20-second mark.',

  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/mallakhamb-pole/mallakhamb-pole-hero.webp',
      heroFit: 'top-blend',
      hook:
        'The pole waits in a quiet hall, polished smooth by years of grip. Before anyone is allowed near it, the guru asks for one thing first: a flat, raised, motionless hold on the ground.',
      ctaLabel: 'Take the Hold',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/mallakhamb-pole/mallakhamb-pole-scene.webp',
      sceneCaption: 'Polished teak, rope binding, and the mat where every student proves the hold first.',
      doTiles: ['LIFT TO THE LINE', 'HOLD STEADY'],
      movementSentence:
        'Lift your hips to the glowing line and hold them level without sagging — the camera reads the hold, you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/mallakhamb-pole/mallakhamb-pole-card.webp',
      storyLine: 'One run on the ground — fifteen table holds, then the Kolhapur Exhibition at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '15 TABLE HOLDS' },
        { label: 'KOLHAPUR EXHIBITION AT 0:20' },
      ],
    },
  },

  basicInfo: {
    tagline:
      'Mallakhamb — literally "wrestler\'s pole" — is one of India\'s oldest gymnastic disciplines, a wooden pole polished with castor oil that a student climbs, wraps around and holds impossible-looking positions on. Long before anyone is allowed near the pole itself, the guru makes them prove a flat, raised, motionless "table" hold on the ground — the isometric strength base every pole position is built from. You are that beginner, earning the pole one held table at a time.',
    outcome: 'Balance score + Muscle Age',
    heroImage: '/games/mallakhamb-pole/step-1.png',
    highlights: [
      'Seated start, hands and feet planted, full body in frame',
      'Lift to full table height and hold — no sagging',
      '15 table holds, with a rapid Kolhapur Exhibition at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'seated',
  },

  swipeSlides: [
    { image: '/games/mallakhamb-pole/step-1.png', caption: 'Sit down, hands and feet planted', stepTag: 'Step 1' },
    { image: '/games/mallakhamb-pole/step-2.png', caption: 'Lift your hips to the glowing LINE', stepTag: 'Step 2' },
    { image: '/games/mallakhamb-pole/step-3.png', caption: 'HOLD steady — no sagging', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Mallakhamb Pole — Table Hold',
    subtitle: 'A flat, raised, motionless table hold. Lift to the line, hold it steady, lower with control.',
    quickSteps: [
      'Sit down with your hands and feet planted on the floor, full body visible.',
      'Angle your camera to see you from the side — this game reads hip height, which a side-on view sees far more clearly than a straight-on one.',
      'When the glowing line appears at hip height, lift your hips to meet it and hold.',
      'Keep your hips level with the line — sagging below it during a hold means that hold is not scored.',
      'Lower with control, then get ready for the next hold.',
      'Five clean holds in a row ties a knot into your training rope.',
      'At 0:20, the guru signals the Kolhapur Exhibition — 8 seconds where the hold length extends to 4 seconds, worth extra as an exhibition-grade hold.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a floor-based game — a mat or soft flooring is recommended; no standing balance is required.',
    imageSteps: [
      { image: '/games/mallakhamb-pole/step-1.png', caption: 'Sit down, hands and feet planted', stepTag: 'Step 1' },
      { image: '/games/mallakhamb-pole/step-2.png', caption: 'Lift your hips to the glowing LINE', stepTag: 'Step 2' },
      { image: '/games/mallakhamb-pole/step-3.png', caption: 'HOLD steady — no sagging', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/mallakhamb-pole/step-1.png', text: 'Sit down with your hands and feet planted on the floor, full body visible — camera angled to see you from the side.' },
    { image: '/games/mallakhamb-pole/step-2.png', text: 'When the glowing line appears at hip height, lift your hips to meet it and hold.' },
    { image: '/games/mallakhamb-pole/step-2.png', text: 'Keep your hips level with the line — sagging below it means the hold is not scored.' },
    { image: '/games/mallakhamb-pole/step-3.png', text: 'Lower with control between holds. Five clean holds in a row ties a rope knot.' },
    { image: '/games/mallakhamb-pole/step-3.png', text: 'At 0:20, the Kolhapur Exhibition asks for a longer 4-second hold, worth extra.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Sit facing sideways to the camera, hands and feet planted, full body in frame.',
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
