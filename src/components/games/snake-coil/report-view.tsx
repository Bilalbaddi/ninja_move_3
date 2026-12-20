'use client';

/**
 * ReportView — KS6 Snake Coil.
 * Port of report.js: Rotation/Mobility Age hero, Gantt, pipeline detail,
 * L/R breakdown, compensation breakdown, recommendation.
 */

import React, { useMemo } from 'react';
import { BarChart3, RotateCw, ShieldAlert, Target } from 'lucide-react';
import { computeCDE, AGE_COHORTS } from '@/games/snake-coil/scoring';
import type { RawGameData } from '@/games/snake-coil/types';
import type { ReportViewProps } from '@/components/games/registry';
import {
  AgeHero, Callout, ClassicReport, CoachNote, Ledger, Panel, Panels, ScoreBreakdown, Tiles, ageTone,
} from '@/components/ayu/classic-report';

const ROT_FULL = 0.22; // matches GAME.ROT_FULL in activity.ts

function rotPct(peak: number): string {
  if (!peak || peak <= 0) return '—';
  return Math.round(Math.min(peak / ROT_FULL, 1) * 100) + '%';
}

function asymLabel(asym: number | null): string {
  if (asym === null) return '—';
  return Math.round(asym * 100) + '%';
}

function interpretation(ageDiff: number): string {
  if (ageDiff < -5)  return 'Thoracic rotation is tracking younger than your age — excellent spinal mobility!';
  if (ageDiff <= 5)  return 'Rotation range is right on track for your age. Keep up the mobility work!';
  if (ageDiff <= 15) return 'Thoracic rotation ROM is a little below average. Targeted mid-back rotation stretches can help.';
  return 'Thoracic rotation range needs attention. Consider working with a physiotherapist on spinal mobility.';
}

function recTitle(pct: number): string {
  if (pct >= 87.5) return 'Excellent';
  if (pct >= 75)   return 'Good';
  if (pct >= 50)   return 'Adequate';
  if (pct >= 25)   return 'Needs Work';
  return 'See Your Physio';
}

function recText(pct: number): string {
  if (pct >= 87.5) return 'Outstanding thoracic rotation ROM with minimal compensation! Both directions showed clean isolated trunk twist. Maintain this with regular thoracic rotation drills and mobility exercises.';
  if (pct >= 75)   return 'Good spinal rotation. You achieved clean thoracic coils in most reps. To increase range, add daily thoracic rotation stretches such as seated twists, foam-roller extensions, and open-book exercises.';
  if (pct >= 50)   return 'Moderate thoracic rotation. Regular mid-back mobility work — seated twists, thoracic extension over a roller, and rotation stretches — can meaningfully improve your ROM and reduce compensation patterns.';
  if (pct >= 25)   return 'Below-average thoracic rotation detected. Focused spinal mobility work is recommended. If you have persistent stiffness or pain with rotation, discuss it with a physiotherapist before intensive training.';
  return 'Thoracic rotation ROM is significantly below average. A clinical assessment of spinal mobility is recommended before continuing. Do not force rotation — work within a comfortable, pain-free range only.';
}


