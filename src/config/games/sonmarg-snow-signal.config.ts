import type { GameConfig } from './types';

export const sonmargSnowSignalConfig: GameConfig = {
  id: 'sonmarg-snow-signal',
  name: 'The Sonmarg Snow Signal',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/sonmarg-snow-signal/sonmarg-snow-signal-hero.png',
      hook:
        'A storm is coming down the valley. Sweep both arms high and wide until the next ridge answers — every full arc carries the warning further.',
      ctaLabel: 'Send the Signal',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/sonmarg-snow-signal/sonmarg-snow-signal-hero.png',
      sceneCaption: 'A snow ridge above Sonmarg, the next shepherd a small figure on the far slope.',
      doTiles: ['SWEEP THE FULL ARC', 'LEAVE THE HALF ARC'],
      movementSentence:
        'Face the camera and sweep both arms from your hips, up overhead and back down, on each glowing arc — the camera reads the sweep, you never touch the phone.',
      outcomeLine: 'You get a Range of Motion score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/sonmarg-snow-signal/sonmarg-snow-signal-hero.png',
      storyLine: 'One watch on the ridge — fifteen full sweeps, then a Snowstorm Rush at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '15 SWEEPS' },
        { label: 'SNOWSTORM RUSH AT 0:20' },
      ],
    },
  },
  sortOrder: 20,
  description:
    'Full overhead arm sweeps signalled across a ridgeline — arms sweeping from the hips, up and over the head, back down, again and again, with a rapid-fire Snowstorm Rush in the final ten seconds.',

  basicInfo: {
    tagline:
      'Before radios reached the high meadows above Sonmarg, shepherds warned the valley of a storm the only way that carried across a kilometre of snow: standing on a ridge and sweeping both arms overhead and down to the sides, again and again, until the next ridge answered back. You are a young shepherd standing your first watch on a ridgeline relay, and the valley is waiting on your signal, from the first light snowfall to the moonlit storm that finally proves you can hold the watch alone.',
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/sonmarg-snow-signal/step-1.png',
    highlights: [
      'Standing, full body in frame',
      'Full overhead arm sweep, hips to overhead and back',
      '15 signals, with a rapid-fire Snowstorm Rush at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'standing',
  },

  swipeSlides: [
    { image: '/games/sonmarg-snow-signal/step-1.png', caption: 'Arms relaxed — full body in frame', stepTag: 'Step 1' },
    { image: '/games/sonmarg-snow-signal/step-2.png', caption: 'Sweep both arms all the way OVERHEAD', stepTag: 'Step 2' },
    { image: '/games/sonmarg-snow-signal/step-3.png', caption: 'Sweep back down to the hips, clean', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Sonmarg Snow Signal — Snow Angel Overhead Sweep',
    subtitle: 'Full overhead arm sweeps, traced end to end on the glowing arc. A rapid Snowstorm Rush hits in the final ten seconds.',
    quickSteps: [
      'Stand facing the camera with your full body visible, arms relaxed at your sides.',
      'Leave room above your head — you\'ll need it to sweep both arms all the way overhead.',
      'When the pale-blue arc lights up, sweep both arms from your hips, up and over your head, and back down — trace the whole arc, not just the peak.',
      'A dimmer decoy arc sometimes appears at only half height — leave it untraced. Sweeping to it breaks your streak.',
      'Five complete sweeps in a row gathers a frost thread.',
      'At 0:20 the sky flashes white and the Snowstorm Rush begins — 7 rapid full sweeps, no decoys, each worth more.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This is a standing game — clear a two-metre space; keep a wall or chair within reach.',
    imageSteps: [
      { image: '/games/sonmarg-snow-signal/step-1.png', caption: 'Arms relaxed — full body in frame', stepTag: 'Step 1' },
      { image: '/games/sonmarg-snow-signal/step-2.png', caption: 'Sweep both arms all the way OVERHEAD', stepTag: 'Step 2' },
      { image: '/games/sonmarg-snow-signal/step-3.png', caption: 'Sweep back down to the hips, clean', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/sonmarg-snow-signal/step-1.png', text: 'Stand facing the camera with your full body visible, arms relaxed at your sides.' },
    { image: '/games/sonmarg-snow-signal/step-1.png', text: 'Leave room above your head to sweep both arms all the way overhead.' },
    { image: '/games/sonmarg-snow-signal/step-2.png', text: 'When the arc lights up, sweep both arms from your hips, up and over your head.' },
    { image: '/games/sonmarg-snow-signal/step-3.png', text: 'Sweep back down to your hips, clean — trace the whole arc, not just the peak.' },
    { image: '/games/sonmarg-snow-signal/step-3.png', text: 'Ignore the dimmer half-height decoy arc. Five clean sweeps gathers a frost thread.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
      'LEFT_HIP', 'RIGHT_HIP',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Stand facing the camera, full body in frame, arms relaxed at your sides — leave room overhead to sweep.',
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
