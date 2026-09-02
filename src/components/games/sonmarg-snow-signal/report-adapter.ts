/**
 * The Sonmarg Snow Signal adapter for the v6 report template.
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
import { computeSonmargSnowSignalScore } from '@/games/sonmarg-snow-signal/scoring';
import type { RawGameData } from '@/games/sonmarg-snow-signal/types';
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
  'warmed-up': 'Your overhead reach got MORE honest as the storm hit — the rush sweeps were cleaner than the calm ones.',
  held: 'You held full overhead range all the way through, even when the Snowstorm Rush sped things up.',
  steady: 'Your reach stayed close to steady from the first sweep to the last.',
  faded: 'Your sweeps shortened once the tempo rose in the Snowstorm Rush.',
  unknown: 'Not enough complete sweeps to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeSonmargSnowSignalScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.realSweepsCompleted / 15) * 100;
  const stormRate = (rawData.rushSweepsCompleted / 7) * 100;
  const read = phasesRead(baseRate, stormRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the storm' },
    { t: 1, v: Math.round(stormRate), label: 'During the storm' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Complete sweeps', value: `${rawData.realSweepsCompleted}/15`, color: V6.green },
    { label: 'Frost threads', value: `${rawData.frostThreadsCollected}/3`, color: V6.blue },
    { label: 'Storm sweeps', value: `${rawData.rushSweepsCompleted}/7`, color: V6.amber },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.realSweepsCompleted,
    primaryLabel: 'complete sweeps',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Sweeping both arms all the way overhead and all the way back down, on every signal',
  });

  // sonmarg-snow-signal has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/sonmarg-snow-signal' }
      : { label: 'Play again and lock it in', href: '/app/games/sonmarg-snow-signal' };

  return {
    testLabel: 'Range of Motion · The Sonmarg Snow Signal',
    testSubLabel: 'Just now · 30-second watch',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second watch',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Sweep completion rate',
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
