import type { GameConfig } from './types';

export const rasLilaManipurConfig: GameConfig = {
  id: 'ras-lila-manipur',
  name: 'The Ras Lila of Manipur',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/ras-lila-manipur/ras-lila-manipur-hero.png',
      hook:
        'Oil lamps glow over the rehearsal floor. Glide your chin straight back and straight forward — no tilt, no turn — while the dancers sway around you.',
      ctaLabel: 'Join the Rehearsal',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/ras-lila-manipur/ras-lila-manipur-hero.png',
      sceneCaption: 'A lamplit temple courtyard in Manipur, dancers rehearsing for the Krishna festival.',
      doTiles: ['GLIDE TO THE LAMP', 'HEAD STAYS LEVEL'],
      movementSentence:
        'Face the camera and glide your chin straight back or straight forward toward each glowing lamp, keeping your head level — the camera reads the glide, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/ras-lila-manipur/ras-lila-manipur-hero.png',
      storyLine: 'One rehearsal — twenty clean glides, then the Ras Lila Finale at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '20 GLIDES' },
        { label: 'RAS LILA FINALE AT 0:20' },
      ],
    },
  },
  sortOrder: 21,
  description:
    'A controlled glide of the chin straight back and straight forward, the head never tilting, never turning, while background dancers sway at the edges of the frame. 30 seconds, with an unconditional Ras Lila Finale of rapid, precisely centred glides in the final 8 seconds.',

  basicInfo: {
    tagline:
      'Ras Lila, Manipur\'s classical Vaishnavite dance form, is built from movements so gentle they barely look like effort at all — and the hardest of them is often the smallest: a controlled glide of the chin straight back and straight forward, the head never tilting, never turning, while the rest of the dance happens around it. You are a young dancer rehearsing under hanging oil lamps ahead of the Krishna festival, and your teacher is watching only your neck line, from the first quiet lesson to the festival night itself.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/ras-lila-manipur/step-1.png',
    highlights: [
      'Seated or standing, head and shoulders in frame, facing the camera',
      'Glide your chin to the glowing lamp — no tilt, no turn',
      'The Ras Lila Finale — rapid, precisely centred glides at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/ras-lila-manipur/step-1.png', caption: 'Seated or standing, face the camera — head and shoulders in frame', stepTag: 'Step 1' },
    { image: '/games/ras-lila-manipur/step-2.png', caption: 'Glide your chin to the glowing lamp — head STILL, no tilt or turn', stepTag: 'Step 2' },
    { image: '/games/ras-lila-manipur/step-3.png', caption: 'The Ras Lila Finale — rapid, precisely centred glides', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Ras Lila of Manipur — Chin Glide',
    subtitle: 'Glide your chin straight back and straight forward, on the centre line, head never tilting or turning.',
    quickSteps: [
      'Sit or stand facing the camera, with your head and shoulders in frame.',
      'A lamp lights up either close to your face or further away — glide your chin toward it, straight back or straight forward.',
      'A rep only scores if your head stays on the centre line — no tilt, no turn — while you reach the lamp.',
      'Background dancers sway gently at the edges of the frame — a distraction only, it never affects scoring.',
      'Every 5 clean glides in a row lights a firefly-lamp point, up to 4.',
      'At 0:20, the ensemble music swells — the Ras Lila Finale. The lamp alternates rapidly, tilt/turn tolerance at its tightest, for up to 10 quick glides.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This game may be played seated or standing — keep the head and shoulders clearly in frame.',
    imageSteps: [
      { image: '/games/ras-lila-manipur/step-1.png', caption: 'Seated or standing, face the camera — head and shoulders in frame', stepTag: 'Step 1' },
      { image: '/games/ras-lila-manipur/step-2.png', caption: 'Glide your chin to the glowing lamp — head STILL, no tilt or turn', stepTag: 'Step 2' },
      { image: '/games/ras-lila-manipur/step-3.png', caption: 'The Ras Lila Finale — rapid, precisely centred glides', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/ras-lila-manipur/step-1.png', text: 'Sit or stand facing the camera, full head and shoulders visible.' },
    { image: '/games/ras-lila-manipur/step-2.png', text: 'Glide your chin toward the glowing lamp — straight back, or straight forward.' },
    { image: '/games/ras-lila-manipur/step-2.png', text: 'Tilting or turning the head breaks the rep, even if you reach the lamp.' },
    { image: '/games/ras-lila-manipur/step-2.png', text: 'Every 5 clean glides in a row lights a firefly-lamp point, up to 4.' },
    { image: '/games/ras-lila-manipur/step-3.png', text: 'At 0:20 the ensemble swells — hold the centred line for the Finale\'s rapid glides.' },
  ],

  calibration: {
    requiredLandmarks: [
      'NOSE', 'LEFT_EAR', 'RIGHT_EAR',
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Seated or standing, face the camera — head and shoulders in frame, then hold still.',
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
