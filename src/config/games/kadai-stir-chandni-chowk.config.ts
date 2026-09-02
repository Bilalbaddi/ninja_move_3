import type { GameConfig } from './types';

export const kadaiStirChandniChowkConfig: GameConfig = {
  id: 'kadai-stir-chandni-chowk',
  name: 'The Kadai Stir of Chandni Chowk',
  category: 'rom',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isNewGame: true,
  sortOrder: 31,
  description:
    'Curl one forearm fully up to the glowing ladle-mark near your shoulder, then lower with control — the ladle never quite leaving the pan. 30 seconds, alternating arms, with an unconditional Jalebi Rush of rapid stirs in the final 8 seconds.',

  basicInfo: {
    tagline:
      'In the lanes of Chandni Chowk, a halwai has been stirring the same giant kadai of jalebi batter and hot sugar syrup since before dawn, one long, controlled forearm curl at a time, the ladle never quite leaving the pan. You are the newest hand in the kitchen, building the arm strength the job actually demands, one curl at a time.',
    outcome: 'Range of Motion score + Muscle Age',
    heroImage: '/games/kadai-stir-chandni-chowk/step-1.png',
    highlights: [
      'Standing or seated, shoulders and arms in frame',
      'Curl one arm fully up to the mark, then lower with control',
      'The Jalebi Rush — the pan sizzles faster for a rapid-stir sprint at 0:20',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  swipeSlides: [
    { image: '/games/kadai-stir-chandni-chowk/step-1.png', caption: 'Face the camera, arms relaxed at your sides', stepTag: 'Step 1' },
    { image: '/games/kadai-stir-chandni-chowk/step-2.png', caption: 'Curl FULLY UP to the mark, then lower with control', stepTag: 'Step 2' },
    { image: '/games/kadai-stir-chandni-chowk/step-3.png', caption: 'The Jalebi Rush — quick, controlled stirs', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'The Kadai Stir of Chandni Chowk — Alternating Forearm Curl',
    subtitle: 'Curl one forearm fully up to the glowing ladle-mark near your shoulder, then lower it back down with control.',
    quickSteps: [
      'Stand or sit facing the camera, shoulders and arms visible, arms relaxed at your sides.',
      'When a ladle-mark lights up near the shoulder of one arm, curl that forearm fully up to meet it, then lower it back down with control.',
      'A stir only scores at a full curl — a partial curl that never bends far enough does not count.',
      'The mark then lights up near the other shoulder — keep stirring, arm to arm.',
      'Every 5 clean, full curls in a row — either arm, counted together — swirls a ribbon of sugar syrup, up to 4.',
      'At 0:20, the pan starts sizzling faster — the Jalebi Rush. Marks come every second; curl fully and lower with control for up to 8 rapid stirs.',
    ],
    safetyNotice: 'Avoid if you have active pain. Consult a physician first. Playable standing or seated — keep shoulders and arms in frame.',
    imageSteps: [
      { image: '/games/kadai-stir-chandni-chowk/step-1.png', caption: 'Face the camera, arms relaxed at your sides', stepTag: 'Step 1' },
      { image: '/games/kadai-stir-chandni-chowk/step-2.png', caption: 'Curl FULLY UP to the mark, then lower with control', stepTag: 'Step 2' },
      { image: '/games/kadai-stir-chandni-chowk/step-3.png', caption: 'The Jalebi Rush — quick, controlled stirs', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/kadai-stir-chandni-chowk/step-1.png', text: 'Stand or sit facing the camera, shoulders and arms visible, arms relaxed at your sides.' },
    { image: '/games/kadai-stir-chandni-chowk/step-2.png', text: 'Curl the marked arm fully up to the glowing ladle-mark near your shoulder, then lower it back down with control.' },
    { image: '/games/kadai-stir-chandni-chowk/step-2.png', text: 'A partial curl that never bends far enough does not count and breaks the streak.' },
    { image: '/games/kadai-stir-chandni-chowk/step-2.png', text: 'Every 5 clean, full curls in a row — counted across both arms — swirls a ribbon of sugar syrup, up to 4.' },
    { image: '/games/kadai-stir-chandni-chowk/step-3.png', text: 'At 0:20 the pan sizzles faster — curl fully and lower with control for the Jalebi Rush.' },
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
