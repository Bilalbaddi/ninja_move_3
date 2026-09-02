/**
 * The Net-Haulers of Neil Island adapter for the v6 report template.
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
import { computeNetHaulersScore } from '@/games/net-haulers-neil-island/scoring';
import type { RawGameData } from '@/games/net-haulers-neil-island/types';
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
  'warmed-up': 'Your haul got MORE honest as the tide turned — full pulls, full resets, faster than the calm water.',
  held: 'You hauled a clean, full pull all the way through, even into the Tide Turn.',
  steady: 'Your pull quality stayed close to steady from the first heave to the last.',
  faded: 'Your pulls shortened once the pace rose in the Tide Turn.',
  unknown: 'Not enough clean pulls to read a pattern — check your framing and run it again.',
};

function tideTurnStat(rawData: RawGameData): V6PerfStat {
  if (rawData.tideTurnHeavesCompleted === 0) {
    return { label: 'Tide Turn heaves', value: '0/8 hauled', color: V6.textSec };
  }
  return rawData.tideTurnHeavesCompleted === 8
    ? { label: 'Tide Turn heaves', value: 'All 8 hauled', color: V6.green }
    : { label: 'Tide Turn heaves', value: `${rawData.tideTurnHeavesCompleted}/8 hauled`, color: V6.amber };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeNetHaulersScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.cleanPullsCompleted / 20) * 100;
  const tideRate = (rawData.tideTurnHeavesCompleted / 8) * 100;
  const read = phasesRead(baseRate, tideRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the Tide Turn' },
    { t: 1, v: Math.round(tideRate), label: 'During the Tide Turn' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean pulls', value: `${rawData.cleanPullsCompleted}/20`, color: V6.green },
    { label: 'Shell beads', value: `${rawData.shellBeadsCollected}/4`, color: V6.amber },
    tideTurnStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanPullsCompleted,
    primaryLabel: 'clean pulls',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Pulling both elbows all the way back before reaching forward to reset',
  });

  // net-haulers-neil-island has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/net-haulers-neil-island' }
      : { label: 'Play again and lock it in', href: '/app/games/net-haulers-neil-island' };

  return {
    testLabel: 'Range of Motion · The Net-Haulers of Neil Island',
    testSubLabel: 'Just now · 30-second anchor pull',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second anchor pull',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-pull completion rate',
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
