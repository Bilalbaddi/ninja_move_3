/**
 * The Mango Orchards of Andhra adapter for the v6 report template.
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
import { computeMangoOrchardsScore } from '@/games/mango-orchards-andhra/scoring';
import type { RawGameData } from '@/games/mango-orchards-andhra/types';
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
  'warmed-up': 'Your reach got MORE controlled as the season sped up — the last picks were cleaner than the first.',
  held: 'You held full, straight-arm reach all the way through, even once the Monsoon Rush sped things up.',
  steady: 'Your reach control stayed close to steady from the first pick to the last.',
  faded: 'Your reach loosened a little as the pace rose in the back half of the round.',
  unknown: 'Not enough clean picks to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeMangoOrchardsScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const earlyRate = (rawData.earlyPicks / 8) * 100;
  const lateRate = (rawData.latePicks / 7) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 8 picks' },
    { t: 1, v: Math.round(lateRate), label: 'Last 7 picks' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean picks', value: `${rawData.cleanPicksCompleted}/15`, color: V6.green },
    { label: 'Ripe mangoes', value: `${rawData.ripeMangoesCollected}/3`, color: V6.amber },
    { label: 'Monsoon Rush catches', value: `${rawData.monsoonRushCatchesCompleted}/6`, color: V6.blue },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanPicksCompleted,
    primaryLabel: 'full-reach picks',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Driving your arms fully forward from the shoulder blades instead of stopping at a half-stretch',
  });

  // mango-orchards-andhra has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/mango-orchards-andhra' }
      : { label: 'Play again and lock it in', href: '/app/games/mango-orchards-andhra' };

  return {
    testLabel: 'Mobility · The Mango Orchards of Andhra',
    testSubLabel: 'Just now · 30-second harvest reach',
    heroEyebrow: 'Your mobility today',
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
      curveLabel: 'Full-reach rate',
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
