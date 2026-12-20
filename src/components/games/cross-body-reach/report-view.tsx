'use client';

/**
 * ReportView — FA9 Cross-Body Reach.
 * Mobility-age hero, granular reason list, left/right shoulder symmetry, scoring pipeline.
 */

import React, { useMemo } from 'react';
import { ListChecks, MoveHorizontal, ShieldAlert } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/cross-body-reach/scoring';
import type { RawGameData } from '@/games/cross-body-reach/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your shoulder mobility is tracking younger than your age — excellent cross-body reach and control!';
  if (ageDiff <= 5)  return 'Your shoulder horizontal-adduction range is right on track for your age. Keep up the mobility work!';
  if (ageDiff <= 15) return 'Cross-body reach is a little below average. Daily scarf-stretch reaches can help build capacity and control.';
  return 'Shoulder mobility needs attention. Consider working with a physiotherapist on shoulder horizontal adduction.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding shoulder horizontal adduction and control! Clean cross-reaches with no compensation on either side. Maintain this with regular shoulder and posterior-cuff strengthening.';
  if (pct >= 75)   return 'Good cross-body shoulder range of motion. To go deeper, add slow tempo scarf stretches and doorway pec stretches to your routine.';
  if (pct >= 50)   return 'Moderate shoulder mobility. Daily cross-body shoulder stretches and posture work can noticeably improve your range and control over a few weeks.';
  if (pct >= 25)   return 'Below-average shoulder horizontal-adduction ROM detected. Add scarf stretches and posture correction to your routine. If you have shoulder stiffness or pain, discuss with your physiotherapist first.';
  return 'Shoulder mobility is significantly below average. A clinical assessment is recommended before intensive training.';
}

function symmetryText(left: number, right: number): { text: string; balanced: boolean } {
  const maxV = Math.max(left, right);
  if (maxV <= 0) return { text: 'Symmetry: balanced', balanced: true };
  const diff = Math.abs(left - right) / maxV;
  if (diff < 0.20) return { text: 'Symmetry: balanced', balanced: true };
  if (right < left) return { text: 'Right shoulder is tighter', balanced: false };
  return { text: 'Left shoulder is tighter', balanced: false };
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const penalPoints = useMemo(
    () => (rawData.penalViolations ?? []).reduce((s, v) => s + ({ 1: 5, 2: 10, 3: 15 }[v.level] ?? 0), 0),
    [rawData.penalViolations],
  );

  const scores = useMemo(
    () => computeCDE(rawData.leftReachCount ?? 0, 10 - (rawData.rightReachCount ?? 0), profile.age, penalPoints),
    [rawData.leftReachCount, rawData.rightReachCount, profile.age, penalPoints],
  );

  const ageDiff  = scores.musculage - profile.age;
  const hero     = ageTone(ageDiff);
  const interp   = interpretation(ageDiff);
  const recT     = recTitle(scores.displayScore);
  const recBody  = recText(scores.displayScore);
  const capped   = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  const symmetry = symmetryText(rawData.leftReachCount ?? 0, rawData.rightReachCount ?? 0);

  const penalties = rawData.penalViolations ?? [];
  const penalLabel = (level: number): string => ({ 1: '−5', 2: '−10', 3: '−15' }[level] ?? '');

  return (
    <ClassicReport
      gameId="cross-body-reach"
      kicker="Cross-Body Reach · FA9"
      meta={[profile.gender, rawData.elapsed ? `${Math.round(rawData.elapsed)}s` : null]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Cross-Body Reach is a wellness assessment, not a medical diagnosis. Mobility Age is a tracking metric, not a clinical result. Move your arm within a comfortable range and never force or bounce it. Stop if you feel shoulder or neck pain. Consult a physician before starting if you have a shoulder condition."
    >
      <AgeHero
        label="Mobility Age"
        age={scores.musculage}
        userAge={profile.age}
        score={scores.displayScore}
        scoreLabel="Display score"
        interpretation={interp}
      />
      <CoachNote title={recT} tone={hero}>{recBody}</CoachNote>

      <Panels>
        <Panel icon={MoveHorizontal} title="Key numbers" tag={symmetry.text}>
          <Tiles
            min={110}
            items={[
              { label: 'Left arm', value: <>{rawData.leftReachCount ?? 0}<small>/10</small></>, tone: 'good', meter: (rawData.leftReachCount ?? 0) * 10 },
              { label: 'Right arm', value: <>{rawData.rightReachCount ?? 0}<small>/10</small></>, tone: 'teal', meter: (rawData.rightReachCount ?? 0) * 10 },
              { label: 'Penalties', value: penalties.length, tone: 'bad' },
            ]}
          />
          <Callout tone={symmetry.balanced ? 'good' : 'warn'} title="Breakdown:">
            Left arm: {rawData.leftReachCount ?? 0}/10 · Right arm: {rawData.rightReachCount ?? 0}/10 · {symmetry.text}
            {penalties.length > 0
              ? penalties.map((v) => ` · ${penalLabel(v.level)} penalty: ${v.reason}`).join('')
              : ' · No penalties'}
          </Callout>
        </Panel>

        <Panel icon={ListChecks} title="Next steps">
          <p className="ayu-lead" style={{ fontWeight: 300 }}>
            Practise gentle cross-body shoulder stretches daily, focusing on the tighter side; retest in 2 weeks.
          </p>
        </Panel>

        {penalties.length > 0 && (
          <Panel icon={ShieldAlert} title="Penalty breakdown" tag={`${penalties.length} noted`}>
            <Ledger rows={penalties.map((v) => ({ label: v.reason, value: penalLabel(v.level), tone: 'bad' as const }))} />
          </Panel>
        )}
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'Successful left-arm reaches (green, X-axis)', value: `${rawData.leftReachCount ?? 0}/10 → Band ${scores.xb}`, tone: 'good' },
          { label: 'Missed right-arm reaches (red, Y-axis)', value: `${10 - (rawData.rightReachCount ?? 0)} → Band ${scores.yb}`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned, 70/30)', value: `${scores.preCondPct.toFixed(1)}%` },
          { label: 'Your age group (Age cohort)', value: AGE_COHORTS[scores.cohort] },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.factor}`, tone: 'teal' },
          { label: `Score after age adjustment (Conditioned)${capped}`, value: `${scores.conditionedPct.toFixed(1)}%` },
          { label: 'Points lost for form mistakes (Penalty deduction)', value: `−${scores.penalPoints}`, tone: 'bad' },
          { label: 'Your final score (Display score)', value: `${Math.round(scores.displayScore)}/100` },
          { label: 'Mobility Age', value: `${scores.musculage} yrs`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
