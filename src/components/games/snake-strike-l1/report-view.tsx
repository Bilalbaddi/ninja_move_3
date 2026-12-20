'use client';

/**
 * ReportView — NN8 Snake Strike · Level 1.
 * Musculage/reflex-age hero, key metrics, reflex readouts, pipeline, recommendation.
 * Drawn with the Ayu report kit (components/ayu/classic-report).
 */

import React, { useMemo } from 'react';
import { Activity, Target } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/snake-strike-l1/scoring';
import type { RawGameData } from '@/games/snake-strike-l1/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone, pctTone,
} from '@/components/ayu/classic-report';

function _interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Exceptional strike reflex — your reaction speed and accuracy are tracking younger than your age!';
  if (ageDiff <= 5)  return 'Your strike reflex is right on track for your age. Keep training the coil-and-strike pattern!';
  if (ageDiff <= 15) return 'Strike reaction is a little below average for your age. Focus on quick extension drills and low-stance conditioning.';
  return 'Strike reflex needs attention. Low-stance speed drills and reaction training can help. Consider working with a trainer.';
}

function _recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Trainer';
}

function _recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding strike reflex from the low coil base! You hit most targets cleanly, stayed low, and recoiled well between strikes. Maintain with sprint-reaction and Sarpa Vadivu drills.';
  if (pct >= 75)   return 'Good reaction performance. You hit the majority of targets cleanly from the coiled stance. To improve further, practise snap-extension and retraction drills from a low base.';
  if (pct >= 50)   return 'Moderate strike reflex. Increasing the speed and range of upper-limb extensions from a low squat position — like partner pad work or resistance band drills — will improve your hit rate.';
  if (pct >= 25)   return 'Below-average strike reflex from the coil base. Work on maintaining a deep coil stance while training rapid arm extension. Start slowly and build up with progressive tempo drills.';
  return 'Strike reaction from the low base requires focused training. Consider working with a practitioner on Sarpa Vadivu stance drills and graded reaction exercises before retaking this assessment.';
}

const TOTAL = 5;
const FIRST = 3;
const SECOND = 2;
const FIRST_LABEL = 'Hits 1–3';
const SECOND_LABEL = 'Hits 4–5';

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(
    () => computeCDE(rawData.greenBusts ?? 0, rawData.redBusts ?? 0, profile.age, 0),
    [rawData.greenBusts, rawData.redBusts, profile.age],
  );

  const ageDiff = scores.musculage - profile.age;
  const hero = ageTone(ageDiff, 8, 20);
  const display = Math.min(100, Math.round(scores.displayScore));

  const capped = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  const avgRt = rawData.avgReactionMs !== null ? rawData.avgReactionMs + ' ms' : '—';
  const lh    = rawData.leftHandHits  ?? 0;
  const rh    = rawData.rightHandHits ?? 0;
  const h1    = rawData.hitsFirstHalf  ?? 0;
  const h2    = rawData.hitsSecondHalf ?? 0;
  const traps = rawData.trapStrikes ?? 0;
  const rises = rawData.stanceRiseFaults ?? 0;

  return (
    <ClassicReport
      gameId="snake-strike-l1"
      kicker="Snake Strike · Level 1 · NN8"
      meta={[profile.gender]}
      score={display}
      onPlayAgain={onPlayAgain}
      disclaimer="Snake Strike · Level 1 is a wellness assessment, not a diagnostic tool. Reflex Age is a tracking metric, not a medical result. Clear the space around you before striking. Move within a comfortable range; do not over-extend. Skip if you have shoulder, back, hip, or knee pain. Consult a physician before starting."
    >
      <AgeHero
        label="Reflex Age"
        age={scores.musculage}
        userAge={profile.age}
        score={display}
        scoreLabel="Display score"
        interpretation={_interpretation(ageDiff)}
      />
      <CoachNote title={_recTitle(scores.displayScore)} tone={hero}>{_recText(scores.displayScore)}</CoachNote>

      <Panels>
        <Panel icon={Target} title="Key metrics">
          <Tiles
            min={110}
            items={[
              { label: 'Clean strikes', value: <>{rawData.greenBusts ?? 0}<small>/{TOTAL}</small></>, tone: 'good', meter: ((rawData.greenBusts ?? 0) / TOTAL) * 100 },
              { label: 'Red events', value: rawData.redBusts ?? 0, tone: 'bad' },
              { label: 'Misses', value: rawData.misses ?? 0, tone: 'mute' },
            ]}
          />
        </Panel>

        <Panel icon={Activity} title="Reflex readouts">
          <Tiles
            min={92}
            items={[
              { label: `Endurance · ${FIRST_LABEL}`, value: h1, tone: pctTone((h1 / FIRST) * 100) },
              { label: `Endurance · ${SECOND_LABEL}`, value: h2, tone: pctTone((h2 / SECOND) * 100) },
              { label: 'Left hand', value: lh, tone: 'teal' },
              { label: 'Right hand', value: rh, tone: 'teal' },
            ]}
          />
          <Ledger rows={[{ label: 'Average reaction time', value: avgRt, tone: 'teal', strong: true }]} />
          <Callout tone="bad" title="Red events:">
            {traps} trap strike{traps !== 1 ? 's' : ''} + {rises} stance-rise fault{rises !== 1 ? 's' : ''}. Red events
            are priced into the red band — not deducted twice from display score.
          </Callout>
        </Panel>
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'Correct strikes (Clean strikes)', value: `${rawData.greenBusts ?? 0}/${TOTAL} → Green band ${scores.xb}`, tone: 'good' },
          { label: 'Mistakes on red targets (Red events)', value: `${rawData.redBusts ?? 0} → Red band ${scores.yb}`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned, 70/30)', value: `${scores.preCondPct.toFixed(1)}%` },
          { label: 'Your age group (Age cohort)', value: AGE_COHORTS[scores.cohort] },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.factor}`, tone: 'teal' },
          { label: `Score after age adjustment (Conditioned)${capped}`, value: `${scores.conditionedPct.toFixed(1)}%` },
          { label: 'Your final score (Display score)', value: `${Math.round(scores.displayScore)} / 100` },
          { label: 'Strike reflex age (Reflex / Strike Age)', value: `${scores.musculage} yrs`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
