'use client';

/**
 * ReportView — BB6 Peacock Stance.
 * Port of report.js: musculage hero, pipeline breakdown, per-leg cards,
 * reduction reasons, live age-slider recalculation.
 */

import React, { useState, useMemo } from 'react';
import { Footprints, ListChecks, SlidersHorizontal } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/peacock-stance/scoring';
import type { RawGameData } from '@/games/peacock-stance/types';
import {
  AgeHero, Callout, ClassicReport, Ledger, Panel, Panels, ScoreBreakdown, Tiles,
} from '@/components/ayu/classic-report';

const BAND_PCT_LABELS = ['61%', '71%', '81%', '91%', '100%'];

interface ReportViewProps {
  rawData: Record<string, unknown>;
  profile: { age: number; gender: string };
  onPlayAgain: () => void;
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;
  const [sliderAge, setSliderAge] = useState(Math.max(18, Math.min(85, profile.age)));

  const cde = useMemo(
    () => computeCDE(rawData.greenBusts, rawData.redBusts, sliderAge, rawData.penalL3Points ?? 0),
    [rawData, sliderAge],
  );

  const ageDiff   = cde.musculage - sliderAge;
  const verdict   = ageDiff < -3 ? 'younger' : ageDiff <= 3 ? 'same' : ageDiff <= 12 ? 'older' : 'much-older';
  const verdictLabel =
    ageDiff < -3  ? `${Math.abs(ageDiff)} yrs younger` :
    ageDiff <= 3  ? 'Same as your age' :
    ageDiff <= 12 ? `${ageDiff} yrs older` :
                    `${ageDiff} yrs older — needs attention`;

  const verdictTone =
    verdict === 'younger'    ? 'good' as const :
    verdict === 'same'       ? 'teal' as const :
    verdict === 'older'      ? 'warn' as const :
                               'bad' as const;

  // Reduction reasons — verbatim from report.js
  const reductions: string[] = [];
  const maxGreen = 18;
  const missed   = maxGreen - rawData.greenBusts;
  if (missed > 0) reductions.push(`${missed} missed green target${missed > 1 ? 's' : ''} (lower green-bust band)`);
  if (rawData.redBusts > 0) reductions.push(`${rawData.redBusts} foot-drop${rawData.redBusts > 1 ? 's' : ''} (Penal Level 2 — priced into red-bust band)`);
  if ((rawData.penalL3Points ?? 0) > 0) reductions.push(`${rawData.penalLevel3Count ?? 0} standing-posture break${(rawData.penalLevel3Count ?? 0) > 1 ? 's' : ''} — Penal Level 3 (−${rawData.penalL3Points} pts deducted)`);
  if (cde.conditionedPct > 100) reductions.push(`Conditioned score (${cde.conditionedPct.toFixed(1)}) exceeded 100 — displayed as 100; uncapped value used for musculage`);
  if (reductions.length === 0) reductions.push('No reductions — excellent performance!');


  return (
    <ClassicReport
      gameId="peacock-stance"
      kicker="Peacock Stance · BB6"
      meta={[profile.gender]}
      score={Math.round(cde.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="This assessment is for informational purposes only and does not constitute medical advice. Avoid if you have active pain or ankle/knee injury. Consult a physician before starting any exercise programme."
    >
      <AgeHero
        label="Muscle Age"
        age={cde.musculage}
        userAge={sliderAge}
        score={cde.displayScore}
        scoreLabel="Display score"
        interpretation={<>{verdictLabel}. Pre-conditioned score {cde.preCondPct.toFixed(1)}%.</>}
      />

      <Panels>
        <Panel icon={Footprints} title="Per-leg breakdown">
          <Tiles
            min={130}
            items={[
              { title: 'Leg 1', g: rawData.leg1Green, r: rawData.leg1Red, sway: rawData.leg1MaxSway },
              { title: 'Leg 2', g: rawData.leg2Green, r: rawData.leg2Red, sway: rawData.leg2MaxSway },
            ].map((leg) => ({
              value: <>{leg.g}<small> green</small></>,
              label: leg.title,
              tone: 'good',
              sub: `Foot drops ${leg.r} · Max sway ${leg.sway}°`,
            }))}
          />
        </Panel>

        <Panel icon={ListChecks} title="Reasons for score reduction">
          {reductions.map((r, i) => (
            <Callout key={i} tone={r.startsWith('No reductions') ? 'good' : 'warn'}>{r}</Callout>
          ))}
        </Panel>

        <Panel icon={SlidersHorizontal} title="Recalculate for age" tag={<b style={{ color: 'var(--ayu-blue)', fontSize: 16 }}>{sliderAge}</b>} wide>
          <input
            type="range"
            min={18}
            max={85}
            value={sliderAge}
            onChange={e => setSliderAge(parseInt(e.target.value, 10))}
            className="ayu-range"
            aria-label="Age to recalculate for"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ayu-mute)' }}>
            <span>18</span><span>85</span>
          </div>
          <Ledger
            rows={[
              { label: 'Muscle age', value: cde.musculage, tone: verdictTone },
              { label: 'Display score', value: Math.round(cde.displayScore) },
            ]}
          />
        </Panel>
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'Green targets hit (Green busts, X-axis, 70%)', value: `${rawData.greenBusts} / 18 → Band ${cde.xb} (${BAND_PCT_LABELS[cde.xb]})`, tone: 'good' },
          { label: 'Red targets hit by mistake (Red busts, Y-axis, 30%)', value: `${rawData.redBusts} → Band ${cde.yb} (${BAND_PCT_LABELS[cde.yb]})`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned score)', value: `${cde.preCondPct.toFixed(1)}%` },
          { label: 'Your age group (Age cohort)', value: `${AGE_COHORTS[cde.cohort]}` },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${cde.factor.toFixed(2)}`, tone: 'violet' },
          { label: 'Score after age adjustment (Conditioned score)', value: `${cde.conditionedPct.toFixed(1)}%${cde.conditionedPct > 100 ? ' (capped)' : ''}` },
          { label: 'Points lost for form mistakes (Penal deductions)', value: (rawData.penalL3Points ?? 0) > 0 ? `−${rawData.penalL3Points} pts` : 'None', tone: 'bad' },
          { label: 'Score after penalties (Effective score)', value: `${cde.effectivePct.toFixed(1)}%` },
          { label: 'Your final score, out of 100 (Display score)', value: `${Math.round(cde.displayScore)}`, tone: 'violet', strong: true },
        ]}
      />
    </ClassicReport>
  );
}
