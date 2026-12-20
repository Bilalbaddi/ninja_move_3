'use client';

/**
 * ReportView — KS5-L4 Wave Sweep (Compass).
 * Port of meipayattu-bodywave/report-view.tsx: musculage/mobility-age hero,
 * pipeline detail, key metrics, per-wave smoothness, recommendation.
 * Scoring pipeline is identical except the L4-only bandGreenBusts ceiling (20) —
 * only display copy and the /20, /4 denominators differ here.
 */

import React, { useMemo } from 'react';
import { Activity, Waves } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/wave-sweep-l4/scoring';
import type { RawGameData } from '@/games/wave-sweep-l4/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone, pctTone,
} from '@/components/ayu/classic-report';

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your movement sequencing is tracking younger than your age — excellent multi-planar coordination!';
  if (ageDiff <= 5)  return 'Compass sweep flow is right on track for your age. Keep practising the four-direction sequence!';
  if (ageDiff <= 15) return 'Sequencing is a little below average for your age. Regular multi-direction sweep drills can improve the integration.';
  return 'Multi-segment sequencing needs attention. Consider working with a movement coach on progressive sweep exercises.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Movement Coach';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding compass sweep sequencing! All five points were activated smoothly in order across all four directions — down, across, up, and across again. Your motor-control integration is excellent — maintain it with regular Kalaripayattu conditioning flows.';
  if (pct >= 75)   return 'Good movement sequencing. You swept through most points in order with reasonable smoothness across the four directions. To improve, practise slower, more deliberate sweeps — focusing on each point as a distinct beat, especially when the axis switches.';
  if (pct >= 50)   return 'Moderate sequencing ability. Some points were skipped or missed before the window closed, especially when switching between vertical and horizontal planes. Slow down the wave and practise one direction at a time, then link them progressively into the full compass sequence.';
  if (pct >= 25)   return 'Below-average sequencing detected. The wave may be starting too fast or skipping segments, particularly on axis changes. Try a guided sweep drill with a partner or mirror — slow motion first, then build speed.';
  return 'Multi-segment compass sequencing is significantly below average. A movement assessment with a Kalaripayattu instructor or physiotherapist is recommended to identify restriction or motor-control gaps.';
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(
    () => computeCDE(rawData.greenBusts ?? 0, rawData.redBusts ?? 0, profile.age, 0),
    [rawData.greenBusts, rawData.redBusts, profile.age],
  );

  const ageDiff     = scores.musculage - profile.age;
  const hero        = ageTone(ageDiff, 8, 15);
  const display     = Math.min(100, Math.round(scores.displayScore));
  const avgSmPct    = Math.round((rawData.avgSmoothness || 0) * 100);
  const byw         = rawData.smoothnessByWave || [];
  const smWave      = (i: number): string =>
    byw[i] !== undefined ? Math.round(byw[i] * 100) + '%' : '—';
  const sweepsCompleted = rawData.overheadReached ?? 0;

  const capped = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  return (
    <ClassicReport
      gameId="wave-sweep-l4"
      kicker="Wave Sweep · KS5-L4"
      meta={[profile.gender, rawData.elapsed ? `${Math.round(rawData.elapsed)}s` : null]}
      score={display}
      onPlayAgain={onPlayAgain}
      disclaimer="Wave Sweep · Level 4 is a wellness assessment, not a diagnostic tool. Mobility Age is a tracking metric, not a medical result. Move within a comfortable range; do not force the overhead reach or spinal motion. Skip if you have shoulder, neck, or back pain. Consult a physician before starting."
    >
      <AgeHero
        label="Mobility Age"
        age={scores.musculage}
        userAge={profile.age}
        score={display}
        scoreLabel="Display score"
        interpretation={interpretation(ageDiff)}
      />
      <CoachNote title={recTitle(scores.displayScore)} tone={hero}>{recText(scores.displayScore)}</CoachNote>

      <Panels>
        <Panel icon={Activity} title="Key metrics">
          <Tiles
            min={120}
            items={[
              { label: 'Zones (X)', value: <>{rawData.greenBusts ?? 0}<small>/20</small></>, tone: 'good', sub: 'In-order activations', meter: ((rawData.greenBusts ?? 0) / 20) * 100 },
              { label: 'Breaks (Y)', value: rawData.redBusts ?? 0, tone: 'bad', sub: 'Out-of-order events' },
              { label: 'Sweeps', value: <>{sweepsCompleted}<small>/4</small></>, tone: 'teal', sub: 'Sweeps completed' },
            ]}
          />
        </Panel>

        <Panel icon={Waves} title="Wave smoothness" tag="flow evenness">
          <Tiles
            min={88}
            items={[0, 1, 2, 3].map((i) => ({
              value: smWave(i),
              label: `Wave ${i + 1}`,
              tone: pctTone(byw[i] !== undefined ? byw[i] * 100 : 0),
              meter: byw[i] !== undefined ? byw[i] * 100 : 0,
            }))}
          />
          <Ledger
            rows={[
              { label: 'Average smoothness', value: `${avgSmPct}%`, tone: pctTone(avgSmPct) },
              { label: 'Misses', value: `${rawData.misses ?? 0} zone(s)` },
            ]}
          />
        </Panel>
      </Panels>

      <ScoreBreakdown
        note="Sequence breaks are priced into the red band — not deducted twice (penal = 0)."
        rows={[
          { label: 'Zones reached in order (Zone activations)', value: `${rawData.greenBusts ?? 0}/20 → Green band: ${scores.xb}`, tone: 'good' },
          { label: 'Times the order was broken (Sequence breaks)', value: `${rawData.redBusts ?? 0} → Red band: ${scores.yb}`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned, 70/30)', value: `${scores.preCondPct.toFixed(1)}%` },
          { label: 'Your age group (Age cohort)', value: AGE_COHORTS[scores.cohort] },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.factor}`, tone: 'teal' },
          { label: 'Score after age adjustment (Conditioned)', value: `${scores.conditionedPct.toFixed(1)}%${capped}` },
          { label: 'Your final score (Display score)', value: `${Math.round(scores.displayScore)} / 100`, tone: hero },
          { label: 'Mobility Age', value: `${scores.musculage} yrs`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
