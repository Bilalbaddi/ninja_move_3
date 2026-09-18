/**
 * score-card-takeaway.ts — the TYPES and label constants the ported
 * ActivityScoreCard imports. The reference file also builds takeaways for its
 * own twelve activities; those builders are not needed here. The five
 * activities' takeaways are built in `five-score-card.ts`.
 */
import type { ScoreCardParameter } from '@/lib/isotropy/score-card-copy';

/** One small tile beside the Muscle Age: a value, a one-word label, a note. */
export interface TakeawayStat {
  value: string;
  label: string;
  /** A two- or three-word note under it, or null. */
  note: string | null;
  /** 'good' when the note is the thing to keep; 'watch' when it is the thing to fix. */
  tone: 'good' | 'watch' | 'neutral';
}

/** What the card says under the score. */
export interface ScoreCardTakeaway {
  kind: 'reading' | 'meaning';
  /** Three or four words, readable from across a room. */
  headline: string;
  /** The tile beside the Muscle Age, or null. */
  stat: TakeawayStat | null;
  /** One short thing to try next time, or null. */
  tip: string | null;
}

/** What each parameter is, in two or three words. */
export const PARAMETER_MEANING: Readonly<Record<ScoreCardParameter, string>> = Object.freeze({
  Reflex: 'Reaction speed',
  Flexibility: 'Range with control',
  Balance: 'Steadiness when still',
  Mobility: 'Freedom of movement',
});

/** The line under the score, so "74" is never a number without a scale. */
export const SCORE_SCALE_HINT = '/100';

/** The Muscle Age tile's label. */
export const MUSCLE_AGE_LABEL = 'Muscle age';
