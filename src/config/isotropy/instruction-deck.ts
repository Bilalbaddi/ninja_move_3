/**
 * instruction-deck.ts — what the instruction cards say, for the five
 * activities. Same contract as the reference
 * (kriya-v3-main/src/config/isotropy/instruction-deck.ts) so the ported
 * `instruction-cards.tsx` reads it unchanged; only the DECKS table differs.
 *
 * Rules every deck keeps: at most MAX_INSTRUCTION_CARDS cards, no digit other
 * than the round length, no clinical claim, only existing CardMotion values.
 */
import { getGameConfig } from '@/config/games';
import { activityParam } from '@/config/isotropy/five-activities';

/** The most cards any deck will ever show. */
export const MAX_INSTRUCTION_CARDS = 6;
/** How long each card holds the screen, in ms. */
export const INSTRUCTION_CARD_MS = 2800;

/** Which micro-animation the figure beside a card runs (the reference's set). */
export type CardMotion =
  | 'approach'
  | 'jump'
  | 'squat'
  | 'clock'
  | 'read'
  | 'tap'
  | 'kick'
  | 'hold'
  | 'reach'
  | 'head'
  | 'eyes'
  | 'paddle'
  | 'feetUp'
  | 'sitHold'
  | 'pluck'
  | 'liftPluck'
  | 'ridgeTurn'
  | 'sideStep'
  | 'sideLeap'
  | 'walk'
  | 'curl'
  | 'wallPush'
  | 'kneePush'
  | 'fullPush';

/** One card. */
export interface InstructionCard {
  id: string;
  eyebrow: string;
  headline: string;
  detail: string;
  cue?: string;
  motion: CardMotion;
  /**
   * How long this card holds the screen, ms, when its demonstration needs
   * longer than `INSTRUCTION_CARD_MS` to show (a slow-motion stroke, a run of
   * strokes). Absent means `INSTRUCTION_CARD_MS`.
   */
  ms?: number;
}

type TeachingDeck = {
  teach: readonly InstructionCard[];
  lengthHeadline: string;
  lengthDetail: string;
  reads: string;
  /** How long the length card holds, for a deck whose 3D clip gives it a chapter. */
  lengthMs?: number;
  /** How long the "what we read" card holds, likewise. */
  readsMs?: number;
};

/** Cap a deck at MAX_INSTRUCTION_CARDS. */
export function capDeck(cards: readonly InstructionCard[]): InstructionCard[] {
  return cards.slice(0, MAX_INSTRUCTION_CARDS);
}

function lengthCardFor(headline: string, detail: string, ms?: number): InstructionCard {
  return { id: 'length', eyebrow: 'How long', headline, detail, motion: 'clock', ...(ms ? { ms } : {}) };
}

function readsCardFor(gameId: string, reads: string, ms?: number): InstructionCard {
  const config = getGameConfig(gameId);
  return {
    id: 'reads',
    eyebrow: 'What we read',
    headline: (config && activityParam(config)) ?? 'Your movement',
    detail: reads,
    motion: 'read',
    ...(ms ? { ms } : {}),
  };
}

const LENGTH_30 = {
  lengthHeadline: '30 seconds',
  lengthDetail: 'One go. It starts on its own once you are in frame.',
} as const;

const NAGADA_DUEL: TeachingDeck = {
  teach: [
    { id: 'beat', eyebrow: 'How it works', headline: 'Answer the beat', detail: 'Low beat: drop to your forearms, one arm at a time. High beat: push back up to your hands.', motion: 'squat' },
    { id: 'start', eyebrow: 'Where you start', headline: 'Plank, arms straight', detail: 'Whole body in frame. Toes tucked or knees down, back neutral.', motion: 'hold' },
    { id: 'decoy', eyebrow: 'Watch for this', headline: 'Hold on a decoy', detail: 'Moving on a decoy breaks your clean streak.', motion: 'hold' },
    { id: 'storm', eyebrow: 'Partway through', headline: 'The spark storm', detail: 'A short burst of rapid beats. Stay with it.', motion: 'squat' },
  ],
  ...LENGTH_30,
  reads: 'How fast your body answers a beat you have just heard or seen.',
};

const LIVING_ROOT_BRIDGE: TeachingDeck = {
  teach: [
    { id: 'step', eyebrow: 'How it works', headline: 'Heel down, toes up', detail: 'Plant your heel on each glowing mark with your toes lifted clear.', motion: 'hold' },
    { id: 'frame', eyebrow: 'Where you stand', headline: 'Feet in frame', detail: 'Stand back until the camera sees you down to your feet.', motion: 'approach' },
    { id: 'wet', eyebrow: 'Watch for this', headline: 'Step past wet roots', detail: 'A dark, glistening mark breaks your clean streak.', motion: 'hold' },
    { id: 'pace', eyebrow: 'What matters', headline: 'No rush', detail: 'Hold each step a moment. The rain and mist never change your score.', motion: 'hold' },
  ],
  ...LENGTH_30,
  reads: 'How steadily you place and hold each step.',
};

