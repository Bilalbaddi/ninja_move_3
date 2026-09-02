/**
 * The Yakshagana Count adapter for the v6 report template.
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
import { computeYakshaganaCountScore } from '@/games/yakshagana-count/scoring';
import type { RawGameData } from '@/games/yakshagana-count/types';
import {
  buildTrajectory,
  celebrateAndFocus,
  deltaPill,
  phasesRead,
  V6,
  type CurvePoint,
} from '@/lib/report/v6-metrics';
import { MOBILITY_LENS_COPY, resolveLens } from '@/lib/report/v6-copy';
import { dummyTrend } from '@/lib/report/v6-dummy';
import type { GameReportV6Props, V6PerfStat } from '@/components/reports/v6/GameReportV6';

const PHASES_SENTENCES = {
  'warmed-up': 'Your counting got MORE precise once the performance beat hit — thumb to fingertip, faster than the calm count.',
  held: 'You kept your count clean all the way through, even when the performance beat sped things up.',
  steady: 'Your touches stayed close to steady from the first count to the last.',
  faded: 'Your accuracy dropped once the tempo rose in the performance beat.',
  unknown: 'Not enough clean touches to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeYakshaganaCountScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.correctTouchesCompleted / 24) * 100;
  const perfRate = (rawData.performanceBeatTouchesCompleted / 11) * 100;
  const read = phasesRead(baseRate, perfRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the beat' },
    { t: 1, v: Math.round(perfRate), label: 'During the performance beat' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Correct touches', value: `${rawData.correctTouchesCompleted}/24`, color: V6.green },
    { label: 'Beat counts', value: `${rawData.beatCountsCollected}/4`, color: V6.blue },
    { label: 'Performance-beat touches', value: `${rawData.performanceBeatTouchesCompleted}/11`, color: V6.amber },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.correctTouchesCompleted,
    primaryLabel: 'clean touches',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Touching your thumb to the exact fingertip that\'s lit, in order, on every count',
  });

  // yakshagana-count has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/yakshagana-count' }
      : { label: 'Play again and lock it in', href: '/app/games/yakshagana-count' };

  return {
    testLabel: 'Mobility · The Yakshagana Count',
    testSubLabel: 'Just now · 30-second count',
    heroEyebrow: 'Your mobility today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second count',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Touch completion rate',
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