/** Clean rotations per side, out of six, with each side's peak range under its bar. */
function RotationBars({ left, right, peakL, peakR }: { left: number; right: number; peakL: number; peakR: number }) {
  const maxVal = Math.max(6, left, right);
  const W = 480, H = 220, padL = 44, padR = 16, padT = 26, padB = 46;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const bars = [
    { label: 'Left', count: left, peak: peakL, a: '#3FE3C2', b: '#14C2A3' },
    { label: 'Right', count: right, peak: peakR, a: '#7CB8FF', b: '#1E78E4' },
  ];
  const slotW = plotW / 2;
  const barW = Math.min(90, slotW * 0.5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Clean rotations: left ${left} of 6, right ${right} of 6`}>
      <defs>
        {bars.map((b) => (
          <linearGradient key={b.label} id={`coil-${b.label}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={b.a} />
            <stop offset="1" stopColor={b.b} />
          </linearGradient>
        ))}
      </defs>
      {Array.from({ length: maxVal + 1 }, (_, i) => {
        const y = padT + plotH - (i / maxVal) * plotH;
        return (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="#EDF2F8" />
            <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#8795AE">{i}</text>
          </g>
        );
      })}
      {bars.map((b, i) => {
        const cx = padL + slotW * i + slotW / 2;
        const h = (b.count / maxVal) * plotH;
        const top = padT + plotH - h;
        return (
          <g key={b.label}>
            {h > 0 && <rect x={cx - barW / 2} y={top} width={barW} height={h} rx={10} fill={`url(#coil-${b.label})`} />}
            {h > 0 && (
              <text x={cx} y={top - 8} textAnchor="middle" fontSize="14" fontWeight="600" fill="#0E1B3D">{b.count}/6</text>
            )}
            <text x={cx} y={H - padB + 18} textAnchor="middle" fontSize="11" fill={b.b}>peak {rotPct(b.peak)}</text>
            <text x={cx} y={H - padB + 34} textAnchor="middle" fontSize="12" fill="#5A6A87">{b.label}</text>
          </g>
        );
      })}
      <text transform={`translate(12 ${padT + plotH / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#8795AE">Clean rotations</text>
    </svg>
  );
}

export function ReportView({ rawData: rawDataRec, profile, onPlayAgain }: ReportViewProps) {
  const rawData = rawDataRec as unknown as RawGameData;

  const scores = useMemo(
    () => computeCDE(rawData.greenBusts ?? 0, rawData.redBusts ?? 0, profile.age, 0),
    [rawData, profile.age],
  );

  const ageDiff   = scores.musculage - profile.age;
  const hero      = ageTone(ageDiff);

  const minAge     = Math.floor(profile.age * 0.5);
  const maxAge     = Math.ceil(profile.age * 2.5);
  const range      = maxAge - minAge;
  const userAgePos = ((profile.age - minAge) / range) * 100;
  const musAgePos  = ((Math.max(minAge, Math.min(maxAge, scores.musculage)) - minAge) / range) * 100;

  const asym     = rawData.rotationAsymmetry;
  const asymLbl  = asymLabel(asym);
  const asymIsOk = asym !== null && asym < 0.2;

  const peakLPct = rotPct(rawData.peakRotL ?? 0);
  const peakRPct = rotPct(rawData.peakRotR ?? 0);

  const noData = !rawData || rawData.greenBusts === undefined;

  if (noData) {
    return (
      <ClassicReport
        gameId="snake-coil"
        kicker="Snake Coil · KS6"
        onPlayAgain={onPlayAgain}
        disclaimer="Snake Coil is a wellness assessment, not a diagnostic tool. Rotation Age is a tracking metric, not a medical result.  Rotate only within a comfortable range; never force the twist. Skip if you have back, hip, or knee pain. Consult a physician before starting."
      >
        <Callout tone="bad" title="No score recorded.">
          Complete at least a few rotation reps to generate a report.
        </Callout>
      </ClassicReport>
    );
  }

  return (
    <ClassicReport
      gameId="snake-coil"
      kicker="Snake Coil · KS6 · Spinal Rotation Report"
      meta={[`Age ${profile.age}`, profile.gender, rawData.elapsed ? `${Math.round(rawData.elapsed)}s active` : null]}
      score={Math.round(scores.displayScore)}
      onPlayAgain={onPlayAgain}
      disclaimer="Snake Coil is a wellness assessment, not a diagnostic tool. Rotation Age is a tracking metric, not a medical result.  Rotate only within a comfortable range; never force the twist. Skip if you have back, hip, or knee pain. Consult a physician before starting."
    >
      <AgeHero
        label="Rotation Age"
        age={scores.musculage}
        userAge={profile.age}
        score={scores.displayScore}
        scoreLabel="Display score"
        interpretation={interpretation(ageDiff)}
      />
      <CoachNote title={recTitle(scores.displayScore)} tone={hero}>{recText(scores.displayScore)}</CoachNote>

      <Panels>
        <Panel icon={Target} title="Key metrics" wide>
          <Tiles
            min={140}
            items={[
              { label: 'Clean rots (X)', value: <>{rawData.greenBusts}<small>/12</small></>, tone: 'good', meter: (rawData.greenBusts / 12) * 100 },
              { label: 'Compensations (Y)', value: rawData.redBusts, tone: 'bad' },
              { label: 'Misses', value: rawData.misses, tone: 'mute' },
              { label: 'Rotation age', value: <>{scores.musculage}<small> yrs</small></>, tone: hero },
              { label: 'Hip faults', value: rawData.hipTurnFaults },
              { label: 'L/R asymmetry', value: asymLbl, tone: asymIsOk ? 'good' : asym === null ? 'mute' : 'warn' },
            ]}
          />
        </Panel>

        <Panel icon={RotateCw} title="Left vs right rotation">
          <Tiles
            min={130}
            items={[
              { label: 'Left', count: rawData.leftRotations ?? 0, peakPct: peakLPct, tone: 'teal' as const },
              { label: 'Right', count: rawData.rightRotations ?? 0, peakPct: peakRPct, tone: 'info' as const },
            ].map((side) => ({
              value: <>{side.count}<small>/6</small></>,
              label: `${side.label} · clean reps`,
              tone: side.tone,
              meter: (side.count / 6) * 100,
              sub: `peak ${side.peakPct}`,
            }))}
          />
          {asym === null ? (
            <Callout tone="mute">Asymmetry could not be calculated — complete reps on both sides.</Callout>
          ) : asymIsOk ? (
            <Callout tone="good" title={`Symmetric thoracic rotation (${asymLbl}).`}>
              Left and right ROM are closely matched — excellent bilateral symmetry.
            </Callout>
          ) : (
            <Callout tone="warn" title={`Rotation asymmetry: ${asymLbl}.`}>
              One side shows notably less thoracic range — consider targeted stretches for the stiffer direction.
            </Callout>
          )}
        </Panel>

        <Panel icon={BarChart3} title="L/R rotation comparison">
          <RotationBars
            left={rawData.leftRotations ?? 0}
            right={rawData.rightRotations ?? 0}
            peakL={rawData.peakRotL ?? 0}
            peakR={rawData.peakRotR ?? 0}
          />
        </Panel>

        <Panel icon={ShieldAlert} title="Compensation breakdown">
          <Ledger
            rows={[
              { label: 'Hip-turn faults', value: rawData.hipTurnFaults ?? 0, tone: 'warn' },
              { label: 'Stance-rise faults', value: rawData.stanceRiseFaults ?? 0, tone: 'warn' },
              { label: 'Total compensations', value: rawData.redBusts ?? 0, tone: 'bad' },
            ]}
          />
          <p className="ayu-body-off">
            Compensations are priced into the red band — not deducted twice (penal = 0).
            Each compensation fires once per cycle; re-arms after 8 clean frames.
          </p>
        </Panel>

        <Panel icon={Target} title="Age comparison" wide>
          <div aria-label={`Rotation age ${scores.musculage}, your age ${profile.age}`}>
            <div style={{ position: 'relative', height: 30, marginTop: 6 }}>
              <div style={{ position: 'absolute', inset: '8px 0', borderRadius: 99, background: 'linear-gradient(90deg, rgba(14,159,126,.3), rgba(217,138,0,.26), rgba(226,85,58,.26))' }} />
              <span title="Your age" style={{ position: 'absolute', top: 2, bottom: 2, width: 2, marginLeft: -1, left: `${userAgePos}%`, background: 'var(--ayu-ink)', borderRadius: 2 }} />
              <span title="Rotation age" style={{ position: 'absolute', top: 0, width: 16, height: 30, marginLeft: -8, left: `${musAgePos}%`, borderRadius: 8, background: '#fff', boxShadow: '0 0 0 4px var(--ayu-blue), 0 6px 14px rgba(16,42,90,.25)' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ayu-mute)', marginTop: 6 }}>
              <span>{minAge}</span>
              <span>Your age: <b style={{ color: 'var(--ayu-ink)' }}>{profile.age}</b></span>
              <span>Rotation age: <b style={{ color: 'var(--ayu-blue)' }}>{scores.musculage}</b></span>
              <span>{maxAge}</span>
            </div>
          </div>
        </Panel>
      </Panels>

      <ScoreBreakdown
        rows={[
          { label: 'Correct twists (Clean rotations)', value: `${rawData.greenBusts}/12 → Green band: ${scores.xb}`, tone: 'good' },
          { label: 'Unwanted body movements (Compensations)', value: `${rawData.redBusts} → Red band: ${scores.yb}`, tone: 'bad' },
          { label: 'Score before age adjustment (Pre-conditioned, 70/30)', value: `${scores.preCondPct.toFixed(1)}%` },
          { label: 'Your age group (Age cohort)', value: AGE_COHORTS[scores.cohort] },
          { label: 'Adjustment made for your age (Age-norm factor)', value: `× ${scores.factor}`, tone: 'teal' },
          { label: 'Score after age adjustment (Conditioned)', value: `${scores.conditionedPct.toFixed(1)}%` },
          { label: 'Your final score (Display score)', value: `${Math.round(scores.displayScore)}/100` },
          { label: 'Rotation Age', value: `${scores.musculage} yrs`, tone: hero, strong: true },
        ]}
      />
    </ClassicReport>
  );
}
