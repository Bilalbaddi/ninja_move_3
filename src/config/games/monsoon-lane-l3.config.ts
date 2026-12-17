import type { GameConfig } from './types';

const PLACEHOLDER = '/games/monsoon-lane/placeholder-black.svg';

const HOOK =
  'It is high tide, and the sea is pushing up into the Mumbai lane. March on the spot, lifting each knee halfway up to your hip, above the water. When a scooter passes and sends a wave down the lane, wait with your foot in the air until it has gone by, and carry the box of hot jalebis home without a splash.';

const QUICK_STEPS = [
  'Place your phone upright about 3 metres in front of you, with your whole body, feet included, in view.',
  'Put a counter or sturdy chair back in front of you within reach, a little to one side, so it never hides your legs from the camera.',
  'Stand facing the camera with your feet hip-width apart. The camera measures your leg length, so the water line is set fairly for your height.',
  'A water line appears across your legs on the screen, halfway between your kneecap and your hip, as in Level 2. Nothing real is on the floor.',
  'When the drum starts, march on the spot at your own comfortable pace, lifting each knee above the water line in turn. Stay on the spot: the lane moves toward you with every clean step.',
  'When a scooter sends a wave, lift the knee it names and hold it up for 3 seconds before marching on. Four waves, two on each leg.',
  'March for 2 minutes. A knee that stays below the water line, a foot put down before the wave has passed, a stumble, or feet that wander off the spot is a splash.',
];

export const monsoonLaneL3Config: GameConfig = {
  id: 'monsoon-lane-l3',
  name: 'Monsoon Lane · Level 3',
  category: 'balance',
  difficulty: 3,
  durationSeconds: 120,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: PLACEHOLDER,
      heroFit: 'cover',
      hook: `${HOOK} The water and the waves exist only on the screen; keep a sturdy support within reach.`,
      ctaLabel: 'Face the High Tide',
    },
    briefing: {
      runLabel: 'ONE RUN · ABOUT 2 MINUTES',
      sceneImage: PLACEHOLDER,
      sceneCaption: 'The lane at high tide under a full moon: breakers over the sea wall, a fishing boat floated up to the chawl, scooters splashing along the sea road.',
      doTiles: ['MARCH ON THE SPOT', 'HOLD A KNEE UP FOR EACH WAVE'],
      movementSentence:
        'The same march on the spot as Level 2, knees halfway up to your hip, above the water line. When each wave comes, hold one knee up for 3 seconds, then march on. The camera reads every step; you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: PLACEHOLDER,
      storyLine: 'A scooter passes and sends a wave, so you wait with your foot in the air: four waves, two on each leg.',
      tags: [
        { label: '2 MINUTES' },
        { label: 'MARCH ON THE SPOT' },
        { label: '3-SECOND HOLDS ON ONE LEG' },
      ],
    },
  },
  sortOrder: 233,
  description:
    'March on the spot for 2 minutes, lifting each knee above an on-screen water line halfway from kneecap to hip. When each of four waves comes, two on each leg, hold one knee up for 3 seconds before marching on.',

  basicInfo: {
    tagline: HOOK,
    outcome: 'Balance score + Muscle Age',
    heroImage: PLACEHOLDER,
    highlights: [
      'Standing, whole body and feet in frame',
      'About 3 metres from the phone',
      'A sturdy chair back or counter within reach',
    ],
    durationLabel: 'About 2 minutes',
    posture: 'standing',
  },

  detailedInstructions: {
    title: 'Monsoon Lane · Level 3 — High Tide',
    subtitle: 'March on the spot, each knee halfway to your hip, and hold one knee up for 3 seconds when each wave comes. Home without a splash.',
    quickSteps: QUICK_STEPS,
    safetyNotice:
      'The water and the waves exist only on the screen, and you march on the spot, so there is nothing to trip over. Keep the support in front of you throughout. The lane reaches home when the 2 minutes are up however fast you march, so rushing earns nothing. Slow down or rest a hand on the support at any time; it is counted, never punished. Level 3 opens only after a clean Level 2. Stop if you feel unsteady.',
  },

  instructions: QUICK_STEPS.map(text => ({ image: PLACEHOLDER, text })),

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand facing the camera with your whole body visible, feet hip-width apart.',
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
