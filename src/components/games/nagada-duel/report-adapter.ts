/**
 * The Nagada Duel adapter for the v6 report template.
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
import { computeNagadaDuelScore } from '@/games/nagada-duel/scoring';
import { GAME, LIVE_CUES, REACHABLE_EMBERS } from '@/games/nagada-duel/activity';
import type { RawGameData } from '@/games/nagada-duel/types';
import {
  buildTrajectory,
  celebrateAndFocus,
  deltaPill,
  phasesRead,
  V6,
  type CurvePoint,
} from '@/lib/report/v6-metrics';
import { REFLEX_LENS_COPY, resolveLens } from '@/lib/report/v6-copy';
import { dummyTrend } from '@/lib/report/v6-dummy';
import type { GameReportV6Props, V6PerfStat } from '@/components/reports/v6/GameReportV6';

/** Round length in whole seconds — derived, never a literal. */
const DURATION_S = GAME.DURATION_MS / 1000;

const PHASES_SENTENCES = {
  'warmed-up': 'You answered faster and cleaner once the Chingari Toofan hit — pressure sharpened you.',
  held: 'You held your reaction speed through the Chingari Toofan without dropping off.',
  steady: 'Your reaction speed stayed close to steady through the Chingari Toofan.',
  faded: 'Your reaction speed dropped once the rapid-fire Chingari Toofan hit.',
  unknown: 'Not enough clean answers to read a pattern — check your framing and run it again.',
};

export function buildReportProps(
  rawDataRec: Record<string, unknown>,
  profile: { age: number; gender: string },
): Omit<GameReportV6Props, 'onRetake'> {
  const rawData = rawDataRec as unknown as RawGameData;
  const age = profile.age;

  const scored = computeNagadaDuelScore(rawData, age);
  const score = Math.max(0, Math.min(100, Math.round(scored.displayScore)));
  const musculage = Math.round(scored.musculage);

  const delta = deltaPill(musculage, age);
  const trajectory = buildTrajectory(dummyTrend(age), 'reflex');

  const preStormRate = (rawData.liveCuesAnswered / LIVE_CUES) * 100;
  const stormRate = (rawData.stormCuesAnswered / GAME.STORM_CUES) * 100;
  const read = phasesRead(preStormRate, stormRate, PHASES_SENTENCES);

  const curve: CurvePoint[] = [
    { t: 0, v: Math.round(preStormRate), label: 'Before the storm' },
    { t: 1, v: Math.round(stormRate), label: 'During the storm' },
  ];

  const stats: V6PerfStat[] = [
    { label: 'Live cues answered', value: `${rawData.liveCuesAnswered}/${LIVE_CUES}`, color: V6.green },
    { label: 'Embers collected', value: `${rawData.embersCollected}/${REACHABLE_EMBERS}`, color: V6.amber },
    { label: 'Storm cues answered', value: `${rawData.stormCuesAnswered}/${GAME.STORM_CUES}`, color: read.color },
  ];

  const lens = resolveLens(age);
  const lensCopy = REFLEX_LENS_COPY[lens];

  const primaryCount = rawData.liveCuesAnswered + rawData.stormCuesAnswered;

  const { celebrate, focus } = celebrateAndFocus({
    read,
    score,
    primaryCount,
    primaryLabel: 'clean answers',
    trajectory: trajectory.state,
    lensFocus: lensCopy.focus,
    lowScoreFocus: 'Answering the low and high beats before the reaction window closes',
  });

  // nagada-duel has no harder sibling registered — every branch replays it.
  const primaryCta =
    delta.delta < -3 || delta.delta > 3
      ? { label: 'Run it again', href: '/app/games/nagada-duel' }
      : { label: 'Perform again and lock it in', href: '/app/games/nagada-duel' };

  return {
    testLabel: 'Reflex · The Nagada Duel',
    testSubLabel: `Just now · ${DURATION_S}-second duel`,
    heroEyebrow: 'Your reflexes today',
    musculage,
    userAge: age,
    score,
    delta,
    trajectory,
    performance: {
      eyebrow: `How you performed · ${DURATION_S}-second duel`,
      sentence: read.sentence,
      variant: 'phases',
      curve,
      curveLabel: 'Answer rate',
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
