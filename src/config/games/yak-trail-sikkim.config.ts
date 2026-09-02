import type { GameConfig } from './types';

export const yakTrailSikkimConfig: GameConfig = {
  id: 'yak-trail-sikkim',
  name: 'The Yak Trail of Sikkim',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 37,
  description:
    'A seated-or-standing-with-support foot-circle game set on the high trekking trails above Sikkim’s yak-herding villages — trace one foot through a full, clean circle beside a glowing ring. 30 seconds, with an unconditional rapid-fire Weather Window at the 20-second mark.',

  basicInfo: {
    tagline:
      'On the high trekking trails above Sikkim’s yak-herding villages, guides stop at every rest point to circle the ankles and feet — the altitude and the cold both work against circulation, and a guide who skips the habit pays for it on the descent. You are training under an experienced guide, learning the small habit that keeps a long trek possible.',
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/yak-trail-sikkim/step-1.png',
    highlights: [
      'Seated or standing with support — choose which foot you are circling',
      'Trace the foot forward, up, back and down through the glowing ring',
      '24 circles, then an unconditional rapid-fire Weather Window at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/yak-trail-sikkim/step-1.png', caption: 'Get comfortable, choose your foot', stepTag: 'Step 1' },
    { image: '/games/yak-trail-sikkim/step-2.png', caption: 'Circle it forward, up, back, down', stepTag: 'Step 2' },
    { image: '/games/yak-trail-sikkim/step-3.png', caption: 'Five in a row rings a trail bell', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Yak Trail of Sikkim — Foot Circle',
    subtitle: 'Seated-or-standing-with-support foot circles tracing a full forward-up-back-down path through a glowing ring. Choose your foot before you begin.',
    quickSteps: [
      'Get comfortable, seated or standing with support, so your tested ankle and foot are clearly in frame.',
      'Choose which foot you will be circling for this session.',
      'When the glowing ring lights up beside that foot, trace your foot through it — forward, up, back, then down.',
      'Keep the circle full and clean — a start-to-end path, not just a wiggle toward the ring.',
      'Five clean circles in a row rings a trail bell.',
      'At 0:20 cloud cover rolls in — the Weather Window calls up to 11 rapid circles, before the weather closes in.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. This game may be played seated or standing with support — keep the tested ankle and foot clearly in frame.',
    imageSteps: [
      { image: '/games/yak-trail-sikkim/step-1.png', caption: 'Get comfortable, choose your foot', stepTag: 'Step 1' },
      { image: '/games/yak-trail-sikkim/step-2.png', caption: 'Circle it forward, up, back, down', stepTag: 'Step 2' },
      { image: '/games/yak-trail-sikkim/step-3.png', caption: 'Five in a row rings a trail bell', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/yak-trail-sikkim/step-1.png', text: 'Choose which foot you are circling, then get comfortable — seated or standing with support.' },
    { image: '/games/yak-trail-sikkim/step-2.png', text: 'Trace the glowing ring beside that foot — forward, up, back, then down.' },
    { image: '/games/yak-trail-sikkim/step-3.png', text: 'Keep the circle full and clean, right through to the return.' },
    { image: '/games/yak-trail-sikkim/step-3.png', text: 'Five clean circles in a row rings a trail bell.' },
    { image: '/games/yak-trail-sikkim/step-2.png', text: 'At 0:20 cloud cover rolls in — circle fast for the Weather Window, before it closes.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_ANKLE', 'RIGHT_ANKLE',
      'LEFT_HEEL', 'RIGHT_HEEL',
      'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',
    ],
    confidenceThreshold: 0.5,
    instruction: 'Choose which foot you are circling, then get comfortable — seated or standing with support — with that ankle and foot clearly in frame.',
    requireDistanceBand: true,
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
