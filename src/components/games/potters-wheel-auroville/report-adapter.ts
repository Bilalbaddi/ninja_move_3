/**
 * The Potter's Wheel of Auroville adapter for the v6 report template.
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
import { computePottersWheelScore } from '@/games/potters-wheel-auroville/scoring';
import type { RawGameData } from '@/games/potters-wheel-auroville/types';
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
  'warmed-up': 'Your knee lift got MORE controlled as the wheel spun up — the last kicks were cleaner than the first.',
  held: 'You held a full lift-and-controlled-lower all the way through, even once the Firing Deadline sped things up.',
  steady: 'Your lift control stayed close to steady from the first kick to the last.',
  faded: 'Your lift loosened a little as the pace rose in the back half of the round.',
  unknown: 'Not enough clean kicks to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computePottersWheelScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const earlyRate = (rawData.earlyKicks / 10) * 100;
  const lateRate = (rawData.lateKicks / 10) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 10 kicks' },
    { t: 1, v: Math.round(lateRate), label: 'Last 10 kicks' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean kicks', value: `${rawData.cleanKicksCompleted}/20`, color: V6.green },
    { label: 'Clay coils', value: `${rawData.clayCoilsCollected}/4`, color: V6.amber },
    { label: 'Firing Deadline kicks', value: `${rawData.firingDeadlineKicksCompleted}/8`, color: V6.blue },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanKicksCompleted,
    primaryLabel: 'full lift-and-controlled-lower kicks',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Lifting the knee all the way up to the mark and lowering with control instead of dropping fast',
  });

  // potters-wheel-auroville has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/potters-wheel-auroville' }
      : { label: 'Play again and lock it in', href: '/app/games/potters-wheel-auroville' };

  return {
    testLabel: "Range of Motion · The Potter's Wheel of Auroville",
    testSubLabel: 'Just now · 30-second alternating knee lift',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second round',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Full-lift rate',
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
