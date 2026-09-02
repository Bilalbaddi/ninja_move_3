/**
 * The Pugmark Trail adapter for the v6 report template.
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
 * This game tests each side independently by design (build spec §4.3.1) —
 * the left/right comparison below is framed as a tracking-skill observation,
 * never as a diagnosis.
 */
import { computePugmarkTrailScore } from '@/games/pugmark-trail/scoring';
import type { RawGameData } from '@/games/pugmark-trail/types';
import {
  buildTrajectory,
  celebrateAndFocus,
  deltaPill,
  sidesRead,
  V6,
  type CurvePoint,
} from '@/lib/report/v6-metrics';
import { BALANCE_LENS_COPY, resolveLens } from '@/lib/report/v6-copy';
import { dummyTrend } from '@/lib/report/v6-dummy';
import type { GameReportV6Props, V6PerfStat } from '@/components/reports/v6/GameReportV6';

const SIDES_SENTENCES = {
  even: 'Both sides held the reach equally well — no side was carrying the other.',
  slight: 'A small gap between your two sides, well inside the everyday range.',
  uneven: 'One side held the reach noticeably better than the other — worth another look next session.',
  unknown: 'Neither side registered enough clean holds to compare. Check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computePugmarkTrailScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'balance');

  const read = sidesRead(rawData.leftSide.cleanHolds, rawData.rightSide.cleanHolds, SIDES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: rawData.leftSide.cleanHolds, label: 'Left arm reaching' },
    { t: 1, v: rawData.rightSide.cleanHolds, label: 'Right arm reaching' },
  ];

  const totalCleanHolds = rawData.leftSide.cleanHolds + rawData.rightSide.cleanHolds;
  const casts = (rawData.leftSide.castEarned ? 1 : 0) + (rawData.rightSide.castEarned ? 1 : 0);
  const startleFaults = rawData.leftSide.startleReactionFaults + rawData.rightSide.startleReactionFaults;
  const stats: V6PerfStat[] = [
    { label: 'Clean holds', value: `${totalCleanHolds}/15`, color: V6.green },
    { label: 'Pugmark casts', value: `${casts}/2${rawData.bothSidesClean ? ' + mudra' : ''}`, color: V6.amber },
    { label: 'Startle-cue faults', value: `${startleFaults}`, color: startleFaults === 0 ? V6.green : V6.amber },
  ];

  const lens = resolveLens(age);
  const lensCopy = BALANCE_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: totalCleanHolds,
    primaryLabel: 'clean holds',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Holding the opposite hand-and-foot reach steady through the full 3 seconds',
  });

  // pugmark-trail has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/pugmark-trail' }
      : { label: 'Play again and lock it in', href: '/app/games/pugmark-trail' };

  return {
    testLabel: 'Balance · The Pugmark Trail',
    testSubLabel: 'Just now · 30-second quadruped reach',
    heroEyebrow: 'Your balance today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second trail',
      sentence: read.sentence,
      variant: 'sides',
      curve,
      curveLabel: 'Clean holds',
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
