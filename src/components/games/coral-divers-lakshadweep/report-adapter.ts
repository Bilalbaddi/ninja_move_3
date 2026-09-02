/**
 * The Coral Divers of Lakshadweep adapter for the v6 report template.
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
import { computeCoralDiversScore } from '@/games/coral-divers-lakshadweep/scoring';
import type { RawGameData } from '@/games/coral-divers-lakshadweep/types';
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
  'warmed-up': 'Your lifts got MORE controlled as the Reef Call approached — the last ones were cleaner than the first.',
  held: 'You held full height and control all the way through, even as the Reef Call sped things up.',
  steady: 'Your lift height stayed close to steady from the first rest stop to the last.',
  faded: 'Your lift height shortened as the pace picked up in the back half of the dive.',
  unknown: 'Not enough clean lifts to read a pattern — check your framing and run it again.',
};

function reefCallStat(rawData: RawGameData): V6PerfStat {
  const frac = rawData.reefCallLiftsCompleted / 6;
  const color = frac >= 0.8 ? V6.green : frac >= 0.4 ? V6.amber : V6.textSec;
  return { label: 'Reef Call lifts', value: `${rawData.reefCallLiftsCompleted}/6`, color };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeCoralDiversScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const earlyRate = (rawData.earlyCleanLifts / 6) * 100;
  const lateRate = (rawData.lateCleanLifts / 6) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 6 lifts' },
    { t: 1, v: Math.round(lateRate), label: 'Last 6 lifts' },
  ];

  const sideLabel = rawData.sideTested === 'left' ? 'Left side' : 'Right side';

  const stats: V6PerfStat[] = [
    { label: 'Clean lifts', value: `${rawData.cleanLiftsCompleted}/12`, color: V6.green },
    { label: 'Coral fragments', value: `${rawData.coralFragmentsCollected}/2`, color: V6.amber },
    reefCallStat(rawData),
    { label: 'Side tested', value: sideLabel, color: V6.textSec },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanLiftsCompleted,
    primaryLabel: 'clean lifts',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Lifting to full height and lowering back down with control, on every rep',
  });

  // coral-divers-lakshadweep has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/coral-divers-lakshadweep' }
      : { label: 'Play again and lock it in', href: '/app/games/coral-divers-lakshadweep' };

  return {
    testLabel: 'Mobility · The Coral Divers of Lakshadweep',
    testSubLabel: 'Just now · 30-second dive',
    heroEyebrow: 'Your mobility today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second dive',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-lift rate',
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
