import type { GameConfig } from './types';

export const hornbillWatchConfig: GameConfig = {
  id: 'hornbill-watch',
  name: 'The Hornbill Watch',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 30,
  description:
    'Tilt the head fully upward to spot a hornbill, then return cleanly to centre with no side-lean — 30 seconds, 20 sighting opportunities, with an unconditional rapid-fire Flock Pass in the final 8 seconds.',

  basicInfo: {
    tagline:
      "During Nagaland's Hornbill Festival, the birds the festival is named for pass overhead in the early morning, and a young naturalist camped at the edge of the grounds spends the week tracking them, neck tilted back, waiting for the unmistakable whoosh of a hornbill's wingbeat. You are that naturalist, logging every sighting before the festival crowds arrive and the birds move further into the forest.",
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/hornbill-watch/step-1.png',
    highlights: [
      'Seated or standing, head and shoulders in frame',
      'Tilt your head fully upward, then return to centre — no side-lean',
      'The Flock Pass — rapid, precisely centred tilts at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/hornbill-watch/step-1.png', caption: 'Seated or standing, face the camera — head and shoulders in frame', stepTag: 'Step 1' },
    { image: '/games/hornbill-watch/step-2.png', caption: 'Tilt your head fully upward to spot the hornbill', stepTag: 'Step 2' },
    { image: '/games/hornbill-watch/step-3.png', caption: 'Return to centre, no side-lean, to log the sighting', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Hornbill Watch — Look Up',
    subtitle: 'Tilt your head fully upward, then return cleanly to centre. A rapid Flock Pass hits at the 20-second mark.',
    quickSteps: [
      'Sit or stand facing the camera, with your head and shoulders in frame.',
      'A glowing hornbill silhouette appears high in the frame — tilt your head fully upward to spot it.',
      'Return your head to centre, with no side-lean, to log a clean sighting.',
      'Leaning to either side breaks the rep, even if you reached the tilt.',
      'Every 5 clean tilts in a row logs a feather sighting, up to 4.',
      'At 0:20, a full flock passes overhead — the Flock Pass. Sightings are called every second, tolerance at its tightest, for up to 8 rapid tilts.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This game may be played seated or standing — feet flat on the floor if seated, back neutral; keep the head and shoulders clearly in frame.',
    imageSteps: [
      { image: '/games/hornbill-watch/step-1.png', caption: 'Seated or standing, face the camera — head and shoulders in frame', stepTag: 'Step 1' },
      { image: '/games/hornbill-watch/step-2.png', caption: 'Tilt your head fully upward to spot the hornbill', stepTag: 'Step 2' },
      { image: '/games/hornbill-watch/step-3.png', caption: 'Return to centre, no side-lean, to log the sighting', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/hornbill-watch/step-1.png', text: 'Sit or stand facing the camera, full head and shoulders visible.' },
    { image: '/games/hornbill-watch/step-2.png', text: 'When the glowing hornbill silhouette appears high in the frame, tilt your head fully upward to spot it.' },
    { image: '/games/hornbill-watch/step-3.png', text: 'Return your head to centre with no side-lean to log a clean sighting.' },
    { image: '/games/hornbill-watch/step-3.png', text: 'Every 5 clean tilts in a row logs a feather sighting, up to 4.' },
    { image: '/games/hornbill-watch/step-3.png', text: 'At 0:20 a full flock passes overhead — hold the centred line for the Flock Pass\'s rapid tilts.' },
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
