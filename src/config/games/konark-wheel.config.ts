import type { GameConfig } from './types';

export const konarkWheelConfig: GameConfig = {
  id: 'konark-wheel',
  name: 'The Konark Wheel',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/konark-wheel/konark-wheel-hero.png',
      hook:
        'Dawn at the Sun Temple, the stone wheels warming in the light. Hold the chauka, switch your knees side to side, and keep your shoulders as still as the stone.',
      ctaLabel: 'Take the Stance',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/konark-wheel/konark-wheel-hero.png',
      sceneCaption: 'The carved stone wheels of the Konark Sun Temple at sunrise.',
      doTiles: ['KNEES TO THE MARK', 'SHOULDERS STILL'],
      movementSentence:
        'Sink into a grounded chauka stance and turn both knees toward each glowing mark, side to side — the camera reads the switch, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/konark-wheel/konark-wheel-hero.png',
      storyLine: 'One dawn practice — twenty clean switches, then the Utsav double-switch rush at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 SWITCHES' },
        { label: 'UTSAV AT 0:20' },
      ],
    },
  },
  sortOrder: 20,
  description:
    'Grounded chauka stance, knees switching side to side beneath a still upper body — the foundation every classical Odissi pose is built from. 30 seconds, with an unconditional Utsav rush of double-switches in the final 8 seconds.',

  basicInfo: {
    tagline:
      'The Sun Temple at Konark is built as a giant stone chariot, its twelve carved wheels ringing the base like a dial. An Odissi dance apprentice trains beside those wheels at dawn, holding the chauka — the square, grounded stance — while the knees rotate from side to side beneath a still upper body, the foundation every classical Odissi pose is built from. You are that apprentice, training from the first careful square stance through to Surya Vandana, the sun salutation danced at the festival itself.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/konark-wheel/step-1.png',
    highlights: [
      'Grounded chauka stance, full body in frame',
      'Rotate the knees toward the glowing mark, shoulders still',
      'The Utsav — temple bells and a rapid double-switch rush at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/konark-wheel/step-1.png', caption: 'Sink into a GROUNDED chauka stance, knees bent', stepTag: 'Step 1' },
    { image: '/games/konark-wheel/step-2.png', caption: 'Rotate both knees to the glowing mark — shoulders STILL', stepTag: 'Step 2' },
    { image: '/games/konark-wheel/step-3.png', caption: 'The Utsav — both sides, rapid double-switches', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Konark Wheel — Hip Switch',
    subtitle: 'Rotate both knees toward the glowing floor mark while your shoulders stay level and still.',
    quickSteps: [
      'Sink into a grounded, knees-bent chauka stance, full body visible, facing the camera.',
      'When a mark lights up at knee height on one side, rotate both knees toward it — keep your shoulders level and still.',
      'A rep only scores if your shoulders stay level while your knees switch — wobbling the upper body breaks it.',
      'The mark then lights up on the other side — keep switching, side to side.',
      'Every 5 clean switches in a row rings a ghungroo bell, up to 4.',
      'At 0:20, the temple bells sound — the Utsav. Marks appear on both sides at once; cross fully from one side to the other within about a second, for up to 8 double-switches.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a standing game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/konark-wheel/step-1.png', caption: 'Sink into a GROUNDED chauka stance, knees bent', stepTag: 'Step 1' },
      { image: '/games/konark-wheel/step-2.png', caption: 'Rotate both knees to the glowing mark — shoulders STILL', stepTag: 'Step 2' },
      { image: '/games/konark-wheel/step-3.png', caption: 'The Utsav — both sides, rapid double-switches', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/konark-wheel/step-1.png', text: 'Sink into a grounded chauka stance, full body visible, knees bent, facing the camera.' },
    { image: '/games/konark-wheel/step-2.png', text: 'Rotate both knees toward the glowing floor mark — keep your shoulders level and still.' },
    { image: '/games/konark-wheel/step-2.png', text: 'Wobbling the upper body breaks the rep, even if your knees find the mark.' },
    { image: '/games/konark-wheel/step-2.png', text: 'Every 5 clean switches in a row rings a ghungroo bell, up to 4.' },
    { image: '/games/konark-wheel/step-3.png', text: 'At 0:20 the temple bells sound — cross fully from side to side for the Utsav\'s rapid double-switches.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Sink into a grounded chauka stance — full body in frame, knees bent, feet apart.',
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
