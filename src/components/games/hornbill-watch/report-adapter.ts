/**
 * The Hornbill Watch adapter for the v6 report template.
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
import { computeHornbillWatchScore } from '@/games/hornbill-watch/scoring';
import type { RawGameData } from '@/games/hornbill-watch/types';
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
  'warmed-up': 'Your sightings got MORE precise once the Flock Pass began — cleaner tilts than when you started.',
  held: 'You logged a clean, controlled tilt all the way through, even into the Flock Pass.',
  steady: 'Your tilt control stayed close to steady from the first sighting to the last.',
  faded: 'Your tilts lost precision once the Flock Pass sped things up.',
  unknown: 'Not enough clean sightings to read a pattern — check your framing and run it again.',
};

function flockPassStat(rawData: RawGameData): V6PerfStat {
  if (rawData.flockPassTiltsCompleted === 0) {
    return { label: 'Flock Pass tilts', value: '0/8 logged', color: V6.textSec };
  }
  return rawData.flockPassTiltsCompleted === 8
    ? { label: 'Flock Pass tilts', value: 'All 8 logged', color: V6.green }
    : { label: 'Flock Pass tilts', value: `${rawData.flockPassTiltsCompleted}/8 logged`, color: V6.amber };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeHornbillWatchScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.cleanTiltsCompleted / 20) * 100;
  const flockRate = (rawData.flockPassTiltsCompleted / 8) * 100;
  const read = phasesRead(baseRate, flockRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the Flock Pass' },
    { t: 1, v: Math.round(flockRate), label: 'During the Flock Pass' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean tilts', value: `${rawData.cleanTiltsCompleted}/20`, color: V6.green },
    { label: 'Feather sightings', value: `${rawData.featherSightingsCollected}/4`, color: V6.amber },
    flockPassStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanTiltsCompleted,
    primaryLabel: 'clean sightings',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Tilting your head fully upward, then returning to centre without leaning to either side',
  });

  // hornbill-watch has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/hornbill-watch' }
      : { label: 'Play again and lock it in', href: '/app/games/hornbill-watch' };

  return {
    testLabel: 'Range of Motion · The Hornbill Watch',
    testSubLabel: 'Just now · 30-second hornbill watch',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second watch',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-tilt completion rate',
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
