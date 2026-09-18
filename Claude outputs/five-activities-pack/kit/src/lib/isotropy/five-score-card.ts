/**
 * five-score-card.ts — everything the score card shows for the five
 * activities, derived OUTSIDE the component (the reference rule: the card
 * computes nothing).
 *
 * The score and Muscle Age come from each activity's own scorer — the same
 * function its detailed report already uses — so the card and the report can
 * never disagree. Every other number is the engine's own count.
 */
import type { GameConfig } from '@/config/games/types';
import { paramFor } from '@/config/isotropy/five-activities';
import type { ScoreCardParameter } from '@/lib/isotropy/score-card-copy';
import type { ScoreCardTakeaway } from '@/lib/isotropy/score-card-takeaway';
import type { ScoreCardShortfall } from '@/components/games/shared/activity-score-card';

import { computeNagadaDuelScore } from '@/games/nagada-duel/scoring';
import type { RawGameData as NagadaRaw } from '@/games/nagada-duel/types';
import { computeLivingRootBridgeScore } from '@/games/living-root-bridge/scoring';
import type { RawGameData as LivingRootRaw } from '@/games/living-root-bridge/types';
import { computeMallakhambPoleScore } from '@/games/mallakhamb-pole/scoring';
import type { RawGameData as MallakhambRaw } from '@/games/mallakhamb-pole/types';
import { computeKabaddiRaidersScore } from '@/games/kabaddi-raiders-haryana/scoring';
import type { RawGameData as KabaddiRaw } from '@/games/kabaddi-raiders-haryana/types';
import { computeBhangraKickbackScore } from '@/games/bhangra-kickback/scoring';
import type { RawGameData as BhangraRaw } from '@/games/bhangra-kickback/types';

/** What the shell passes to ActivityScoreCard. */
export interface ScoreCardInputs {
  parameter: ScoreCardParameter;
  /** 0–100, or null when nothing was read. */
  score: number | null;
  /** Years, or null when nothing was read. */
  muscleAge: number | null;
  shortfall: ScoreCardShortfall | undefined;
  takeaway: ScoreCardTakeaway | null;
}

interface Scored {
  displayScore: number;
  musculage: number;
}

interface Adapter {
  eventNoun: string;
  score: (raw: Record<string, unknown>, age: number) => Scored;
  takeaway: (raw: Record<string, unknown>) => ScoreCardTakeaway;
}

const tone = (fix: boolean): 'good' | 'watch' => (fix ? 'watch' : 'good');

const ADAPTERS: Record<string, Adapter> = {
  'nagada-duel': {
    eventNoun: 'beats',
    score: (raw, age) => computeNagadaDuelScore(raw as unknown as NagadaRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as NagadaRaw;
      const fix = r.decoysIncorrectlyActedOn > 0;
      return {
        kind: 'reading',
        headline: `${r.liveCuesAnswered + r.stormCuesAnswered} beats answered`,
        stat: { value: String(r.decoysCorrectlyIgnored), label: 'Decoys held', note: fix ? 'Some moved early' : 'All held', tone: tone(fix) },
        tip: fix ? 'Wait for the beat before you move.' : 'Move the moment the beat lands.',
      };
    },
  },
  'living-root-bridge': {
    eventNoun: 'steps',
    score: (raw, age) => computeLivingRootBridgeScore(raw as unknown as LivingRootRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as LivingRootRaw;
      const fix = r.wetRootMarksSteppedOn > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanStepsCompleted} clean steps`,
        stat: { value: String(r.longestCleanStreak), label: 'Best streak', note: fix ? 'Wet roots cost you' : 'Clean crossing', tone: tone(fix) },
        tip: r.flatFootedStumbles > 0 ? 'Lift the toes before the heel lands.' : 'Hold each step a beat longer.',
      };
    },
  },
  'mallakhamb-pole': {
    eventNoun: 'holds',
    score: (raw, age) => computeMallakhambPoleScore(raw as unknown as MallakhambRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as MallakhambRaw;
      const fix = r.sagFaults > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanHoldsCompleted} clean holds`,
        stat: { value: String(r.exhibitionHoldsCompleted), label: 'Exhibition', note: fix ? 'Hips sagged' : 'Level holds', tone: tone(fix) },
        tip: fix ? 'Keep your hips on the line until it fades.' : 'Lower slowly between holds.',
      };
    },
  },
  'kabaddi-raiders-haryana': {
    eventNoun: 'tucks',
    score: (raw, age) => computeKabaddiRaidersScore(raw as unknown as KabaddiRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as KabaddiRaw;
      const fix = r.tucksIncompleteOrMomentumAssisted > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanTucksCompleted} clean tucks`,
        stat: { value: String(r.finalRaidTucksCompleted), label: 'Final raid', note: fix ? 'Some rocked' : 'Clean tucks', tone: tone(fix) },
        tip: fix ? 'Keep your shoulders flat as you curl.' : 'Bring the knees down slowly.',
      };
    },
  },
  'bhangra-kickback': {
    eventNoun: 'kicks',
    score: (raw, age) => computeBhangraKickbackScore(raw as unknown as BhangraRaw, age),
    takeaway: (raw) => {
      const r = raw as unknown as BhangraRaw;
      const fix = r.kicksIncomplete > 0;
      return {
        kind: 'reading',
        headline: `${r.cleanKicksCompleted} clean kicks`,
        stat: { value: String(r.baisakhiBeatKicksCompleted), label: 'Baisakhi', note: fix ? 'Some unfinished' : 'Controlled', tone: tone(fix) },
        tip: fix ? 'Bring each kick fully back down.' : 'Reach a little further back.',
      };
    },
  },
};

function num(raw: Record<string, unknown>, key: string): number {
  const v = raw[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

/**
 * The score-card inputs for one finished run, or null if this activity has
 * no adapter (the shell then goes straight to the detailed report).
 *
 * No-reading rule: a run whose engine banked no points at all
 * (baseScore + bonusScore === 0) shows the card's "No reading taken" state —
 * never a score of 0 and never a Muscle Age.
 */
export function scoreCardInputsFor(
  config: GameConfig,
  rawData: Record<string, unknown>,
  age: number,
): ScoreCardInputs | null {
  const adapter = ADAPTERS[config.id];
  const parameter = paramFor(config);
  if (!adapter || !parameter) return null;

  const banked = num(rawData, 'baseScore') + num(rawData, 'bonusScore');
  if (banked <= 0) {
    return {
      parameter,
      score: null,
      muscleAge: null,
      shortfall: { activeSeconds: null, events: 0, eventNoun: adapter.eventNoun },
      takeaway: null,
    };
  }

  const scored = adapter.score(rawData, age);
  return {
    parameter,
    score: Math.max(0, Math.min(100, Math.round(scored.displayScore))),
    muscleAge: Math.round(scored.musculage),
    shortfall: undefined,
    takeaway: adapter.takeaway(rawData),
  };
}