const MALLAKHAMB_POLE: TeachingDeck = {
  teach: [
    { id: 'lift', eyebrow: 'How it works', headline: 'Lift to the line', detail: 'When the glowing line appears, raise your hips to meet it and hold.', motion: 'squat' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Side-on, on the floor', detail: 'Hands and feet planted. Turn the camera so it sees you from the side.', motion: 'approach' },
    { id: 'sag', eyebrow: 'Watch for this', headline: 'Do not sag', detail: 'Hips that drop below the line during a hold do not score.', motion: 'hold' },
    { id: 'exhibition', eyebrow: 'In the last stretch', headline: 'The exhibition', detail: 'Holds get longer and count for more. Lower with control between them.', motion: 'hold' },
  ],
  ...LENGTH_30,
  reads: 'How steadily you lift your hips and keep them level.',
};

const KABADDI_RAIDERS: TeachingDeck = {
  teach: [
    { id: 'tuck', eyebrow: 'How it works', headline: 'Knees to the marker', detail: 'Draw your knees toward your chest and curl your hips just off the floor. Lower slowly. Your feet stay off the floor.', motion: 'kick' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'On your back, legs lifted', detail: 'Lie side-on to the camera. Knees bent and together, lifted above your hips, shins level with the floor.', motion: 'approach' },
    { id: 'flat', eyebrow: 'Watch for this', headline: 'Shoulders stay flat', detail: 'Rocking with your upper body means the tuck does not count.', motion: 'hold' },
    { id: 'raid', eyebrow: 'In the last stretch', headline: 'The final raid', detail: 'Quick tucks that count for more. Lower with control between them.', motion: 'kick' },
  ],
  ...LENGTH_30,
  reads: 'How far and how cleanly your hips curl your knees up.',
};

// Six teaching cards, each with its own 3D chapter (`clips/bhangra-kickback.ts`'s
// BHANGRA_CHAPTERS) and a duration long enough to show it. Six fills the cap, so
// this deck has no length or "what we read" card.
const BHANGRA_KICKBACK: TeachingDeck = {
  teach: [
    { id: 'kick', eyebrow: 'How it works', headline: 'Kick to the marker', detail: 'When the marker glows behind you, swing that bent leg back and up to meet it, then lower it slowly.', motion: 'kick', ms: 5800 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Side-on, hands on a chair', detail: 'Stand tall, feet apart, side-on to the camera. Rest your hands on a chair in front of you.', motion: 'approach', ms: 3500 },
    { id: 'move', eyebrow: 'The move', headline: 'Bend, then drive back', detail: 'Bend your knee to lift your foot, then push the bent leg back and up. Keep the knee bent.', motion: 'kick', ms: 6400 },
    { id: 'return', eyebrow: 'The return', headline: 'Lower it slowly', detail: 'Bring the leg back under your hip and set your foot down softly. Then switch legs.', motion: 'kick', ms: 4700 },
    { id: 'tall', eyebrow: 'Watch for this', headline: 'Stay tall', detail: 'Do not lean forward or push your hips forward. Only the leg moves.', motion: 'hold', ms: 3400 },
    { id: 'score', eyebrow: 'How you score', headline: 'Three clean kicks, one dhol beat', detail: 'Alternate legs and keep every kick controlled. The dhol speeds up for the Baisakhi beat.', motion: 'clock', ms: 13200 },
  ],
  ...LENGTH_30,
  reads: 'How far your leg travels back, and how cleanly it returns.',
};

const GHAT_AKHADA: TeachingDeck = {
  teach: [
    { id: 'press', eyebrow: 'How it works', headline: 'Chest to the print', detail: 'When the amber handprint glows, lower your chest to it, then push back up.', motion: 'squat' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Diamond-hand plank', detail: 'Hands together under your chest, whole body in view, hips level with your shoulders.', motion: 'hold' },
    { id: 'decoy', eyebrow: 'Watch for this', headline: 'Skip the dim print', detail: 'A fainter, shallower print is a decoy. Pressing it breaks your streak.', motion: 'eyes' },
    { id: 'guru', eyebrow: 'In the last stretch', headline: 'The guru\'s challenge', detail: 'Keep your streak alive to 0:20 and the guru calls quick reps. Stay full depth.', motion: 'squat' },
  ],
  ...LENGTH_30,
  reads: 'How fully and cleanly you press through each rep.',
};

const SONMARG_SNOW_SIGNAL: TeachingDeck = {
  teach: [
    { id: 'sweep', eyebrow: 'How it works', headline: 'Sweep the arc', detail: 'When the pale-blue arc lights, sweep both arms from your hips up overhead and back down.', motion: 'reach' },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Room overhead', detail: 'Face the camera, whole body in view, arms relaxed. Leave space above your head.', motion: 'approach' },
    { id: 'decoy', eyebrow: 'Watch for this', headline: 'Leave the half arc', detail: 'A dimmer arc at half height is a decoy. Tracing it breaks your streak.', motion: 'eyes' },
    { id: 'rush', eyebrow: 'In the last stretch', headline: 'The snowstorm rush', detail: 'At 0:20 the sky flashes white. Quick full sweeps, no decoys.', motion: 'reach' },
  ],
  ...LENGTH_30,
  reads: 'How far your arms travel overhead, and how fully they come back down.',
};

const FLAMINGO_WATCH_RANN: TeachingDeck = {
  teach: [
    { id: 'reach', eyebrow: 'How it works', headline: 'Hinge and reach', detail: 'On one leg, hinge from the hip and reach the glowing salt-mark with your opposite hand.', motion: 'reach' },
    { id: 'hold', eyebrow: 'Then', headline: 'Hold, then rise', detail: 'Hold the reach for a full second, then rise back up before the next mark.', motion: 'hold' },
    { id: 'foot', eyebrow: 'Watch for this', headline: 'Foot stays up', detail: 'Keep the lifted foot off the floor and the standing foot still. The marks wait for you.', motion: 'hold' },
    { id: 'switch', eyebrow: 'Halfway', headline: 'Then the other leg', detail: 'Right leg first. After a short break, the same on your left leg.', motion: 'clock' },
  ],
  lengthHeadline: '20 seconds',
  lengthDetail: 'Ten seconds on each leg. It starts on its own once you are in frame.',
  reads: 'How steady you stay on one leg while you hinge and reach.',
};

const PUGMARK_TRAIL: TeachingDeck = {
  teach: [
    { id: 'reach', eyebrow: 'How it works', headline: 'Reach and hold', detail: 'Reach one hand to the mark ahead and the opposite foot to the mark behind. Hold 3 seconds.', motion: 'reach' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Hands and knees', detail: 'Back flat like a tabletop, your whole body in view.', motion: 'approach' },
    { id: 'hips', eyebrow: 'Watch for this', headline: 'Hips stay square', detail: 'Keep both hips level. Turning or sagging breaks the hold.', motion: 'hold' },
    { id: 'alarm', eyebrow: 'At any moment', headline: 'The alarm call', detail: 'A langur may call out. Hold your form and do not react.', motion: 'head' },
  ],
  ...LENGTH_30,
  reads: 'How still your trunk stays while you reach and hold.',
};

const KONARK_WHEEL: TeachingDeck = {
  teach: [
    { id: 'switch', eyebrow: 'How it works', headline: 'Knees to the mark', detail: 'When a mark lights at knee height, turn both knees toward it. Then the other side.', motion: 'squat' },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Grounded stance', detail: 'Knees bent, feet apart, facing the camera, whole body in view.', motion: 'approach' },
    { id: 'still', eyebrow: 'Watch for this', headline: 'Shoulders stay still', detail: 'A switch only counts if your shoulders stay level while your knees move.', motion: 'hold' },
    { id: 'utsav', eyebrow: 'In the last stretch', headline: 'The Utsav', detail: 'At 0:20 the temple bells ring. Marks on both sides: cross fully, and quickly.', motion: 'squat' },
  ],
  ...LENGTH_30,
  reads: 'How freely your knees switch while your upper body stays still.',
};

const JASMINE_STRINGERS_MADURAI: TeachingDeck = {
  teach: [
    { id: 'catch', eyebrow: 'How it works', headline: 'Spread, then fist', detail: 'As a bud falls, spread your fingers wide. Close to a full fist as it lands.', motion: 'tap' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Hands in view', detail: 'Sit or stand. Hold one or both hands up, clearly lit.', motion: 'approach' },
    { id: 'decoy', eyebrow: 'Watch for this', headline: 'Leave the wilted bud', detail: 'A duller, wilted bud is a decoy. Catching it breaks your streak.', motion: 'eyes' },
    { id: 'rush', eyebrow: 'In the last stretch', headline: 'The Thousand-Petal Rush', detail: 'At 0:20 the basket tips. Quick, full catches for 8 seconds.', motion: 'tap' },
  ],
  ...LENGTH_30,
  reads: 'How fully your fingers open and close.',
};

const RAS_LILA_MANIPUR: TeachingDeck = {
  teach: [
    { id: 'glide', eyebrow: 'How it works', headline: 'Glide to the lamp', detail: 'A lamp lights near your face or further away. Glide your chin straight toward it.', motion: 'head' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Face the camera', detail: 'Sit or stand, with your head and shoulders in view.', motion: 'approach' },
    { id: 'level', eyebrow: 'Watch for this', headline: 'No tilt, no turn', detail: 'A glide only counts if your head stays on the centre line.', motion: 'head' },
    { id: 'finale', eyebrow: 'In the last stretch', headline: 'The Ras Lila Finale', detail: 'At 0:20 the music swells. Quick glides, held even more precisely.', motion: 'head' },
  ],
  ...LENGTH_30,
  reads: 'How smoothly your neck glides while your head stays level.',
};

const BAISAKHI_HARVEST: TeachingDeck = {
  teach: [
    { id: 'slide', eyebrow: 'How it works', headline: 'Slide low to the mark', detail: 'When a mark lights at squat depth on one side, slide low toward it. Then the other side.', motion: 'squat' },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Feet apart, facing you', detail: 'Whole body in view. Keep a wall or chair within reach.', motion: 'approach' },
    { id: 'depth', eyebrow: 'Watch for this', headline: 'Full depth only', detail: 'A shallow, half-bent slide lands on the dim decoy mark and does not count.', motion: 'squat' },
    { id: 'rush', eyebrow: 'In the last stretch', headline: 'The Golden Harvest Rush', detail: 'At 0:20 the dhol rolls. Marks on both sides: slide fully across, full depth.', motion: 'squat' },
  ],
  ...LENGTH_30,
  reads: 'How low and evenly you slide from side to side.',
};

// Six teaching cards, each with its own 3D chapter (`clips/bihu-boat-race.ts`'s
// BIHU_CHAPTERS) and a duration long enough to show it. Six fills the cap, so
// this deck has no length or "what we read" card.
const BIHU_BOAT_RACE: TeachingDeck = {
  teach: [
    { id: 'stroke', eyebrow: 'How it works', headline: 'Reach, then row', detail: 'When the oar handle glows, reach for it with straight arms, then pull your elbows back to your hips.', motion: 'reach', ms: 5800 },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Face down, arms out front', detail: 'Lie face down, side-on to the camera. Legs straight and relaxed. Arms straight ahead, just off the floor.', motion: 'approach', ms: 3500 },
    { id: 'move', eyebrow: 'The move', headline: 'Drive the elbows home', detail: 'Bend your elbows and pull them back toward your hips, slow and controlled.', motion: 'reach', ms: 5600 },
    { id: 'return', eyebrow: 'The return', headline: 'Glide back to full reach', detail: 'Straighten your arms forward again until they are fully extended.', motion: 'reach', ms: 3600 },
    { id: 'still', eyebrow: 'Watch for this', headline: 'Only your arms move', detail: 'Legs, hips and chest stay relaxed on the floor. No jerking.', motion: 'hold', ms: 3200 },
    { id: 'score', eyebrow: 'How you score', headline: 'Five in rhythm, one river reed', detail: 'Keep every stroke in time. The pace picks up in the Final Stretch.', motion: 'clock', ms: 11400 },
  ],
  ...LENGTH_30,
  reads: 'How far your arms reach and how fully your elbows pull back.',
};

const NET_HAULERS_NEIL_ISLAND: TeachingDeck = {
  teach: [
    { id: 'pull', eyebrow: 'How it works', headline: 'Elbows back', detail: 'When the rope-loop glows, pull both elbows back past your sides.', motion: 'reach' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Arms forward, ready', detail: 'Stand or sit facing the camera, shoulders and arms in view.', motion: 'approach' },
    { id: 'reset', eyebrow: 'Then', headline: 'Reach to reset', detail: 'Reach forward again. A pull counts only when both parts are done.', motion: 'reach' },
    { id: 'tide', eyebrow: 'In the last stretch', headline: 'The Tide Turn', detail: 'At 0:20 the crew calls it. Eight quick heaves, each worth more.', motion: 'reach' },
  ],
  ...LENGTH_30,
  reads: 'How far your shoulders draw back, and how fully you reach forward again.',
};

const ZANSKAR_ICE_CROSSING: TeachingDeck = {
  teach: [
    { id: 'march', eyebrow: 'How it works', headline: 'March to the mark', detail: 'Hold your hips up in a bridge. When a mark glows above one knee, lift that knee to it, then set the foot down.', motion: 'hold', ms: 6700 },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Bridge, side-on', detail: 'Lie on your back, side-on to the camera. Knees bent, feet flat, arms by your sides. Lift your hips.', motion: 'approach', ms: 3400 },
    { id: 'move', eyebrow: 'The move', headline: 'Knee up, hips still', detail: 'Lift one knee toward your chest, knee bent. Keep your hips up and level.', motion: 'hold', ms: 5200 },
    { id: 'return', eyebrow: 'The return', headline: 'Foot down, softly', detail: 'Lower the foot back to its spot, then lift the other knee.', motion: 'hold', ms: 3800 },
    { id: 'level', eyebrow: 'Watch for this', headline: 'Hips stay up', detail: 'If your hips sag below the bridge line, that march does not count.', motion: 'hold', ms: 4800 },
    { id: 'score', eyebrow: 'How you score', headline: 'Five clean marches, one ice crystal', detail: 'Keep your hips up the whole time. The wind picks up in the Frozen Crossing, so the marches come quicker.', motion: 'clock', ms: 16300 },
  ],
  ...LENGTH_30,
  reads: 'How steady your hips stay while your legs move.',
};

const MANGO_ORCHARDS_ANDHRA: TeachingDeck = {
  teach: [
    { id: 'pick', eyebrow: 'How it works', headline: 'Reach and pluck', detail: 'When a mango glows ahead, reach both arms fully forward, then bring them back.', motion: 'reach' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Arms relaxed', detail: 'Stand or sit facing the camera, shoulders and arms in view.', motion: 'approach' },
    { id: 'full', eyebrow: 'Watch for this', headline: 'Full reach only', detail: 'A half-stretch does not count. Straighten the arms all the way.', motion: 'reach' },
    { id: 'rush', eyebrow: 'In the last stretch', headline: 'The Monsoon Rush', detail: 'At 0:20 the wind shakes the fruit loose. Quick, full-reach catches.', motion: 'reach' },
  ],
  ...LENGTH_30,
  reads: 'How far forward your arms and shoulder blades reach.',
};

const YAKSHAGANA_COUNT: TeachingDeck = {
  teach: [
    { id: 'touch', eyebrow: 'How it works', headline: 'Thumb to the glow', detail: 'When a fingertip glows, touch it with your thumb before the light dims.', motion: 'tap' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'One hand in view', detail: 'Sit or stand. Hold one hand up, clearly lit.', motion: 'approach' },
    { id: 'order', eyebrow: 'Watch for this', headline: 'Keep the order', detail: 'Index, middle, ring, little, then again. A wrong finger breaks the streak.', motion: 'tap' },
    { id: 'beat', eyebrow: 'In the last stretch', headline: 'The performance beat', detail: 'At 0:20 the drum sounds. Fast, clean touches for 8 seconds.', motion: 'tap' },
  ],
  ...LENGTH_30,
  reads: 'How quickly and accurately your thumb meets each fingertip.',
};

const GAUR_DANCE_BASTAR: TeachingDeck = {
  teach: [
    { id: 'kick', eyebrow: 'How it works', headline: 'Kick to the mark', detail: 'A mark glows behind one heel. Kick that leg straight back and up to meet it.', motion: 'kick' },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Facing the camera', detail: 'Hips, legs and shoulders in view. Keep a wall or chair within reach.', motion: 'approach' },
    { id: 'straight', eyebrow: 'Watch for this', headline: 'Knee stays straight', detail: 'A bent knee or a low kick does not count. Lower with control.', motion: 'kick' },
    { id: 'festival', eyebrow: 'In the last stretch', headline: 'The Festival Circle', detail: 'At 0:20 the drums pick up. Eight quick kicks, each worth more.', motion: 'kick' },
  ],
  ...LENGTH_30,
  reads: 'How far your straight leg travels back and up.',
};

const KANDI_BEARERS_KEDARNATH: TeachingDeck = {
  teach: [
    { id: 'shrug', eyebrow: 'How it works', headline: 'Shrug to the light', detail: 'When the height bar glows, shrug both shoulders up to it, then settle down.', motion: 'hold' },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Stand tall', detail: 'Whole body in view, arms relaxed at your sides.', motion: 'approach' },
    { id: 'still', eyebrow: 'Watch for this', headline: 'Shoulders only', detail: 'Keep your arms still. Swinging them breaks the rep.', motion: 'hold' },
    { id: 'ascent', eyebrow: 'In the last stretch', headline: 'The Final Ascent', detail: 'At 0:20 the trail steepens. Quick, full shrugs to the top.', motion: 'hold' },
  ],
  ...LENGTH_30,
  reads: 'How fully and smoothly your shoulders lift and settle.',
};

// Six teaching cards, each with its own 3D chapter (`clips/stapu-champion-l1.ts`'s
// STAPU_L1_CHAPTERS) and a duration long enough to show it. Six fills the cap, so
// this deck has no length or "what we read" card.
const STAPU_CHAMPION_L1: TeachingDeck = {
  teach: [
    { id: 'tap', eyebrow: 'How it works', headline: 'Tap the glowing box', detail: 'Stand on one leg, hands on hips. Tap the glowing chalk box lightly with your toes, then bring your foot back.', motion: 'tap', ms: 8000 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'One leg, hands on hips', detail: 'Three metres back, whole body in view, a chair back within reach behind you. Right leg first.', motion: 'approach', ms: 4100 },
    { id: 'move', eyebrow: 'The move', headline: 'Reach, touch, come back', detail: 'A quick, light touch with your toes. No weight goes onto the tapping foot.', motion: 'tap', ms: 10700 },
    { id: 'cross', eyebrow: 'The other box', headline: 'Across the front', detail: 'The second box sits across the front of your standing leg. Pass your foot in front, tap, and come back.', motion: 'reach', ms: 5700 },
    { id: 'still', eyebrow: 'Watch for this', headline: 'Keep your standing foot still', detail: 'Hands stay on your hips and your standing foot stays planted. You may rest your toes between taps.', motion: 'hold', ms: 8000 },
    { id: 'swap', eyebrow: 'Halfway', headline: 'Five rounds, then swap legs', detail: 'Every clean tap slides your stone into the box. Then the same on your left leg.', motion: 'clock', ms: 20300 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'No clock runs. Take your time. It starts on its own once you are in frame.',
  reads: 'How steady your standing leg stays while your other foot reaches away.',
};

// Six teaching cards, each with its own 3D chapter (`clips/stapu-champion-l2.ts`'s
// STAPU_L2_CHAPTERS) and a duration long enough to show it. Six fills the cap, so
// this deck has no length or "what we read" card.
const STAPU_CHAMPION_L2: TeachingDeck = {
  teach: [
    { id: 'reach', eyebrow: 'How it works', headline: 'Reach for the glowing box', detail: 'Stand on one leg, hands on hips. A light toe tap with your other foot, then foot back.', motion: 'reach', ms: 6500 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Room on both sides', detail: 'Three metres back, whole body in view. Keep a chair back within reach, on your tapping-foot side.', motion: 'approach', ms: 5800 },
    { id: 'sink', eyebrow: 'The move', headline: 'Sink to reach further', detail: 'Bend your standing knee a little more, keep your hips level and your body tall, and touch lightly.', motion: 'tap', ms: 6100 },
    { id: 'grows', eyebrow: 'What changes', headline: 'The court grows', detail: 'Every clean tap moves that box further out. Your friends cheer each new farthest reach.', motion: 'tap', ms: 5800 },
    { id: 'misses', eyebrow: 'Watch for this', headline: 'Two misses close a box', detail: 'Cannot reach it? Bring your foot back without putting it down. Two misses in a row close that box.', motion: 'hold', ms: 13600 },
    { id: 'swap', eyebrow: 'Halfway', headline: 'Then swap legs', detail: 'When both boxes have closed, the same on your left leg. The court starts small again.', motion: 'clock', ms: 10000 },
  ],
  lengthHeadline: 'About 180 seconds',
  lengthDetail: 'No clock runs. Keep going until you cannot reach. It starts on its own once you are in frame.',
  reads: 'How far your free foot can reach while your standing leg stays steady.',
};

// Six teaching cards, each with its own 3D chapter (`clips/stapu-champion-l3.ts`'s
// STAPU_L3_CHAPTERS) and a duration long enough to show it. Six fills the cap, so
// this deck has no length or "what we read" card.
const STAPU_CHAMPION_L3: TeachingDeck = {
  teach: [
    { id: 'hop', eyebrow: 'How it works', headline: 'Hop into the glowing box', detail: 'On one leg, your other foot in the air, hands on hips. One hop in, hold still, one hop back.', motion: 'jump', ms: 8000 },
    { id: 'safe', eyebrow: 'Before you start', headline: 'Chair within reach', detail: 'Three metres back, on a floor that is not slippery. Not for a leg that has been sore lately.', motion: 'approach', ms: 6600 },
    { id: 'land', eyebrow: 'The move', headline: 'Soft knee, quiet landing', detail: 'Bend a little, push off, and land on the ball of your foot with a soft knee.', motion: 'jump', ms: 3500 },
    { id: 'hold', eyebrow: 'Then', headline: 'Land and hold still', detail: 'Stay steady for two seconds while the chalk ring fills, then hop back to the middle.', motion: 'hold', ms: 3900 },
    { id: 'up', eyebrow: 'Watch for this', headline: 'Free foot stays up', detail: 'Your other foot never touches down and your hands stay on your hips, from take-off to the hop back.', motion: 'hold', ms: 5500 },
    { id: 'swap', eyebrow: 'Halfway', headline: 'Then swap legs', detail: 'Five rounds on your right leg, then five on your left.', motion: 'clock', ms: 16800 },
  ],
  lengthHeadline: 'About 180 seconds',
  lengthDetail: 'No clock runs. Take your time between hops. It starts on its own once you are in frame.',
  reads: 'How cleanly you land on one leg, and how quickly you become still.',
};

// Every card, the length and "what we read" cards included, has its own 3D
// chapter (`clips/kathak-chakkar-l1.ts`'s KATHAK_L1_CHAPTERS, in this order)
// and holds long enough to show it.
const KATHAK_CHAKKAR_L1: TeachingDeck = {
  teach: [
    { id: 'turn', eyebrow: 'How it works', headline: 'Turn when the tabla calls', detail: 'Small steps on the spot, the way the voice calls. Listen: you will not always see the screen.', motion: 'head', ms: 9000 },
    { id: 'still', eyebrow: 'When it stops', headline: 'Feet together, hands joined', detail: 'The moment the tabla falls silent, join your hands at your chest and hold still.', motion: 'hold', ms: 6000 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Clear a circle of floor about one metre wide, chair within reach. Dizzy? Raise a hand to pause.', motion: 'approach', ms: 3400 },
    { id: 'half', eyebrow: 'This lesson', headline: 'Half turn, then back', detail: 'Turn until your back faces the phone and hold. On the next call, turn on round to the front.', motion: 'clock', ms: 10400 },
  ],
  lengthHeadline: 'About 210 seconds',
  lengthDetail: 'Six turns, three starting each way, with a rest between. Never a race.',
  reads: 'How steadily you turn, and how quickly you become still after.',
  lengthMs: 9800,
  readsMs: 6000,
};

// Every card, the length and "what we read" cards included, has its own 3D
// chapter (`clips/kathak-chakkar-l2.ts`'s KATHAK_L2_CHAPTERS, in this order)
// and holds long enough to show it.
const KATHAK_CHAKKAR_L2: TeachingDeck = {
  teach: [
    { id: 'turn', eyebrow: 'How it works', headline: 'All the way round', detail: 'Small steps on the spot, the way the voice calls, until you face the phone again.', motion: 'head', ms: 11900 },
    { id: 'bells', eyebrow: 'Tonight', headline: 'Ankle bells on', detail: 'They ring clean when you stop still, and jangle if you wobble.', motion: 'hold', ms: 3600 },
    { id: 'still', eyebrow: 'When it stops', headline: 'Feet together, hands joined', detail: 'The moment the tabla falls silent, join your hands at your chest and hold still.', motion: 'hold', ms: 6200 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Clear a circle of floor about one metre wide, chair within reach. Dizzy? Raise a hand to pause.', motion: 'approach', ms: 3400 },
  ],
  lengthHeadline: 'About 180 seconds',
  lengthDetail: 'Six full turns, three starting each way, with a rest between. Never a race.',
  reads: 'How steadily you turn all the way round, and how quickly you become still after.',
  lengthMs: 13900,
  readsMs: 6200,
};

// Every card, the length and "what we read" cards included, has its own 3D
// chapter (`clips/kathak-chakkar-l3.ts`'s KATHAK_L3_CHAPTERS, in this order)
// and holds long enough to show it.
const KATHAK_CHAKKAR_L3: TeachingDeck = {
  teach: [
    { id: 'turn', eyebrow: 'How it works', headline: 'One way, then the other', detail: 'All the way round in small steps, then straight back the other way when the tabla calls.', motion: 'head', ms: 19800 },
    { id: 'still', eyebrow: 'When it stops', headline: 'Feet together, hands joined', detail: 'The moment the tabla falls silent, join your hands at your chest and hold still.', motion: 'hold', ms: 7700 },
    { id: 'hall', eyebrow: 'Tonight', headline: 'A full hall', detail: 'Every steady finish lights a lamp. Six in a row bring the flower shower.', motion: 'clock', ms: 7900 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Clear a circle of floor about one metre wide, chair within reach. Dizzy? Raise a hand to pause.', motion: 'approach', ms: 3400 },
  ],
  lengthHeadline: 'About 240 seconds',
  lengthDetail: 'Six stage turns, three starting each way, with a rest between. Never a race.',
  reads: 'How steadily you turn both ways, and how quickly you become still after.',
  lengthMs: 22000,
  readsMs: 6200,
};

// Every card, the length and "what we read" cards included, has its own 3D
// chapter (`clips/mango-season-l1.ts`'s MANGO_L1_CHAPTERS, in this order)
// and holds long enough to show it (the jump's chapter plays at 0.6 speed).
const MANGO_SEASON_L1: TeachingDeck = {
  teach: [
    { id: 'pluck', eyebrow: 'How it works', headline: 'Jump for the mango', detail: 'A ripe mango glows just above your reach. Jump straight up from both feet and touch it with both hands.', motion: 'jump', ms: 4700 },
    { id: 'land', eyebrow: 'Then', headline: 'Land soft, hold still', detail: 'Land on both feet, knees soft, and freeze for two seconds. A steady landing turns the mango gold.', motion: 'hold', ms: 3100 },
    { id: 'basket', eyebrow: 'Into the basket', headline: 'Squat, hands at chest', detail: 'Sit back as onto a low stool until your hips reach your knees, then stand tall again.', motion: 'squat', ms: 4100 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Feet and raised hands in view, on a floor that is not slippery. Barefoot or in shoes, never socks.', motion: 'approach', ms: 3100 },
  ],
  lengthHeadline: 'About 90 seconds',
  lengthDetail: 'Three mangoes from the low branches, a breath between each. Never a race.',
  reads: 'How steadily you land a jump, and how well you control a squat.',
  lengthMs: 9800,
  readsMs: 12100,
};

// Level 2's cards play `clips/mango-season-l2.ts`'s MANGO_L2_CHAPTERS, in this
// order: Level 1's chapters on the five-mango timeline (the length card shows
// the third mango, the reads card the fifth and the ending).
const MANGO_SEASON_L2: TeachingDeck = {
  teach: [
    { id: 'pluck', eyebrow: 'How it works', headline: 'Jump for the mango', detail: 'The same jump as before: a ripe mango glows just above your reach. Jump from both feet and touch it with both hands.', motion: 'jump', ms: 4700 },
    { id: 'land', eyebrow: 'The monkeys are watching', headline: 'Land soft, hold still', detail: 'Land on both feet, knees soft, and freeze for two seconds. A steady landing turns it gold; a stumble, and a monkey snatches it.', motion: 'hold', ms: 3100 },
    { id: 'basket', eyebrow: 'Into the basket', headline: 'Squat, hands at chest', detail: 'Sit back as onto a low stool until your hips reach your knees, then stand tall again.', motion: 'squat', ms: 4100 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Feet and raised hands in view, on a floor that is not slippery. Barefoot or in shoes, never socks.', motion: 'approach', ms: 3100 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'Five mangoes from the heavy bough, a breath between each. Never a race.',
  reads: 'How steadily you land a jump, how well you control a squat, and whether that control lasts five times.',
  lengthMs: 9800,
  readsMs: 12100,
};

// Level 3's cards play `clips/mango-season-l3.ts`'s MANGO_L3_CHAPTERS, in this
// order: Level 1's chapters on the eight-mango timeline (the length card shows
// the fifth mango, the reads card the eighth and the rain).
const MANGO_SEASON_L3: TeachingDeck = {
  teach: [
    { id: 'pluck', eyebrow: 'How it works', headline: 'Jump for the mango', detail: 'The same jump as before: a ripe mango glows just above your reach. Jump from both feet and touch it with both hands.', motion: 'jump', ms: 4700 },
    { id: 'land', eyebrow: 'The rain is coming', headline: 'Land soft, hold still', detail: 'Land on both feet, knees soft, and freeze for two seconds. The clouds set the mood, never the pace: no need to hurry.', motion: 'hold', ms: 3100 },
    { id: 'basket', eyebrow: 'Into the basket', headline: 'Squat, hands at chest', detail: 'Sit back as onto a low stool until your hips reach your knees, then stand tall again.', motion: 'squat', ms: 4100 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Feet and raised hands in view, on a floor that is not slippery. Barefoot or in shoes, never socks.', motion: 'approach', ms: 3100 },
  ],
  lengthHeadline: 'About 200 seconds',
  lengthDetail: 'Eight mangoes, the last on the tree, a breath between each. Rest whenever you need to. Never a race.',
  reads: 'How steadily you land a jump, how well you control a squat, and whether that control lasts eight times.',
  lengthMs: 9800,
  readsMs: 12100,
};

// Level 1's cards play `clips/monsoon-lane-l1.ts`'s MONSOON_L1_CHAPTERS, in
// this order (the length card shows the second crossing, the reads card the
// last puddle and home). The words are Level 1's march on the spot; the clip
// still shows the earlier step-over and is to be redone for the march.
const MONSOON_LANE_L1: TeachingDeck = {
  teach: [
    { id: 'bar', eyebrow: 'How it works', headline: 'Knees above the water', detail: 'A water line appears across your legs on the screen. March on the spot, lifting each knee above it, one after the other.', motion: 'kick', ms: 5000 },
    { id: 'follow', eyebrow: 'Then', headline: 'Stay on the spot', detail: 'March at your own comfortable pace. The lane moves toward you with every clean step; you never walk anywhere.', motion: 'kick', ms: 2800 },
    { id: 'still', eyebrow: 'Home dry', headline: 'A clean step keeps the box dry', detail: 'A knee under the water line, a stumble, or feet wandering off the spot is a splash. Rest a hand on your support whenever you need to.', motion: 'hold', ms: 4900 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Whole body and feet in view, feet hip-width apart, and a counter or chair back in front of you that never hides your legs.', motion: 'approach', ms: 6300 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'Two minutes of marching, at your own pace. Home comes when the time is up, however fast you go. Never a race.',
  reads: 'How high and how evenly you lift each knee while marching on the spot, and whether that lasts the full two minutes.',
  lengthMs: 7900,
  readsMs: 14100,
};

// Level 2's cards play `clips/monsoon-lane-l2.ts`'s MONSOON_L2_CHAPTERS, in
// this order (the length card shows the second crossing, the reads card the
// last pothole and home). The words are Level 2's march on the spot; the clip
// still shows the earlier step-over and is to be redone for the march.
const MONSOON_LANE_L2: TeachingDeck = {
  teach: [
    { id: 'bar', eyebrow: 'How it works', headline: 'Knees halfway to your hip', detail: 'The water has risen. A water line appears across your legs on the screen, halfway between your kneecap and your hip. March on the spot, lifting each knee above it.', motion: 'kick', ms: 5600 },
    { id: 'follow', eyebrow: 'Then', headline: 'Stay on the spot', detail: 'March at your own comfortable pace. The lane moves toward you with every clean step; you never walk anywhere.', motion: 'kick', ms: 2800 },
    { id: 'still', eyebrow: 'Home dry', headline: 'A clean step keeps the box dry', detail: 'A knee under the water line, a stumble, or feet wandering off the spot is a splash. Rest a hand on your support whenever you need to.', motion: 'hold', ms: 4900 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Whole body and feet in view, feet hip-width apart, and a counter or chair back in front of you that never hides your legs.', motion: 'approach', ms: 6300 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'Two minutes of marching, at your own pace. Home comes when the time is up, however fast you go. Never a race.',
  reads: 'How high and how evenly you lift each knee to the clinic step-test height, and whether that lasts the full two minutes.',
  lengthMs: 8500,
  readsMs: 14700,
};

// Level 3's cards play `clips/monsoon-lane-l3.ts`'s MONSOON_L3_CHAPTERS, in
// this order (the length card shows the second wave, the reads card the last
// wave and home). The words are Level 3's march on the spot with its waves;
// the clip still shows the earlier step-over and is to be redone for the march.
const MONSOON_LANE_L3: TeachingDeck = {
  teach: [
    { id: 'wait', eyebrow: 'How it works', headline: 'March, knees halfway up', detail: 'The water line is halfway between your kneecap and your hip. March on the spot, lifting each knee above it, at your own pace.', motion: 'hold', ms: 4900 },
    { id: 'bar', eyebrow: 'Then', headline: 'Hold a knee up for the wave', detail: 'When a scooter sends a wave down the lane, lift the knee it names and hold it up on one leg until the wave has passed. The ring round your knee fills as it goes by.', motion: 'kick', ms: 5400 },
    { id: 'still', eyebrow: 'Home dry', headline: 'Foot down, and march on', detail: 'Bring the foot down steadily and keep marching. A knee under the water line, a foot down too soon, a stumble, or feet wandering off the spot is a splash.', motion: 'hold', ms: 4900 },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Three metres back', detail: 'Whole body and feet in view, feet hip-width apart, and a counter or chair back in front of you that never hides your legs.', motion: 'approach', ms: 6300 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'Two minutes of marching, at your own pace, with four waves: two on each leg, three seconds each. Never a race.',
  reads: 'How high and how evenly you lift each knee, and how steadily you stand on one leg while each wave passes.',
  lengthMs: 10800,
  readsMs: 17700,
};

// Level 1's cards play `clips/shikara-dal-lake-l1.ts`'s SHIKARA_L1_CHAPTERS, in
// this order: the camera check and the paddle grip; the first two calls (slow
// motion); the next two, the shoulder line held level; the stretch's end and
// the rest; the second stretch's first three calls (the length card); the third
// stretch's last two calls and the sun over the hills (the reads card).
const SHIKARA_DAL_LAKE_L1: TeachingDeck = {
  teach: [
    { id: 'grip', eyebrow: 'Where you start', headline: 'Seated, paddle at your chest', detail: 'Sit on a sturdy chair against a wall, both feet flat on the floor. Hold both hands together in front of your chest, as if gripping a paddle.', motion: 'approach', ms: 5400 },
    { id: 'stroke', eyebrow: 'How it works', headline: 'Paddle where the arrow shows', detail: 'When the arrow shows a side, sweep both hands down past your hip on that side, then bring them back to your chest.', motion: 'paddle', ms: 8200 },
    { id: 'tall', eyebrow: 'Watch for this', headline: 'Sit tall, steady boat', detail: 'Let your arms do the work and keep your body upright. If you tip, the boat rocks.', motion: 'hold', ms: 6900 },
    { id: 'rest', eyebrow: 'Then', headline: 'Rest between stretches', detail: 'Three stretches of water with a rest between them. Hands in your lap, and breathe.', motion: 'clock', ms: 7800 },
  ],
  lengthHeadline: 'About 130 seconds',
  lengthDetail: 'Three stretches with rests, at a calm pace. Never a race.',
  reads: 'How steady your trunk stays while your arms sweep to each side, seated, and how evenly you paddle left and right.',
  lengthMs: 14100,
  readsMs: 14600,
};

// Level 2's cards play `clips/shikara-dal-lake-l2.ts`'s SHIKARA_L2_CHAPTERS, in
// this order: the camera check, feet flat, and the paddle grip; the wave and
// both feet lifted, the ring; the first two calls (slow motion), feet up; the
// stretch's end, feet down and the rest; the second stretch's first three calls
// (the length card); the third stretch's last two calls and the rainbow (the
// reads card).
const SHIKARA_DAL_LAKE_L2: TeachingDeck = {
  teach: [
    { id: 'grip', eyebrow: 'Where you start', headline: 'Seated, paddle at your chest', detail: 'Sit well back on a sturdy chair against a wall, feet flat for the camera check. Hold both hands together in front of your chest, as if gripping a paddle.', motion: 'approach', ms: 5000 },
    { id: 'feet', eyebrow: 'What is new', headline: 'Lift both feet off the floor', detail: 'Before each stretch, lift both feet a hand’s width off the floor and keep them up. Only the seat holds you now.', motion: 'feetUp', ms: 5400 },
    { id: 'stroke', eyebrow: 'How it works', headline: 'Paddle where the arrow shows', detail: 'Sweep both hands down past your hip on that side, then back to your chest. Keep your body tall and your feet up.', motion: 'paddle', ms: 8200 },
    { id: 'rest', eyebrow: 'Then', headline: 'Feet down between stretches', detail: 'Three stretches of water with a rest between them. Put your feet down, hands in your lap, and breathe.', motion: 'clock', ms: 7900 },
  ],
  lengthHeadline: 'About 140 seconds',
  lengthDetail: 'Three stretches with rests, at a calm pace. Never a race.',
  reads: 'How steady your trunk stays while your arms sweep to each side with only the seat holding you, and how long your feet stay up.',
  lengthMs: 15200,
  readsMs: 14700,
};

// Level 3's cards play `clips/shikara-dal-lake-l3.ts`'s SHIKARA_L3_CHAPTERS, in
// this order: the camera check standing, hands up to the paddle grip; the sink
// into the sit, the ring; the first two calls (slow motion), low in the sit;
// the stretch's end, standing up for the rest; the second stretch's sink and
// first three calls (the length card); the third stretch's last two calls,
// standing up, and sunrise over the market (the reads card).
const SHIKARA_DAL_LAKE_L3: TeachingDeck = {
  teach: [
    { id: 'grip', eyebrow: 'Where you start', headline: 'Standing, paddle at your chest', detail: 'No chair this time. Stand tall for the camera check, feet hip-width apart, both hands together in front of your chest as if gripping a paddle.', motion: 'approach', ms: 4400 },
    { id: 'sit', eyebrow: 'What is new', headline: 'Sit low, in the air', detail: 'Before each stretch, sink into a sitting position: hips back and down, knees bent, as if sitting on a low stool. Hold it through the stretch.', motion: 'sitHold', ms: 5100 },
    { id: 'stroke', eyebrow: 'How it works', headline: 'Paddle where the arrow shows', detail: 'Sweep both hands down past your hip on that side, then back to your chest. Back tall, hips low, hands off your thighs.', motion: 'paddle', ms: 8200 },
    { id: 'rest', eyebrow: 'Then', headline: 'Stand up between stretches', detail: 'Three stretches of water with a rest between them. Stand up tall, shake out your legs, and breathe. Stand up mid-stretch whenever you need to.', motion: 'clock', ms: 7900 },
  ],
  lengthHeadline: 'About 150 seconds',
  lengthDetail: 'Three stretches with rests, at a calm pace. Never a race.',
  reads: 'How steady your trunk stays while your arms sweep to each side with no chair at all, and how long you hold the sit.',
  lengthMs: 14200,
  readsMs: 15100,
};

// Level 1's cards play `clips/tea-garden-darjeeling-l1.ts`'s TEA_L1_CHAPTERS, in
// this order: the camera check, feet together; the first leaves on her left,
// the reach and the pluck (slow motion); over her shoulder into the basket and
// back to the front; the second pluck, on her right, the feet still on their
// ring; the halfway rest and the sixth pluck, on her right (the length card); the tenth pluck,
// the basket full and the snows appearing (the reads card).
const TEA_GARDEN_DARJEELING_L1: TeachingDeck = {
  teach: [
    { id: 'stand', eyebrow: 'Where you start', headline: 'Feet together, arms by your sides', detail: 'Stand tall facing the camera, both feet together and your arms relaxed. A sturdy chair back within reach, just behind you to one side.', motion: 'approach', ms: 3800 },
    { id: 'pluck', eyebrow: 'How it works', headline: 'Reach out and pluck', detail: 'Leaves glow on a bush to your left or right, at waist height. Reach out with the hand nearest them, and pluck.', motion: 'pluck', ms: 4200 },
    { id: 'basket', eyebrow: 'Then', headline: 'Over your shoulder, into the basket', detail: 'Turn your head and shoulders to look over the same shoulder, and drop the leaves in the basket on your back. Then face the front again.', motion: 'head', ms: 4600 },
    { id: 'feet', eyebrow: 'Watch for this', headline: 'Keep your feet still', detail: 'Both feet stay together on the ground the whole time. If a foot moves, pebbles roll down the slope and the leaves fall short.', motion: 'hold', ms: 6600 },
  ],
  lengthHeadline: 'About 110 seconds',
  lengthDetail: 'Ten plucks, five on each side, with a breather halfway. Never a race.',
  reads: 'How steadily you keep your balance, feet together, while you reach out to the side and turn to look over your shoulder.',
  lengthMs: 12100,
  readsMs: 13700,
};

// Level 2's cards play `clips/tea-garden-darjeeling-l2.ts`'s TEA_L2_CHAPTERS, in
// this order: the camera check, feet together; the first leaves on her left,
// her hips over the left foot and the right foot lifted (slow motion); the
// reach and the pluck on one leg (slow motion); the foot down, then over her
// shoulder into the basket and back to the front; the halfway rest and the
// sixth pluck, on her right leg (the length card); the tenth pluck, the basket
// full and the snows appearing (the reads card).
const TEA_GARDEN_DARJEELING_L2: TeachingDeck = {
  teach: [
    { id: 'stand', eyebrow: 'Where you start', headline: 'Both feet down, arms by your sides', detail: 'Stand tall facing the camera, feet together and arms relaxed. A sturdy chair back within reach, just behind you to one side.', motion: 'approach', ms: 3800 },
    { id: 'lift', eyebrow: 'What is new', headline: 'Lift the far foot first', detail: 'When leaves glow on one side, lift the foot farther from them, knee bent a little. You stand on the leg nearest the leaves.', motion: 'liftPluck', ms: 3200 },
    { id: 'pluck', eyebrow: 'How it works', headline: 'Pluck on one leg', detail: 'Reach out with the near hand and pluck. Keep the lifted foot up until the leaves are in your hand.', motion: 'pluck', ms: 2700 },
    { id: 'basket', eyebrow: 'Then', headline: 'Foot down, into the basket', detail: 'Put your foot down, then turn to look over the same shoulder and drop the leaves in the basket. Then face the front.', motion: 'head', ms: 4900 },
  ],
  lengthHeadline: 'About 130 seconds',
  lengthDetail: 'Ten plucks, five on each side, with a breather halfway. Never a race.',
  reads: 'How steady you stay on one leg while you reach out to the side, and how evenly each leg holds you.',
  lengthMs: 14700,
  readsMs: 16300,
};

// Level 3's cards play `clips/tea-garden-darjeeling-l3.ts`'s TEA_L3_CHAPTERS, in
// this order: the camera check, feet together; the first leaves on her left,
// her hips over the left foot and the right foot lifted (slow motion); on one
// leg the reach, the pluck, the turn over her shoulder and the leaves into the
// basket (slow motion); the foot down and back to the front; the halfway rest
// and the sixth pluck, on her right leg (the length card); the tenth pluck, the
// basket full and the snows appearing (the reads card).
const TEA_GARDEN_DARJEELING_L3: TeachingDeck = {
  teach: [
    { id: 'stand', eyebrow: 'Where you start', headline: 'Both feet down, arms by your sides', detail: 'Stand tall facing the camera, feet together and arms relaxed. A sturdy chair back within reach, just behind you to one side.', motion: 'approach', ms: 3800 },
    { id: 'lift', eyebrow: 'Lift first', headline: 'Lift the far foot', detail: 'When leaves glow on one side, lift the foot farther from them, knee bent a little, and stand on the leg nearest the leaves.', motion: 'liftPluck', ms: 3200 },
    { id: 'hold', eyebrow: 'What is new', headline: 'Keep it up to the basket', detail: 'On one leg, pluck the leaves, then look over the same shoulder and drop them in the basket. The foot stays up the whole time.', motion: 'ridgeTurn', ms: 5600 },
    { id: 'down', eyebrow: 'Then', headline: 'Foot down, face the front', detail: 'Once the leaves are in the basket, put your foot down and face the front. The next leaves glow on the other side.', motion: 'hold', ms: 2600 },
  ],
  lengthHeadline: 'About 150 seconds',
  lengthDetail: 'Ten plucks, five on each side, with a longer breather halfway. Never a race.',
  reads: 'How steady you stay on one leg through a whole pluck, the reach and the turn, and how evenly each leg holds you.',
  lengthMs: 14700,
  readsMs: 16300,
};

// Level 1's cards play `clips/boulders-hampi-l1.ts`'s chapters, in this order:
// the camera check on the rock, onto the left leg as the first boulder glows,
// the rock settling and the other lighting; the first step, onto the right
// foot (slow motion); the hold on the right leg, the rock turning gold, and the
// step back onto the left; the hold on the left leg, the free foot kept up;
// the fifth step, the breather halfway and the sixth step (the length card);
// the tenth step back, every rock gold, the sun up and the temple bells (the
// reads card).
const BOULDERS_HAMPI_L1: TeachingDeck = {
  teach: [
    { id: 'stand', eyebrow: 'Where you start', headline: 'On your left leg, hands on hips', detail: 'Step onto the glowing boulder and stand on your left leg, hands on your hips. A sturdy chair back within reach, just behind you.', motion: 'approach', ms: 3400 },
    { id: 'step', eyebrow: 'How it works', headline: 'A wide step onto the next rock', detail: 'The next boulder lights up to your side. Step sideways onto it, landing on that foot only, then lift the other foot. One foot is always on the ground.', motion: 'sideStep', ms: 4100 },
    { id: 'hold', eyebrow: 'Then', headline: 'Hold still for three seconds', detail: 'Free foot off the floor, hands on hips. The boulder turns gold the moment you are still. Then step back the other way.', motion: 'hold', ms: 6000 },
    { id: 'slide', eyebrow: 'Watch for this', headline: 'Keep the free foot up', detail: 'If the free foot touches down, you hop again, or a hand leaves your hip, you slide off the rock and the langurs scatter.', motion: 'feetUp', ms: 3000 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'Ten landings, five on each leg, with a breather halfway. Never a race.',
  reads: 'How quickly your body becomes still after you land on one leg, on each leg, and how the knee and trunk hold through the landing.',
  lengthMs: 13800,
  readsMs: 9200,
};

const BOULDERS_HAMPI_L2: TeachingDeck = {
  teach: [
    { id: 'stand', eyebrow: 'Where you start', headline: 'On your left leg, hands on hips', detail: 'Step onto the glowing boulder and stand on your left leg, hands on your hips. A sturdy chair back within reach, just behind you.', motion: 'approach' },
    { id: 'leap', eyebrow: 'What is new', headline: 'A small leap onto the next rock', detail: 'Gaps open up between the rocks. Push off and leap sideways onto the glowing boulder, both feet briefly in the air, and land on that foot only.', motion: 'sideLeap' },
    { id: 'hold', eyebrow: 'Then', headline: 'Land soft and hold still', detail: 'Let the knee give as you land, free foot off the floor, hands on hips. The boulder turns gold the moment you are still. Then leap back the other way.', motion: 'hold' },
    { id: 'slide', eyebrow: 'Watch for this', headline: 'Keep the free foot up', detail: 'If the free foot touches down, you hop again, or a hand leaves your hip, you slide off the rock and the langurs scatter.', motion: 'feetUp' },
  ],
  lengthHeadline: 'About 130 seconds',
  lengthDetail: 'Ten leaps, five landings on each leg, with a breather halfway. Never a race.',
  reads: 'How quickly your body becomes still after a small leap onto one leg, on each leg, and how the knee and trunk hold through the landing.',
};

// Walk Speed (MA3) · Level 1, First Look at the Ghat: the practice walk
// (Build Spec B1, Code X p.100–101). Distances are written in words: a deck
// carries no digit outside its length card.
const WALK_SPEED_L1: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'Nothing to mark on the floor', detail: 'Clear about three and a half metres of flat floor. Stand the phone on its side at waist height, then tell the game how tall you are.', motion: 'read', ms: 4200 },
    { id: 'posts', eyebrow: 'Show the camera', headline: 'Stand still in the middle', detail: 'Step back until the camera sees you from head to feet. Stand still: two lamp posts rise two metres apart, with a glowing start mark beside the first. The walk is timed between the posts.', motion: 'hold', ms: 4000 },
    { id: 'start', eyebrow: 'Then', headline: 'Back to the start, wait for the bell', detail: 'Stand on the glowing start mark, just left of the first lamp post. Three small bells ring, then the conch.', motion: 'clock', ms: 3200 },
    { id: 'walk', eyebrow: 'Your walk', headline: 'The whole path, at your everyday pace', detail: 'Not faster and not slower, past both lamp posts and on to the end. Your usual shoes, and any walking aid you use. Never run.', motion: 'walk', ms: 4200 },
  ],
  lengthHeadline: 'About 60 seconds',
  lengthDetail: 'One walk along the river, with the camera check before it. Practice: nothing is scored.',
  reads: 'Whether the camera can see the path and you, all the way between the two lamp posts, ready for the timed walk of the next level.',
};

// Walk Speed (MA3) · Level 2, The Lamp Lighter's Walk: the usual-pace 4-metre
// walk, twice, the faster one scored (Build Spec B1 L2, Code X p.100-101).
const WALK_SPEED_L2: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'Nothing to mark on the floor', detail: 'Clear about three and a half metres of flat floor. Stand the phone on its side at waist height, then tell the game how tall you are.', motion: 'read', ms: 4200 },
    { id: 'posts', eyebrow: 'Show the camera', headline: 'Stand still in the middle', detail: 'Step back until the camera sees you from head to feet. Stand still: two lamp posts rise two metres apart, with a glowing start mark beside the first. The walk is timed between the posts.', motion: 'hold', ms: 4000 },
    { id: 'start', eyebrow: 'The taper', headline: 'On the glowing start mark', detail: 'Stand at the start of the path and the priest hands you the flame. Wait for three small bells and the conch.', motion: 'clock', ms: 3600 },
    { id: 'walk', eyebrow: 'Your walk', headline: 'The way you walk every day', detail: 'Not faster and not slower, past both lamp posts and on to the end. Then back to the start and walk it once more: the faster walk counts. Never run.', motion: 'walk', ms: 4600 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'Two walks along the river, with the camera check before them.',
  reads: 'Your usual walking speed over two metres, timed between the two lamp posts, and whether you walked it without stopping.',
};

// Walk Speed (MA3) · Level 3, Before the Bells Ring: one usual-pace walk,
// then the 4-metre walk as fast as is safe, twice, the better fast walk
// scored with the gait speed reserve (Build Spec B1 L3, Code X p.100-101).
const WALK_SPEED_L3: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'Nothing to mark on the floor', detail: 'Clear about three and a half metres of flat floor. Stand the phone on its side at waist height, then tell the game how tall you are.', motion: 'read', ms: 4200 },
    { id: 'posts', eyebrow: 'Show the camera', headline: 'Stand still in the middle', detail: 'Two lamp posts rise two metres apart. Then stand on the glowing start mark, just left of the first one.', motion: 'hold', ms: 4000 },
    { id: 'usual', eyebrow: 'First', headline: 'One walk the way you walk every day', detail: 'At the conch, walk the whole path at your everyday pace. This walk tells the river your usual speed.', motion: 'walk', ms: 3800 },
    { id: 'fast', eyebrow: 'Then, twice', headline: 'As fast as is safe. Never run.', detail: 'Quick feet, one foot always on the ground, past both lamp posts and on to the end. The better fast walk counts.', motion: 'walk', ms: 4400 },
  ],
  lengthHeadline: 'About 150 seconds',
  lengthDetail: 'Three walks along the river, one everyday and two fast, with the camera check before them.',
  reads: 'Your fast walking speed over two metres, and your reserve: how much faster than your everyday pace you can safely walk.',
};

// Four-Stage Balance (BA3) · Level 1, Lesson on the Sand: the first two
// stances of the 4-Stage Balance Test, ten seconds each (Build Spec B2 L1,
// Code X p.13). Numbers are written in words: a deck carries no digit outside
// its length card.
const FOUR_STAGE_BALANCE_L1: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'Barefoot, beside a wall', detail: 'Stand on a firm, flat floor with a wall or a room corner within arm\'s reach. Stand the phone upright, two to three metres in front of you.', motion: 'read', ms: 4200 },
    { id: 'check', eyebrow: 'Show the camera', headline: 'Head to feet, arms by your sides', detail: 'Stand still where the camera sees all of you. Then the Pushkar fair appears around you, with the rope-walkers\' rope above.', motion: 'hold', ms: 3800 },
    { id: 'side', eyebrow: 'Stance one', headline: 'Feet side by side, touching', detail: 'Stand still and the drum begins. Hold for ten beats without moving your feet or touching the wall. Your arms are free.', motion: 'hold', ms: 4200 },
    { id: 'half', eyebrow: 'Stance two', headline: 'One foot half forward', detail: 'Only after all ten beats: slide one foot half forward, its instep against the big toe of the other foot. Ten beats more.', motion: 'hold', ms: 4200 },
  ],
  lengthHeadline: 'About 60 seconds',
  lengthDetail: 'Two stances of ten drum beats each, with the camera check before them. Stop if you need the wall to stay up.',
  reads: 'How long you hold each stance, up to ten seconds, and how still your hips stay while you hold it.',
};

// Four-Stage Balance (BA3) · Level 2, Up on the Low Rope: all four stances of
// the 4-Stage Balance Test, ten seconds each (Build Spec B2 L2, Code X p.13).
// Numbers are written in words: a deck carries no digit outside its length card.
const FOUR_STAGE_BALANCE_L2: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'Barefoot, beside a wall', detail: 'Stand on a firm, flat floor with a wall or a room corner within arm\'s reach. Stand the phone upright, two to three metres in front of you.', motion: 'read', ms: 4200 },
    { id: 'check', eyebrow: 'Show the camera', headline: 'Head to feet, arms by your sides', detail: 'Stand still where the camera sees all of you. Then the Pushkar fair appears around you, and a crowd begins to gather.', motion: 'hold', ms: 3800 },
    { id: 'sand', eyebrow: 'On the sand', headline: 'Side by side, then half forward', detail: 'Feet side by side, touching, for ten beats of the drum. Then one foot half forward, its instep against the big toe of the other. Arms free.', motion: 'hold', ms: 4400 },
    { id: 'rope', eyebrow: 'Up on the low rope', headline: 'Heel to toe, then one leg', detail: 'Heel to toe, as if standing on a line, for ten beats. Then lift one foot and stand on the other for ten more. Each stance opens only after all ten beats of the last.', motion: 'hold', ms: 4800 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'Four stances of ten drum beats each, with the camera check before them. Stop if you need the wall to stay up.',
  reads: 'How long you hold each of the four stances, up to ten seconds each, and how still your hips stay while you hold them.',
};

const FOUR_STAGE_BALANCE_L3: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'Barefoot, beside a wall', detail: 'Stand on a firm, flat floor with a wall or a room corner within arm\'s reach. Stand the phone upright, two to three metres in front of you.', motion: 'read', ms: 4200 },
    { id: 'check', eyebrow: 'Show the camera', headline: 'Head to feet, arms by your sides', detail: 'Stand still where the camera sees all of you. Then the lanterns of the night show light up around you, high on the rope.', motion: 'hold', ms: 3800 },
    { id: 'stance', eyebrow: 'On the high rope', headline: 'Heel to toe, arms crossed', detail: 'Put one heel against the toes of the other foot, as if on the rope, and cross your arms on your chest. The drum starts once your arms are crossed.', motion: 'hold', ms: 4600 },
    { id: 'swap', eyebrow: 'Steady both ways', headline: 'A long drum roll, then swap feet', detail: 'Hold still for the drummer\'s long roll with your left foot in front, then with your right. A foot not held all the way gets a second try; the better one counts.', motion: 'hold', ms: 4800 },
  ],
  lengthHeadline: 'About 150 seconds',
  lengthDetail: 'Two holds of up to thirty drum beats, a second try for a foot that was not held, and the camera check before them. Stop if you need the wall to stay up.',
  reads: 'How long you hold heel to toe with each foot in front, up to thirty seconds, how still your hips stay, and how even your two sides are.',
};

// Arm Curl (SA3) · Level 1, Learning the Pour: thirty seconds of practice
// curls with no weight, sitting side-on (Build Spec B4 L1, Code X p.130).
// Numbers are written in words: a deck carries no digit outside its length card.
const PUSH_UP_L1: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'A clear wall, the phone on its side', detail: 'Find a clear wall with a firm, dry floor. Stand the phone on its side well to one side of the wall, far enough back to see you from head to feet.', motion: 'read', ms: 4200 },
    { id: 'check', eyebrow: 'Show the camera', headline: 'Side-on, hands on the wall', detail: 'Stand side-on to the phone, an arm\'s length from the wall. Put your hands flat on it at shoulder height, arms straight. Then the akhada appears around you.', motion: 'hold', ms: 4400 },
    { id: 'dand', eyebrow: 'The dand', headline: 'Elbows to a right angle, then all the way back', detail: 'Keep your body straight as a plank of teak. Bend your elbows to bring your chest towards the wall until they make a right angle, then push back to straight arms.', motion: 'wallPush', ms: 4800 },
    { id: 'dhol', eyebrow: 'As many as you can', headline: 'Every clean dand beats the dhol', detail: 'Keep going at your own pace. When you rest, or step back from the wall, Ustad ends the set. Skip it if your wrist or shoulder hurts.', motion: 'wallPush', ms: 4400 },
  ],
  lengthHeadline: 'About 90 seconds',
  lengthDetail: 'As many wall push-ups as you can, with the camera check and Ustad\'s lesson before them. Breathe throughout, and stop if anything feels wrong.',
  reads: 'How many wall push-ups reach a right angle at the elbow with your body straight, and how many of all your push-ups go that deep. Endurance is coming soon.',
};

// Push-up Test (EA3) · Level 2, Kneeling Dands: knee push-ups on the mat
// without stopping (Build Spec B5 L2, Code X p.159). No digit outside the
// length card.
const PUSH_UP_L2: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'A mat, the phone on the floor', detail: 'Lay an exercise mat on a firm floor. Stand the phone sideways on the floor, facing the side of the mat from about two metres away.', motion: 'read', ms: 4200 },
    { id: 'check', eyebrow: 'Show the camera', headline: 'Kneel side-on, hands under the shoulders', detail: 'Knees on the mat, ankles crossed, arms straight, one straight line from your head to your knees. Then the akhada appears around you.', motion: 'hold', ms: 4600 },
    { id: 'dand', eyebrow: 'The kneeling dand', headline: 'Elbows to a right angle, then all the way up', detail: 'Lower your chest until your elbows make a right angle, then push back up to straight arms. Every clean dand beats the dhol.', motion: 'kneePush', ms: 4800 },
    { id: 'line', eyebrow: 'Watch for this', headline: 'Keep going, keep the line', detail: 'Hips sagging or piking up, or a rest, end the set and Ustad calls Bas. Skip it if your wrist or shoulder hurts.', motion: 'kneePush', ms: 4600 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'As many knee push-ups as you can without stopping, with the camera check and Ustad\'s lesson before them. Breathe throughout, and stop if anything feels wrong.',
  reads: 'How many knee push-ups reach a right angle at the elbow, and how many of all your push-ups go that deep. Endurance is coming soon.',
};

// Push-up Test (EA3) · Level 3, Full Dands: full push-ups on the toes on the
// mat without stopping (Build Spec B5 L3, Code X p.159). No digit outside the
// length card.
const PUSH_UP_L3: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'A mat, the phone on the floor', detail: 'Lay an exercise mat on a firm floor. Stand the phone sideways on the floor, facing the side of the mat from about two metres away.', motion: 'read', ms: 4200 },
    { id: 'check', eyebrow: 'Show the camera', headline: 'A plank side-on, up on your toes', detail: 'Hands under your shoulders, arms straight, knees off the mat, one straight line from your head to your heels. Then the akhada appears around you.', motion: 'hold', ms: 4600 },
    { id: 'dand', eyebrow: 'The full dand', headline: 'Elbows to a right angle, then all the way up', detail: 'Lower your chest until your elbows make a right angle, then push back up to straight arms. Every clean dand beats the dhol.', motion: 'fullPush', ms: 4800 },
    { id: 'line', eyebrow: 'Watch for this', headline: 'Keep going, keep the line', detail: 'Hips sagging or piking up, the knees coming down, or a rest, end the set and Ustad calls Bas. Skip it if your wrist or shoulder hurts.', motion: 'fullPush', ms: 4600 },
  ],
  lengthHeadline: 'About 120 seconds',
  lengthDetail: 'As many full push-ups as you can without stopping, with the camera check and Ustad\'s lesson before them. Breathe throughout, and stop if anything feels wrong.',
  reads: 'How many full push-ups reach a right angle at the elbow, and how many of all your push-ups go that deep. Endurance is coming soon.',
};

const ARM_CURL_L1: TeachingDeck = {
  teach: [
    { id: 'setup', eyebrow: 'Set it up', headline: 'A firm chair, the phone on its side', detail: 'Set an armless chair with its back legs against a wall. Stand the phone on its side at shoulder height, about two metres away.', motion: 'read', ms: 4200 },
    { id: 'check', eyebrow: 'Show the camera', headline: 'Sit side-on, arm hanging', detail: 'Sit tall, your back against the chair and your side to the phone. Let the arm nearer the phone hang straight down. Then the chai stall appears around you.', motion: 'hold', ms: 4200 },
    { id: 'curl', eyebrow: 'The pour', headline: 'Knee to shoulder, then all the way down', detail: 'Curl your hand up to your shoulder and lower it until the arm is straight. Keep your elbow by your side: only the forearm moves. No weight today.', motion: 'curl', ms: 4600 },
    { id: 'glass', eyebrow: 'Until the whistle', headline: 'Every full lift pours a glass', detail: 'Pour for thirty seconds at your own pace. A half lift only dribbles, and a swinging arm splashes the tea.', motion: 'curl', ms: 4200 },
  ],
  lengthHeadline: 'About 60 seconds',
  lengthDetail: 'Thirty seconds of curls, with the camera check and Chettan\'s lesson before them. Practice: nothing is scored. Skip it if your elbow or shoulder hurts.',
  reads: 'Whether the camera can read your elbow all the way, straight to fully bent, ready for the counted curls of the next level.',
};

// The 30-Second Arm Curl with the curl weight, each arm in turn (Build Spec B4
// L2, Code X p.130–131). Numbers are written in words outside the length card.
const ARM_CURL_L2: TeachingDeck = {
  teach: [
    { id: 'weight', eyebrow: 'The full jug', headline: 'Your curl weight in your writing hand', detail: 'Two point three kilograms for women, three point six for men: a dumbbell, or a water can checked on a kitchen scale. Sit side-on, that hand nearer the phone.', motion: 'hold', ms: 4600 },
    { id: 'curl', eyebrow: 'The pour', headline: 'Knee to shoulder, palm turning up', detail: 'Start with your palm facing your thigh. Curl the weight up to your shoulder, turning your palm up, then lower it until the arm is straight. Your upper arm stays still.', motion: 'curl', ms: 4600 },
    { id: 'count', eyebrow: 'Thirty seconds', headline: 'Every full curl serves a traveller', detail: 'As many as you can until the whistle. A curl more than halfway up when time ends still counts. A half lift only dribbles; a swinging arm splashes.', motion: 'curl', ms: 4400 },
    { id: 'switch', eyebrow: 'The other side', headline: 'Move the phone, then the other arm', detail: 'At the whistle, put the weight down and move your phone to your other side, the same distance away. Sit back with the weight in your other hand.', motion: 'read', ms: 4600 },
  ],
  lengthHeadline: 'About 150 seconds',
  lengthDetail: 'Thirty seconds with each arm, with the camera check, Chettan\'s lesson and moving the phone between them. Skip it if your elbow or shoulder hurts, or if you do not have the weight.',
  reads: 'How many full curls you make in thirty seconds with each arm, against the Senior Fitness Test norms, and how even your two arms are. Strength is coming soon.',
};

// The 30-Second Arm Curl with the heavier load, 1.5 × the standard weight,
// each arm in turn (Build Spec B4 L3, Code X p.130–131). Numbers are written
// in words outside the length card.
const ARM_CURL_L3: TeachingDeck = {
  teach: [
    { id: 'weight', eyebrow: 'The festival kettle', headline: 'The heavier weight in your writing hand', detail: 'Half as much again as the standard: three point four kilograms for women, five point four for men. A dumbbell, or a water can checked on a kitchen scale. Sit side-on, that hand nearer the phone.', motion: 'hold', ms: 4800 },
    { id: 'curl', eyebrow: 'The pour', headline: 'Knee to shoulder, palm turning up', detail: 'Start with your palm facing your thigh. Curl the weight up to your shoulder, turning your palm up, then lower it until the arm is straight. Your upper arm stays still.', motion: 'curl', ms: 4600 },
    { id: 'count', eyebrow: 'Thirty seconds', headline: 'Every full curl serves a traveller', detail: 'As many as you can until the whistle. A curl more than halfway up when time ends still counts. A half lift only dribbles; a swinging arm splashes.', motion: 'curl', ms: 4400 },
    { id: 'switch', eyebrow: 'The other side', headline: 'Move the phone, then the other arm', detail: 'At the whistle, put the weight down and move your phone to your other side, the same distance away. Sit back with the weight in your other hand.', motion: 'read', ms: 4600 },
  ],
  lengthHeadline: 'About 150 seconds',
  lengthDetail: 'Thirty seconds with each arm, with the camera check, Chettan\'s lesson and moving the phone between them. Skip it if your elbow or shoulder hurts, or if you do not have the heavier weight.',
  reads: 'How many full curls you make in thirty seconds with each arm, with the heavier weight, against the Isotropy target, and how even your two arms are. Strength is coming soon.',
};

const DECKS: Record<string, TeachingDeck> = {
  'nagada-duel': NAGADA_DUEL,
  'living-root-bridge': LIVING_ROOT_BRIDGE,
  'mallakhamb-pole': MALLAKHAMB_POLE,
  'kabaddi-raiders-haryana': KABADDI_RAIDERS,
  'jasmine-stringers-madurai': JASMINE_STRINGERS_MADURAI,
  'bhangra-kickback': BHANGRA_KICKBACK,
  'ghat-akhada': GHAT_AKHADA,
  'sonmarg-snow-signal': SONMARG_SNOW_SIGNAL,
  'flamingo-watch-rann': FLAMINGO_WATCH_RANN,
  'pugmark-trail': PUGMARK_TRAIL,
  'konark-wheel': KONARK_WHEEL,
  'ras-lila-manipur': RAS_LILA_MANIPUR,
  'baisakhi-harvest': BAISAKHI_HARVEST,
  'bihu-boat-race': BIHU_BOAT_RACE,
  'net-haulers-neil-island': NET_HAULERS_NEIL_ISLAND,
  'zanskar-ice-crossing': ZANSKAR_ICE_CROSSING,
  'mango-orchards-andhra': MANGO_ORCHARDS_ANDHRA,
  'yakshagana-count': YAKSHAGANA_COUNT,
  'gaur-dance-bastar': GAUR_DANCE_BASTAR,
  'kandi-bearers-kedarnath': KANDI_BEARERS_KEDARNATH,
  'stapu-champion-l1': STAPU_CHAMPION_L1,
  'stapu-champion-l2': STAPU_CHAMPION_L2,
  'stapu-champion-l3': STAPU_CHAMPION_L3,
  'kathak-chakkar-l1': KATHAK_CHAKKAR_L1,
  'kathak-chakkar-l2': KATHAK_CHAKKAR_L2,
  'kathak-chakkar-l3': KATHAK_CHAKKAR_L3,
  'mango-season-l1': MANGO_SEASON_L1,
  'mango-season-l2': MANGO_SEASON_L2,
  'mango-season-l3': MANGO_SEASON_L3,
  'monsoon-lane-l1': MONSOON_LANE_L1,
  'monsoon-lane-l2': MONSOON_LANE_L2,
  'monsoon-lane-l3': MONSOON_LANE_L3,
  'shikara-dal-lake-l1': SHIKARA_DAL_LAKE_L1,
  'shikara-dal-lake-l2': SHIKARA_DAL_LAKE_L2,
  'shikara-dal-lake-l3': SHIKARA_DAL_LAKE_L3,
  'tea-garden-darjeeling-l1': TEA_GARDEN_DARJEELING_L1,
  'tea-garden-darjeeling-l2': TEA_GARDEN_DARJEELING_L2,
  'tea-garden-darjeeling-l3': TEA_GARDEN_DARJEELING_L3,
  'boulders-hampi-l1': BOULDERS_HAMPI_L1,
  'boulders-hampi-l2': BOULDERS_HAMPI_L2,
  'walk-speed-l1': WALK_SPEED_L1,
  'walk-speed-l2': WALK_SPEED_L2,
  'walk-speed-l3': WALK_SPEED_L3,
  'four-stage-balance-l1': FOUR_STAGE_BALANCE_L1,
  'four-stage-balance-l2': FOUR_STAGE_BALANCE_L2,
  'four-stage-balance-l3': FOUR_STAGE_BALANCE_L3,
  'arm-curl-l1': ARM_CURL_L1,
  'push-up-test-l1': PUSH_UP_L1,
  'push-up-test-l2': PUSH_UP_L2,
  'push-up-test-l3': PUSH_UP_L3,
  'arm-curl-l2': ARM_CURL_L2,
  'arm-curl-l3': ARM_CURL_L3,
};

/**
 * The instruction deck for one of the five, or null.
 *
 * In development, throws if a deck's length headline disagrees with the
 * activity's own `durationSeconds`.
 */
export function buildActivityDeck(gameId: string): InstructionCard[] | null {
  const deck = DECKS[gameId];
  if (!deck) return null;
  if (process.env.NODE_ENV !== 'production') {
    const secs = getGameConfig(gameId)?.durationSeconds;
    if (secs !== undefined && !deck.lengthHeadline.includes(String(secs))) {
      throw new Error(`[instruction-deck] ${gameId}: "${deck.lengthHeadline}" does not match durationSeconds=${secs}`);
    }
  }
  return capDeck([
    ...deck.teach,
    lengthCardFor(deck.lengthHeadline, deck.lengthDetail, deck.lengthMs),
    readsCardFor(gameId, deck.reads, deck.readsMs),
  ]);
}

/** The route ids that have a deck here. */
export function activitiesWithDeck(): string[] {
  return Object.keys(DECKS);
}
