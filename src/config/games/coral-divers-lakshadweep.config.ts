import type { GameConfig } from './types';

export const coralDiversLakshadweepConfig: GameConfig = {
  id: 'coral-divers-lakshadweep',
  name: 'The Coral Divers of Lakshadweep',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 29,
  description:
    'A side-lying inner-thigh lift game set on a Lakshadweep reef boat — lift the straight top leg up to the glowing mark, hold briefly, then lower with control. 30 seconds, with an unconditional rapid-fire Reef Call at the 20-second mark.',

  basicInfo: {
    tagline:
      'Between dives on a Lakshadweep reef boat, the crew stretches out on the deck on their sides, lifting the lower leg slowly to keep the inner thigh loose for a strong, controlled fin-kick underwater. You are the newest diver aboard, learning that the stretch between dives matters as much as the dive itself.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/coral-divers-lakshadweep/step-1.png',
    highlights: [
      'Lying on your side, front of your body facing the camera at floor level',
      'Straight-leg lift up to the glowing mark, then a controlled lower — no dropping',
      '12 lifts, then an unconditional rapid-fire Reef Call at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/coral-divers-lakshadweep/step-1.png', caption: 'Lie on your side, facing the camera', stepTag: 'Step 1' },
    { image: '/games/coral-divers-lakshadweep/step-2.png', caption: 'Lift your top leg UP to the glowing mark', stepTag: 'Step 2' },
    { image: '/games/coral-divers-lakshadweep/step-3.png', caption: 'Lower back DOWN with control', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Coral Divers of Lakshadweep — Inner Thigh Lift',
    subtitle: 'Side-lying straight-leg lifts with a controlled lower. Meet the glowing mark above your top ankle, then lower with control before the window closes.',
    quickSteps: [
      'Lie down on your side on a mat or soft flooring, with the front of your body facing the camera at floor level.',
      'When the glowing mark lights up above your top ankle, lift your straight top leg up to meet it.',
      'Hold briefly, then lower back down with control before the window closes to score the lift.',
      'A quick, uncontrolled drop does not score — lower slowly, the same way you lifted.',
      'Five clean lifts in a row on the same side collects a coral fragment.',
      'At 0:20 the boat signals the Reef Call — a rapid-fire run of up to 6 lifts, unconditional, no streak required, but still lowered with control.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a floor-based game — a mat or soft flooring is recommended; position your camera to see the front of your body while lying on your side, roughly at floor level.',
    imageSteps: [
      { image: '/games/coral-divers-lakshadweep/step-1.png', caption: 'Lie on your side, facing the camera', stepTag: 'Step 1' },
      { image: '/games/coral-divers-lakshadweep/step-2.png', caption: 'Lift your top leg UP to the glowing mark', stepTag: 'Step 2' },
      { image: '/games/coral-divers-lakshadweep/step-3.png', caption: 'Lower back DOWN with control', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/coral-divers-lakshadweep/step-1.png', text: 'Choose which side you are lying on, then lie down with your full leg length visible.' },
    { image: '/games/coral-divers-lakshadweep/step-2.png', text: 'Lift your straight top leg up to meet the glowing mark above your top ankle.' },
    { image: '/games/coral-divers-lakshadweep/step-3.png', text: 'Lower back down with control — a quick drop does not score.' },
    { image: '/games/coral-divers-lakshadweep/step-3.png', text: 'Five clean lifts in a row collects a coral fragment stuck to your fin.' },
    { image: '/games/coral-divers-lakshadweep/step-2.png', text: 'At 0:20 the boat signals the Reef Call — lift and lower fast, but still controlled.' },
  ],

  calibration: {
    requiredLandmarks: ['LEFT_HIP', 'RIGHT_HIP', 'LEFT_KNEE', 'RIGHT_KNEE', 'LEFT_ANKLE', 'RIGHT_ANKLE'],
    confidenceThreshold: 0.4,
    instruction: 'Lie on your side on the floor, front of your body facing the camera at floor level, hips knees and ankles in frame.',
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
