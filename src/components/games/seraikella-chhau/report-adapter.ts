/**
 * The Seraikella Chhau adapter for the v6 report template.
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
import { computeSeraikellaChhauScore } from '@/games/seraikella-chhau/scoring';
import type { RawGameData } from '@/games/seraikella-chhau/types';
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
  'warmed-up': 'Your nods got MORE precise once the Mask Reveal began — cleaner nods than when you started.',
  held: 'You logged a clean, controlled nod all the way through, even into the Mask Reveal.',
  steady: 'Your nod control stayed close to steady from the first drum-mark to the last.',
  faded: 'Your nods lost precision once the Mask Reveal sped things up.',
  unknown: 'Not enough clean nods to read a pattern — check your framing and run it again.',
};

function maskRevealStat(rawData: RawGameData): V6PerfStat {
  if (rawData.maskRevealNodsCompleted === 0) {
    return { label: 'Mask Reveal nods', value: '0/8 logged', color: V6.textSec };
  }
  return rawData.maskRevealNodsCompleted === 8
    ? { label: 'Mask Reveal nods', value: 'All 8 logged', color: V6.green }
    : { label: 'Mask Reveal nods', value: `${rawData.maskRevealNodsCompleted}/8 logged`, color: V6.amber };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeSeraikellaChhauScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const baseRate = (rawData.cleanNodsCompleted / 20) * 100;
  const revealRate = (rawData.maskRevealNodsCompleted / 8) * 100;
  const read = phasesRead(baseRate, revealRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the Mask Reveal' },
    { t: 1, v: Math.round(revealRate), label: 'During the Mask Reveal' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean nods', value: `${rawData.cleanNodsCompleted}/20`, color: V6.green },
    { label: 'Mask nods', value: `${rawData.maskNodsCollected}/4`, color: V6.amber },
    maskRevealStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: rawData.cleanNodsCompleted,
    primaryLabel: 'clean nods',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'A nod trusted to carry the story without a face to help it — full downward flexion on the centre line, then straight back to centre',
  });

  // seraikella-chhau has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/seraikella-chhau' }
      : { label: 'Play again and lock it in', href: '/app/games/seraikella-chhau' };

  return {
    testLabel: 'Range of Motion · The Seraikella Chhau',
    testSubLabel: 'Just now · 30-second Chhau rehearsal',
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: 'How you performed · 30-second rehearsal',
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-nod completion rate',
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
