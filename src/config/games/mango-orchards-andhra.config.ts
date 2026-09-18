import type { GameConfig } from './types';

export const mangoOrchardsAndhraConfig: GameConfig = {
  id: 'mango-orchards-andhra',
  name: 'The Mango Orchards of Andhra',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/mango-orchards-andhra/mango-orchards-andhra-hero.png',
      hook:
        'The orchard is heavy with ripe fruit. Reach both arms all the way forward to pluck each glowing mango, then bring them home — before the monsoon wind arrives.',
      ctaLabel: 'Enter the Orchard',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/mango-orchards-andhra/mango-orchards-andhra-hero.png',
      sceneCaption: 'A mango orchard in Andhra at harvest, baskets filling under the trees.',
      doTiles: ['REACH ALL THE WAY', 'BRING THEM BACK'],
      movementSentence:
        'Face the camera and reach both arms fully forward to each glowing mango, then bring them back to your body — the camera reads the reach, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/mango-orchards-andhra/mango-orchards-andhra-hero.png',
      storyLine: 'One harvest morning — fifteen full-reach picks, then the Monsoon Rush at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '15 PICKS' },
        { label: 'MONSOON RUSH AT 0:20' },
      ],
    },
  },
  sortOrder: 25,
  description:
    'Reach both arms fully forward from the shoulder blades to pluck the glowing mango, then bring them back to your body. 30 seconds, with an unconditional Monsoon Rush of rapid catches in the final 8 seconds.',

  basicInfo: {
    tagline:
      'Coastal Andhra Pradesh grows some of India\'s finest mangoes, and the harvest is a race against the season — pickers reaching overhead with long bamboo poles, arms driving fully forward from the shoulder blades to reach the fruit the ladder can\'t. You have joined a harvest crew for your first season, and your reach has to get both longer and more controlled before the ripest fruit starts dropping on its own.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/mango-orchards-andhra/step-1.png',
    highlights: [
      'Standing or seated, arms relaxed, facing the camera',
      'Reach both arms fully forward, then return to your body',
      'The Monsoon Rush — wind shakes the fruit loose for a rapid-catch sprint at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/mango-orchards-andhra/step-1.png', caption: 'Face the camera, arms relaxed at your sides', stepTag: 'Step 1' },
    { image: '/games/mango-orchards-andhra/step-2.png', caption: 'Reach FULLY FORWARD, both arms straight, then return', stepTag: 'Step 2' },
    { image: '/games/mango-orchards-andhra/step-3.png', caption: 'The Monsoon Rush — catch the falling fruit at full reach', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Mango Orchards of Andhra — Full-Reach Pick',
    subtitle: 'Reach both arms fully forward from the shoulder blades to the glowing mango, then bring them back to your body.',
    quickSteps: [
      'Stand or sit facing the camera, shoulders and arms visible, arms relaxed at your sides.',
      'When a mango lights up on the branch straight ahead, reach both arms fully forward and straight to touch it, then return to your body.',
      'A pick only scores at full reach — a half-stretch does not count.',
      'A new mango then appears, slightly further out — keep reaching, full extension every time.',
      'Every 5 clean, full-reach picks in a row baskets a ripe mango, up to 3.',
      'At 0:20, the wind picks up — the Monsoon Rush. Mangoes shake loose fast; catch them at full reach before they fall, for up to 6 rapid catches.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This game may be played standing or seated — keep the shoulders and arms clearly in frame.',
    imageSteps: [
      { image: '/games/mango-orchards-andhra/step-1.png', caption: 'Face the camera, arms relaxed at your sides', stepTag: 'Step 1' },
      { image: '/games/mango-orchards-andhra/step-2.png', caption: 'Reach FULLY FORWARD, both arms straight, then return', stepTag: 'Step 2' },
      { image: '/games/mango-orchards-andhra/step-3.png', caption: 'The Monsoon Rush — catch the falling fruit at full reach', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/mango-orchards-andhra/step-1.png', text: 'Stand or sit facing the camera, shoulders and arms visible, arms relaxed at your sides.' },
    { image: '/games/mango-orchards-andhra/step-2.png', text: 'Reach both arms fully forward and straight to touch the glowing mango, then return to your body.' },
    { image: '/games/mango-orchards-andhra/step-2.png', text: 'A half-stretch — arms that never reach full extension — does not count and breaks the streak.' },
    { image: '/games/mango-orchards-andhra/step-2.png', text: 'Every 5 clean, full-reach picks in a row baskets a ripe mango, up to 3.' },
    { image: '/games/mango-orchards-andhra/step-3.png', text: 'At 0:20 the wind picks up — catch the falling fruit at full reach for the Monsoon Rush.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand or sit facing the camera — shoulders, elbows and wrists visible, arms relaxed.',
    requireDistanceBand: false,
    requireStandingStraight: false,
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
