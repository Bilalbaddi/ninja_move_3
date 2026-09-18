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

const DECKS: Record<string, TeachingDeck> = {
  'nagada-duel': NAGADA_DUEL,
  'living-root-bridge': LIVING_ROOT_BRIDGE,
  'mallakhamb-pole': MALLAKHAMB_POLE,
  'kabaddi-raiders-haryana': KABADDI_RAIDERS,
  'bhangra-kickback': BHANGRA_KICKBACK,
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
