/**
 * The Jasmine Stringers of Madurai adapter for the v6 report template.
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
import { computeJasmineStringersMaduraiScore } from '@/games/jasmine-stringers-madurai/scoring';
import type { RawGameData } from '@/games/jasmine-stringers-madurai/types';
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
  'warmed-up': 'Your catches got MORE honest as the rush hit — full spread, full close, faster than the calm buds.',
  held: 'You held a full spread and a full close all the way through, even when the Thousand-Petal Rush sped things up.',
  steady: 'Your catches stayed close to steady from the first bud to the last.',
  faded: 'Your spread and close shortened once the tempo rose in the Thousand-Petal Rush.',
  unknown: 'Not enough clean catches to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeJasmineStringersMaduraiScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.freshCatchesCompleted / 20) * 100;
  const rushRate = (rawData.rushCatchesCompleted / 11) * 100;
  const read = phasesRead(baseRate, rushRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the rush' },
    { t: 1, v: Math.round(rushRate), label: 'During the rush' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Fresh catches', value: `${rawData.freshCatchesCompleted}/20`, color: V6.green },
    { label: 'Jasmine buds', value: `${rawData.jasmineBudsCollected}/4`, color: V6.blue },
    { label: 'Rush catches', value: `${rawData.rushCatchesCompleted}/11`, color: V6.amber },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.freshCatchesCompleted,
    primaryLabel: 'clean catches',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Spreading your fingers to full extension and closing to a full fist, on every catch',
  });

  // jasmine-stringers-madurai has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/jasmine-stringers-madurai' }
      : { label: 'Play again and lock it in', href: '/app/games/jasmine-stringers-madurai' };

  return {
    testLabel: 'Range of Motion · The Jasmine Stringers of Madurai',
    testSubLabel: 'Just now · 30-second stringing',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second stringing',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Catch completion rate',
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
