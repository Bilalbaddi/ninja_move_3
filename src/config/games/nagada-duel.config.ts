import type { GameConfig } from './types';

export const nagadaDuelConfig: GameConfig = {
  id: 'nagada-duel',
  name: 'The Nagada Duel',
  category: 'reflex',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 19,
  description:
    'Answer the champion drummer\'s beat — forearms down on the low DHA, hands up on the high TA, and hold still on a decoy. 30 seconds, with a 7-second rapid-fire storm round.',

  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/nagada-duel/nagada-duel-hero.webp',
      heroFit: 'top-blend',
      hook:
        'Two nagadas face each other across the sand. The champion calls the beat — you answer with your body, or the fire between you dims.',
      ctaLabel: 'Enter the Duel',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/nagada-duel/nagada-duel-scene.webp',
      sceneCaption: 'A desert fort at night, lit by lamps, two drums waiting for the first strike.',
      doTiles: ['FOREARMS DOWN', 'HANDS UP'],
      movementSentence:
        'Drop to your forearms on the low beat, push up to your hands on the high beat, hold still on a decoy — the camera reads your plank, you never touch the phone.',
      outcomeLine: 'You get a Reflex score and a Muscle Age for this duel.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/nagada-duel/nagada-duel-card.webp',
      storyLine: 'One run against the champion drummer, with a rapid-fire storm partway through.',
      tags: [{ label: '30 SECONDS' }, { label: 'STORM ROUND' }],
    },
  },

  basicInfo: {
    tagline:
      'Every winter the desert forts of the Thar hold a night of drumming under the stars, and every generation the reigning champion is challenged by an apprentice who thinks their reflexes are finally fast enough. You are that apprentice. The duel is fought not on the dhol itself but on the sand in front of it: when the champion\'s beat calls for the low strike, you drop to your forearms; when it calls for the high strike, you push back up to your hands. Answer too slowly, or answer to the wrong beat, and the fire between you dims a little more. Answer clean and fast, and it throws a spark.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/nagada-duel/step-1.png',
    highlights: [
      'Plank position, full body in frame',
      'Forearms down on the low beat, hands up on the high beat',
      'Hold still on a decoy — a 7-second Spark Storm arrives mid-round',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/nagada-duel/step-1.png', caption: 'Start on straight arms — HANDS', stepTag: 'Step 1' },
    { image: '/games/nagada-duel/step-2.png', caption: 'Low beat — drop to FOREARMS', stepTag: 'Step 2' },
    { image: '/games/nagada-duel/step-3.png', caption: 'High beat — push up to HANDS', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Nagada Duel — Plank-Up Reaction',
    subtitle: 'Answer the drum: forearms down on the low beat, hands up on the high beat, hold still on a decoy.',
    quickSteps: [
      'Get into a plank with your full body visible — feet flat or knees supported, back neutral.',
      'Start on straight arms, wrists under your shoulders — the HANDS position.',
      'When the low DHA cue sounds, drop to your forearms, elbows under your shoulders.',
      'When the high TA cue sounds, push back up to your hands, arms straight.',
      'When a decoy flashes, do nothing — moving on a decoy breaks your streak.',
      'Five clean answers in a row throws a spark — collect embers for the Ranga Tilak.',
      'Stay ready for the Chingari Toofan — a 7-second storm of rapid-fire beats partway through.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a floor-based activity — feet flat or knees supported, back neutral.',
    imageSteps: [
      { image: '/games/nagada-duel/step-1.png', caption: 'Start on straight arms — HANDS', stepTag: 'Step 1' },
      { image: '/games/nagada-duel/step-2.png', caption: 'Low beat — drop to FOREARMS', stepTag: 'Step 2' },
      { image: '/games/nagada-duel/step-3.png', caption: 'High beat — push up to HANDS', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/nagada-duel/step-1.png', text: 'Get into a plank with your full body visible — feet flat or knees supported, back neutral.' },
    { image: '/games/nagada-duel/step-1.png', text: 'Start on straight arms, wrists under your shoulders.' },
    { image: '/games/nagada-duel/step-2.png', text: 'Low DHA cue — drop to your forearms, elbows under your shoulders.' },
    { image: '/games/nagada-duel/step-3.png', text: 'High TA cue — push back up to your hands, arms straight.' },
    { image: '/games/nagada-duel/step-3.png', text: 'Decoy cue — hold still. Five clean answers in a row throws a spark.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Get into a plank position — full body in frame, arms straight.',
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
