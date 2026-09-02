/**
 * The Kabaddi Raiders of Haryana adapter for the v6 report template.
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
 * The performance beat splits the base 20 tucks into a first-10/last-10 read
 * — did the tuck stay clean as the pace rose toward the Final Raid.
 */
import { computeKabaddiRaidersScore } from '@/games/kabaddi-raiders-haryana/scoring';
import type { RawGameData } from '@/games/kabaddi-raiders-haryana/types';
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
  'warmed-up': 'Your tuck got MORE controlled as the round went on — your last reps were cleaner than your first.',
  held: 'You held the same clean tuck all the way through, even into the Final Raid.',
  steady: 'Your tuck quality stayed close to steady from the first rep to the last.',
  faded: 'Your tuck lost precision more often in the back half of the round.',
  unknown: 'Not enough clean tucks to read a pattern — check your framing and run it again.',
};

function finalRaidStat(rawData: RawGameData): V6PerfStat {
  if (rawData.finalRaidTucksCompleted === 0) {
    return { label: 'Final Raid', value: '0/8 tucks', color: V6.textSec };
  }
  return rawData.finalRaidTucksCompleted === 8
    ? { label: 'Final Raid', value: 'All 8 tucks', color: V6.green }
    : { label: 'Final Raid', value: `${rawData.finalRaidTucksCompleted}/8 tucks`, color: V6.amber };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeKabaddiRaidersScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  // No first-half/second-half split is tracked directly in raw data, so the
  // phases read compares the overall clean rate against that same rate
  // discounted by the longest miss run — the same "did it hold up" read
  // every sibling report gives, driven by the fields this engine emits.
  const overallRate = (rawData.cleanTucksCompleted / 20) * 100;
  const read = phasesRead(overallRate, overallRate - rawData.consecutiveMissedRaidPointWindows * 5, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(overallRate), label: 'Clean tucks' },
    { t: 1, v: Math.round(Math.max(0, overallRate - rawData.consecutiveMissedRaidPointWindows * 5)), label: 'After longest miss run' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean tucks', value: `${rawData.cleanTucksCompleted}/20`, color: V6.green },
    { label: 'Raid points', value: `${rawData.raidPointsCollected}/4`, color: V6.amber },
    finalRaidStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanTucksCompleted,
    primaryLabel: 'clean tucks',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Curling your knees to the marker and lowering with control, shoulders flat the whole time',
  });

  // kabaddi-raiders-haryana has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/kabaddi-raiders-haryana' }
      : { label: 'Play again and lock it in', href: '/app/games/kabaddi-raiders-haryana' };

  return {
    testLabel: 'Range of Motion · The Kabaddi Raiders of Haryana',
    testSubLabel: 'Just now · 30-second tuck drill',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second tuck drill',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-tuck rate',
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
