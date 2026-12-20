'use client';

/**
 * ReportView — FA8 Horse Stance Side Bend.
 * Port of report.js: musculage hero, pipeline detail, key metrics,
 * L/R breakdown, compensation breakdown, recommendation.
 */

import React, { useMemo } from 'react';
import { Scale, ShieldAlert, Target } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/horse-stance-sidebend/scoring';
import type { RawGameData } from '@/games/horse-stance-sidebend/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your lateral spinal flexion is tracking younger than your age — excellent trunk mobility!';
  if (ageDiff <= 5)  return 'Your side-bend range is right on track for your age. Keep up the lateral mobility work!';
  if (ageDiff <= 15) return 'Lateral flexion ROM is a little below average. Targeted side-stretches and lateral hip-opener work can help.';
  return 'Side-bend ROM needs attention. Consider working with a physiotherapist on lateral spinal mobility.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding lateral spinal flexibility! Both sides show deep, clean side-bends with minimal compensation. Maintain this with regular quadratus-lumborum and lateral hip-flexor stretching.';
  if (pct >= 75)   return 'Good lateral trunk mobility. To go deeper, focus on side-stretch exercises — standing lateral lunges, triangle pose, and seated side-bends with a resistance band.';
  if (pct >= 50)   return 'Moderate side-bend depth. Daily lateral stretching (doorframe side-stretches, standing lateral lunges, yoga triangle pose) can noticeably improve your ROM over weeks.';
  if (pct >= 25)   return 'Below-average lateral flexion detected. Add spinal mobility and quadratus-lumborum stretches to your routine. If you have back or hip tightness, discuss with your physiotherapist first.';
  return 'Lateral spinal ROM is significantly below average. A clinical assessment of spinal mobility and paraspinal muscle flexibility is recommended before intensive training.';
}

function asymmetryText(asym: number, peakLeanL: number, peakLeanR: number): { label: string; detail: string; positive: boolean } {
  const asymPct = (asym * 100).toFixed(0) + '%';
  if (asym < 0.10) {
    return {
      label: 'Symmetric lateral flexion',
      detail: 'Both sides show similar lean depth — excellent bilateral balance for spinal mobility.',
      positive: true,
    };
  }
  const dominant = peakLeanL >= peakLeanR ? 'left' : 'right';
  const asymSym  = asym < 0.25 ? 'Mild asymmetry' : 'Significant asymmetry';
  const tip      = asym >= 0.25
    ? ' Consider targeted quadratus-lumborum stretching on the restricted side.'
    : ' Mild asymmetry is common; monitor over time.';
  return {
    label: `Lean asymmetry: ${asymSym} (${asymPct})`,
    detail: `Your ${dominant} side shows greater lateral flexion. Asymmetry may reflect unilateral spinal tightness, quadratus-lumborum restriction, or scoliotic posture.${tip}`,
    positive: false,
  };
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(
    () => computeCDE(rawData.greenBusts ?? 0, rawData.redBusts ?? 0, profile.age, 0),
    [rawData.greenBusts, rawData.redBusts, profile.age],
  );

  const ageDiff  = scores.musculage - profile.age;
  const hero     = ageTone(ageDiff);
  const interp   = interpretation(ageDiff);
  const recT     = recTitle(scores.displayScore);
  const recBody  = recText(scores.displayScore);
  const asym     = rawData.leanAsymmetry ?? 0;
  const asymInfo = asymmetryText(asym, rawData.peakLeanL ?? 0, rawData.peakLeanR ?? 0);
  const capped   = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  return (
    <ClassicReport
      gameId="horse-stance-sidebend"
      kicker="Horse Stance Side Bend · FA8"
      meta={[profile.gender, rawData.elapsed ? `${Math.round(rawData.elapsed)}s` : null]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Horse Stance Side Bend is a wellness assessment, not a medical diagnosis. Mobility Age is a tracking metric, not a clinical result. Bend only within a comfortable range; never force the lean. Skip if you have back, hip, or knee pain. Consult a physician before starting."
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
        <Panel icon={Target} title="Key numbers">
          <Tiles
            min={110}
            items={[
              { label: 'Bend tiers', value: <>{rawData.greenBusts ?? 0}<small>/12</small></>, tone: 'good', meter: ((rawData.greenBusts ?? 0) / 12) * 100 },
              { label: 'Compensations', value: rawData.redBusts ?? 0, tone: 'bad' },
              { label: 'Misses', value: rawData.misses ?? 0, tone: 'mute' },
            ]}
          />
          <Ledger
            rows={[
              { label: 'Peak lean left', value: `${(rawData.peakLeanL ?? 0).toFixed(1)}°`, tone: 'violet' },
              { label: 'Peak lean right', value: `${(rawData.peakLeanR ?? 0).toFixed(1)}°`, tone: 'teal' },
            ]}
          />
        </Panel>

        <Panel icon={Scale} title="Left vs right">
          <Tiles
            min={120}
            items={[
              { label: 'Right', bends: rawData.rightBends ?? 0, peak: rawData.peakLeanR ?? 0, tone: 'teal' as const },
              { label: 'Left', bends: rawData.leftBends ?? 0, peak: rawData.peakLeanL ?? 0, tone: 'violet' as const },
            ].map((s) => ({
              value: <>{s.bends}<small>/6</small></>,
              label: `${s.label} · tiers`,
              tone: s.tone,
              meter: (s.bends / 6) * 100,
              sub: `${s.peak.toFixed(1)}° peak`,
            }))}
          />
          <Callout tone={asymInfo.positive ? 'good' : 'warn'} title={`${asymInfo.label}.`}>
            {asymInfo.detail}
          </Callout>
        </Panel>

        <Panel icon={ShieldAlert} title="Compensation breakdown">
          <Ledger
            rows={([
              { label: 'Forward-fold faults', value: `${rawData.foldFaults ?? 0}`, note: 'bending toward camera' },
              { label: 'Stance-rise faults', value: `${rawData.stanceRiseFaults ?? 0}`, note: 'rising out of horse stance' },
              { label: 'Total compensations', value: `${rawData.redBusts ?? 0}`, note: 'priced into red band' },
              { label: 'Misses', value: `${rawData.misses ?? 0}`, note: 'targets not reached within window' },
            ] as const).map(({ label, value, note }) => ({
              label: <>{label} <small style={{ color: 'var(--ayu-mute)' }}>({note})</small></>,
              value,
            }))}
          />
        </Panel>
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'How far you bent sideways (Bend tiers, X-axis)', value: `${rawData.greenBusts ?? 0}/12 → Band ${scores.xb}`, tone: 'good' },
          { label: 'Unwanted body movements (Compensations, Y-axis)', value: `${rawData.redBusts ?? 0} → Band ${scores.yb}`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned, 70/30)', value: `${scores.preCondPct.toFixed(1)}%` },
          { label: 'Your age group (Age cohort)', value: AGE_COHORTS[scores.cohort] },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.factor}`, tone: 'teal' },
          { label: `Score after age adjustment (Conditioned)${capped}`, value: `${scores.conditionedPct.toFixed(1)}%` },
          { label: 'Your final score (Display score)', value: `${Math.round(scores.displayScore)}/100` },
          { label: 'Mobility Age', value: `${scores.musculage} yrs`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
