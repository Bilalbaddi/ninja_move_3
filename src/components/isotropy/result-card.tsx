'use client';

/**
 * ResultCard — the top of the report for an activity whose Isotropy is
 * "coming soon" (Build Spec A9: Strength shows no number until launched).
 * In the Muscle Age card's place and in its glass: the result in plain units,
 * where it falls against the published typical range for the player's age,
 * each side read, and a quiet "Strength score · coming soon".
 *
 * It computes nothing: every value is in the verdict (`five-report-model`).
 * Nothing measured shows an em dash and the words, never a 0.
 */

import React from 'react';
import type { ResultVerdict } from '@/lib/isotropy/five-report-model';

export function ResultCard({ verdict, colour, param }: { verdict: ResultVerdict; colour: string; param: string }) {
  const { figure, range, sides } = verdict;
  const values = sides.map(s => s.value);
  const fig = figure ? Number(figure.value) : null;
  const top = Math.max(range ? range.hi + 6 : 0, ...values, fig ?? 0, 10) * 1.08;
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / top) * 100)).toFixed(1)}%`;
  return (
    <div className="tt-card" data-testid="result-card" style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 9.5, letterSpacing: '0.26em', textTransform: 'uppercase', color: 'var(--lp-sub)', fontWeight: 600 }}>
        Your result
      </div>
      {figure ? (
        <div style={{ marginTop: 8 }}>
          <span style={{ fontSize: 'clamp(58px, 15vw, 76px)', fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 0.9, background: `linear-gradient(165deg, #fff8ee, ${colour})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
            {figure.value}
          </span>
          <span style={{ fontSize: 18, fontWeight: 600, color: 'var(--lp-ink)', marginLeft: 8 }}>{figure.unit}</span>
          <div style={{ fontSize: 11.5, color: 'var(--lp-mute)', marginTop: 8 }}>{figure.caption}</div>
        </div>
      ) : (
        <div style={{ marginTop: 10 }}>
          <span style={{ fontSize: 54, fontWeight: 600, color: 'var(--lp-faint)', lineHeight: 1 }} aria-label="Not measured">—</span>
          <div style={{ fontSize: 12, color: 'var(--lp-mute)', marginTop: 6 }}>Not measured this time</div>
        </div>
      )}

      {range && fig !== null ? (
        <div style={{ margin: '20px 4px 4px', textAlign: 'left' }} aria-label={`${range.label}: ${range.lo} to ${range.hi}`}>
          <div style={{ position: 'relative', height: 30 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 13, height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.08)' }} />
            <div style={{ position: 'absolute', left: pct(range.lo), width: `calc(${pct(range.hi)} - ${pct(range.lo)})`, top: 10, height: 10, borderRadius: 99, background: 'rgba(79,224,176,0.22)', border: '1px solid rgba(79,224,176,0.45)' }} />
            <div style={{ position: 'absolute', left: pct(fig), top: 3, width: 0 }}>
              <div style={{ position: 'absolute', left: -9, top: 0, width: 18, height: 24, borderRadius: 9, background: colour, boxShadow: `0 0 0 3px rgba(0,0,0,0.35), 0 0 14px ${colour}` }} />
            </div>
          </div>
          <div style={{ position: 'relative', height: 16, fontSize: 10.5, color: 'var(--lp-mute)', fontVariantNumeric: 'tabular-nums' }}>
            <span style={{ position: 'absolute', left: pct(range.lo), transform: 'translateX(-50%)' }}>{range.lo}</span>
            <span style={{ position: 'absolute', left: pct(range.hi), transform: 'translateX(-50%)' }}>{range.hi}</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--lp-sub)', marginTop: 2, textAlign: 'center' }}>{range.label}</div>
        </div>
      ) : null}

      {sides.length ? (
        <>
          <div className="divider" />
          <div style={{ display: 'grid', gap: 10, textAlign: 'left' }}>
            {sides.map(s => (
              <div key={s.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--lp-sub)', marginBottom: 5 }}>
                  <span>{s.label}</span>
                  <span style={{ color: 'var(--lp-ink)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{s.value}</span>
                </div>
                <div style={{ position: 'relative', height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.07)' }}>
                  <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: pct(s.value), borderRadius: 99, background: `linear-gradient(90deg, ${colour}88, ${colour})`, transition: 'width 1.2s cubic-bezier(.2,.7,.2,1)' }} />
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <div className="divider" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 9.5, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--lp-mute)', fontWeight: 600 }}>{param} score</span>
        <span style={{ fontSize: 10.5, fontWeight: 600, color: colour, padding: '4px 11px', borderRadius: 99, border: `1px solid ${colour}55`, background: `${colour}14` }}>
          Coming soon
        </span>
      </div>
    </div>
  );
}

export default ResultCard;
