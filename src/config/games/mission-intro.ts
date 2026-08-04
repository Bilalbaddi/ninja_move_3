/**
 * MissionIntro — content registry for the redesigned Great Warrior Mission
 * pre-game intro screen (<MissionIntroLayer>).
 *
 * This replaces the photo-plus-three-tabs screen (<MissionBasicInfoLayer>)
 * with an animated vector scene, a short plain-English hook, and exactly
 * four measure tiles + four steps. See 00_SETUP_run_this_first.md for the
 * full rationale.
 *
 * Registry starts empty. Each of the 9 Great Warrior Mission games gets its
 * own entry added by a follow-up prompt — until a game's id appears here,
 * <GameShell> keeps rendering the old <MissionBasicInfoLayer> for it.
 */

export type MissionScene = 'water' | 'floor' | 'arena';

export interface MissionMeasure {
  key: string;
  value: string;
  note: string;
}

export interface MissionStep {
  title: string;
  detail: string;
}

/**
 * Optional plain-English explanation of how a level speeds up, shown under the
 * measure tiles in the "The mission" tab. Only games whose difficulty ramps on
 * a clock need this — omit it everywhere else and nothing renders.
 */
export interface MissionRamp {
  label: string;
  rows: readonly { at: string; text: string }[];
  tail: string;
}

export interface MissionIntro {
  scene: MissionScene;
  /** [accent, accentSoft, accentBorder] — re-points the screen accent per mission */
  accent: readonly [string, string, string];
  /** For the arena scene only: the four hip angles in degrees, low to high. */
  kickAngles?: readonly [number, number, number, number];
  chapter: string; // e.g. 'Mission 1 of 5'
  title: string; // mission name
  subtitle: string; // level line
  level: 1 | 2 | 3;
  chips: readonly [string, string, string]; // outcome, duration, posture
  hook: { lead: string; rest: string }; // lead is bolded; 3-4 sentences total
  forge: { item: string; rest: string }; // item is bolded
  measures: readonly MissionMeasure[]; // exactly 4
  steps: readonly MissionStep[]; // exactly 4
  /** Optional — renders under the measure tiles when present. */
  ramp?: MissionRamp;
}

export const AQUA = ['#22D3EE', 'rgba(34,211,238,.13)', 'rgba(34,211,238,.32)'] as const;
export const AMBER = ['#FFB547', 'rgba(255,181,71,.12)', 'rgba(255,181,71,.30)'] as const;
export const GREEN = ['#4ADE80', 'rgba(74,222,128,.12)', 'rgba(74,222,128,.30)'] as const;

