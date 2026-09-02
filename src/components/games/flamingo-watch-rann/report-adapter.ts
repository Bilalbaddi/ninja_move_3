/**
 * The Flamingo Watch of the Rann adapter for the v6 report template.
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
 * This game tests each leg independently by design (build spec §4.3) — the
 * left/right comparison below is framed as a field-tracking skill
 * observation, never as a diagnosis.
 */
import { computeFlamingoWatchScore } from '@/games/flamingo-watch-rann/scoring';
import type { RawGameData } from '@/games/flamingo-watch-rann/types';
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
  even: 'Your right-leg and left-leg watches were equally steady — no side was doing the extra work.',
  slight: 'A small gap between your two watches, well inside the everyday range.',
  uneven: 'One leg\'s watch was noticeably steadier than the other — worth another look next session.',
  unknown: 'Neither watch reached far enough to compare. Check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeFlamingoWatchScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'balance');

  const read = sidesRead(rawData.rightLeg.markPoints, rawData.leftLeg.markPoints, SIDES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: rawData.rightLeg.markPoints, label: 'Right leg watch' },
    { t: 1, v: rawData.leftLeg.markPoints, label: 'Left leg watch' },
  ];

  const totalMarks = rawData.rightLeg.marksReached + rawData.leftLeg.marksReached;
  const feathers = (rawData.rightLeg.cleanLadder ? 1 : 0) + (rawData.leftLeg.cleanLadder ? 1 : 0);
  const stats: V6PerfStat[] = [
    { label: 'Salt-marks reached', value: `${totalMarks}/8`, color: V6.green },
    { label: 'Feathers collected', value: `${feathers}/2${rawData.bothLegsClean ? ' + sash' : ''}`, color: V6.amber },
    { label: 'Imbalance', value: read.metric !== null ? `${read.metric}%` : '—', color: read.color },
  ];

  const lens = resolveLens(age);
  const lensCopy = BALANCE_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: totalMarks,
    primaryLabel: 'salt-marks reached',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Holding the standing leg still through the full hip-hinge reach',
  });

  // flamingo-watch-rann has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/flamingo-watch-rann' }
      : { label: 'Play again and lock it in', href: '/app/games/flamingo-watch-rann' };

  return {
    testLabel: 'Balance · The Flamingo Watch of the Rann',
    testSubLabel: 'Just now · right leg then left, 10s each',
    heroEyebrow: 'Your balance today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · right leg then left',
      sentence: read.sentence,
      variant: 'sides',
      curve,
      curveLabel: 'Reach points',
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
