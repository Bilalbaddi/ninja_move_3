import type { GameConfig } from './types';

export const netMendersGoaConfig: GameConfig = {
  id: 'net-menders-goa',
  name: 'The Net Menders of Goa',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 33,
  description:
    'A side-lying, forearm-propped hip lift game set on a Goan fishing beach — lift the top hip up to the glowing band, hold briefly, then lower with control. 30 seconds, with an unconditional rapid-fire Evening Tide at the 20-second mark.',

  basicInfo: {
    tagline:
      'After the morning catch comes in on a Goan beach, the crew sits on the sand mending nets, and between repairs they stretch out on one side, lifting the hip to ease a lower back that has spent hours bent over rope and mesh. You are the newest hand on the crew, learning the stretch that keeps the older fishermen working season after season.',
    outcome: 'Balance score + Muscle Age',
    heroImage: '/games/net-menders-goa/step-1.png',
    highlights: [
      'Lying on your side, propped on your forearm, front of your body facing the camera at floor level',
      'Hip lift up to the glowing band, then a controlled lower — no dropping',
      '12 lifts, then an unconditional rapid-fire Evening Tide at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/net-menders-goa/step-1.png', caption: 'Lie on your side, propped on your forearm', stepTag: 'Step 1' },
    { image: '/games/net-menders-goa/step-2.png', caption: 'Lift your top hip UP to the glowing band', stepTag: 'Step 2' },
    { image: '/games/net-menders-goa/step-3.png', caption: 'Lower back DOWN with control', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Net Menders of Goa — Side-Lying Hip Lift',
    subtitle: 'Side-lying, forearm-propped hip lifts with a controlled lower. Meet the glowing band above your top hip, then lower with control before the window closes.',
    quickSteps: [
      'Lie down on your side on a mat or soft flooring, propped on your forearm, with the front of your body facing the camera at floor level.',
      'When the glowing band lights up above your top hip, lift your hip up to meet it.',
      'Hold briefly, then lower back down with control before the window closes to score the lift.',
      'A shallow lift or a quick, uncontrolled drop does not score — lower slowly, the same way you lifted.',
      'Five clean lifts in a row on the same side collects a piece of sea glass.',
      'At 0:20 the tide starts coming in — a rapid-fire run of up to 6 lifts, unconditional, no streak required, but still lowered with control.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a floor-based game — a mat or soft flooring is recommended; position your camera to see the front of your body while lying on your side, roughly at floor level.',
    imageSteps: [
      { image: '/games/net-menders-goa/step-1.png', caption: 'Lie on your side, propped on your forearm', stepTag: 'Step 1' },
      { image: '/games/net-menders-goa/step-2.png', caption: 'Lift your top hip UP to the glowing band', stepTag: 'Step 2' },
      { image: '/games/net-menders-goa/step-3.png', caption: 'Lower back DOWN with control', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/net-menders-goa/step-1.png', text: 'Choose which side you are lying on, then lie down propped on your forearm with your full body visible.' },
    { image: '/games/net-menders-goa/step-2.png', text: 'Lift your top hip up to meet the glowing band above it.' },
    { image: '/games/net-menders-goa/step-3.png', text: 'Lower back down with control — a shallow lift or a quick drop does not score.' },
    { image: '/games/net-menders-goa/step-3.png', text: 'Five clean lifts in a row collects a piece of sea glass.' },
    { image: '/games/net-menders-goa/step-2.png', text: 'At 0:20 the tide comes in — lift and lower fast, but still controlled.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Lie on your side on the floor, propped on your forearm, front of your body facing the camera at floor level, full body in frame.',
    requireDistanceBand: true,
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
