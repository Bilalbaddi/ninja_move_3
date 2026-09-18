import type { GameConfig } from './types';

export const kandiBearersKedarnathConfig: GameConfig = {
  id: 'kandi-bearers-kedarnath',
  name: 'The Kandi Bearers of Kedarnath',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/kandi-bearers-kedarnath/kandi-bearers-kedarnath-hero.png',
      hook:
        'The trail to Kedarnath climbs through the clouds, and every bearer carries a basket. At each rest stop, shrug your shoulders up to the light and settle them down with control.',
      ctaLabel: 'Take the Trail',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/kandi-bearers-kedarnath/kandi-bearers-kedarnath-hero.png',
      sceneCaption: 'The mountain trail to Kedarnath, kandi bearers climbing past prayer flags.',
      doTiles: ['SHRUG TO THE LIGHT', 'ARMS STAY STILL'],
      movementSentence:
        'Stand tall and shrug both shoulders up to each glowing height bar, then settle them down with control — the camera reads the shrug, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/kandi-bearers-kedarnath/kandi-bearers-kedarnath-hero.png',
      storyLine: 'One climb — twenty-four clean shrugs, then the Final Ascent at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '24 SHRUGS' },
        { label: 'FINAL ASCENT AT 0:20' },
      ],
    },
  },
  sortOrder: 28,
  description:
    'A standing shoulder-shrug game set on the trail to Kedarnath — shrug up to full height and settle back down with control, arms still, shoulders only. 30 seconds, with an unconditional rapid-fire Final Ascent at the 20-second mark.',

  basicInfo: {
    tagline:
      'On the steep trail up to Kedarnath, kandi bearers carry pilgrims and supplies alike in baskets slung from the shoulders, and every rest stop starts the same way — a hard shrug up and a controlled settle down, resetting the load before the next stretch of climb. You are a young porter on your first season, learning to carry the weight without carrying it wrong.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/kandi-bearers-kedarnath/step-1.png',
    highlights: [
      'Standing, full body in frame, arms relaxed at your sides',
      'Full-height shrug, then a controlled settle — shoulders only, no arm swing',
      '24 shrugs, then an unconditional rapid-fire Final Ascent at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/kandi-bearers-kedarnath/step-1.png', caption: 'Stand tall, arms relaxed at your sides', stepTag: 'Step 1' },
    { image: '/games/kandi-bearers-kedarnath/step-2.png', caption: 'Shrug UP to meet the glowing height bar', stepTag: 'Step 2' },
    { image: '/games/kandi-bearers-kedarnath/step-3.png', caption: 'Settle back DOWN with control', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Kandi Bearers of Kedarnath — Shoulder Shrug',
    subtitle: 'Full-height shoulder shrugs with a controlled settle. Meet the glowing height bar, then lower with control before the window closes.',
    quickSteps: [
      'Stand with your full body visible, arms relaxed at your sides.',
      'When the glowing height bar lights up above your shoulders, shrug both shoulders straight up to meet it.',
      'Settle back down with control before the window closes to score the shrug.',
      'Keep your arms still throughout — a shrug is shoulders-only. Swinging your arms breaks the rep.',
      'Five clean shrugs in a row ties a prayer flag at a trailside shrine.',
      'At 0:20 the trail steepens for the Final Ascent — a rapid-fire run of up to 10 shrug resets, unconditional, no streak required.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a standing game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/kandi-bearers-kedarnath/step-1.png', caption: 'Stand tall, arms relaxed at your sides', stepTag: 'Step 1' },
      { image: '/games/kandi-bearers-kedarnath/step-2.png', caption: 'Shrug UP to meet the glowing height bar', stepTag: 'Step 2' },
      { image: '/games/kandi-bearers-kedarnath/step-3.png', caption: 'Settle back DOWN with control', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/kandi-bearers-kedarnath/step-1.png', text: 'Stand with your full body visible, arms relaxed at your sides.' },
    { image: '/games/kandi-bearers-kedarnath/step-2.png', text: 'Shrug both shoulders straight up to meet the glowing height bar.' },
    { image: '/games/kandi-bearers-kedarnath/step-3.png', text: 'Lower back down with control — arms staying still throughout.' },
    { image: '/games/kandi-bearers-kedarnath/step-3.png', text: 'Five clean shrugs in a row ties a prayer flag at a trailside shrine.' },
    { image: '/games/kandi-bearers-kedarnath/step-2.png', text: 'At 0:20 the trail steepens for the Final Ascent — shrug and reset as fast as you can.' },
  ],

  calibration: {
    requiredLandmarks: ['LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_HIP', 'RIGHT_HIP'],
    confidenceThreshold: 0.4,
    instruction: 'Stand tall, full body in frame, arms relaxed at your sides.',
    requireDistanceBand: true,
    requireStandingStraight: true,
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
