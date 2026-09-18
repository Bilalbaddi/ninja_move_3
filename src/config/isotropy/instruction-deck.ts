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
import { paramFor } from '@/config/isotropy/five-activities';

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
  | 'eyes';

/** One card. */
export interface InstructionCard {
  id: string;
  eyebrow: string;
  headline: string;
  detail: string;
  cue?: string;
  motion: CardMotion;
}

type TeachingDeck = {
  teach: readonly InstructionCard[];
  lengthHeadline: string;
  lengthDetail: string;
  reads: string;
};

/** Cap a deck at MAX_INSTRUCTION_CARDS. */
export function capDeck(cards: readonly InstructionCard[]): InstructionCard[] {
  return cards.slice(0, MAX_INSTRUCTION_CARDS);
}

function lengthCardFor(headline: string, detail: string): InstructionCard {
  return { id: 'length', eyebrow: 'How long', headline, detail, motion: 'clock' };
}

function readsCardFor(gameId: string, reads: string): InstructionCard {
  const config = getGameConfig(gameId);
  return {
    id: 'reads',
    eyebrow: 'What we read',
    headline: (config && paramFor(config)) ?? 'Your movement',
    detail: reads,
    motion: 'read',
  };
}

const LENGTH_30 = {
  lengthHeadline: '30 seconds',
  lengthDetail: 'One go. It starts on its own once you are in frame.',
} as const;

const NAGADA_DUEL: TeachingDeck = {
  teach: [
    { id: 'beat', eyebrow: 'How it works', headline: 'Answer the beat', detail: 'Low beat: drop to your forearms. High beat: push up to your hands.', motion: 'squat' },
    { id: 'start', eyebrow: 'Where you start', headline: 'Plank, arms straight', detail: 'Whole body in frame. Feet flat or knees down, back neutral.', motion: 'hold' },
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
    { id: 'tuck', eyebrow: 'How it works', headline: 'Knees to the marker', detail: 'When the marker lights up, curl your hips to bring your knees up to it.', motion: 'kick' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'On your back, side-on', detail: 'Legs relaxed. Turn the camera so it sees you from the side.', motion: 'approach' },
    { id: 'flat', eyebrow: 'Watch for this', headline: 'Shoulders stay flat', detail: 'Rocking with your upper body means the tuck does not count.', motion: 'hold' },
    { id: 'raid', eyebrow: 'In the last stretch', headline: 'The final raid', detail: 'Quick tucks that count for more. Lower with control between them.', motion: 'kick' },
  ],
  ...LENGTH_30,
  reads: 'How far and how cleanly your hips curl your knees up.',
};

const BHANGRA_KICKBACK: TeachingDeck = {
  teach: [
    { id: 'kick', eyebrow: 'How it works', headline: 'Kick to the marker', detail: 'Swing the bent leg back to the glowing marker, then lower it with control.', motion: 'kick' },
    { id: 'setup', eyebrow: 'Where you stand', headline: 'Side-on, support close', detail: 'Hips, knees and ankles in view. Keep a wall or chair within reach.', motion: 'approach' },
    { id: 'control', eyebrow: 'Watch for this', headline: 'Bring it home', detail: 'A kick counts once the leg comes back down under control.', motion: 'kick' },
    { id: 'beat', eyebrow: 'In the last stretch', headline: 'The Baisakhi beat', detail: 'Quick kicks to the dhol. Stay controlled and keep your support close.', motion: 'kick' },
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

const BIHU_BOAT_RACE: TeachingDeck = {
  teach: [
    { id: 'stroke', eyebrow: 'How it works', headline: 'Reach, then pull', detail: 'When the oar handle appears, reach forward with straight arms, then drive your elbows back to your hips.', motion: 'reach' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Face down, camera to the side', detail: 'Lie on a mat. Prop the camera low beside you so it sees you side-on.', motion: 'approach' },
    { id: 'rhythm', eyebrow: 'Watch for this', headline: 'Stay on the beat', detail: 'A stroke that is too early or too late does not count.', motion: 'clock' },
    { id: 'final', eyebrow: 'In the last stretch', headline: 'The Final Stretch', detail: 'At 0:20 the pace jumps. Quick, full strokes to the finish.', motion: 'reach' },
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
    { id: 'march', eyebrow: 'How it works', headline: 'March to the mark', detail: 'A mark glows above one knee. Lift that knee toward it, then the other.', motion: 'hold' },
    { id: 'setup', eyebrow: 'Where you start', headline: 'Bridge, side-on', detail: 'Lie on your back, knees bent, feet flat. Camera to your side. Lift your hips.', motion: 'approach' },
    { id: 'level', eyebrow: 'Watch for this', headline: 'Hips stay up', detail: 'If your hips sag below the bridge line, that march does not count.', motion: 'hold' },
    { id: 'frozen', eyebrow: 'In the last stretch', headline: 'The Frozen Crossing', detail: 'At 0:20 the wind picks up. Quick marches, hips held high.', motion: 'hold' },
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
    lengthCardFor(deck.lengthHeadline, deck.lengthDetail),
    readsCardFor(gameId, deck.reads),
  ]);
}

/** The route ids that have a deck here. */
export function activitiesWithDeck(): string[] {
  return Object.keys(DECKS);
}
