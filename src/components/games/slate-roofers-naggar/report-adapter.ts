/**
 * The Slate Roofers of Naggar adapter for the v6 report template.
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
 *
 * The performance beat compares the calm base-cadence press rate (15 pushes,
 * 0:00-0:20) against the storm-window rapid-cadence rate (6 pushes, 0:20-0:28)
 * — did form hold up once the wind picked up and the pace forced the issue.
 */
import { computeSlateRoofersScore } from '@/games/slate-roofers-naggar/scoring';
import type { RawGameData } from '@/games/slate-roofers-naggar/types';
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
  'warmed-up': 'Your press got MORE controlled once the storm hit — the rapid tiles were cleaner than the calm ones.',
  held: 'You held the same clean press even after the wind picked up and the pace doubled.',
  steady: 'Your press stayed close to steady from the calm laying through the storm rush.',
  faded: 'Your press got looser once the storm forced a faster pace.',
  unknown: 'Not enough clean presses to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeSlateRoofersScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.cleanPushesCompleted / 15) * 100;
  const stormRate = (rawData.stormWindowPushesCompleted / 6) * 100;
  const read = phasesRead(baseRate, stormRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Calm laying (0:00-0:20)' },
    { t: 1, v: Math.round(stormRate), label: 'Storm window (0:20-0:28)' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean scapular presses', value: `${rawData.cleanPushesCompleted}/15`, color: V6.green },
    { label: 'Slate chips collected', value: `${rawData.slateChipsCollected}/3`, color: V6.amber },
    { label: 'Storm-window presses', value: `${rawData.stormWindowPushesCompleted}/6`, color: V6.blue },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanPushesCompleted,
    primaryLabel: 'clean scapular presses',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Keeping your elbows locked straight while the small press comes from your shoulder blades',
  });

  // slate-roofers-naggar has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/slate-roofers-naggar' }
      : { label: 'Play again and lock it in', href: '/app/games/slate-roofers-naggar' };

  return {
    testLabel: 'Mobility · The Slate Roofers of Naggar',
    testSubLabel: 'Just now · 30-second press',
    heroEyebrow: 'Your mobility today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second press',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-press rate',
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
