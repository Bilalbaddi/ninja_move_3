/**
 * The Konark Wheel adapter for the v6 report template.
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
import { computeKonarkWheelScore } from '@/games/konark-wheel/scoring';
import type { RawGameData } from '@/games/konark-wheel/types';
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
  'warmed-up': 'Your hip switch got MORE controlled as the tempo rose — the last switches were cleaner than the first.',
  held: 'You held a level, grounded stance all the way through, even as the Utsav sped things up.',
  steady: 'Your switch control stayed close to steady from the first rep to the last.',
  faded: 'Your control loosened a little as the tempo rose in the back half of the round.',
  unknown: 'Not enough clean switches to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeKonarkWheelScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const earlyRate = (rawData.earlySwitches / 10) * 100;
  const lateRate = (rawData.lateSwitches / 10) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 10 switches' },
    { t: 1, v: Math.round(lateRate), label: 'Last 10 switches' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean switches', value: `${rawData.cleanSwitchesCompleted}/20`, color: V6.green },
    { label: 'Ghungroo bells', value: `${rawData.ghungroBellsCollected}/4`, color: V6.amber },
    { label: 'Utsav double-switches', value: `${rawData.utsavDoubleSwitchesCompleted}/8`, color: V6.blue },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanSwitchesCompleted,
    primaryLabel: 'clean switches',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Keeping your shoulders level and still while your knees rotate side to side',
  });

  // konark-wheel has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/konark-wheel' }
      : { label: 'Play again and lock it in', href: '/app/games/konark-wheel' };

  return {
    testLabel: 'Mobility · The Konark Wheel',
    testSubLabel: 'Just now · 30-second hip switch',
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
      curveLabel: 'Clean-switch rate',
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
