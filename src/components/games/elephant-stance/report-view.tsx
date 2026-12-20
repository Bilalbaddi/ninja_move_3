'use client';

/**
 * ReportView — KS4 Elephant Stance.
 * Port of report.js: musculage hero, Gantt bar, pipeline detail,
 * fault breakdown, key metrics, recommendation.
 */

import React, { useMemo } from 'react';
import { Activity, ShieldAlert, Target } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/elephant-stance/scoring';
import type { RawGameData } from '@/games/elephant-stance/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your compound mobility is tracking younger than your age — excellent squat depth and knee tracking!';
  if (ageDiff <= 8)  return 'Your mobility is right on track for your age. Keep up the hip and ankle flexibility work!';
  if (ageDiff <= 20) return 'Compound mobility is a little below average for your age. Hip flexor, ankle, and calf stretching can help.';
  return 'Deep squat mobility needs attention. Consider targeted hip, ankle, and knee mobility work with a physiotherapist.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number, results: RawGameData): string {
  const faultHint = (results.caveFaultL + results.caveFaultR) > 0
    ? ' Focus on hip external rotation to reduce knee cave-in.'
    : '';
  const heelHint = (results.heelFaultL + results.heelFaultR) > 0
    ? ' Ankle dorsiflexion stretches will help keep your heels down.'
    : '';
  if (pct >= 87.5) return 'Outstanding deep squat mobility! Knees tracked well over the feet with sustained hold depth. Maintain with regular hip-flexor and ankle stretching.' + faultHint + heelHint;
  if (pct >= 75)   return 'Good compound mobility. You reached reasonable depth with decent knee tracking. To go deeper, work on hip external rotation and calf flexibility.' + faultHint + heelHint;
  if (pct >= 50)   return 'Moderate squat depth. Daily hip flexor stretches, ankle circles, and progressive squat holds can noticeably improve your range.' + faultHint + heelHint;
  if (pct >= 25)   return 'Below-average squat mobility. Consistent mobility work on hips, ankles, and thoracic spine is recommended. Consider guidance from a physiotherapist.' + faultHint + heelHint;
  return 'Squat mobility is significantly limited. A clinical assessment of hip, knee, and ankle range is recommended before intensive training.';
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(
    () => computeCDE(rawData.greenBusts ?? 0, rawData.redBusts ?? 0, profile.age, 0),
    [rawData.greenBusts, rawData.redBusts, profile.age],
  );

  const ageDiff   = scores.musculage - profile.age;
  const hero      = ageTone(ageDiff, 8, 20);

  const minAge     = Math.floor(profile.age * 0.5);
  const maxAge     = Math.ceil(profile.age * 2.5);
  const range      = maxAge - minAge || 1;
  const userAgePos = ((profile.age - minAge) / range) * 100;
  const musAgePos  = ((Math.max(minAge, Math.min(maxAge, scores.musculage)) - minAge) / range) * 100;

  const holdSec = rawData.maxHoldMs > 0 ? (rawData.maxHoldMs / 1000).toFixed(1) : '0.0';
  const depthPct = rawData.depthAchieved > 0
    ? Math.round(Math.min(100, rawData.depthAchieved / 1.1 * 100)) + '%'
    : '—';

  const cappedNote = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  return (
    <ClassicReport
      gameId="elephant-stance"
      kicker="Elephant Stance · KS4"
      meta={[`Age ${profile.age}`, profile.gender]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Elephant Stance is a wellness assessment, not a diagnostic tool. Mobility Age is a tracking metric, not a medical result. Skip if you have active knee, hip, or ankle pain. Warm up first. Consult a physician before starting."
    >
      <AgeHero
        label="Mobility Age"
        age={scores.musculage}
        userAge={profile.age}
        score={scores.displayScore}
        scoreLabel="Display score"
        interpretation={interpretation(ageDiff)}
      />
      <CoachNote title={recTitle(scores.displayScore)} tone={hero}>{recText(scores.displayScore, rawData)}</CoachNote>

      <Panels>
        <Panel icon={Target} title="Key metrics" wide>
          <Tiles
            min={260}
            items={[
              { label: 'Green busts', value: <>{rawData.greenBusts ?? 0}<small>/9</small></>, tone: 'good', sub: '3 balls × 3 cycles', meter: ((rawData.greenBusts ?? 0) / 9) * 100 },
              { label: 'Form faults', value: rawData.redBusts ?? 0, tone: 'bad', sub: 'Cave, heel, lean' },
              { label: 'Mobility age', value: scores.musculage, tone: hero, sub: 'Lower = better' },
              { label: 'Best hold', value: `${holdSec}s`, sub: 'Continuous depth hold' },
              { label: 'Peak depth', value: depthPct, sub: '% of parallel squat' },
              { label: 'Active time', value: `${Math.round(rawData.elapsed ?? 0)}s`, tone: 'mute', sub: 'Total session time' },
            ]}
          />
        </Panel>

        <Panel icon={Activity} title="Where your mobility age sits">
          <div aria-label={`Mobility age ${scores.musculage}, your age ${profile.age}`}>
            <div style={{ position: 'relative', height: 30, marginTop: 6 }}>
              <div style={{ position: 'absolute', inset: '8px 0', borderRadius: 99, overflow: 'hidden', display: 'flex' }}>
                <span style={{ flex: 1, background: 'rgba(14,159,126,.28)' }} />
                <span style={{ flex: 1, background: 'rgba(15,163,177,.22)' }} />
                <span style={{ flex: 1, background: 'rgba(217,138,0,.22)' }} />
                <span style={{ flex: 1, background: 'rgba(226,85,58,.22)' }} />
              </div>
              <span title="Your age" style={{ position: 'absolute', top: 2, bottom: 2, width: 2, marginLeft: -1, left: `${userAgePos}%`, background: 'var(--ayu-ink)', borderRadius: 2 }} />
              <span title="Mobility age" style={{ position: 'absolute', top: 0, width: 16, height: 30, marginLeft: -8, left: `${musAgePos}%`, borderRadius: 8, background: '#fff', boxShadow: '0 0 0 4px var(--ayu-blue), 0 6px 14px rgba(16,42,90,.25)' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ayu-mute)', marginTop: 4 }}>
              <span>{minAge}</span>
              <span>{Math.round(minAge + range * 0.5)}</span>
              <span>{maxAge}</span>
            </div>
          </div>
          <Ledger
            rows={[
              { label: 'Your age (line)', value: profile.age },
              { label: 'Mobility age (marker)', value: scores.musculage, tone: hero },
            ]}
          />
        </Panel>

        <Panel icon={ShieldAlert} title="Form fault breakdown">
          <Ledger
            rows={[
              { label: 'Cave-in left', value: rawData.caveFaultL ?? 0 },
              { label: 'Cave-in right', value: rawData.caveFaultR ?? 0 },
              { label: 'Heel-rise left', value: rawData.heelFaultL ?? 0 },
              { label: 'Heel-rise right', value: rawData.heelFaultR ?? 0 },
              { label: 'Lean collapse', value: rawData.leanFaults ?? 0 },
            ].map((f) => ({ label: f.label, value: `×${f.value}`, tone: f.value > 0 ? 'bad' as const : 'mute' as const }))}
          />
          <p className="ayu-body-off">Faults priced into red band — not deducted twice from display score.</p>
        </Panel>
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'Green targets hit (Green busts)', value: `${rawData.greenBusts ?? 0}/9 → Green band: ${scores.xb}`, tone: 'good' },
          { label: 'Form mistakes (Form faults)', value: `${rawData.redBusts ?? 0} → Red band: ${scores.yb}`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned, 70/30)', value: `${scores.preCondPct.toFixed(1)}%` },
          { label: 'Your age group (Age cohort)', value: AGE_COHORTS[scores.cohort] },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.factor}`, tone: 'teal' },
          { label: `Score after age adjustment (Conditioned)${cappedNote}`, value: `${scores.conditionedPct.toFixed(1)}%` },
          { label: 'Your final score (Display score)', value: `${Math.round(scores.displayScore)}/100` },
          { label: 'Mobility Age', value: `${scores.musculage} yrs`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
