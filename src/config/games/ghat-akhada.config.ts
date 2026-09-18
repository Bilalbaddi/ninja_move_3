import type { GameConfig } from './types';

export const ghatAkhadaConfig: GameConfig = {
  id: 'ghat-akhada',
  name: 'The Ghat Akhada',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/ghat-akhada/ghat-akhada-hero.png',
      hook:
        'The guru is counting and the red mud is packed smooth. Lower to every print, full depth, and push back up clean — the whole pit is watching.',
      ctaLabel: 'Enter the Akhada',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/ghat-akhada/ghat-akhada-hero.png',
      sceneCaption: 'A ghat-side wrestling pit at dawn, the guru counting over the packed red mud.',
      doTiles: ['PRESS TO THE PRINT', 'SKIP THE DECOY'],
      movementSentence:
        'Hold a diamond-hand plank, then lower your chest to each glowing handprint and push back up — the camera reads the rep, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/ghat-akhada/ghat-akhada-hero.png',
      storyLine: 'One run in the akhada — twenty full-depth reps, and a Guru\'s Challenge if your streak holds to 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 REPS' },
        { label: 'GURU\'S CHALLENGE AT 0:20' },
      ],
    },
  },
  sortOrder: 20,
  description:
    'Diamond-hand press-ups in the akhada mud — hands under your chest, full depth, every rep. 30 seconds, with a rapid-fire Guru\'s Challenge if your streak is still alive at the 20-second mark.',

  basicInfo: {
    tagline:
      'Before a wrestler ever grapples an opponent, they spend months doing nothing but dand — the traditional Indian press-up, hands turned inward into a diamond, done by the hundred in the packed red mud of the akhada while the guru counts. You are a new arrival at one of the old ghat-side wrestling pits, and the guru will not let you near another wrestler until your dand is honest: full depth, controlled, on your own count, right up to the morning of the kushti mela.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/ghat-akhada/step-1.png',
    highlights: [
      'Diamond-hand plank, full body in frame',
      'Full depth on every rep — no shallow presses',
      '20 reps, with a possible rapid-fire Guru\'s Challenge at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/ghat-akhada/step-1.png', caption: 'Hands together — a DIAMOND under your chest', stepTag: 'Step 1' },
    { image: '/games/ghat-akhada/step-2.png', caption: 'Press to FULL DEPTH on the handprint', stepTag: 'Step 2' },
    { image: '/games/ghat-akhada/step-3.png', caption: 'Push back up — clean and controlled', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Ghat Akhada — Diamond Push',
    subtitle: 'Full-depth diamond press-ups. Press the glowing handprint, then push back up before the window closes.',
    quickSteps: [
      'Get into a plank with your full body visible — hands together, thumbs and index fingers forming a diamond under your chest.',
      'Keep your hips level with your shoulders — no sagging, no piking.',
      'When the amber handprint lights up, lower your chest to touch it at full depth.',
      'Push back up cleanly before the window closes to score the rep.',
      'A dimmer decoy print sometimes appears, shallower than the real one — ignore it. Pressing it breaks your streak.',
      'Five clean reps in a row presses a mitti token into the mud.',
      'Stay ready for the guru\'s rapid-fire Diamond Challenge — it only appears if your streak is still alive at 0:20.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a plank-based floor game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/ghat-akhada/step-1.png', caption: 'Hands together — a DIAMOND under your chest', stepTag: 'Step 1' },
      { image: '/games/ghat-akhada/step-2.png', caption: 'Press to FULL DEPTH on the handprint', stepTag: 'Step 2' },
      { image: '/games/ghat-akhada/step-3.png', caption: 'Push back up — clean and controlled', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/ghat-akhada/step-1.png', text: 'Get into a plank with your full body visible — hands together in a diamond under your chest.' },
    { image: '/games/ghat-akhada/step-1.png', text: 'Keep your hips level with your shoulders — a straight body line, no sagging or piking.' },
    { image: '/games/ghat-akhada/step-2.png', text: 'Lower your chest to touch the glowing handprint at full depth.' },
    { image: '/games/ghat-akhada/step-3.png', text: 'Push back up cleanly before the window closes.' },
    { image: '/games/ghat-akhada/step-3.png', text: 'Ignore the dimmer decoy print — it\'s shallow and worth nothing. Five clean reps presses a mitti token.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Get into a diamond-hand plank — full body in frame, hands under your chest.',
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
