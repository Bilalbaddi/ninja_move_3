import type { GameConfig } from './types';

export const seraikellaChhauConfig: GameConfig = {
  id: 'seraikella-chhau',
  name: 'The Seraikella Chhau',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 35,
  description:
    'Nod the head fully downward on the centre line to meet the drum-mark, then return cleanly to centre with no side-tilt — 30 seconds, 20 nod opportunities, with an unconditional rapid-fire Mask Reveal in the final 8 seconds.',

  basicInfo: {
    tagline:
      'Seraikella Chhau is danced entirely behind a mask, which means every emotion the story calls for has to be carried by the body alone — and the head nod is the first and most exacting of those signals, a controlled dip that has to land in exact time with the drum, or the mask reads as lifeless. You are a young dancer rehearsing the nod alone, hours before the mask goes on for the first time.',
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/seraikella-chhau/step-1.png',
    highlights: [
      'Seated or standing, head and shoulders in frame',
      'Nod your head fully downward, then return to centre — no side-tilt',
      'The Mask Reveal — rapid, precisely centred nods at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/seraikella-chhau/step-1.png', caption: 'Seated or standing, face the camera — head and shoulders in frame', stepTag: 'Step 1' },
    { image: '/games/seraikella-chhau/step-2.png', caption: 'Nod your head fully downward to meet the drum-mark', stepTag: 'Step 2' },
    { image: '/games/seraikella-chhau/step-3.png', caption: 'Return to centre, no side-tilt, to log the nod', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Seraikella Chhau — Neck Nod',
    subtitle: 'Nod your head fully downward, then return cleanly to centre. A rapid Mask Reveal hits at the 20-second mark.',
    quickSteps: [
      'Sit or stand facing the camera, with your head and shoulders in frame.',
      'A glowing drum-mark lights up below the chin — nod your head fully downward to meet it.',
      'Return your head to centre, with no side-tilt, to log a clean nod.',
      'Tilting to either side breaks the rep, even if you reached the nod.',
      'Every 5 clean nods in a row logs a mask nod, up to 4.',
      'At 0:20, the drummers pick up the tempo — the Mask Reveal. Nods are called every second, tolerance at its tightest, for up to 8 rapid nods.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This game may be played seated or standing — feet flat on the floor if seated, back neutral; keep the head and shoulders clearly in frame.',
    imageSteps: [
      { image: '/games/seraikella-chhau/step-1.png', caption: 'Seated or standing, face the camera — head and shoulders in frame', stepTag: 'Step 1' },
      { image: '/games/seraikella-chhau/step-2.png', caption: 'Nod your head fully downward to meet the drum-mark', stepTag: 'Step 2' },
      { image: '/games/seraikella-chhau/step-3.png', caption: 'Return to centre, no side-tilt, to log the nod', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/seraikella-chhau/step-1.png', text: 'Sit or stand facing the camera, full head and shoulders visible.' },
    { image: '/games/seraikella-chhau/step-2.png', text: 'When the glowing drum-mark lights up below the chin, nod your head fully downward to meet it.' },
    { image: '/games/seraikella-chhau/step-3.png', text: 'Return your head to centre with no side-tilt to log a clean nod.' },
    { image: '/games/seraikella-chhau/step-3.png', text: 'Every 5 clean nods in a row logs a mask nod, up to 4.' },
    { image: '/games/seraikella-chhau/step-3.png', text: 'At 0:20 the drummers pick up the tempo — hold the centred line for the Mask Reveal\'s rapid nods.' },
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
