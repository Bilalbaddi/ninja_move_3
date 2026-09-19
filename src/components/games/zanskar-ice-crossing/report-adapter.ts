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
import {
  computeZanskarIceCrossingScore, REACHABLE_CRYSTALS, REACHABLE_FROZEN_MARCHES,
} from '@/games/zanskar-ice-crossing/scoring';
import { GAME } from '@/games/zanskar-ice-crossing/activity';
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

/** Half of the base marches — the "first"/"last" split the phases read uses
 *  (matches activity.ts's earlyMarches/lateMarches idx<10 split). */
export const HALF_MARCHES = GAME.BASE_MARCH_COUNT / 2;

/** Ceilings shown on the report, derived from the engine's own constants. The
 *  Frozen Crossing total is the REACHABLE count (scoring.ts), not the nominal
 *  GAME.FROZEN_MARCH_COUNT — its last scheduled march can never resolve. */
export const REPORT_CEILINGS = {
  marches: GAME.BASE_MARCH_COUNT,
  crystals: REACHABLE_CRYSTALS,
  frozen: REACHABLE_FROZEN_MARCHES,
} as const;

export function frozenCrossingStat(rawData: RawGameData): V6PerfStat {
  const done = rawData.frozenCrossingMarchesCompleted;
  const total = REPORT_CEILINGS.frozen;
  if (done === 0) {
    return { label: 'The Frozen Crossing', value: `0/${total} marched`, color: V6.textSec };
  }
  return done >= total
    ? { label: 'The Frozen Crossing', value: `All ${total} marched`, color: V6.green }
    : { label: 'The Frozen Crossing', value: `${done}/${total} marched`, color: V6.amber };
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

  const earlyRate = (rawData.earlyMarches / HALF_MARCHES) * 100;
  const lateRate = (rawData.lateMarches / HALF_MARCHES) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: `First ${HALF_MARCHES} marches` },
    { t: 1, v: Math.round(lateRate), label: `Last ${HALF_MARCHES} marches` },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean marches', value: `${rawData.cleanMarchesCompleted}/${REPORT_CEILINGS.marches}`, color: V6.green },
    { label: 'Ice crystals', value: `${rawData.iceCrystalsCollected}/${REPORT_CEILINGS.crystals}`, color: V6.amber },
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
      : { label: 'Perform again and lock it in', href: '/app/games/zanskar-ice-crossing' };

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
    secondaryCta: { label: 'More activities', href: '/' },
  };
}
