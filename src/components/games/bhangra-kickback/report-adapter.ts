/**
 * The Bhangra Kickback adapter for the v6 report template.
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
import { computeBhangraKickbackScore } from '@/games/bhangra-kickback/scoring';
import { GAME, REACHABLE_DHOL_BEATS, REP_OPPORTUNITIES_TOTAL, creditedRepsTotal } from '@/games/bhangra-kickback/activity';
import type { RawGameData } from '@/games/bhangra-kickback/types';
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
  'warmed-up': 'Your kickback got MORE honest as the dhol quickened — full reach, full control, faster than the opening beat.',
  held: 'You held a clean, full kickback all the way through, even into the Baisakhi Beat.',
  steady: 'Your kickback quality stayed close to steady from the first marker to the last.',
  faded: 'Your kickbacks shortened once the pace rose in the Baisakhi Beat.',
  unknown: 'Not enough clean kickbacks to read a pattern — check your framing and perform it again.',
};

function baisakhiBeatStat(rawData: RawGameData): V6PerfStat {
  const total = GAME.BAISAKHI_KICK_COUNT;
  const done = rawData.baisakhiBeatKicksCompleted;
  if (done === 0) return { label: 'Baisakhi Beat kicks', value: `0/${total} danced`, color: V6.textSec };
  return done === total
    ? { label: 'Baisakhi Beat kicks', value: `All ${total} danced`, color: V6.green }
    : { label: 'Baisakhi Beat kicks', value: `${done}/${total} danced`, color: V6.amber };
}

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeBhangraKickbackScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'mobility');

  const credited = creditedRepsTotal(rawData);
  const baseRate = (rawData.cleanKicksCompleted / GAME.BASE_KICK_COUNT) * 100;
  const baisakhiRate = (rawData.baisakhiBeatKicksCompleted / GAME.BAISAKHI_KICK_COUNT) * 100;
  const read = phasesRead(baseRate, baisakhiRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(baseRate), label: 'Before the Baisakhi Beat' },
    { t: 1, v: Math.round(baisakhiRate), label: 'During the Baisakhi Beat' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Clean kickbacks', value: `${credited}/${REP_OPPORTUNITIES_TOTAL}`, color: V6.green },
    { label: 'Dhol beats', value: `${rawData.dholBeatsCollected}/${REACHABLE_DHOL_BEATS}`, color: V6.amber },
    baisakhiBeatStat(rawData),
  ];

  const lens = resolveLens(age);
  const lensCopy = MOBILITY_LENS_COPY[lens];

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount: credited,
    primaryLabel: 'clean kickbacks',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Driving the bent leg backward and up to the marker, then lowering it with control',
  });

  // bhangra-kickback has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/bhangra-kickback' }
      : { label: 'Perform again and lock it in', href: '/app/games/bhangra-kickback' };

  return {
    testLabel: 'Range of Motion · The Bhangra Kickback',
    testSubLabel: `Just now · ${GAME.DURATION_MS / 1000}-second kickback`,
    heroEyebrow: 'Your range of motion today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: `How you performed · ${GAME.DURATION_MS / 1000}-second kickback`,
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Clean-kickback completion rate',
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
