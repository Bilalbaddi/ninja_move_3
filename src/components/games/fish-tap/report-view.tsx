'use client';

/**
 * ReportView — NN6 Fish Tap.
 * Port of report.js: musculage/reflex-age hero, window breakdown, pipeline, recommendation.
 * Drawn with the Ayu report kit (components/ayu/classic-report).
 */

import React, { useMemo } from 'react';
import { Fish, Gem, Timer } from 'lucide-react';
import { calculateScores } from '@/games/fish-tap/scoring';
import type { RawGameData } from '@/games/fish-tap/types';
import {
  AgeHero, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone, pctTone,
} from '@/components/ayu/classic-report';

interface ReportViewProps {
  rawData: Record<string, unknown>;
  profile: { age: number; gender: string };
  onPlayAgain: () => void;
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(
    () => calculateScores(rawData, profile.age, { points: rawData.bonusPoints ?? 0, ceiling: rawData.bonusCeiling ?? 0 }),
    [rawData, profile.age],
  );

  const hero = ageTone(scores.ageDiff);
  const overall = Math.min(100, Math.round(scores.conditioned));

  return (
    <ClassicReport
      gameId="fish-tap"
      kicker="Pearl Spot Hunt · Level 3 · The Sangam Rush"
      meta={[profile.gender]}
      score={overall}
      onPlayAgain={onPlayAgain}
      disclaimer="Fish Tap is a wellness assessment, not a diagnostic tool. Reflex Age is a tracking metric, not a medical result. Avoid if you have active pain. Consult a physician first if unsure."
    >
      <AgeHero label="Reflex Age" age={scores.musculage} userAge={profile.age} score={overall} interpretation={scores.interpretation} />
      <CoachNote title={scores.recTitle} tone={hero}>{scores.recommendation}</CoachNote>

      <Panels>
        <Panel icon={Timer} title="Window breakdown" tag="30-second round">
          <Tiles
            min={110}
            items={[
              { label: '0–10s', pct: scores.w1Pct, pts: scores.w1Points, taps: rawData.w1Taps, spawned: rawData.spawnedW1, max: 10 },
              { label: '10–20s', pct: scores.w2Pct, pts: scores.w2Points, taps: rawData.w2Taps, spawned: rawData.spawnedW2, max: 30 },
              { label: '20–30s', pct: scores.w3Pct, pts: scores.w3Points, taps: rawData.w3Taps, spawned: rawData.spawnedW3, max: 60 },
            ].map((w) => ({
              value: `${w.pct}%`,
              label: w.label,
              tone: pctTone(w.pct),
              meter: w.pct,
              sub: `${w.taps}/${w.spawned ?? w.max} fish · ${w.pts} pts`,
            }))}
          />
        </Panel>

        <Panel icon={Fish} title="Totals">
          <Tiles
            min={110}
            items={[
              { label: 'Fish tapped', value: rawData.hits, tone: 'good' },
              { label: 'Fish missed', value: rawData.misses, tone: 'bad' },
              { label: 'Total score', value: Math.round(scores.totalPoints) },
            ]}
          />
        </Panel>

        <Panel icon={Gem} title="The Sangam Rush" tag="Mission layer">
          <Tiles
            min={130}
            items={[
              { label: 'Pearls collected', value: rawData.pearlsCollected, tone: 'teal' },
              { label: 'Head pops', value: <>{rawData.headPops}<small>/3</small></> },
              { label: 'Large fish tapped', value: rawData.largeFishTapped },
            ]}
          />
          <Ledger
            rows={[
              { label: 'Base points', value: `${rawData.basePoints} / ${rawData.baseCeiling}` },
              { label: 'Bonus points', value: `${rawData.bonusPoints} / ${rawData.bonusCeiling}`, tone: 'teal' },
            ]}
          />
        </Panel>
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'Reflex capacity (RCS)', value: `${scores.rcs} → Band ${scores.yBand}`, tone: 'good' },
          { label: 'Staying sharp in the fastest phase (SRI, W3 sustain)', value: `${scores.sri}% → Band ${scores.xBand}`, tone: 'warn' },
          { label: 'Score before age adjustment (Pre-conditioned, 60/40)', value: `${scores.preConditioned}` },
          { label: 'Your age group (Age band)', value: scores.ageBand },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.ageNormFactor?.toFixed(2)}`, tone: 'teal' },
          { label: 'Score after age adjustment (Conditioned score)', value: `${scores.conditioned}` },
          { label: 'Score before bonus (base, out of 100)', value: `${scores.baseScore}` },
          { label: 'Bonus points earned', value: `+${scores.bonusScore}`, tone: 'warn' },
          { label: 'Score after bonus (base + bonus)', value: `${scores.totalScore}` },
          { label: 'Age-adjusted score WITHOUT bonus', value: `${scores.conditionedNoBonus}`, tone: 'mute' },
          { label: 'Age-adjusted score WITH bonus', value: `${scores.conditionedWithBonus}`, tone: 'teal' },
          { label: 'Reflex Age WITHOUT bonus', value: `${scores.musculageNoBonus} yrs`, tone: 'mute' },
          { label: 'Reflex Age', value: `${scores.musculage}`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
