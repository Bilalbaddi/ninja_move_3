/**
 * The Zanskar Ice Crossing adapter for the v6 report template.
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
import { computeZanskarIceCrossingScore } from '@/games/zanskar-ice-crossing/scoring';
import type { RawGameData } from '@/games/zanskar-ice-crossing/types';
import {
  buildTrajectory,
  celebrateAndFocus,
  deltaPill,
  phasesRead,
  V6,
  type CurvePoint,
} from '@/lib/report/v6-metrics';
import { BALANCE_LENS_COPY, resolveLens } from '@/lib/report/v6-copy';
import { dummyTrend } from '@/lib/report/v6-dummy';
import type { GameReportV6Props, V6PerfStat } from '@/components/reports/v6/GameReportV6';

const PHASES_SENTENCES = {
  'warmed-up': 'Your crossing got MORE honest as the wind rose — your last marches were cleaner than your first.',
  held: 'You held a clean bridge all the way through, even into the Frozen Crossing.',
  steady: 'Your march quality stayed close to steady from the first mark to the last.',
  faded: 'Your hips sagged more often in the back half of the round.',
  unknown: 'Not enough clean marches to read a pattern — check your framing and run it again.',
};

function frozenCrossingStat(rawData: RawGameData): V6PerfStat {
  if (rawData.frozenCrossingMarchesCompleted === 0) {
    return { label: 'The Frozen Crossing', value: '0/8 marched', color: V6.textSec };
  }
  return rawData.frozenCrossingMarchesCompleted === 8
    ? { label: 'The Frozen Crossing', value: 'All 8 marched', color: V6.green }
    : { label: 'The Frozen Crossing', value: `${rawData.frozenCrossingMarchesCompleted}/8 marched`, color: V6.amber };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeZanskarIceCrossingScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'balance');

  const earlyRate = (rawData.earlyMarches / 10) * 100;
  const lateRate = (rawData.lateMarches / 10) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 10 marches' },
    { t: 1, v: Math.round(lateRate), label: 'Last 10 marches' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean marches', value: `${rawData.cleanMarchesCompleted}/20`, color: V6.green },
    { label: 'Ice crystals', value: `${rawData.iceCrystalsCollected}/4`, color: V6.amber },
    frozenCrossingStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = BALANCE_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanMarchesCompleted,
    primaryLabel: 'clean marches',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Keeping your hips level and raised while your knees do the marching',
  });

  // zanskar-ice-crossing has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/zanskar-ice-crossing' }
      : { label: 'Play again and lock it in', href: '/app/games/zanskar-ice-crossing' };

  return {
    testLabel: 'Balance · The Zanskar Ice Crossing',
    testSubLabel: 'Just now · 30-second bridge march',
    heroEyebrow: 'Your balance today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second bridge march',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-march rate',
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
