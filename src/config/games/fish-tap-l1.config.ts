import type { GameConfig } from './types';

export const fishTapL1Config: GameConfig = {
  id: 'fish-tap-l1',
  name: 'Pearl Spot Hunt · Level 1',
  category: 'reflex',
  difficulty: 1,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isGreatWarriorMission: true,
  sortOrder: 0.33,
  description:
    'Tap yellow, green and orange fish with your hands — feed five of one colour to release a pearl, then tap the pearl before it drifts away. 30 seconds, Level 1.',

  basicInfo: {
    tagline:
      'Fish in three colours swim across the screen at a gentle, constant pace — tap every one before it escapes. Feed five of the same colour and a pearl floats in for you to catch. Walk away with an upper-limb reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/fish-tap-l1/step-1.png',
    highlights: [
      'Upper body and both hands in frame',
      'Tap with either hand — reach wide',
      'Constant SLOW pace (easiest)',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  missionInfo: {
    about: [
      'This is Level 1 of Pearl Spot Hunt. It runs for 30 seconds and it measures how quickly your hands react to something you can see.',
      'Your camera watches your hands. You tap a fish by moving a hand over it on the screen — you never touch the phone.',
      'Fish swim in from the LEFT side only and drift across to the right. Any fish you do not tap swims off the screen and is gone.',
      'The fish come in three colours — yellow, green and orange. There are 60 fish in total, 20 of each colour.',
      'The screen gets busier in three 10-second windows. Seconds 0–10: one fish a second, each taking 6 seconds to cross. Seconds 10–20: two fish a second, crossing in 4 seconds. Seconds 20–30: three fish a second, crossing in 2 seconds.',
      'Every time you have tapped 5 fish of the SAME colour, a pearl floats onto the screen. The five do not have to be one after another.',
      'A pearl drifts along a curved path and leaves the screen after 3 seconds. Tap it before it goes or you lose it.',
      'Pearls you catch drop into the Kosha — the brass treasure chest in the top-right corner.',
      '12 pearls is the most anyone can earn in this level, because 60 fish gives you 12 complete colour sets.',
      'Your final score is not just raw points. Taps in the busy last 10 seconds carry the most weight, because that window is what really separates reflex speed.',
      'At the end you get a Reflex score out of 100 and your Reflex Muscle Age.',
    ],
    scoring: [
      { label: 'Any fish tapped', value: '2 points' },
      { label: 'Pearl tapped', value: '5 points' },
      { label: 'Fish missed', value: 'no penalty' },
      { label: 'Pearl missed', value: 'no penalty' },
      { label: 'Most points from fish', value: '120 (60 × 2)' },
      { label: 'Most points from pearls', value: '60 (12 × 5)' },
    ],
    howToPlay: [
      'Sit or stand about 1.5 metres from the camera so your upper body and both arms are in the picture.',
      'Make sure the room is reasonably lit and nothing is moving about behind you.',
      'Hold both arms slightly away from your body so your hands are clearly visible on screen.',
      'Wait for the calibration tick. The game starts on its own.',
      'When a fish appears, move your hand onto it. The fish is fed and the points are yours.',
      'Use either hand, or both. Reach wide — fish appear high and low.',
      'Keep loose track of colours. Five of one colour brings you a pearl.',
      'The moment a pearl appears, go for it. It only lasts 3 seconds and it moves on a curve.',
      'Do not ease off in the last 10 seconds. That is the busiest stretch and it counts for the most.',
      'Stop and rest if your shoulder or arm hurts. This is a wellness check, not a test you can fail.',
    ],
    story: {
      missionLine: 'The Great Warrior Mission · Mission 1 of 5 · Reflex',
      missionTitle: 'Pearl Spot Hunt',
      missionParas: [
        'Every kingdom keeps one legend it cannot afford to lose — that somewhere, inside ordinary bodies going about ordinary days, a Great Warrior is still possible. The Great Warrior Mission is the forging of that warrior. The warrior is you.',
        'The first mission takes you into the mangrove creeks of the Sunderbans in West Bengal. The kingdom cannot field an army it cannot pay, and the Sunderbans is where the sea keeps its money — not on the seabed, but inside the fish. Feed a shoal well enough and it will surrender a pearl.',
        'Three dives take you outward: from the calm backwaters, through the drowned root-labyrinth of the sundari trees, to the Sangam itself, where the Ganga finishes its two-thousand-kilometre journey and hands itself over to the Bay of Bengal.',
      ],
      collects: 'Pearls of the Sunderbans. They are released only when you complete a set — five fish of one colour — so a pearl rewards pattern-completion, never frantic tapping.',
      forges: 'The Mukut, the pearl crest. Most of the pearls become the war-chest that pays for the entire campaign; the three finest are set into the crest that marks you as the King\'s chosen. It is the first piece of the Great Warrior\'s kit, and the only one that is wealth rather than armour.',
      levelTitle: 'Level 1 — Shallow Backwaters',
      levelParas: [
        'Your mission begins in the shallow waters of the outer Sunderbans, where the calm estuarine fish swim predictably through gentle one-way currents. The water here is barely deeper than a man, brown-green with silt, and the light comes down in bands.',
        'You wade underwater and feed as many fish as you can, hoping to collect the pearls that will pay for everything that comes later.',
        'For your body this is a coordination exercise. It tests hand-eye sync and reflex reaction under mild, forgiving pressure, and what you take away from it is a quicker, more consistent hand response.',
      ],
    },
  },

  swipeSlides: [
    { image: '/games/fish-tap-l1/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
    { image: '/games/fish-tap-l1/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
    { image: '/games/fish-tap-l1/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Pearl Spot Hunt · Level 1 — Reflex Assessment',
    subtitle: 'Tap the fish with your hands as they swim across the screen at a constant slow speed.',
    quickSteps: [
      'Stand about 1.5 metres from the camera so your upper body and both arms are visible.',
      'Hold both arms out slightly so your hands are in frame.',
      'When the fish appear, tap them with your hands or fingers before they swim off-screen.',
      'Tap five fish of the same colour (yellow, green or orange) and a pearl floats in — catch it before it drifts away.',
      'Fish swim at a constant slow speed for the full 30 seconds.',
      'Each tap earns points based on when it appeared in the 30-second run.',
    ],
    safetyNotice: 'Stop if you feel discomfort. This assessment requires rapid arm movements.',
    imageSteps: [
      { image: '/games/fish-tap-l1/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
      { image: '/games/fish-tap-l1/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
      { image: '/games/fish-tap-l1/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/fish-tap-l1/step-1.png', text: 'Stand 1.5 metres from the camera so your upper body is visible.' },
    { image: '/games/fish-tap-l1/step-1.png', text: 'Hold both arms out — hands must be visible on screen.' },
    { image: '/games/fish-tap-l1/step-2.png', text: 'Tap fish as they swim across the screen — they move from right to left.' },
    { image: '/games/fish-tap-l1/step-3.png', text: 'Fish swim at a constant slow speed throughout — Level 1.' },
    { image: '/games/fish-tap-l1/step-3.png', text: '30 seconds total — score as many taps as you can.' },
  ],

  calibration: {
    requiredLandmarks: [
      'LEFT_SHOULDER', 'RIGHT_SHOULDER',
      'LEFT_HIP', 'RIGHT_HIP',
      'LEFT_WRIST', 'RIGHT_WRIST',
    ],
    confidenceThreshold: 0.3,
    instruction: 'Stand so your upper body and both arms are visible.',
    requireDistanceBand:     true,
    requireStandingStraight: false,
    requireArmsRelaxed:      false,
  },

  scoring: {
    metric: 'accuracy_percent',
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
