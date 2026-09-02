import type { GameConfig } from './types';

export const slateRoofersNaggarConfig: GameConfig = {
  id: 'slate-roofers-naggar',
  name: 'The Slate Roofers of Naggar',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 31,
  description:
    'Straight-arm scapular presses in a Kullu valley roofing frame — elbows locked, a small controlled press through the shoulder blades. 30 seconds, with an unconditional rapid-fire storm window at the 20-second mark.',

  basicInfo: {
    tagline:
      'The old wooden houses of Naggar, in the Kullu valley, are still roofed the traditional way — heavy grey slate tiles laid one at a time by a mason lying prone across the frame, pushing each tile into place with a small, controlled press through the shoulder blades. You are apprenticed to one of the valley\'s last slate roofers, learning the press before you\'re trusted with a tile that actually has to hold through a Himalayan winter.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/slate-roofers-naggar/step-1.png',
    highlights: [
      'Straight-arm plank, full body in frame',
      'Elbows locked — the press comes from your shoulder blades, not your elbows',
      '15 presses, then an unconditional rapid-fire storm window at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/slate-roofers-naggar/step-1.png', caption: 'Straight-arm plank — elbows LOCKED', stepTag: 'Step 1' },
    { image: '/games/slate-roofers-naggar/step-2.png', caption: 'Press the glowing band — SMALL and controlled', stepTag: 'Step 2' },
    { image: '/games/slate-roofers-naggar/step-3.png', caption: 'Press back up — elbows still locked', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Slate Roofers of Naggar — Scapular Push',
    subtitle: 'Small, controlled presses through the shoulder blades. Elbows stay locked straight the whole time.',
    quickSteps: [
      'Get into a plank with your full body visible — elbows locked straight, hands roughly under your shoulders.',
      'Keep your hips level with your shoulders — no sagging, no piking.',
      'When the glowing band lights up at chest height, let your chest sink slightly toward it — through your shoulder blades, not your elbows.',
      'Press back up cleanly before the window closes to score the press.',
      'Keep your elbows locked the whole time — bending them turns this into a push-up, and the press won\'t score.',
      'Five clean presses in a row settles a slate chip into place.',
      'At 0:20, the wind picks up over the valley — six rapid presses before the storm, still controlled, still elbows locked.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a floor-based plank game — clear a two-metre space, a mat is recommended.',
    imageSteps: [
      { image: '/games/slate-roofers-naggar/step-1.png', caption: 'Straight-arm plank — elbows LOCKED', stepTag: 'Step 1' },
      { image: '/games/slate-roofers-naggar/step-2.png', caption: 'Press the glowing band — SMALL and controlled', stepTag: 'Step 2' },
      { image: '/games/slate-roofers-naggar/step-3.png', caption: 'Press back up — elbows still locked', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/slate-roofers-naggar/step-1.png', text: 'Get into a plank with your full body visible — elbows locked straight, hands under your shoulders.' },
    { image: '/games/slate-roofers-naggar/step-1.png', text: 'Keep your hips level with your shoulders — a straight body line, no sagging or piking.' },
    { image: '/games/slate-roofers-naggar/step-2.png', text: 'Let your chest sink slightly toward the glowing band, through your shoulder blades — elbows stay straight.' },
    { image: '/games/slate-roofers-naggar/step-3.png', text: 'Press back up cleanly before the window closes.' },
    { image: '/games/slate-roofers-naggar/step-3.png', text: 'Bending your elbows turns this into a push-up and won\'t score. Five clean presses settles a slate chip.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Get into a straight-arm plank — full body in frame, elbows locked straight.',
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
