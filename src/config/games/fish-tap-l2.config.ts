import type { GameConfig } from './types';

export const fishTapL2Config: GameConfig = {
  id: 'fish-tap-l2',
  name: 'Pearl Spot Hunt · Level 2',
  category: 'reflex',
  difficulty: 2,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isGreatWarriorMission: true,
  sortOrder: 0.66,
  description:
    'Tap swimming fish with your hands — fish enter from both sides, large grey fish are worth double points, and collecting five of one colour or three large fish releases a bonus pearl. 30 seconds — Level 2.',

  basicInfo: {
    tagline:
      'Fish now swim in from both sides — reach out and tap every one before it slips past. Large grey fish are worth double points, and stacking taps on one colour or on large fish releases pearls. Walk away with an upper-limb reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/fish-tap-l2/step-1.png',
    highlights: [
      'Upper body and both hands in frame',
      'Tap with either hand — reach wide',
      'Constant MEDIUM pace',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  missionInfo: {
    about: [
      'This is Level 2 of Pearl Spot Hunt. It runs for 30 seconds and it measures how fast and how accurately your hands react when targets come from more than one direction.',
      'Your camera watches your hands. You tap a fish by moving a hand over it on the screen — you never touch the phone.',
      'Fish now enter from BOTH sides, left and right, and cross to the opposite edge. You have to watch the whole screen, not one side of it.',
      'Roots of submerged sundari trees drift across the top and get thicker as the level runs — 2 roots in the first 10 seconds, 4 in the next 10, 6 in the last 10.',
      'There are 60 small fish in three colours — yellow, green and orange, 20 of each.',
      'On top of those, 30 large grey fish swim through, roughly one every second. They are bigger, they beat their tails more slowly, and they are worth double.',
      'The pace ramps in three 10-second windows: one fish a second crossing in 4 seconds, then two a second crossing in 2 seconds, then three a second crossing in 1 second.',
      'Two different things release a pearl — tapping 5 small fish of the same colour, or tapping 3 large grey fish. Neither has to be one after another.',
      'A pearl drifts along a curved path and is gone after 3 seconds.',
      '22 pearls is the most anyone can earn in this level.',
      'Pearls you catch drop into the Kosha — the brass treasure chest in the top-right corner.',
      'At the end you get a Reflex score out of 100 and your Reflex Muscle Age.',
    ],
    scoring: [
      { label: 'Small coloured fish tapped', value: '1 point' },
      { label: 'Large grey fish tapped', value: '2 points' },
      { label: 'Pearl tapped', value: '5 points' },
      { label: 'Anything missed', value: 'no penalty' },
      { label: 'Most points from fish', value: '120 (60 × 1 + 30 × 2)' },
      { label: 'Most points from pearls', value: '110 (22 × 5)' },
    ],
    howToPlay: [
      'Sit or stand about 1.5 metres from the camera so your upper body and both arms are in the picture.',
      'Make sure the room is reasonably lit and nothing is moving about behind you.',
      'Hold both arms slightly away from your body so your hands are clearly visible on screen.',
      'Wait for the calibration tick. The game starts on its own.',
      'Watch both edges of the screen from the first second. Fish arrive from the left and the right.',
      'Move a hand onto each fish to feed it. Use either hand, or both.',
      'Go for the large grey fish when you can — they are worth double, and three of them release a pearl on their own.',
      'Keep loose track of colours as well. Five of one colour also releases a pearl.',
      'Catch each pearl inside its 3 seconds. It travels on a curve, so aim ahead of it.',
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
      collects: 'Pearls of the Sunderbans. They are released only when you complete a set — five fish of one colour, or three of the large grey species — so a pearl rewards pattern-completion, never frantic tapping.',
      forges: 'The Mukut, the pearl crest. Most of the pearls become the war-chest that pays for the entire campaign; the three finest are set into the crest that marks you as the King\'s chosen. It is the first piece of the Great Warrior\'s kit, and the only one that is wealth rather than armour.',
      levelTitle: 'Level 2 — The Mangrove Roots',
      levelParas: [
        'You dive deeper, into the labyrinth of shadows underneath the submerged sundari trees. This is the forest the tide walks through twice a day — a drowned architecture of aerial roots that closes in around you as the level runs.',
        'As you go deeper the fish stop being predictable. They now come in from either side of you, and the big grey ones move through the shoal on their own schedule. Do not forget the pearls while you are busy feeding.',
        'For your body this level is about tracking a moving target and choosing correctly under pressure. What you take away is better moving-target tracking and faster decision speed.',
      ],
    },
  },

  swipeSlides: [
    { image: '/games/fish-tap-l2/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
    { image: '/games/fish-tap-l2/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
    { image: '/games/fish-tap-l2/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Pearl Spot Hunt · Level 2 — Reflex Assessment',
    subtitle: 'Tap the fish with your hands as they swim across the screen at a constant medium speed.',
    quickSteps: [
      'Stand about 1.5 metres from the camera so your upper body and both arms are visible.',
      'Hold both arms out slightly so your hands are in frame.',
      'Small fish enter from either side — tap yellow, green, and orange fish before they swim off-screen.',
      'Large grey fish enter once every second and are worth double points — tap them too.',
      'Tap 5 fish of one colour, or 3 large fish, to release a bonus pearl.',
      '30 seconds total, in three windows that speed up as you go.',
    ],
    safetyNotice: 'Stop if you feel discomfort. This assessment requires rapid arm movements.',
    imageSteps: [
      { image: '/games/fish-tap-l2/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
      { image: '/games/fish-tap-l2/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
      { image: '/games/fish-tap-l2/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/fish-tap-l2/step-1.png', text: 'Stand 1.5 metres from the camera so your upper body is visible.' },
    { image: '/games/fish-tap-l2/step-1.png', text: 'Hold both arms out — hands must be visible on screen.' },
    { image: '/games/fish-tap-l2/step-2.png', text: 'Tap fish as they swim across the screen — they move from right to left.' },
    { image: '/games/fish-tap-l2/step-3.png', text: 'Fish swim at a constant medium speed throughout — Level 2.' },
    { image: '/games/fish-tap-l2/step-3.png', text: '30 seconds total — score as many taps as you can.' },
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
