'use client';

/**
 * ReportView — Smash of a Soldier · Level 2 (Kolthari).
 * Port of High Front Kick report.js: musculage/mobility-age hero, per-leg breakdown, pipeline, recommendation.
 */

import React, { useMemo } from 'react';
import { Footprints, Shield, Target } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/great-warrior-l2/scoring';
import type { RawGameData } from '@/games/great-warrior-l2/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

const TIER_LABELS = ['Thigh', 'Low', 'Mid', 'Chest'];

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Your hip flexion range is tracking younger than your age — excellent functional kick height!';
  if (ageDiff <= 5)  return 'Your kick range is right on track for your age. Keep up the hip flexibility work!';
  if (ageDiff <= 15) return 'Hip flexion ROM is a little below average for your age. Targeted hip flexor and hamstring stretches can help.';
  return 'Hip kick height needs attention. Consider working with a physiotherapist on hip flexion range and mobility.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding hip flexion ROM! Both legs showed high kick consistency with minimal trunk compensation. Maintain this with regular hip flexor stretching and dynamic kick drills.';
  if (pct >= 75)   return 'Good hip kick height. You performed well on both legs. To push higher, focus on hip flexor lengthening and hamstring flexibility through full range of motion.';
  if (pct >= 50)   return 'Moderate kick height. Daily hip flexor stretches (lunges, leg swings, yoga hip openers) and progressive kick training can noticeably improve your ROM and reduce compensation lean.';
  if (pct >= 25)   return 'Below-average hip kick height detected. Add hip mobility and flexibility exercises to your routine. If you have hip or lower-back tightness, discuss it with your physiotherapist first.';
  return 'Hip flexion ROM is significantly below average. A clinical assessment of hip mobility and flexor strength is recommended before intensive training.';
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(
    () => computeCDE(rawData.greenBusts ?? 0, rawData.redBusts ?? 0, profile.age, 0, { points: rawData.bonusPoints ?? 0, ceiling: rawData.bonusCeiling ?? 0 }),
    [rawData, profile.age],
  );

  const ageDiff   = scores.musculage - profile.age;
  const hero      = ageTone(ageDiff);
  const p0 = (rawData.leg1PeakTier ?? -1) >= 0 ? TIER_LABELS[rawData.leg1PeakTier] : 'None';
  const p1 = (rawData.leg2PeakTier ?? -1) >= 0 ? TIER_LABELS[rawData.leg2PeakTier] : 'None';
  const asymTiers = rawData.asymmetryTiers ?? Math.abs((rawData.leg1PeakTier ?? -1) - (rawData.leg2PeakTier ?? -1));
  const asymLabel = asymTiers === 0 ? 'Symmetric' : asymTiers + ' tier' + (asymTiers > 1 ? 's' : '');

  const capped = scores.conditionedPct > 100 ? ' (capped to 100 for display)' : '';

  return (
    <ClassicReport
      gameId="great-warrior-l2"
      kicker="Smash of a Soldier · Level 2 · Kolthari"
      meta={[profile.gender, rawData.elapsed ? `${Math.round(rawData.elapsed)}s active` : null]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Smash of a Soldier · Level 2 is a wellness assessment, not a diagnostic tool. Mobility Age is a tracking metric, not a medical result. Skip if you have hip, knee, or back pain. Consult a physician before starting. Clear space around you to avoid injury during kicking."
    >
      <AgeHero
        label="Mobility Age"
        age={scores.musculage}
        userAge={profile.age}
        score={scores.displayScore}
        scoreLabel="Display score"
        interpretation={interpretation(ageDiff)}
      />
      <CoachNote title={recTitle(scores.displayScore)} tone={hero}>{recText(scores.displayScore)}</CoachNote>

      <Panels>
        <Panel icon={Target} title="Key numbers">
          <Tiles
            min={110}
            items={[
              { label: 'Orb busts', value: <>{rawData.greenBusts ?? 0}<small>/{rawData.orbsTotal ?? 8}</small></>, tone: 'good', meter: ((rawData.greenBusts ?? 0) / (rawData.orbsTotal ?? 8)) * 100 },
              { label: 'Lean penalties', value: rawData.redBusts ?? 0, tone: 'bad' },
              { label: 'Mobility age', value: scores.musculage, tone: hero },
            ]}
          />
        </Panel>

        <Panel icon={Footprints} title="Per-leg breakdown" tag="peak reach">
          <Tiles
            min={130}
            items={[
              { legNum: 1, peakLabel: p0, g: rawData.leg1Green ?? 0, r: rawData.leg1Red ?? 0, tone: 'teal' as const },
              { legNum: 2, peakLabel: p1, g: rawData.leg2Green ?? 0, r: rawData.leg2Red ?? 0, tone: 'info' as const },
            ].map((leg) => ({
              value: leg.peakLabel,
              label: `Leg ${leg.legNum} · peak reach`,
              tone: leg.tone,
              sub: `${leg.g} orbs · ${leg.r} leans`,
            }))}
          />
          {asymTiers > 0 ? (
            <Callout tone="warn" title={`L/R asymmetry: ${asymLabel}.`}>
              One side reaches higher — consider targeted single-leg stretch work on the weaker side.
            </Callout>
          ) : (
            <Callout tone="good" title="Symmetric peak reach on both legs.">
              Even hip flexion ROM across sides — excellent bilateral balance.
            </Callout>
          )}
          {(() => {
            const s1 = rawData.leg1Side, s2 = rawData.leg2Side;
            const c1 = !!rawData.leg1CleanLadder, c2 = !!rawData.leg2CleanLadder;
            if (!s1 && !s2) return null;
            const clearedSides = [c1 ? s1 : null, c2 ? s2 : null].filter(Boolean);
            const missedSides  = [!c1 ? s1 : null, !c2 ? s2 : null].filter(Boolean);
            return (
              <Callout tone="info" title="Side read:">
                {clearedSides.length > 0
                  ? `${clearedSides.join(' & ')} side${clearedSides.length > 1 ? 's' : ''} cleared a clean ladder.`
                  : 'No side cleared a clean ladder this run.'}
                {missedSides.length > 0 && ` ${missedSides.join(' & ')} side${missedSides.length > 1 ? 's' : ''} did not.`}
              </Callout>
            );
          })()}
        </Panel>

        <Panel icon={Shield} title="The Ayudhashala" tag="Armoury rewards">
          <Tiles
            min={120}
            items={[
              { label: 'Titanium cuirass', value: <>{rawData.gearCollected ?? 0}<small>/2</small></>, tone: 'gold' },
              { label: 'Clean ladders', value: <>{(rawData.leg1CleanLadder ? 1 : 0) + (rawData.leg2CleanLadder ? 1 : 0)}<small>/2</small></>, tone: 'teal' },
            ]}
          />
          <Ledger
            rows={[
              { label: 'Base points', value: `${rawData.basePoints ?? 0} / ${rawData.baseCeiling ?? 120}` },
              { label: 'Bonus points', value: `${rawData.bonusPoints ?? 0} / ${rawData.bonusCeiling ?? 40}`, tone: 'gold' },
            ]}
          />
          {rawData.perfectGame && (
            <Callout tone="gold" title="Perfect Game!">
              All four orbs burst on both legs — +30 bonus earned.
            </Callout>
          )}
        </Panel>
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'Orbs popped (Orb busts)', value: `${rawData.greenBusts ?? 0}/${rawData.orbsTotal ?? 8} → Green band ${scores.xb}`, tone: 'good' },
          { label: 'Points lost for leaning back (Lean penalties)', value: `${rawData.redBusts ?? 0} → Red band ${scores.yb}`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned)', value: `${scores.preCondPct.toFixed(1)}% (70% green + 30% red)` },
          { label: 'Your age group (Age cohort)', value: AGE_COHORTS[scores.cohort] },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.factor}`, tone: 'teal' },
          { label: `Score after age adjustment (Conditioned)${capped}`, value: `${scores.conditionedPct.toFixed(1)}%` },
          { label: 'Score before bonus (base, out of 100)', value: `${scores.baseScore?.toFixed(1)}` },
          { label: 'Bonus points earned', value: `+${scores.bonusScore?.toFixed(1)}`, tone: 'warn' },
          { label: 'Score after bonus (base + bonus)', value: `${scores.totalScore?.toFixed(1)}` },
          { label: 'Age-adjusted score WITHOUT bonus', value: `${scores.conditionedNoBonus?.toFixed(1)}`, tone: 'mute' },
          { label: 'Age-adjusted score WITH bonus', value: `${scores.conditionedWithBonus?.toFixed(1)}`, tone: 'teal' },
          { label: 'Age WITHOUT bonus', value: `${scores.musculageNoBonus} yrs`, tone: 'mute' },
          { label: 'Your final score (Display score)', value: `${Math.round(scores.displayScore)}/100` },
          { label: 'Mobility Age', value: `${scores.musculage} yrs`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
