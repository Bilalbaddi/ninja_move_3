/**
 * The Living Root Bridge adapter for the v6 report template.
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
import { computeLivingRootBridgeScore } from '@/games/living-root-bridge/scoring';
import type { RawGameData } from '@/games/living-root-bridge/types';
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
  'warmed-up': 'Your crossing got MORE controlled as it went — the last steps were cleaner than the first.',
  held: 'You held a clean heel-walk all the way through, start to finish.',
  steady: 'Your step quality stayed close to steady from the first mark to the last.',
  faded: 'Your steps got less controlled in the back half of the crossing.',
  unknown: 'Not enough clean steps to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeLivingRootBridgeScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'balance');

  const earlyRate = (rawData.earlySteps / 12) * 100;
  const lateRate = (rawData.lateSteps / 12) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 12 steps' },
    { t: 1, v: Math.round(lateRate), label: 'Last 12 steps' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean steps', value: `${rawData.cleanStepsCompleted}/24`, color: V6.green },
    { label: 'Rain pearls', value: `${rawData.rainPearlsCollected}/4`, color: V6.amber },
    { label: 'Wet-root faults', value: `${rawData.wetRootMarksSteppedOn}`, color: rawData.wetRootMarksSteppedOn > 0 ? V6.amber : V6.green },
  ];

  const lens = resolveLens(age);
  const lensCopy = BALANCE_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanStepsCompleted,
    primaryLabel: 'clean heel-walk steps',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Keeping toes lifted through the full hold before the next step',
  });

  // living-root-bridge has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/living-root-bridge' }
      : { label: 'Play again and lock it in', href: '/app/games/living-root-bridge' };

  return {
    testLabel: 'Balance · The Living Root Bridge',
    testSubLabel: 'Just now · 30-second crossing',
    heroEyebrow: 'Your balance today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second crossing',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-step rate',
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
