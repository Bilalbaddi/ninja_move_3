'use client';

/**
 * ReportView — FA6 Flamingo Shoulder Sunrise.
 * Port of report.js: musculage/mobility-age hero, per-leg breakdown,
 * asymmetry flag, scoring pipeline, recommendation.
 */

import React, { useMemo } from 'react';
import { Footprints, Gauge } from 'lucide-react';
import { calculateScores } from '@/games/flamingo-shoulder-sunrise/scoring';
import type { RawGameData } from '@/games/flamingo-shoulder-sunrise/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Panel, Panels, ScoreBreakdown, Tiles, ageTone, pctTone,
} from '@/components/ayu/classic-report';

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(
    () => calculateScores(rawData, profile.age),
    [rawData, profile.age],
  );

  const hero = ageTone(scores.ageDiff);
  const overall = Math.min(100, Math.round(scores.conditioned));

  const leg1Label = 'Leg 1 (' + (rawData.liftedFirst || 'first') + ' lifted)';
  const leg2Label = 'Leg 2 (' + (rawData.liftedFirst === 'left' ? 'right' : rawData.liftedFirst === 'right' ? 'left' : 'second') + ' lifted)';

  return (
    <ClassicReport
      gameId="flamingo-shoulder-sunrise"
      kicker="Flamingo Shoulder Sunrise · FA6"
      meta={[profile.gender]}
      score={overall}
      onPlayAgain={onPlayAgain}
      disclaimer="Flamingo Shoulder Sunrise is a wellness assessment, not a diagnostic tool. Mobility Age is a tracking metric, not a medical result. Clear space around you. Skip if you have ankle or knee injuries. Consult a physician first if unsure."
    >
      <AgeHero
        label="Mobility Age"
        age={scores.musculage}
        userAge={profile.age}
        score={overall}
        scoreLabel="Overall score"
        interpretation={scores.interpretation}
      />
      <CoachNote title={scores.recTitle} tone={hero}>{scores.recommendation}</CoachNote>
      {!scores.plausible && (
        <Callout tone="warn">Some data values exceeded expected bounds</Callout>
      )}

      <Panels>
        <Panel icon={Footprints} title="Per-leg breakdown" wide>
          <Tiles
            min={220}
            items={[
              { label: leg1Label, net: scores.leg1Net, pct: scores.leg1Pct, greenHits: scores.leg1GreenHits, redPops: scores.leg1RedPops },
              { label: leg2Label, net: scores.leg2Net, pct: scores.leg2Pct, greenHits: scores.leg2GreenHits, redPops: scores.leg2RedPops },
            ].map((leg) => ({
              value: `${leg.pct}%`,
              label: `${leg.label} · ${leg.net}/50 pts`,
              tone: pctTone(leg.pct),
              meter: leg.pct,
              sub: `Green hits ${leg.greenHits} · Leg drops ${leg.redPops} · Net hits ${Math.max(0, leg.greenHits - leg.redPops)}`,
            }))}
          />
          {scores.asymmetryNote ? <Callout tone="warn">{scores.asymmetryNote}</Callout> : null}
        </Panel>

        <Panel icon={Gauge} title="Key metrics" wide>
          <Tiles
            min={150}
            items={[
              { label: 'Total score', value: scores.totalScore },
              { label: 'Shoulder L/R', value: `${scores.paaLeftArm}°/${scores.paaRightArm}°`, tone: 'info' },
              { label: 'Symmetry', value: `${scores.symmetryIndex}%`, tone: pctTone(100 - scores.symmetryIndex) },
            ]}
          />
        </Panel>
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'Average shoulder reach angle (PAA avg)', value: `${scores.paaAvg}°  → Band ${scores.yBand}`, tone: 'good' },
          { label: 'Left vs right evenness (Symmetry Index)', value: `${scores.symmetryIndex}% → Band ${scores.xBand}`, tone: 'warn' },
          { label: 'Combined flexibility score (ROM matrix, 60/40)', value: `${scores.preConditioned}` },
          { label: 'Steadiness while balancing (Balance Stability Factor)', value: `× ${scores.balanceStabilityFactor} (${scores.totalBreaches} drops)`, tone: 'teal' },
          { label: 'Your age group (Age band)', value: scores.ageBand },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.ageNormFactor?.toFixed(2)}`, tone: 'teal' },
          { label: 'Score after age adjustment (Conditioned score)', value: `${scores.conditioned}` },
          { label: 'Mobility Age', value: `${scores.musculage}`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
