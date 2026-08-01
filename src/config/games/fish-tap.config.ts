import type { GameConfig } from './types';

export const fishTapConfig: GameConfig = {
  id: 'fish-tap',
  name: 'Pearl Spot Hunt · Level 3',
  category: 'reflex',
  difficulty: 3,
  durationSeconds: 30,
  isKriya360: false,
  isVisible: true,
  isGreatWarriorMission: true,
  sortOrder: 1,
  description:
    'Fish dart in from all four sides in six colours — tap them with your hands, catch double-value grey fish, and collect pearls. Between 15s and 25s, three black fish appear that must be popped with your head, not your hands.',

  basicInfo: {
    tagline:
      'Fish swim in from every side of the screen in six colours — reach out and tap each one before it escapes. Large grey fish are worth double. Five fish of one colour, or three large fish, releases a pearl. Midway through, three black fish appear — pop those with your head, not your hands. Walk away with an upper-limb reflex score plus your reflex Muscle Age.',
    outcome: 'Reflex score + Muscle Age',
    heroImage: '/games/fish-tap/step-1.png',
    highlights: [
      'Upper body, both hands, and head in frame',
      'Fish enter from all four sides',
      'Three black fish (15s–25s): pop with your head only',
    ],
    durationLabel: '30 seconds',
    posture: 'any',
  },

  missionInfo: {
    about: [
      'This is Level 3 of Pearl Spot Hunt, the hardest of the three. It runs for 30 seconds.',
      'Your camera watches your hands and your head. Most fish are tapped with a hand — but not all of them.',
      'Fish now enter from all FOUR sides — top, bottom, left and right — and can leave from any other side. Nothing in this water moves in one direction any more.',
      'There are 60 small fish in SIX colours — yellow, green, purple, pink, red and orange, only 10 of each. Colour sets are harder to complete because each colour is rarer.',
      'On top of those, 30 large grey fish swim through, roughly one every second, and they are worth double.',
      'The pace ramps in three 10-second windows: one fish a second crossing in 4 seconds, then two a second crossing in 2 seconds, then three a second crossing in 1 second.',
      'A pearl is released by tapping 5 small fish of one colour, or 3 large grey fish. In this level a pearl only lasts 2 seconds, not 3.',
      'THE PEARL RUSH: at the 15-second mark the water turns silt-brown, the wave direction inverts and an alert warns you the Sangam is coming.',
      'Three very large BLACK fish then swim in, at roughly 15, 18 and 21 seconds.',
      'Black fish cannot be tapped with your hands. You have to pop them with your HEAD — move your head onto the fish.',
      'Each black fish you pop releases 10 pearls from its stomach, and those are collected for you automatically.',
      'Pearls you catch drop into the Kosha — the brass treasure chest in the top-right corner.',
      'At the end you get a Reflex score out of 100 and your Reflex Muscle Age.',
    ],
    scoring: [
      { label: 'Small coloured fish tapped', value: '1 point' },
      { label: 'Large grey fish tapped', value: '2 points' },
      { label: 'Pearl tapped', value: '5 points' },
      { label: 'Each pearl from a head-popped black fish', value: '10 points' },
      { label: 'Anything missed', value: 'no penalty' },
      { label: 'Most points from fish', value: '120 (60 × 1 + 30 × 2)' },
      { label: 'Most points from pearls', value: '410 (22 × 5 + 3 × 10 × 10)' },
    ],
    howToPlay: [
      'Sit or stand about 1.5 metres from the camera so your upper body, both arms AND your head are in the picture.',
      'Make sure the room is reasonably lit and nothing is moving about behind you.',
      'Hold both arms slightly away from your body so your hands are clearly visible on screen.',
      'Wait for the calibration tick. The game starts on its own.',
      'Scan the whole screen, including the top and bottom edges. Fish arrive from every side.',
      'Move a hand onto each small fish and each large grey fish to feed it.',
      'When the alert flashes at 15 seconds, get ready — three very large black fish are coming.',
      'Pop the black fish by moving your HEAD onto them. Your hands will not work on these.',
      'Catch every ordinary pearl inside its 2 seconds. It is faster here than in the earlier levels.',
      'Do not ease off in the last 10 seconds. That is the busiest stretch and it counts for the most.',
      'Move your head gently and only as far as is comfortable. Stop if your neck or shoulder hurts.',
    ],
    story: {
      missionLine: 'The Great Warrior Mission · Mission 1 of 5 · Reflex',
      missionTitle: 'Pearl Spot Hunt',
      missionParas: [
        'Every kingdom keeps one legend it cannot afford to lose — that somewhere, inside ordinary bodies going about ordinary days, a Great Warrior is still possible. The Great Warrior Mission is the forging of that warrior. The warrior is you.',
        'The first mission takes you into the mangrove creeks of the Sunderbans in West Bengal. The kingdom cannot field an army it cannot pay, and the Sunderbans is where the sea keeps its money — not on the seabed, but inside the fish. Feed a shoal well enough and it will surrender a pearl.',
        'Three dives take you outward: from the calm backwaters, through the drowned root-labyrinth of the sundari trees, to the Sangam itself, where the Ganga finishes its two-thousand-kilometre journey and hands itself over to the Bay of Bengal.',
      ],
      collects: 'Pearls of the Sunderbans. They are released only when you complete a set — five fish of one colour, or three of the large grey species — so a pearl rewards pattern-completion, never frantic tapping. At the Sangam, a black fish popped with the head gives up ten at once.',
      forges: 'The Mukut, the pearl crest. Most of the pearls become the war-chest that pays for the entire campaign; the three finest are set into the crest that marks you as the King\'s chosen. It is the first piece of the Great Warrior\'s kit, and the only one that is wealth rather than armour.',
      levelTitle: 'Level 3 — The Sangam Rush',
      levelParas: [
        'You have reached the Sangam, where the Ganga meets the Bay of Bengal and two enormous water bodies blend into turbulent, opaque, cross-cutting waves. Everything the river has carried down from the Himalaya for two thousand kilometres arrives here at once and is handed over to the sea.',
        'Nothing in this water moves in one direction any more. This is your last chance to collect pearls for the Great Warrior Mission — and a warning before you step in: the Sangam may bring a pearl rush, so be ready to fill a basket.',
        'For your body this level is high-speed choice-reaction and accuracy that survives fatigue. What you take away is fast, reliable reaction that still holds up when you are tired.',
      ],
    },
  },

  swipeSlides: [
    { image: '/games/fish-tap/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
    { image: '/games/fish-tap/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
    { image: '/games/fish-tap/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
  ],

  detailedInstructions: {
    title: 'Pearl Spot Hunt · Level 3 — Reflex Assessment',
    subtitle: 'Tap fish entering from all four sides with your hands. Between 15s and 25s, pop three black fish with your head instead.',
    quickSteps: [
      'Stand about 1.5 metres from the camera so your upper body, both arms, and your head are visible.',
      'Hold both arms out slightly so your hands are in frame.',
      'Fish enter from any of the four edges of the screen in six colours — tap each one with your hands before it swims off-screen.',
      'Large grey fish are worth double points. Tapping 5 fish of one colour, or 3 large fish, releases a pearl — tap the pearl to collect it.',
      'Between 15 and 25 seconds, three black fish appear — pop these with your head, not your hands, for a big pearl bonus.',
      'Each tap earns points — more points for catching fish later in the round.',
    ],
    safetyNotice: 'Stop if you feel discomfort. This assessment requires rapid arm movements. The head-pop sequence (15–25s) requires a controlled head movement — skip it if you have neck pain or a neck condition.',
    imageSteps: [
      { image: '/games/fish-tap/step-1.png', caption: 'Sit tall and get ready', stepTag: 'Step 1' },
      { image: '/games/fish-tap/step-2.png', caption: 'Reach out and TAP each fish', stepTag: 'Step 2' },
      { image: '/games/fish-tap/step-3.png', caption: 'Move FAST — catch every fish', stepTag: 'Step 3' },
    ],
  },

  instructions: [
    { image: '/games/fish-tap/step-1.png', text: 'Stand 1.5 metres from the camera so your upper body is visible.' },
    { image: '/games/fish-tap/step-1.png', text: 'Hold both arms out — hands must be visible on screen.' },
    { image: '/games/fish-tap/step-2.png', text: 'Tap fish as they swim across the screen — they move from right to left.' },
    { image: '/games/fish-tap/step-3.png', text: 'Constant fast speed for the full 30 seconds. Stay sharp!' },
    { image: '/games/fish-tap/step-3.png', text: '30 seconds total — score as many taps as you can.' },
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
