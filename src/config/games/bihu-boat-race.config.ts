import type { GameConfig } from './types';

export const bihuBoatRaceConfig: GameConfig = {
  id: 'bihu-boat-race',
  name: 'The Bihu Boat Race',
  category: 'mobility',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  usesIsotropySetup: true,
  isotropySetup: {
    poster: {
      heroImage: '/games/bihu-boat-race/bihu-boat-race-hero.png',
      hook:
        'Long boats line up on the Brahmaputra and the drummer sets the pace. Reach forward, drive your elbows back, and pull in perfect time with the crew.',
      ctaLabel: 'Take Your Seat',
    },
    briefing: {
      runLabel: 'ONE RUN · 30 SECONDS',
      sceneImage: '/games/bihu-boat-race/bihu-boat-race-hero.png',
      sceneCaption: 'Long wooden boats racing on the Brahmaputra at Bihu, the drummer at the bow.',
      doTiles: ['REACH FORWARD', 'ELBOWS BACK'],
      movementSentence:
        'Lie face down with the camera at your side, reach forward with straight arms, then drive your elbows back to your hips — the camera reads the stroke, you never touch the phone.',
      outcomeLine: 'You get a Mobility score and a Muscle Age for this run.',
      ctaLabel: 'Continue',
    },
    levelCard: {
      cardImage: '/games/bihu-boat-race/bihu-boat-race-hero.png',
      storyLine: 'One race-day practice — fifteen clean strokes, then the Final Stretch at 0:20.',
      tags: [
        { label: '30 SECONDS' },
        { label: '15 STROKES' },
        { label: 'FINAL STRETCH AT 0:20' },
      ],
    },
  },
  sortOrder: 22,
  description:
    'Lying face down, mime a rowing pull — reach forward with straight arms, then drive your elbows back to your hips. 30 seconds, with an unconditional 8-second Final Stretch of rapid race-pace strokes starting at 0:20.',

  basicInfo: {
    tagline:
      'Every Bihu, long wooden boats race down stretches of the Brahmaputra, crews of paddlers pulling in perfect time to a drummer seated at the bow. Before anyone is trusted with an oar, the crew trains lying face down on the riverbank, miming the pull — reach forward, drive the elbows back, reach again — until the stroke is identical across every paddler. You are the newest name on the crew list, training for a seat in the boat.',
    outcome: 'Mobility score + Muscle Age',
    heroImage: '/games/bihu-boat-race/step-1.png',
    highlights: [
      'Lying face down, camera positioned to see you from the SIDE',
      'Reach forward with straight arms, then pull your elbows back to your hips',
      'An unconditional Final Stretch of rapid strokes arrives at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/bihu-boat-race/step-1.png', caption: 'Rest — elbows bent in, camera to your side', stepTag: 'Step 1' },
    { image: '/games/bihu-boat-race/step-2.png', caption: 'Reach forward — straight arms', stepTag: 'Step 2' },
    { image: '/games/bihu-boat-race/step-3.png', caption: 'Pull — elbows back to your hips', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Bihu Boat Race — Superman Pull',
    subtitle: 'Reach forward with straight arms, then pull your elbows back to your hips, in time with the drummer.',
    quickSteps: [
      'Lie face down on a mat or soft flooring, full body relaxed.',
      'Position your camera to see you from the SIDE, propped low near floor level — a front-facing camera can\'t see this pull.',
      'Rest with your elbows bent in close to your body — the ready position.',
      'When the oar-handle target appears, reach forward with straight arms.',
      'Then drive your elbows back down to your hips to complete the stroke.',
      'Five clean strokes in a row, in identical rhythm, ties a river reed into your cord.',
      'Stay ready for the Final Stretch — a burst of rapid race-pace strokes for 8 seconds, starting at 0:20.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This activity is performed lying face down — a mat or soft flooring is recommended; position your camera to see you from the side, not head-on.',
    imageSteps: [
      { image: '/games/bihu-boat-race/step-1.png', caption: 'Rest — elbows bent in, camera to your side', stepTag: 'Step 1' },
      { image: '/games/bihu-boat-race/step-2.png', caption: 'Reach forward — straight arms', stepTag: 'Step 2' },
      { image: '/games/bihu-boat-race/step-3.png', caption: 'Pull — elbows back to your hips', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/bihu-boat-race/step-1.png', text: 'Lie face down on a mat, full body relaxed.' },
    { image: '/games/bihu-boat-race/step-1.png', text: 'Position your camera to see you from the SIDE, propped low near the floor.' },
    { image: '/games/bihu-boat-race/step-2.png', text: 'Reach forward with straight arms for the oar handle.' },
    { image: '/games/bihu-boat-race/step-3.png', text: 'Pull — drive your elbows back down to your hips.' },
    { image: '/games/bihu-boat-race/step-3.png', text: 'Five clean strokes in a row ties a river reed into your cord.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_ELBOW', 'RIGHT_ELBOW',
      'LEFT_WRIST', 'RIGHT_WRIST',
    ],
    confidenceThreshold: 0.4,
    instruction: 'Lie face down on a mat, and position your camera to the side, near floor level, so it can see your arm pull.',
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
