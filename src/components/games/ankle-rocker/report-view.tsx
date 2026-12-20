'use client';

/**
 * ReportView — KS7 Ankle Rocker.
 * Mobility-age hero, granular reason list, penalty breakdown, scoring pipeline.
 */

import React, { useMemo } from 'react';
import { Footprints, ListChecks, Scale, ShieldAlert } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/ankle-rocker/scoring';
import type { RawGameData } from '@/games/ankle-rocker/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your ankle mobility is tracking younger than your age — excellent dorsiflexion and plantarflexion range!';
  if (ageDiff <= 5)  return 'Your ankle range of motion is right on track for your age. Keep up the mobility work!';
  if (ageDiff <= 15) return 'Ankle ROM is a little below average. Daily calf raises and heel rocks can help.';
  return 'Ankle mobility needs attention. Consider working with a physiotherapist on ankle range of motion.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding ankle mobility! Clean heel-raises and toe-raises with no compensation. Maintain this with regular calf and tibialis stretching.';
  if (pct >= 75)   return 'Good ankle range of motion. To go deeper, add slow eccentric calf raises and standing dorsiflexion stretches to your routine.';
  if (pct >= 50)   return 'Moderate ankle mobility. Daily heel rocks, calf raises, and ankle circles can noticeably improve your range over a few weeks.';
  if (pct >= 25)   return 'Below-average ankle ROM detected. Add calf and tibialis anterior stretching to your routine. If you have ankle stiffness or pain, discuss with your physiotherapist first.';
  return 'Ankle ROM is significantly below average. A clinical assessment of ankle mobility is recommended before intensive training.';
}

function balanceText(left: number, right: number, label: string): { text: string; balanced: boolean } {
  const maxV = Math.max(left, right);
  if (maxV <= 0) return { text: `${label}: balanced`, balanced: true };
  const diff = Math.abs(left - right) / maxV;
  if (diff < 0.20) return { text: `${label}: balanced`, balanced: true };
  const dominant = left > right ? 'left' : 'right';
  return { text: `${label}: ${dominant} side stronger`, balanced: false };
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const penalPoints = useMemo(
    () => (rawData.penalViolations ?? []).reduce((s, v) => s + ({ 1: 5, 2: 10, 3: 15 }[v.level] ?? 0), 0),
    [rawData.penalViolations],
  );

  const scores = useMemo(
    () => computeCDE(rawData.toeRaiseCount ?? 0, 10 - (rawData.heelRaiseCount ?? 0), profile.age, penalPoints),
    [rawData.toeRaiseCount, rawData.heelRaiseCount, profile.age, penalPoints],
  );

  const ageDiff  = scores.musculage - profile.age;
  const hero     = ageTone(ageDiff);
  const interp   = interpretation(ageDiff);
  const recT     = recTitle(scores.displayScore);
  const recBody  = recText(scores.displayScore);
  const capped   = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  const heelBal = balanceText(rawData.leftHeelLifts ?? 0, rawData.rightHeelLifts ?? 0, 'Heel-raises');
  const toeBal  = balanceText(rawData.leftToeLifts ?? 0, rawData.rightToeLifts ?? 0, 'Toe-raises');

  const penalties = rawData.penalViolations ?? [];
  const penalLabel = (level: number): string => ({ 1: '−5', 2: '−10', 3: '−15' }[level] ?? '');

  return (
    <ClassicReport
      gameId="ankle-rocker"
      kicker="Ankle Rocker · KS7"
      meta={[profile.gender, rawData.elapsed ? `${Math.round(rawData.elapsed)}s` : null]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Ankle Rocker is a wellness assessment, not a medical diagnosis. Mobility Age is a tracking metric, not a clinical result. Rise and lower with control; never force the movement. Stop if you feel pain or cramp. Consult a physician before starting if you have ankle or balance conditions."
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
        <Panel icon={Footprints} title="Key numbers">
          <Tiles
            min={110}
            items={[
              { label: 'Toe-raises', value: <>{rawData.toeRaiseCount ?? 0}<small>/10</small></>, tone: 'good', meter: (rawData.toeRaiseCount ?? 0) * 10 },
              { label: 'Heel-raises', value: <>{rawData.heelRaiseCount ?? 0}<small>/10</small></>, tone: 'teal', meter: (rawData.heelRaiseCount ?? 0) * 10 },
              { label: 'Penalties', value: penalties.length, tone: 'bad' },
            ]}
          />
          <Callout tone={heelBal.balanced && toeBal.balanced ? 'good' : 'warn'} title="Breakdown:">
            Heel-raises: {rawData.heelRaiseCount ?? 0}/10 · Toe-raises: {rawData.toeRaiseCount ?? 0}/10
            {penalties.length > 0
              ? penalties.map((v) => ` · ${penalLabel(v.level)}: ${v.reason}`).join('')
              : ' · No penalties'}
            {' · '}{heelBal.text}{' · '}{toeBal.text}
          </Callout>
        </Panel>

        <Panel icon={Scale} title="Left vs right control">
          <Tiles
            min={100}
            items={[
              { label: 'Heel-raises · left', value: (( rawData.leftHeelLifts ?? 0) * 100).toFixed(1), tone: 'teal' },
              { label: 'Heel-raises · right', value: ((rawData.rightHeelLifts ?? 0) * 100).toFixed(1), tone: 'teal' },
              { label: 'Toe-raises · left', value: ((rawData.leftToeLifts ?? 0) * 100).toFixed(1), tone: 'gold' },
              { label: 'Toe-raises · right', value: ((rawData.rightToeLifts ?? 0) * 100).toFixed(1), tone: 'gold' },
            ]}
          />
        </Panel>

        <Panel icon={ListChecks} title="Next steps">
          <p className="ayu-lead" style={{ fontWeight: 300 }}>
            Practise slow calf raises and heel rocks daily; retest in 2 weeks.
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
          { label: 'Successful toe raises (green targets, X-axis)', value: `${rawData.toeRaiseCount ?? 0}/10 → Band ${scores.xb}`, tone: 'good' },
          { label: 'Missed heel rocks (red targets, Y-axis)', value: `${10 - (rawData.heelRaiseCount ?? 0)} → Band ${scores.yb}`, tone: 'bad' },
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