export const MISSION_INTRO: Record<string, MissionIntro> = {
  'fish-tap-l1': {
    scene: 'water',
    accent: AQUA,
    chapter: 'Mission 1 of 5',
    title: 'Pearl Spot Hunt',
    subtitle: 'Level 1 · The shallow water',
    level: 1,
    chips: ['Reflex score + Muscle Age', '30 seconds', 'Sit or stand'],
    hook: {
      lead: 'The King cannot pay his army.',
      rest: 'The pearls that will pay for it are out in the Sunderbans, carried by the fish. Reach out and catch a fish with your hand. Catch five of the same colour and a pearl breaks loose into the water — then catch the pearl too, before it drifts away. You get 30 seconds.',
    },
    forge: {
      item: 'The Mukut',
      rest: " — the King's crown of pearls, built one level at a time. Level 1 lays the first row, and gives your reflex its first honest reading: how quickly your hand moves once your eye has found the fish.",
    },
    measures: [
      { key: 'Checks', value: 'Hand speed', note: 'How fast your hands answer your eyes' },
      { key: 'Gets busier', value: 'Every 10s', note: '1 fish a second, then 2, then 3 — and each one swims faster' },
      { key: 'You move', value: 'Arms only', note: 'Reach wide. You never touch the phone' },
      { key: 'You get', value: 'Reflex Muscle Age', note: 'A score out of 100, and a body age' },
    ],
    steps: [
      { title: 'Get both hands on screen', detail: 'Sit or stand about 1.5 m back, arms a little away from your body.' },
      { title: 'Move your hand onto a fish', detail: 'That catches it. The camera does the work — you never tap the phone.' },
      { title: 'Catch 5 fish of one colour', detail: 'A pearl breaks loose and drifts across the water. Catch it within 3 seconds or it is gone.' },
      { title: 'Do not slow down at the end', detail: 'The last 10 seconds are the busiest and count the most.' },
    ],
    ramp: {
      label: 'How the speed builds',
      rows: [
        { at: '0-10s', text: 'One fish a second, and each one takes 6 seconds to swim across. Easy to see, easy to reach.' },
        { at: '10-20s', text: 'Two fish a second, crossing in 4 seconds. You stop having time to plan a move.' },
        { at: '20-30s', text: 'Three fish a second, crossing in 2 seconds. This last stretch is where your real reflex shows.' },
      ],
      tail: 'Levels 2 and 3 keep the same 10-second steps, but every fish moves about twice as fast from the very first second.',
    },
  },
  'fish-tap-l2': {
    scene: 'water',
    accent: AQUA,
    chapter: 'Mission 1 of 5',
    title: 'Pearl Spot Hunt',
    subtitle: 'Level 2 · Under the tree roots',
    level: 2,
    chips: ['Reflex score + Muscle Age', '30 seconds', 'Sit or stand'],
    hook: {
      lead: 'You swim deeper, under the roots of the drowned trees.',
      rest: 'Down here the fish stop being easy. They come at you from the left and the right at the same time, and big grey ones move among them. Catch five of one colour, or three greys, and a pearl breaks loose — then catch the pearl before it drifts away. Still 30 seconds.',
    },
    forge: {
      item: 'The Mukut',
      rest: ' — the second row of the crown. What grows here is not only pearls: it is how fast you react when you cannot predict which side to look at.',
    },
    measures: [
      { key: 'Checks', value: 'Watching both sides', note: 'Two edges of the screen at once' },
      { key: 'New here', value: 'Fish from both sides', note: 'Not just one side any more' },
      { key: 'Worth double', value: 'The big grey fish', note: 'Three greys = one pearl' },
      { key: 'You get', value: 'Reflex Muscle Age', note: 'Speed when things get messy' },
    ],
    steps: [
      { title: 'Get both hands on screen', detail: '1.5 m back, hands clearly visible, room reasonably lit.' },
      { title: 'Watch the left and the right', detail: 'From the first second. Fish now come from both edges.' },
      { title: 'Go for the big grey fish first', detail: 'They are worth double, and catching three of them breaks a pearl loose.' },
      { title: 'Reach in front of the pearl', detail: 'It moves in a curve and disappears after 3 seconds.' },
    ],
    ramp: {
      label: 'How the speed builds',
      rows: [
        { at: '0-10s', text: 'One fish a second, crossing in 4 seconds — already the hardest speed Level 1 ever reached.' },
        { at: '10-20s', text: 'Two fish a second, crossing in 2 seconds, arriving from both edges at once.' },
        { at: '20-30s', text: 'Three fish a second, crossing in 1 second, with grey fish still coming throughout.' },
      ],
      tail: 'Level 3 holds this same speed but opens all four edges, so there is no safe side left to watch.',
    },
  },
  'fish-tap': {
    scene: 'water',
    accent: AQUA,
    chapter: 'Mission 1 of 5',
    title: 'Pearl Spot Hunt',
    subtitle: 'Level 3 · Where the river meets the sea',
    level: 3,
    chips: ['Reflex score + Muscle Age', '30 seconds', 'Sit or stand'],
    hook: {
      lead: 'This is where the Ganga finally meets the sea.',
      rest: 'The water is rough and fish come at you from all four edges at their fastest. Five of one colour or three greys still breaks a pearl loose, but here a pearl sinks in two seconds. After 15 seconds three huge black fish arrive — your hands cannot touch them, so you hit them with your head.',
    },
    forge: {
      item: 'The Mukut',
      rest: ' — the crown is closed here. Level 3 is the full reflex test: four edges, the quickest fish, the shortest pearls. Finish it and you have both the crown and your complete Reflex Muscle Age.',
    },
    measures: [
      { key: 'Checks', value: 'Fast choices', note: 'Right target, right body part, no pausing' },
      { key: 'New here', value: 'Fish from 4 sides', note: 'Top, bottom, left and right' },
      { key: 'Big prize', value: 'Black fish', note: 'Each one gives 10 pearls at once' },
      { key: 'You get', value: 'Reflex Muscle Age', note: 'Speed that holds up when you are tired' },
    ],
    steps: [
      { title: 'Get your head and hands on screen', detail: 'You need all three this time, so stand back a little more.' },
      { title: 'Watch all four edges', detail: 'Fish now come in from every side, not just one.' },
      { title: 'At 15 seconds, watch for the warning', detail: 'Three black fish are coming.' },
      { title: 'Hit the black fish with your head', detail: 'Your hands will not work on them. Pearls now last only 2 seconds.' },
    ],
    ramp: {
      label: 'How the speed builds',
      rows: [
        { at: '0-10s', text: 'One fish a second, crossing in 4 seconds — but now it can enter from any of the four edges.' },
        { at: '10-20s', text: 'Two fish a second, crossing in 2 seconds. The first black fish surfaces at 15 seconds.' },
        { at: '20-30s', text: 'Three fish a second, crossing in 1 second, with more black fish at 18 and 21 seconds.' },
      ],
      tail: 'This is the fastest the hunt ever gets, and pearls last only 2 seconds here — a pearl you notice late is a pearl you lose.',
    },
  },
  'great-warrior-l1': {
    scene: 'arena',
    accent: AMBER,
    kickAngles: [61.5, 74.2, 86.1, 97.8],
    chapter: 'Mission 4 of 5',
    title: 'Smash of a Soldier',
    subtitle: 'Level 1 · Meythari, the body stage',
    level: 1,
    chips: ['Flexibility score + Muscle Age', '20 seconds', 'Standing'],
    hook: {
      lead: 'The armour room is locked, and the master will not open it for effort.',
      rest: 'Armour on a body that cannot move is not protection — it is just weight. Four balls float in front of you, from knee height to belly height, sized to your own body. Kick all four with one leg and waste nothing, and the doors open.',
    },
    forge: { item: 'The Varman', rest: ' — your armour. Leg guards here, chest plate next, helmet last.' },
    measures: [
      { key: 'Checks', value: 'How high your leg goes', note: 'Hip movement, with control' },
      { key: 'Also checks', value: 'Your standing leg', note: 'Balance while the other leg works' },
      { key: 'The ladder', value: 'Knee to belly', note: 'Four heights, sized to you' },
      { key: 'You get', value: 'Flexibility Muscle Age', note: 'Left and right scored separately' },
    ],
    steps: [
      { title: 'Clear 2 metres of floor', detail: 'Stand so your whole body, head to feet, is on screen. Keep a chair nearby.' },
      { title: 'Kick straight up at the lowest ball', detail: 'A slow, controlled lift. Do not swing your leg wildly.' },
      { title: 'Go up the stack one by one', detail: 'Knee, low, middle, belly. Bring the leg down gently each time.' },
      { title: 'Keep your body straight', detail: 'Leaning back to reach higher is spotted, and it costs you points.' },
    ],
  },
  'great-warrior-l2': {
    scene: 'arena',
    accent: AMBER,
    kickAngles: [73.5, 86.7, 99.8, 113.5],
    chapter: 'Mission 4 of 5',
    title: 'Smash of a Soldier',
    subtitle: 'Level 2 · Kolthari, the weapon stage',
    level: 2,
    chips: ['Flexibility score + Muscle Age', '20 seconds', 'Standing'],
    hook: {
      lead: 'This is the stage where a student is finally handed a weapon',
      rest: '— and learns that the weapon can only do what the body can already do. The balls have moved up: thigh to chest. Clear all four cleanly and a chest plate drops down at chest height, hung exactly where only a body that just proved itself can reach.',
    },
    forge: { item: 'The Varman', rest: ' — the chest plate of your armour.' },
    measures: [
      { key: 'Checks', value: 'A bigger hip range', note: 'Higher than Level 1 asked for' },
      { key: 'Also checks', value: 'Hamstring length', note: 'How far the back of your leg opens' },
      { key: 'The ladder', value: 'Thigh to chest', note: 'The top balls now score the most' },
      { key: 'You get', value: 'Flexibility Muscle Age', note: 'A big left-right gap is worth noticing' },
    ],
    steps: [
      { title: 'Get your whole body on screen', detail: '2 metres of clear floor, and a wall or chair within reach.' },
      { title: 'Kick up the taller stack', detail: 'Thigh, low, middle, chest. Control the leg on the way down.' },
      { title: 'Do not waste a single kick', detail: 'Only a clean set of four opens the armour room.' },
      { title: 'Now do the other leg', detail: 'Stand still for the recalibration, then repeat.' },
    ],
  },
  'high-kick': {
    scene: 'arena',
    accent: AMBER,
    kickAngles: [97.8, 113.0, 131.0, 158.0],
    chapter: 'Mission 4 of 5',
    title: 'Smash of a Soldier',
    subtitle: 'Level 3 · Angathari, the metal stage',
    level: 3,
    chips: ['Flexibility score + Muscle Age', '20–41 seconds', 'Standing'],
    hook: {
      lead: 'The top ball is at your forehead.',
      rest: 'Only a real master kicks that high, and that is the height the armour room finally gives up a helmet. Clear all four on both legs and the war horn sounds — the doors open and ten pieces of titanium drop, one after another, left and right.',
    },
    forge: { item: 'The Varman', rest: ' — the helmet, and the full armour room if you earn the rush.' },
    measures: [
      { key: 'Checks', value: 'Your highest kick', note: 'Forehead height, held under control' },
      { key: 'Also checks', value: 'Balance at full height', note: 'Staying steady where flexibility runs out' },
      { key: 'The ladder', value: 'Belly to forehead', note: 'Top ball is worth 5× the bottom one' },
      { key: 'You get', value: 'Flexibility Muscle Age', note: 'Plus the 15-second rush, if both legs go clean' },
    ],
    steps: [
      { title: 'Get your whole body on screen', detail: 'Balance matters more than height here. Chair within reach.' },
      { title: 'Work up the stack', detail: 'Belly, chest, shoulder, forehead. Never throw yourself at the top ball.' },
      { title: 'Go clean on both legs', detail: 'That is the only thing that opens the 15-second rush.' },
      { title: 'In the rush, swap legs', detail: 'Pieces drop left and right. Use whichever leg is closer.' },
    ],
  },
  'chuvadukal-footwork-l1': {
    scene: 'floor',
    accent: GREEN,
    chapter: 'Mission 3 of 5',
    title: 'Boots on Ground',
    subtitle: 'Level 1 · Vatta Chuvadu, the circle step',
    level: 1,
    chips: ['Reflex score + Muscle Age', '30 seconds', 'Standing'],
    hook: {
      lead: 'You have gold and you have a shield. Neither helps if you cannot reach the fight.',
      rest: 'You are standing in a training pit of packed red mud, where fighters are taught their feet long before their hands. Green targets light up in a ring around you for 30 seconds. Step on every one without losing your balance.',
    },
    forge: { item: 'The Paduka', rest: ' — titanium boots. Nothing else will grip a wet mountain rock at 4 in the morning.' },
    measures: [
      { key: 'Checks', value: 'Foot speed', note: 'How fast your feet answer a target' },
      { key: 'Also checks', value: 'Shifting your weight', note: 'Loading one leg, then the other, quickly' },
      { key: 'The pattern', value: 'A ring around you', note: 'The targets turn — you should not' },
      { key: 'You get', value: 'Reflex Muscle Age', note: 'Better footwork and steadier weight changes' },
    ],
    steps: [
      { title: 'Clear 2 metres and move furniture', detail: 'Stand so your whole body is on screen.' },
      { title: 'Step on a glowing target', detail: 'Feet only. You cannot bend down and use your hands.' },
      { title: 'Beat the 3-second clock', detail: 'Each target stays for 3 seconds, then it is gone.' },
      { title: 'Get 5 in a row', detail: 'That gives you a titanium orb. One miss and the count starts again.' },
    ],
  },
  'chuvadukal-footwork-l2': {
    scene: 'floor',
    accent: GREEN,
    chapter: 'Mission 3 of 5',
    title: 'Boots on Ground',
    subtitle: 'Level 2 · Neeta Chuvadu, the straight step',
    level: 2,
    chips: ['Reflex score + Muscle Age', '30 seconds', 'Standing'],
    hook: {
      lead: 'The straight step is how a fighter crosses the pit in two strides.',
      rest: 'But the ground is no longer safe — the enemy has hidden red traps in the mud. Stepping on a red costs you no points at all. It only breaks your run of 5, and that run is the thing that pays you in titanium.',
    },
    forge: { item: 'The Paduka', rest: ' — every clean run of five pulls more metal out of the ground.' },
    measures: [
      { key: 'Checks', value: 'How far you step', note: 'The targets now sit properly far out' },
      { key: 'Also checks', value: 'Hip movement', note: 'Long steps taken quickly' },
      { key: 'New here', value: '12 red traps', note: 'No points lost — they only break your run' },
      { key: 'You get', value: 'Reflex Muscle Age', note: 'Longer stride and steadier landings' },
    ],
    steps: [
      { title: 'Give yourself room', detail: 'Targets are wider and further out. You need a real, long step.' },
      { title: 'Step on the green ones', detail: 'Either foot. Feet only, same as before.' },
      { title: 'Never step on a red', detail: 'Leave it alone and it disappears by itself, costing you nothing.' },
      { title: 'Protect your run of 5', detail: 'Five clean greens in a row is one titanium orb.' },
    ],
  },
  'chuvadukal-footwork': {
    scene: 'floor',
    accent: GREEN,
    chapter: 'Mission 3 of 5',
    title: 'Boots on Ground',
    subtitle: 'Level 3 · Kon Chuvadu, the diagonal step',
    level: 3,
    chips: ['Reflex score + Muscle Age', '30 seconds', 'Standing'],
    hook: {
      lead: 'Nothing stands still now.',
      rest: 'Every target slides across you at an angle, and it is built that way on purpose — a fighter who moves to a rhythm is a fighter you can time. Step where the target is going, not where it is. Then get back to your centre and go again.',
    },
    forge: { item: 'The Paduka', rest: ' — the last orbs, and your boots are finished.' },
    measures: [
      { key: 'Checks', value: 'Moving at angles', note: 'Not just forward, back, left, right' },
      { key: 'Also checks', value: 'Getting steady again', note: 'How fast you find your balance' },
      { key: 'New here', value: 'Everything moves', note: 'Greens, reds and orbs all slide' },
      { key: 'You get', value: 'Reflex Muscle Age', note: 'Sharper turns and quicker recovery' },
    ],
    steps: [
      { title: 'Stand wide with clear floor', detail: 'Whole body on screen, nothing under your feet.' },
      { title: 'Watch which way it slides', detail: 'Every target moves at an angle for its 3 seconds.' },
      { title: 'Step where it is going', detail: 'Meet the target. Do not chase where it was.' },
      { title: 'Reds still break your run', detail: 'Step around them. There is no final rush — stay balanced.' },
    ],
  },
};

export function getMissionIntro(gameId: string): MissionIntro | undefined {
  return MISSION_INTRO[gameId];
}
