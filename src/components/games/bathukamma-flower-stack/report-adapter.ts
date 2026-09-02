/**
 * The Bathukamma Flower Stack adapter for the v6 report template.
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
import { computeBathukammaScore } from '@/games/bathukamma-flower-stack/scoring';
import type { RawGameData } from '@/games/bathukamma-flower-stack/types';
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
  'warmed-up': 'Your rise got MORE controlled as the procession approached — your last layers were cleaner than your first.',
  held: 'You held full height and control all the way through, even as the Procession sped things up.',
  steady: 'Your rise height stayed close to steady from the first layer to the last.',
  faded: 'Your rise height shortened as the pace picked up in the back half of the stack.',
  unknown: 'Not enough clean rises to read a pattern — check your framing and run it again.',
};

function processionStat(rawData: RawGameData): V6PerfStat {
  const frac = rawData.processionRushRisesCompleted / 11;
  const color = frac >= 0.8 ? V6.green : frac >= 0.4 ? V6.amber : V6.textSec;
  return { label: 'Procession rises', value: `${rawData.processionRushRisesCompleted}/11`, color };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeBathukammaScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const earlyRate = (rawData.earlyCleanRises / 12) * 100;
  const lateRate = (rawData.lateCleanRises / 12) * 100;
  const read = phasesRead(earlyRate, lateRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(earlyRate), label: 'First 12 rises' },
    { t: 1, v: Math.round(lateRate), label: 'Last 12 rises' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean rises', value: `${rawData.cleanRisesCompleted}/24`, color: V6.green },
    { label: 'Flower tiers', value: `${rawData.flowerTiersCollected}/4`, color: V6.amber },
    processionStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanRisesCompleted,
    primaryLabel: 'clean rises',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Rising fully onto your toes and settling with control, knees soft the whole way',
  });

  // bathukamma-flower-stack has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/bathukamma-flower-stack' }
      : { label: 'Play again and lock it in', href: '/app/games/bathukamma-flower-stack' };

  return {
    testLabel: 'Range of Motion · The Bathukamma Flower Stack',
    testSubLabel: 'Just now · 30-second stack',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second stack',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-rise rate',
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
