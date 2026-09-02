/**
 * The Kandi Bearers of Kedarnath adapter for the v6 report template.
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
import { computeKandiBearersScore } from '@/games/kandi-bearers-kedarnath/scoring';
import type { RawGameData } from '@/games/kandi-bearers-kedarnath/types';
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
  'warmed-up': 'Your shrugs got MORE honest as the tempo rose — the last ones were cleaner than the first.',
  held: 'You held full height and control all the way through, even as the Final Ascent sped up.',
  steady: 'Your shrug height stayed close to steady from the first rest stop to the last.',
  faded: 'Your shrug height shortened as the tempo rose in the back half of the climb.',
  unknown: 'Not enough clean shrugs to read a pattern — check your framing and run it again.',
};

function finalAscentStat(rawData: RawGameData): V6PerfStat {
  const frac = rawData.finalAscentShrugsCompleted / 10;
  const color = frac >= 0.8 ? V6.green : frac >= 0.4 ? V6.amber : V6.textSec;
  return { label: 'Final Ascent resets', value: `${rawData.finalAscentShrugsCompleted}/10`, color };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeKandiBearersScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const earlyRate = (rawData.earlyCleanShrugs / 12) * 100;
  const lateRate = (rawData.lateCleanShrugs / 12) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 12 shrugs' },
    { t: 1, v: Math.round(lateRate), label: 'Last 12 shrugs' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean shrugs', value: `${rawData.cleanShrugsCompleted}/24`, color: V6.green },
    { label: 'Prayer flags', value: `${rawData.prayerFlagsCollected}/4`, color: V6.amber },
    finalAscentStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanShrugsCompleted,
    primaryLabel: 'clean shrugs',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Shrugging to full height and settling back down with control, on every rep',
  });

  // kandi-bearers-kedarnath has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/kandi-bearers-kedarnath' }
      : { label: 'Play again and lock it in', href: '/app/games/kandi-bearers-kedarnath' };

  return {
    testLabel: 'Mobility · The Kandi Bearers of Kedarnath',
    testSubLabel: 'Just now · 30-second climb',
    heroEyebrow: 'Your mobility today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second climb',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-shrug rate',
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
