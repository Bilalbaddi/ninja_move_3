/**
 * The Bihu Boat Race adapter for the v6 report template.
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
import { computeBihuBoatRaceScore, REACHABLE_REEDS } from '@/games/bihu-boat-race/scoring';
import { GAME } from '@/games/bihu-boat-race/activity';
import type { RawGameData } from '@/games/bihu-boat-race/types';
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
  'warmed-up': 'Your stroke got MORE steady as the Final Stretch hit — the rising tempo sharpened your rhythm.',
  held: 'You held a clean, identical stroke all the way through the Final Stretch.',
  steady: 'Your stroke stayed close to steady from the first pull to the last.',
  faded: 'Your stroke rhythm loosened a little once the Final Stretch pace picked up.',
  unknown: 'Not enough clean strokes to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeBihuBoatRaceScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.cleanStrokesCompleted / GAME.BASE_STROKES) * 100;
  const finalStretchRate = (rawData.finalStretchStrokesCompleted / GAME.FINAL_STRETCH_STROKES) * 100;
  const read = phasesRead(baseRate, finalStretchRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the Final Stretch' },
    { t: 1, v: Math.round(finalStretchRate), label: 'During the Final Stretch' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean strokes', value: `${rawData.cleanStrokesCompleted}/${GAME.BASE_STROKES}`, color: V6.green },
    { label: 'River reeds', value: `${rawData.riverReedsCollected}/${REACHABLE_REEDS}`, color: V6.amber },
    { label: 'Final Stretch strokes', value: `${rawData.finalStretchStrokesCompleted}/${GAME.FINAL_STRETCH_STROKES}`, color: read.color },
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const primaryCount = rawData.cleanStrokesCompleted + rawData.finalStretchStrokesCompleted;

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount,
    primaryLabel: 'clean strokes',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Reaching with fully straight arms before pulling your elbows all the way back to your hips',
  });

  // bihu-boat-race has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/bihu-boat-race' }
      : { label: 'Perform again and lock it in', href: '/app/games/bihu-boat-race' };

  return {
    testLabel: 'Mobility · The Bihu Boat Race',
    testSubLabel: 'Just now · 30-second row',
    heroEyebrow: 'Your mobility today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second round',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-stroke rate',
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
