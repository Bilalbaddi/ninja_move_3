/**
 * The Yak Trail of Sikkim adapter for the v6 report template.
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
import { computeYakTrailScore } from '@/games/yak-trail-sikkim/scoring';
import type { RawGameData } from '@/games/yak-trail-sikkim/types';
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
  'warmed-up': 'Your foot circles got MORE complete as the Weather Window hit — the fast ones were cleaner than the calm ones.',
  held: 'You held full, clean circles all the way through, even when the Weather Window sped things up.',
  steady: 'Your circle completion stayed close to steady from the first rep to the last.',
  faded: 'Your circles came up shorter once the cloud cover rolled in for the Weather Window.',
  unknown: 'Not enough complete circles to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeYakTrailScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.cleanCirclesCompleted / 24) * 100;
  const weatherRate = (rawData.weatherWindowCirclesCompleted / 11) * 100;
  const read = phasesRead(baseRate, weatherRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the clouds' },
    { t: 1, v: Math.round(weatherRate), label: 'During the Weather Window' },
  ];

  const footLabel = rawData.footTested === 'left' ? 'Left foot' : 'Right foot';

  const stats: V6PerfStat[] = [
    { label: 'Clean circles', value: `${rawData.cleanCirclesCompleted}/24`, color: V6.green },
    { label: 'Trail bells', value: `${rawData.trailBellsCollected}/4`, color: V6.amber },
    { label: 'Weather Window circles', value: `${rawData.weatherWindowCirclesCompleted}/11`, color: V6.blue },
    { label: 'Foot tested', value: footLabel, color: V6.textSec },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanCirclesCompleted,
    primaryLabel: 'clean circles',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Tracing the full forward-up-back-down path on every circle, right through to the return',
  });

  // yak-trail-sikkim has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/yak-trail-sikkim' }
      : { label: 'Play again and lock it in', href: '/app/games/yak-trail-sikkim' };

  return {
    testLabel: 'Range of Motion · The Yak Trail of Sikkim',
    testSubLabel: 'Just now · 30-second trail',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second trail',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Circle completion rate',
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
