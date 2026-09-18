import type { GameConfig } from './types';

export const flamingoWatchRannConfig: GameConfig = {
  id: 'flamingo-watch-rann',
  name: 'The Flamingo Watch of the Rann',
  category: 'balance',
  difficulty: 2,
  durationSeconds: 20,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/flamingo-watch-rann/flamingo-watch-rann-hero.png',
      hook:
        'Pink wings fill the white salt flats. Stand on one leg, hinge low to read the water, rise without a sound — and never put the second foot down.',
      ctaLabel: 'Start the Watch',
    },
    briefing: {
      runLabel: 'ONE RUN · 20 SECONDS',
      sceneImage: '/games/flamingo-watch-rann/flamingo-watch-rann-hero.png',
      sceneCaption: 'The salt flats of the Rann at first light, flamingos wading in the shallows.',
      doTiles: ['REACH THE SALT-MARK', 'KEEP THE FOOT UP'],
      movementSentence:
        'Balance on one leg, hinge from the hip to reach each glowing mark with your opposite hand, then rise — the camera reads the reach, you never touch the phone.',
      outcomeLine: 'You get a Balance score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/flamingo-watch-rann/flamingo-watch-rann-hero.png',
      storyLine: 'Two quiet watches — four salt-marks on the right leg, then four on the left.',
      tags: [
        { label: '20 SECONDS' },
        { label: '4 MARKS EACH LEG' },
        { label: 'RIGHT, THEN LEFT' },
      ],
    },
  },
  sortOrder: 20,
  description:
    'Single-leg standing balance with a controlled hip-hinge reach — right leg then left, four salt-marks each, ten seconds a side.',

  basicInfo: {
    tagline:
      'Every winter the white salt desert of the Rann fills with pink — tens of thousands of flamingos wading in from the coast to feed. A wildlife tracker can only get close enough to record them by moving the way they do: balanced on one leg, hinging low over the water to look, then rising again, silent and unhurried. You are that tracker, learning to read the water without ever putting your second foot down, through a calm first watch and on to a real, wind-tested one.',
    outcome: 'Balance score + Muscle Age',
    heroImage: '/games/flamingo-watch-rann/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Balance on one leg while reaching with the opposite hand',
      'Right leg watch, then left — 10 seconds each',
    ],
    durationLabel: '20 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/flamingo-watch-rann/step-1.png', caption: 'Balance on ONE leg', stepTag: 'Step 1' },
    { image: '/games/flamingo-watch-rann/step-2.png', caption: 'Hinge forward, reach the salt-mark', stepTag: 'Step 2' },
    { image: '/games/flamingo-watch-rann/step-3.png', caption: 'Hold, then rise back up clean', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Flamingo Watch of the Rann — Single-Leg Hamstring Reach',
    subtitle: 'Balance on one leg and hinge at the hip to reach each salt-mark, right leg then left.',
    quickSteps: [
      'Stand so your full body is visible from head to feet.',
      'Lift one foot clear of the floor and balance on the other leg.',
      'As each glowing salt-mark appears, reach it with your opposite hand via a controlled hip-hinge — bend from the hip, not the low back.',
      'Hold the reach for a full second, then rise back up cleanly before the next mark appears.',
      'Keep your standing foot planted and your lifted foot off the floor throughout — marks wait for you, so take your time.',
      'After the right-leg watch, recalibrate and repeat balancing on your left leg.',
    ],
    safetyNotice:
      'Avoid if you have active pain. Consult a physician first. This is a single-leg game — skip it if you have an ankle, knee or wrist injury; either side may be tested on its own. Keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/flamingo-watch-rann/step-1.png', caption: 'Balance on ONE leg', stepTag: 'Step 1' },
      { image: '/games/flamingo-watch-rann/step-2.png', caption: 'Hinge forward, reach the salt-mark', stepTag: 'Step 2' },
      { image: '/games/flamingo-watch-rann/step-3.png', caption: 'Hold, then rise back up clean', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/flamingo-watch-rann/step-1.png', text: 'Stand so your full body is visible from head to feet.' },
    { image: '/games/flamingo-watch-rann/step-1.png', text: 'Lift one foot clear of the floor and balance on the other leg.' },
    { image: '/games/flamingo-watch-rann/step-2.png', text: 'Reach each glowing salt-mark with your opposite hand via a controlled hip-hinge.' },
    { image: '/games/flamingo-watch-rann/step-3.png', text: 'Hold for a full second, then rise back up cleanly.' },
    { image: '/games/flamingo-watch-rann/step-3.png', text: 'Right leg watch first, then recalibrate and repeat on the left leg.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_KNEE', 'RIGHT_KNEE',
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_HEEL', 'RIGHT_HEEL',
      'LEFT_WRIST', 'RIGHT_WRIST',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand so your full body is visible from head to feet. Either leg can be tested alone if the other side isn\'t safe for you.',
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
