'use client';

/**
 * ReportView — KS8 Standing Hip Opener.
 * Mobility-age hero, granular reason list, left/right symmetry, scoring pipeline.
 */

import React, { useMemo } from 'react';
import { ListChecks, Footprints, ShieldAlert } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/standing-hip-opener/scoring';
import type { RawGameData } from '@/games/standing-hip-opener/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your hip mobility is tracking younger than your age — excellent hip abduction and single-leg control!';
  if (ageDiff <= 5)  return 'Your hip range of motion is right on track for your age. Keep up the mobility work!';
  if (ageDiff <= 15) return 'Hip ROM is a little below average. Daily side leg-raises can help build capacity and control.';
  return 'Hip mobility needs attention. Consider working with a physiotherapist on hip abduction and balance.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding hip abduction and single-leg control! Clean side-raises with no compensation on either leg. Maintain this with regular hip and glute-medius strengthening.';
  if (pct >= 75)   return 'Good hip range of motion. To go deeper, add slow tempo side-lying leg raises and standing hip abduction holds to your routine.';
  if (pct >= 50)   return 'Moderate hip mobility. Daily side leg-raises and single-leg balance drills can noticeably improve your range and control over a few weeks.';
  if (pct >= 25)   return 'Below-average hip ROM detected. Add glute-medius strengthening and side leg-raises to your routine. If you have hip stiffness, pain, or balance concerns, discuss with your physiotherapist first.';
  return 'Hip ROM and single-leg balance are significantly below average. A clinical assessment is recommended before intensive training.';
}

function symmetryText(left: number, right: number): { text: string; balanced: boolean } {
  const maxV = Math.max(left, right);
  if (maxV <= 0) return { text: 'Symmetry: balanced', balanced: true };
  const diff = Math.abs(left - right) / maxV;
  if (diff < 0.20) return { text: 'Symmetry: balanced', balanced: true };
  if (right < left) return { text: 'Symmetry: right side weaker', balanced: false };
  return { text: 'Symmetry: left side weaker', balanced: false };
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const penalPoints = useMemo(
    () => (rawData.penalViolations ?? []).reduce((s, v) => s + ({ 1: 5, 2: 10, 3: 15 }[v.level] ?? 0), 0),
    [rawData.penalViolations],
  );

  const scores = useMemo(
    () => computeCDE(rawData.leftRaiseCount ?? 0, 10 - (rawData.rightRaiseCount ?? 0), profile.age, penalPoints),
    [rawData.leftRaiseCount, rawData.rightRaiseCount, profile.age, penalPoints],
  );

  const ageDiff  = scores.musculage - profile.age;
  const hero     = ageTone(ageDiff);
  const interp   = interpretation(ageDiff);
  const recT     = recTitle(scores.displayScore);
  const recBody  = recText(scores.displayScore);
  const capped   = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  const symmetry = symmetryText(rawData.leftRaiseCount ?? 0, rawData.rightRaiseCount ?? 0);

  const penalties = rawData.penalViolations ?? [];
  const penalLabel = (level: number): string => ({ 1: '−5', 2: '−10', 3: '−15' }[level] ?? '');

  return (
    <ClassicReport
      gameId="standing-hip-opener"
      kicker="Standing Hip Opener · KS8"
      meta={[profile.gender, rawData.elapsed ? `${Math.round(rawData.elapsed)}s` : null]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Standing Hip Opener is a wellness assessment, not a medical diagnosis. Mobility Age is a tracking metric, not a clinical result. This is a single-leg balance movement — keep a wall or chair within reach and never force the range. Stop if you feel pain or lose your balance. Consult a physician before starting if you have hip or balance conditions."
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
        <Panel icon={Footprints} title="Key numbers" tag={symmetry.text}>
          <Tiles
            min={110}
            items={[
              { label: 'Left leg', value: <>{rawData.leftRaiseCount ?? 0}<small>/10</small></>, tone: 'good', meter: (rawData.leftRaiseCount ?? 0) * 10 },
              { label: 'Right leg', value: <>{rawData.rightRaiseCount ?? 0}<small>/10</small></>, tone: 'teal', meter: (rawData.rightRaiseCount ?? 0) * 10 },
              { label: 'Penalties', value: penalties.length, tone: 'bad' },
            ]}
          />
          <Callout tone={symmetry.balanced ? 'good' : 'warn'} title="Breakdown:">
            Left leg: {rawData.leftRaiseCount ?? 0}/10 · Right leg: {rawData.rightRaiseCount ?? 0}/10 · {symmetry.text}
            {penalties.length > 0
              ? penalties.map((v) => ` · ${penalLabel(v.level)} penalty: ${v.reason}`).join('')
              : ' · No penalties'}
          </Callout>
        </Panel>

        <Panel icon={ListChecks} title="Next steps">
          <p className="ayu-lead" style={{ fontWeight: 300 }}>
            Practise slow side leg-raises daily, focusing on the weaker side; retest in 2 weeks.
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
          { label: 'Successful left-leg raises (green, X-axis)', value: `${rawData.leftRaiseCount ?? 0}/10 → Band ${scores.xb}`, tone: 'good' },
          { label: 'Missed right-leg raises (red, Y-axis)', value: `${10 - (rawData.rightRaiseCount ?? 0)} → Band ${scores.yb}`, tone: 'bad' },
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
