/**
 * The Hojagiri Dance adapter for the v6 report template.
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
import { computeHojagiriDanceScore } from '@/games/hojagiri-dance/scoring';
import type { RawGameData } from '@/games/hojagiri-dance/types';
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
  'warmed-up': 'Your leg circles got MORE complete as the Pitcher Turn hit — the fast ones were cleaner than the calm ones.',
  held: 'You held full, clean circles all the way through, even when the Pitcher Turn sped things up.',
  steady: 'Your circle completion stayed close to steady from the first rep to the last.',
  faded: 'Your circles came up shorter once the tempo rose in the Pitcher Turn.',
  unknown: 'Not enough complete circles to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeHojagiriDanceScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.cleanCirclesCompleted / 15) * 100;
  const pitcherRate = (rawData.pitcherTurnCirclesCompleted / 6) * 100;
  const read = phasesRead(baseRate, pitcherRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the turn' },
    { t: 1, v: Math.round(pitcherRate), label: 'During the Pitcher Turn' },
  ];

  const legLabel = rawData.legTested === 'left' ? 'Left leg' : 'Right leg';

  const stats: V6PerfStat[] = [
    { label: 'Clean circles', value: `${rawData.cleanCirclesCompleted}/15`, color: V6.green },
    { label: 'Pitcher rings', value: `${rawData.pitcherRingsCollected}/3`, color: V6.amber },
    { label: 'Pitcher Turn circles', value: `${rawData.pitcherTurnCirclesCompleted}/6`, color: V6.blue },
    { label: 'Leg tested', value: legLabel, color: V6.textSec },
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
    lowScoreFocus: 'Tracing the full forward-up-back-down path with a planted standing leg, on every circle',
  });

  // hojagiri-dance has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/hojagiri-dance' }
      : { label: 'Play again and lock it in', href: '/app/games/hojagiri-dance' };

  return {
    testLabel: 'Mobility · The Hojagiri Dance',
    testSubLabel: 'Just now · 30-second dance',
    heroEyebrow: 'Your mobility today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second dance',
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
