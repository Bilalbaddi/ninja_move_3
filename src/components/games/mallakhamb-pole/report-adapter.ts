/**
 * The Mallakhamb Pole adapter for the v6 report template.
 *
 * Turns the game's raw session data into GameReportV6 props. This is the
 * ONLY per-game file for this report — replicating the v6 report onto
 * another game means writing a sibling report-adapter.ts, not touching
 * GameReportV6.tsx.
 *
 * Unlike the dummy-musculage convention used elsewhere in this repo, this
 * game runs the real Ten Worlds scoring spine (see ./scoring.ts), so the
 * headline Musculage and its delta pill use the REAL computed value. The
 * sparkline still has to fall back to dummyTrend(age) — there is no
 * persistence layer anywhere in this repo to draw real session history from.
 */
import { computeMallakhambPoleScore } from '@/games/mallakhamb-pole/scoring';
import type { RawGameData } from '@/games/mallakhamb-pole/types';
import {
  buildTrajectory,
  celebrateAndFocus,
  deltaPill,
  phasesRead,
  V6,
  type CurvePoint,
} from '@/lib/report/v6-metrics';
import { BALANCE_LENS_COPY, resolveLens } from '@/lib/report/v6-copy';
import { dummyTrend } from '@/lib/report/v6-dummy';
import type { GameReportV6Props, V6PerfStat } from '@/components/reports/v6/GameReportV6';

const PHASES_SENTENCES = {
  'warmed-up': 'Your table got MORE honest as the pace rose — your last holds were cleaner than your first.',
  held: 'You held a clean table all the way through, even into the Kolhapur Exhibition.',
  steady: 'Your hold quality stayed close to steady from the first table to the last.',
  faded: 'Your table sagged more often in the back half of the round.',
  unknown: 'Not enough clean holds to read a pattern — check your framing and run it again.',
};

function exhibitionStat(rawData: RawGameData): V6PerfStat {
  if (rawData.exhibitionHoldsCompleted === 0) {
    return { label: 'Kolhapur Exhibition', value: '0/3 held', color: V6.textSec };
  }
  return rawData.exhibitionHoldsCompleted === 3
    ? { label: 'Kolhapur Exhibition', value: 'All 3 held', color: V6.green }
    : { label: 'Kolhapur Exhibition', value: `${rawData.exhibitionHoldsCompleted}/3 held`, color: V6.amber };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeMallakhambPoleScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'balance');

  const earlyRate = (rawData.earlyHolds / 7) * 100;
  const lateRate = (rawData.lateHolds / 8) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 7 holds' },
    { t: 1, v: Math.round(lateRate), label: 'Last 8 holds' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean table holds', value: `${rawData.cleanHoldsCompleted}/15`, color: V6.green },
    { label: 'Rope knots', value: `${rawData.ropeKnotsCollected}/3`, color: V6.amber },
    exhibitionStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = BALANCE_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanHoldsCompleted,
    primaryLabel: 'clean table holds',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Lifting to full height and holding it steady before the next table',
  });

  // mallakhamb-pole has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/mallakhamb-pole' }
      : { label: 'Play again and lock it in', href: '/app/games/mallakhamb-pole' };

  return {
    testLabel: 'Balance · The Mallakhamb Pole',
    testSubLabel: 'Just now · 30-second table hold',
    heroEyebrow: 'Your balance today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second table hold',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-hold rate',
      curveColor: read.color,
      stats,
    },
    lensLabel: lensCopy.label,
    meaning: lensCopy.resultMeaning,
    celebrate,
    focus,
    primaryCta,
    secondaryCta: { label: 'More games', href: '/' },
  };
}
