'use client';

/**
 * ReportView — KS9 Reach & Rise.
 * Mobility-age hero, granular reason list, flexion/extension balance, scoring pipeline.
 */

import React, { useMemo } from 'react';
import { ListChecks, MoveVertical, ShieldAlert } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/reach-and-rise/scoring';
import type { RawGameData } from '@/games/reach-and-rise/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your spinal reach is tracking younger than your age — excellent flexion and extension control!';
  if (ageDiff <= 5)  return 'Your sagittal spinal reach is right on track for your age. Keep up the mobility work!';
  if (ageDiff <= 15) return 'Spinal reach is a little below average. Daily forward folds and gentle overhead reaches can help build capacity.';
  return 'Spinal mobility needs attention. Consider working with a physiotherapist on flexion and extension range.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding sagittal spinal reach! Clean forward folds and tall overhead reaches with no compensation. Maintain this with regular mobility work.';
  if (pct >= 75)   return 'Good spinal range of motion. To go deeper, add slow controlled forward folds and gentle overhead extension holds to your routine.';
  if (pct >= 50)   return 'Moderate spinal mobility. Daily forward reaches and gentle overhead extensions can noticeably improve your range and control over a few weeks.';
  if (pct >= 25)   return 'Below-average sagittal ROM detected. Add gentle spinal mobility drills to your routine. If you have back stiffness or pain, discuss with your physiotherapist first.';
  return 'Spinal flexion and extension range are significantly below average. A clinical assessment is recommended before intensive training.';
}

function balanceText(forward: number, extension: number): { text: string; balanced: boolean } {
  const maxV = Math.max(forward, extension);
  if (maxV <= 0) return { text: 'Balance: even', balanced: true };
  const diff = Math.abs(forward - extension) / maxV;
  if (diff < 0.20) return { text: 'Balance: even', balanced: true };
  if (extension < forward) return { text: 'Extension is your stiffer direction', balanced: false };
  return { text: 'Flexion is your stiffer direction', balanced: false };
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const penalPoints = useMemo(
    () => (rawData.penalViolations ?? []).reduce((s, v) => s + ({ 1: 5, 2: 10, 3: 15 }[v.level] ?? 0), 0),
    [rawData.penalViolations],
  );

  const scores = useMemo(
    () => computeCDE(rawData.forwardReachCount ?? 0, 10 - (rawData.extensionReachCount ?? 0), profile.age, penalPoints),
    [rawData.forwardReachCount, rawData.extensionReachCount, profile.age, penalPoints],
  );

  const ageDiff  = scores.musculage - profile.age;
  const hero     = ageTone(ageDiff);
  const interp   = interpretation(ageDiff);
  const recT     = recTitle(scores.displayScore);
  const recBody  = recText(scores.displayScore);
  const capped   = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  const balance = balanceText(rawData.forwardReachCount ?? 0, rawData.extensionReachCount ?? 0);

  const penalties = rawData.penalViolations ?? [];
  const penalLabel = (level: number): string => ({ 1: '−5', 2: '−10', 3: '−15' }[level] ?? '');

  return (
    <ClassicReport
      gameId="reach-and-rise"
      kicker="Reach & Rise · KS9"
      meta={[profile.gender, rawData.elapsed ? `${Math.round(rawData.elapsed)}s` : null]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Reach & Rise is a wellness assessment, not a medical diagnosis. Mobility Age is a tracking metric, not a clinical result. Move within a comfortable range and never force the backward reach. Stop if you feel back pain or dizziness. Consult a physician before starting if you have back or balance conditions."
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
        <Panel icon={MoveVertical} title="Key numbers" tag={balance.text}>
          <Tiles
            min={110}
            items={[
              { label: 'Forward reaches', value: <>{rawData.forwardReachCount ?? 0}<small>/10</small></>, tone: 'good', meter: (rawData.forwardReachCount ?? 0) * 10 },
              { label: 'Extension reaches', value: <>{rawData.extensionReachCount ?? 0}<small>/10</small></>, tone: 'teal', meter: (rawData.extensionReachCount ?? 0) * 10 },
              { label: 'Penalties', value: penalties.length, tone: 'bad' },
            ]}
          />
          <Callout tone={balance.balanced ? 'good' : 'warn'} title="Breakdown:">
            Forward reaches: {rawData.forwardReachCount ?? 0}/10 · Extension reaches: {rawData.extensionReachCount ?? 0}/10 · {balance.text}
            {penalties.length > 0
              ? penalties.map((v) => ` · ${penalLabel(v.level)} penalty: ${v.reason}`).join('')
              : ' · No penalties'}
          </Callout>
        </Panel>

        <Panel icon={ListChecks} title="Next steps">
          <p className="ayu-lead" style={{ fontWeight: 300 }}>
            Practise gentle overhead reaches and controlled forward folds daily, focusing on your stiffer direction; retest in 2 weeks.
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
          { label: 'Successful forward folds (green, X-axis)', value: `${rawData.forwardReachCount ?? 0}/10 → Band ${scores.xb}`, tone: 'good' },
          { label: 'Missed backward rises (red, Y-axis)', value: `${10 - (rawData.extensionReachCount ?? 0)} → Band ${scores.yb}`, tone: 'bad' },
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
