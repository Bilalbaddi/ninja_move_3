'use client';

/**
 * ReportView — NN7 Chuvadukal Footwork.
 * Port of report.js: musculage hero, scoring pipeline, reflex readouts, recommendation.
 */

import React, { useMemo } from 'react';
import { Award, Footprints, Gauge } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/chuvadukal-footwork-l2/scoring';
import type { RawGameData } from '@/games/chuvadukal-footwork-l2/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your lower-limb reflex is tracking younger than your age — excellent foot reaction speed!';
  if (ageDiff <= 8)  return 'Your footwork reflex is right on track for your age. Keep up the agility and footwork drills!';
  if (ageDiff <= 15) return 'Foot reaction time is slightly below average. Targeted ladder drills, agility training, and reaction exercises can help.';
  return 'Lower-limb reflex needs attention. Consider balance and footwork training with a qualified instructor, or consult a physiotherapist.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding lower-limb reflex! You consistently stepped on targets under rising tempo with few errors. Maintain this with regular Chuvadukal footwork drills and agility training.';
  if (pct >= 75)   return 'Good foot reaction time. You performed well under the increasing tempo. To push further, add ladder drills, quick-step exercises, and tempo variations to your routine.';
  if (pct >= 50)   return 'Moderate footwork reflex. Consistent agility training — quick-step drills, rhythmic step patterns, and balance work — can noticeably improve your reaction time under pressure.';
  if (pct >= 25)   return 'Below-average lower-limb reaction speed detected. Focus on footwork fundamentals: simple step patterns, agility ladders, and slow-to-fast tempo progressions. Check with a physiotherapist if you experience balance issues.';
  return 'Lower-limb reflex is significantly below average. A clinical assessment of balance, proprioception, and lower-limb coordination is recommended before intensive reflex training.';
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(() => {
    // The frozen NN7 pipeline is banded against a 24-target ceiling.
    // This level now presents 60 targets, so hits are rescaled to the
    // calibrated scale before banding. Proportion is preserved exactly.
    const greenBustsScaled = Math.round((rawData.greenBusts / rawData.targetsPresented) * 24);
    return computeCDE(greenBustsScaled, rawData.redBusts, profile.age, 0, { points: rawData.bonusPoints ?? 0, ceiling: rawData.bonusCeiling ?? 0 });
  }, [rawData.greenBusts, rawData.targetsPresented, rawData.redBusts, rawData.bonusPoints, rawData.bonusCeiling, profile.age]);

  const ageDiff    = scores.musculage - profile.age;
  const hero       = ageTone(ageDiff, 8, 15);

  const rxDisplay    = rawData.avgReactionMs != null ? rawData.avgReactionMs + ' ms' : '—';
  const firstHalf    = rawData.hitsFirstHalf  ?? 0;
  const secondHalf   = rawData.hitsSecondHalf ?? 0;
  const leftFoot     = rawData.leftFootHits   ?? 0;
  const rightFoot    = rawData.rightFootHits  ?? 0;
  const missCount    = rawData.misses         ?? 0;
  const trapCount    = rawData.redBusts       ?? 0;

  const fatigue  = firstHalf > 0 && secondHalf < firstHalf * 0.7 ? ' (fatigue drop detected)' : '';
  const footBal  = leftFoot === 0 && rightFoot === 0 ? '—'
    : Math.abs(leftFoot - rightFoot) <= 2 ? 'Balanced'
    : leftFoot > rightFoot ? 'Left dominant' : 'Right dominant';

  const capped = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  return (
    <ClassicReport
      gameId="chuvadukal-footwork-l2"
      kicker="Boots on Ground · Level 2 · Neeta Chuvadu"
      meta={[profile.gender, rawData.elapsed ? `${rawData.elapsed.toFixed(0)}s` : null]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Boots on Ground · Level 2 is a wellness assessment, not a diagnostic tool. Reflex Age is a tracking metric, not a medical result. Ensure a clear, non-slip floor with space to step in all directions. Skip if you have balance impairment, dizziness, or lower-limb injury. Consult a physician before starting."
    >
      <AgeHero
        label="Reflex Age"
        age={scores.musculage}
        userAge={profile.age}
        score={scores.displayScore}
        scoreLabel="Display score"
        interpretation={interpretation(ageDiff)}
      />
      <CoachNote title={recTitle(scores.displayScore)} tone={hero}>{recText(scores.displayScore)}</CoachNote>

      <Panels>
        <Panel icon={Footprints} title="Key metrics" wide>
          <Tiles
            min={130}
            items={[
              { label: 'Steps hit', value: <>{rawData.greenBusts}<small>/{rawData.targetsPresented}</small></>, tone: 'good', meter: (rawData.greenBusts / (rawData.targetsPresented || 1)) * 100 },
              { label: 'Trap steps', value: <>{trapCount}<small>/{rawData.redsPresented}</small></>, tone: 'bad' },
              { label: 'Misses', value: missCount, tone: 'mute' },
              { label: 'Avg reaction', value: rxDisplay, tone: 'warn' },
              { label: 'Left foot', value: leftFoot, tone: 'teal' },
              { label: 'Right foot', value: rightFoot, tone: 'teal' },
            ]}
          />
        </Panel>

        <Panel icon={Gauge} title="Reflex readouts">
          <Ledger
            rows={[
              { label: 'Average reaction time', value: rxDisplay, tone: 'warn' },
              { label: 'First-half hits (1–30)', value: firstHalf },
              { label: <>Second-half hits (31–60){fatigue && <small style={{ color: 'var(--ayu-warn)' }}>{fatigue}</small>}</>, value: secondHalf },
              { label: 'Foot balance', value: footBal, tone: 'teal' },
              { label: 'Left / right-foot hits', value: `${leftFoot} / ${rightFoot}` },
              { label: 'Misses', value: missCount },
              { label: <>Traps stepped <small style={{ color: 'var(--ayu-mute)' }}>(no point penalty — costs your streak, priced into red band)</small></>, value: `${trapCount}/${rawData.redsPresented}`, tone: 'bad' },
            ]}
          />
        </Panel>

        <Panel icon={Award} title="Streak & rewards">
          <Tiles
            min={110}
            items={[
              { label: 'Titanium orbs', value: <>{rawData.orbsCollected}<small>/{rawData.orbsSpawned}</small></>, tone: 'gold' },
              { label: 'Best streak', value: rawData.bestStreak, tone: 'teal' },
              { label: 'Base points', value: <>{rawData.basePoints}<small>/{rawData.baseCeiling}</small></>, tone: 'good' },
              { label: 'Bonus points', value: <>{rawData.bonusPoints}<small>/{rawData.bonusCeiling}</small></>, tone: 'gold' },
            ]}
          />
        </Panel>
      </Panels>

      <ScoreBreakdown
        note="Trap steps are priced into the red band — not deducted twice (penal = 0)"
        rows={[
          { label: 'Correct steps landed (Steps hit, X-axis)', value: `${rawData.greenBusts}/${rawData.targetsPresented} → Green band: ${scores.xb}`, tone: 'good' },
          { label: 'Steps on red traps (Trap steps, Y-axis)', value: `${rawData.redBusts}/${rawData.redsPresented} → Red band: ${scores.yb}`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned: 70% green / 30% red)', value: `${scores.preCondPct.toFixed(1)}%` },
          { label: 'Your age group (Age cohort)', value: AGE_COHORTS[scores.cohort] },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.factor}`, tone: 'teal' },
          { label: 'Score after age adjustment (Conditioned)', value: `${scores.conditionedPct.toFixed(1)}%${capped}` },
          { label: 'Score before bonus (base, out of 100)', value: `${scores.baseScore?.toFixed(1)}` },
          { label: 'Bonus points earned', value: `+${scores.bonusScore?.toFixed(1)}`, tone: 'warn' },
          { label: 'Score after bonus (base + bonus)', value: `${scores.totalScore?.toFixed(1)}` },
          { label: 'Age-adjusted score WITHOUT bonus', value: `${scores.conditionedNoBonus?.toFixed(1)}`, tone: 'mute' },
          { label: 'Age-adjusted score WITH bonus', value: `${scores.conditionedWithBonus?.toFixed(1)}`, tone: 'teal' },
          { label: 'Age WITHOUT bonus', value: `${scores.musculageNoBonus} yrs`, tone: 'mute' },
          { label: 'Your final score (Display score)', value: `${Math.round(scores.displayScore)}/100` },
          { label: 'Reflex Age', value: `${scores.musculage} yrs`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
