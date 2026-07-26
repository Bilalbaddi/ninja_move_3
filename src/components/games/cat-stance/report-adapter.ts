/**
 * Cat Stance (BB7) adapter for the v6 report template.
 *
 * Turns the game's raw session data into GameReportV6 props. This is the
 * ONLY per-game file for this report — replicating the v6 report onto
 * another game means writing a sibling report-adapter.ts, not touching
 * GameReportV6.tsx.
 *
 * Honest-data notes: this game records two sets (right foot back, then left
 * foot back), so Beat 3 compares them as paired bars — there is no ordered
 * per-second series to plot as a line.
 */
import { computeCDE } from '@/games/cat-stance/scoring';
import type { RawGameData } from '@/games/cat-stance/types';
import {
  buildTrajectory,
  celebrateAndFocus,
  deltaPill,
  sidesRead,
  V6,
  type CurvePoint,
} from '@/lib/report/v6-metrics';
import { BALANCE_LENS_COPY, resolveLens } from '@/lib/report/v6-copy';
import { dummyOverallMusculage, dummyTrend } from '@/lib/report/v6-dummy';
import type { GameReportV6Props, V6PerfStat } from '@/components/reports/v6/GameReportV6';

const SIDES_SENTENCES = {
  even: 'Both sides worked evenly — no side was carrying the other.',
  slight: 'A small gap between your two sides, well inside the everyday range.',
  uneven: 'One side did noticeably more of the work than the other.',
  unknown: 'Neither side registered enough to compare. Check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const cde = computeCDE(rawData.totalCleanTaps, rawData.totalCompHits, age, 0);
  const score = Math.max(0, Math.min(100, Math.round(cde.displayScore)));

  const musculage = dummyOverallMusculage(age);
  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'balance');

  const set1Clean = rawData.sets[0]?.cleanTaps ?? 0;
  const set2Clean = rawData.sets[1]?.cleanTaps ?? 0;
  const read = sidesRead(set1Clean, set2Clean, SIDES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: set1Clean, label: 'Set 1 · right foot back' },
    { t: 1, v: set2Clean, label: 'Set 2 · left foot back' },
  ];

  const asymPct = Math.round(rawData.legAsymmetry * 100);
  const stats: V6PerfStat[] = [
    { label: 'Clean taps', value: `${rawData.totalCleanTaps}/12`, color: V6.green },
    { label: 'Compensations', value: `${rawData.totalCompHits}`, color: V6.amber },
    { label: 'Imbalance', value: `${asymPct}%`, color: read.color },
  ];

  const lens = resolveLens(age);
  const lensCopy = BALANCE_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.totalCleanTaps,
    primaryLabel: 'clean taps',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Holding the stance without shifting weight back',
  });

  // cat-stance has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/cat-stance' }
      : { label: 'Play again and lock it in', href: '/app/games/cat-stance' };

  return {
    testLabel: 'Balance · Cat Stance',
    testSubLabel: 'Just now · 2 sets',
    heroEyebrow: 'Your balance today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 2 sets',
      sentence: read.sentence,
      variant: 'sides',
      curve,
      curveLabel: 'Clean taps',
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
