/**
 * The Gaur Dance of Bastar adapter for the v6 report template.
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
import { computeGaurDanceScore } from '@/games/gaur-dance-bastar/scoring';
import type { RawGameData } from '@/games/gaur-dance-bastar/types';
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
  'warmed-up': 'Your kicks got MORE honest as the drums picked up — full extension, full height, faster than the opening beat.',
  held: 'You held a clean, full kick all the way through, even into the Festival Circle.',
  steady: 'Your kick quality stayed close to steady from the first mark to the last.',
  faded: 'Your kicks shortened once the pace rose in the Festival Circle.',
  unknown: 'Not enough clean kicks to read a pattern — check your framing and run it again.',
};

function festivalCircleStat(rawData: RawGameData): V6PerfStat {
  if (rawData.festivalCircleKicksCompleted === 0) {
    return { label: 'Festival Circle kicks', value: '0/8 danced', color: V6.textSec };
  }
  return rawData.festivalCircleKicksCompleted === 8
    ? { label: 'Festival Circle kicks', value: 'All 8 danced', color: V6.green }
    : { label: 'Festival Circle kicks', value: `${rawData.festivalCircleKicksCompleted}/8 danced`, color: V6.amber };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeGaurDanceScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.cleanKicksCompleted / 20) * 100;
  const festivalRate = (rawData.festivalCircleKicksCompleted / 8) * 100;
  const read = phasesRead(baseRate, festivalRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the Festival Circle' },
    { t: 1, v: Math.round(festivalRate), label: 'During the Festival Circle' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean kicks', value: `${rawData.cleanKicksCompleted}/20`, color: V6.green },
    { label: 'Feather beads', value: `${rawData.featherBeadsCollected}/4`, color: V6.amber },
    festivalCircleStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanKicksCompleted,
    primaryLabel: 'clean kicks',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Driving the kicking leg straight back and up before lowering with control',
  });

  // gaur-dance-bastar has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/gaur-dance-bastar' }
      : { label: 'Play again and lock it in', href: '/app/games/gaur-dance-bastar' };

  return {
    testLabel: 'Range of Motion · The Gaur Dance of Bastar',
    testSubLabel: 'Just now · 30-second back leg lift',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second back leg lift',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-kick completion rate',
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
