/**
 * The Cheraw Bamboo Dance adapter for the v6 report template.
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
import { computeCherawBambooDanceScore } from '@/games/cheraw-bamboo-dance/scoring';
import type { RawGameData } from '@/games/cheraw-bamboo-dance/types';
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
  'warmed-up': 'Your hovers got MORE even as the Quickstep approached — the last ones were cleaner than the first.',
  held: 'You held full height and evenness all the way through, even as the Bamboo Quickstep sped things up.',
  steady: 'Your knee-hover height stayed close to steady from the first pole clap to the last.',
  faded: 'Your hover height shortened as the pace picked up in the back half of the session.',
  unknown: 'Not enough clean hovers to read a pattern — check your framing and run it again.',
};

function quickstepStat(rawData: RawGameData): V6PerfStat {
  const frac = rawData.bambooQuickstepHoversCompleted / 6;
  const color = frac >= 0.8 ? V6.green : frac >= 0.4 ? V6.amber : V6.textSec;
  return { label: 'Bamboo Quickstep hovers', value: `${rawData.bambooQuickstepHoversCompleted}/6`, color };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeCherawBambooDanceScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'balance');

  const earlyRate = (rawData.earlyCleanHovers / 7) * 100;
  const lateRate = (rawData.lateCleanHovers / 8) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 7 hovers' },
    { t: 1, v: Math.round(lateRate), label: 'Last 8 hovers' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean hovers', value: `${rawData.cleanHoversCompleted}/15`, color: V6.green },
    { label: 'Bamboo beads', value: `${rawData.bambooBeadsCollected}/3`, color: V6.amber },
    quickstepStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = BALANCE_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanHoversCompleted,
    primaryLabel: 'clean hovers',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Lifting both knees evenly to full height and lowering back down with control, on every hover',
  });

  // cheraw-bamboo-dance has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/cheraw-bamboo-dance' }
      : { label: 'Play again and lock it in', href: '/app/games/cheraw-bamboo-dance' };

  return {
    testLabel: 'Balance · The Cheraw Bamboo Dance',
    testSubLabel: 'Just now · 30-second hover',
    heroEyebrow: 'Your balance today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second hover',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-hover rate',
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
