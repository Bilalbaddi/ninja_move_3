'use client';

/**
 * FormPanel — the live form-check side panel for Flamingo Shoulder Sunrise.
 *
 * Laid out like a coach's analysis sheet: score, movement phase, a card per
 * rep, a 15 s trace of arm and foot height, the rep's numbers, live
 * measurements, the rep's scored checks and one coaching cue at the bottom
 * (red when something is wrong). Styled with the Ayu tokens from the home page;
 * all rules live in src/styles/flamingo-coach.css under .fsc.
 *
 * It only renders what the form coach (src/games/flamingo-shoulder-sunrise/
 * form-coach.ts) reports; it computes nothing about the body itself.
 */

import React, { useEffect, useMemo, useState } from 'react';
import type {
  CoachSnapshot, MovePhase, RepView, SeriesPoint, RepMark, Tone,
} from '@/games/flamingo-shoulder-sunrise/form-coach';

const REPS_PER_LEG = 5;
const PHASES: Array<{ id: MovePhase; label: string }> = [
  { id: 'ready', label: 'Ready' },
  { id: 'raise', label: 'Raise' },
  { id: 'touch', label: 'Touch' },
  { id: 'lower', label: 'Lower' },
];
const CHECK_LABELS = [
  'Both green balls touched', 'Arms fully overhead', 'Arms raised evenly', 'Lifted foot stayed up',
  'Torso upright', 'Hips level', 'Slow, controlled lowering',
];

export interface FormPanelProps {
  snap: CoachSnapshot | null;
  /** Game score so far, out of 100 (the engine's own total). */
  total: number;
  /** Shown while the camera is calibrating / between legs. */
  stage: 'setup' | 'playing' | 'switch';
}

export function FormPanel({ snap, total, stage }: FormPanelProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const doneCount = snap ? snap.reps.filter(r => r.done).length : 0;
  // A fresh rep result always takes the stage; a manual pick lasts until then.
  useEffect(() => { setPicked(null); }, [doneCount]);

  const reps = snap?.reps ?? [];
  const shownKey = picked ?? snap?.focusKey ?? null;
  const shown = reps.find(r => r.key === shownKey) ?? null;
  const legNow = snap?.leg ?? 1;
  const legDone = reps.filter(r => r.leg === legNow && r.done).length;
  const repNow = Math.min(REPS_PER_LEG, legDone + 1);

  const standing = snap?.liftedSide ? (snap.liftedSide === 'left' ? 'right' : 'left') : null;
  const sub = stage === 'setup'
    ? 'front view · getting set up'
    : `leg ${legNow} of 2 · rep ${repNow} of ${REPS_PER_LEG}${standing ? ` · standing on ${standing} leg` : ''}`;

  const cue = stage === 'setup'
    ? { tone: 'info' as const, text: 'Stand tall with your full body in view, then lift one leg to begin' }
    : stage === 'switch'
      ? { tone: 'good' as const, text: 'Leg 1 done! Switch legs and lift the other foot' }
      : snap?.cue ?? { tone: 'info' as const, text: 'Raise both arms overhead to touch the green balls' };

  return (
    <aside className="fsc-panel ayu" aria-label="Live form check">
      <header className="fsc-head">
        <div className="fsc-head-l">
          <h2 className="fsc-title">Flamingo Sunrise</h2>
          <p className="fsc-sub">{sub}</p>
        </div>
        <div className="fsc-score" aria-label={`Score ${total} out of 100`}>
          <b>{total}</b><span>/100</span>
        </div>
      </header>

      <div
        className={`fsc-cue fsc-cue--${cue.tone}`}
        role="status"
        aria-live="polite"
        key={cue.text}
      >
        <CueIcon tone={cue.tone} />
        <span>{cue.text}</span>
      </div>

      <div className="fsc-body">
        <div className="fsc-col">
          <div className="fsc-phases" role="list" aria-label="Movement phase">
            {PHASES.map(p => (
              <span
                key={p.id}
                role="listitem"
                className={`fsc-phase${stage === 'playing' && snap?.phase === p.id ? ' is-on' : ''}`}
              >{p.label}</span>
            ))}
          </div>

          <RepStrip reps={reps} shownKey={shown?.key ?? null} onPick={setPicked} legNow={legNow} />

          <section className="fsc-card">
            <div className="fsc-sec-h">
              <h3>Arm height vs green balls</h3>
              <span>last {Math.round((snap?.windowMs ?? 15000) / 1000)} s</span>
            </div>
            <Trace series={snap?.series ?? []} marks={snap?.marks ?? []} now={snap?.now ?? 0} windowMs={snap?.windowMs ?? 15000} />
          </section>

          <section className="fsc-card fsc-big">
            <div className="fsc-big-num">
              {snap?.armDeg ?? '—'}<em>{snap?.armDeg !== null && snap?.armDeg !== undefined ? '°' : ''}</em>
              {snap?.armDeg !== null && snap?.armDeg !== undefined && <TrendArrow trend={snap.armTrend} />}
            </div>
            <div className="fsc-big-cap">
              <span>arm raise now</span>
              <b>{!snap || snap.armDeg === null ? 'waiting' : snap.armTrend === 'up' ? 'arms rising' : snap.armTrend === 'down' ? 'arms lowering' : 'arms steady'}</b>
            </div>
          </section>

          <RepNumbersCard rep={shown} />
        </div>

        <div className="fsc-col">
          <section className="fsc-card">
            <div className="fsc-sec-h"><h3>Live</h3><span>now</span></div>
            <ul className="fsc-rows">
              {(snap?.live ?? []).map(m => (
                <li key={m.key} className={`fsc-row tone-${m.tone}`}>
                  <i className="fsc-dot" />
                  <span className="fsc-row-l">{m.label}</span>
                  <b className="fsc-row-v">{m.value}</b>
                </li>
              ))}
              {!snap && <li className="fsc-row tone-plain"><span className="fsc-row-l">Waiting for the first rep…</span></li>}
            </ul>
          </section>

          <section className="fsc-card">
            <div className="fsc-sec-h">
              <h3>{shown ? `Leg ${shown.leg} · rep ${shown.index} checks` : 'Rep checks'}</h3>
              <span>{shown?.done ? 'scored' : 'live'}</span>
            </div>
            <ul className="fsc-rows">
              {(shown?.checks ?? CHECK_LABELS.map(label => ({ key: label, label, value: 'waiting', tone: 'wait' as Tone })))
                .map(c => (
                  <li key={c.key} className={`fsc-row fsc-check tone-${c.tone}`}>
                    <i className="fsc-sq" />
                    <span className="fsc-row-l">{c.label}</span>
                    <b className="fsc-row-v">{c.tone === 'wait' && c.value === '—' ? 'waiting' : c.value}</b>
                  </li>
                ))}
            </ul>
          </section>
        </div>
      </div>
    </aside>
  );
}

// ── rep cards ──────────────────────────────────────────────────────────────
function RepStrip({ reps, shownKey, onPick, legNow }: {
  reps: RepView[]; shownKey: string | null; onPick: (k: string | null) => void; legNow: 1 | 2;
}) {
  const rows = useMemo(() => ([1, 2] as const).map(leg => ({
    leg,
    slots: Array.from({ length: REPS_PER_LEG }, (_, i) => reps.find(r => r.leg === leg && r.index === i + 1) ?? null),
  })), [reps]);

  return (
    <div className="fsc-reps">
      {rows.map(row => (
        <div key={row.leg} className={`fsc-rep-row${row.leg === legNow ? ' is-now' : ''}`}>
          <span className="fsc-rep-leg">L{row.leg}</span>
          {row.slots.map((r, i) => {
            const key = `${row.leg}-${i + 1}`;
            const live = !!r && !r.done;
            return (
              <button
                key={key}
                type="button"
                className={`fsc-rep${r?.done ? ' is-done' : ''}${live ? ' is-live' : ''}${shownKey === key ? ' is-shown' : ''}`}
                disabled={!r}
                onClick={() => onPick(shownKey === key ? null : key)}
                aria-label={r?.done ? `Leg ${row.leg} rep ${i + 1}, form ${r.score}` : `Leg ${row.leg} rep ${i + 1}`}
              >
                <span className="fsc-rep-n">rep {i + 1}</span>
                <b className="fsc-rep-s">{r?.done ? r.score : '–'}</b>
                <span className="fsc-rep-bar">
                  {(r?.checks ?? []).map(c => <i key={c.key} className={`tone-${r?.done ? c.tone : 'wait'}`} />)}
                  {!r && Array.from({ length: 7 }, (_, k) => <i key={k} className="tone-wait" />)}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ── rep numbers ────────────────────────────────────────────────────────────
function RepNumbersCard({ rep }: { rep: RepView | null }) {
  const n = rep?.numbers;
  const s = (v: number | null | undefined) => (v === null || v === undefined ? '…' : `${v.toFixed(1)} s`);
  const cells: Array<[string, string]> = [
    ['Peak arm raise', n?.peakDeg !== null && n?.peakDeg !== undefined ? `${n.peakDeg}°` : '…'],
    ['Time to touch', s(n?.reachS)],
    ['Time overhead', s(n?.overheadS)],
    ['Lowering time', s(n?.lowerS)],
    ['Foot drops', n ? String(n.drops) : '…'],
    ['Reach vs rep 1', n?.vsFirstPct !== null && n?.vsFirstPct !== undefined
      ? `${n.vsFirstPct >= 0 ? '+' : '−'}${Math.abs(n.vsFirstPct)}%` : '…'],
  ];
  return (
    <section className="fsc-card">
      <div className="fsc-sec-h">
        <h3>{rep ? `Rep ${rep.index} numbers` : 'Rep numbers'}</h3>
        {rep?.done && rep.score !== null && <span>form {rep.score}</span>}
      </div>
      <dl className="fsc-nums">
        {cells.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
    </section>
  );
}

// ── 15-second trace ────────────────────────────────────────────────────────
const VB_W = 300;
const ARM_TOP = 6, ARM_BOT = 76;           // arm lane (y px in the viewBox)
const FOOT_TOP = 88, FOOT_BOT = 114;       // foot lane
const ARM_MIN = -1.1, ARM_MAX = 1.3;       // arm height: 0 = shoulder, 1 = green balls
const FOOT_MAX = 25;                        // cm

function Trace({ series, marks, now, windowMs }: {
  series: SeriesPoint[]; marks: RepMark[]; now: number; windowMs: number;
}) {
  const x = (t: number) => ((t - (now - windowMs)) / windowMs) * VB_W;
  const yArm = (v: number) => ARM_BOT - ((Math.max(ARM_MIN, Math.min(ARM_MAX, v)) - ARM_MIN) / (ARM_MAX - ARM_MIN)) * (ARM_BOT - ARM_TOP);
  const yFoot = (v: number) => FOOT_BOT - (Math.min(FOOT_MAX, Math.max(0, v)) / FOOT_MAX) * (FOOT_BOT - FOOT_TOP);

  const { armPath, armArea, footPath, downs, last } = useMemo(() => {
    let armPath = '', footPath = '', armArea = '';
    let penArm = false, penFoot = false;
    let segStart: number | null = null, segPts: string[] = [];
    const areas: string[] = [];
    const downs: Array<[number, number]> = [];
    let downStart: number | null = null;
    const flushArea = () => {
      if (segStart !== null && segPts.length > 1) {
        const lastX = segPts[segPts.length - 1].split(',')[0];
        areas.push(`M${segStart},${ARM_BOT} L${segPts.join(' L')} L${lastX},${ARM_BOT} Z`);
      }
      segStart = null; segPts = [];
    };
    for (const p of series) {
      const px = x(p.t).toFixed(1);
      if (p.arm !== null) {
        const py = yArm(p.arm).toFixed(1);
        armPath += `${penArm ? 'L' : 'M'}${px},${py} `;
        if (segStart === null) segStart = Number(px);
        segPts.push(`${px},${py}`);
        penArm = true;
      } else { penArm = false; flushArea(); }
      if (p.foot !== null) {
        footPath += `${penFoot ? 'L' : 'M'}${px},${yFoot(p.foot).toFixed(1)} `;
        penFoot = true;
      } else penFoot = false;
      if (p.down && downStart === null) downStart = x(p.t);
      if (!p.down && downStart !== null) { downs.push([downStart, x(p.t)]); downStart = null; }
    }
    flushArea();
    if (downStart !== null && series.length) downs.push([downStart, x(series[series.length - 1].t)]);
    armArea = areas.join(' ');
    const lp = series[series.length - 1];
    const last = lp && lp.arm !== null ? { x: x(lp.t), y: yArm(lp.arm) } : null;
    return { armPath, armArea, footPath, downs, last };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, now, windowMs]);

  return (
    <div className="fsc-trace">
      <svg viewBox={`0 0 ${VB_W} 120`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="fscArm" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#17C9A6" />
            <stop offset=".55" stopColor="#1EA9DD" />
            <stop offset="1" stopColor="#1F6FE2" />
          </linearGradient>
          <linearGradient id="fscArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#1EA9DD" stopOpacity=".22" />
            <stop offset="1" stopColor="#1EA9DD" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="0" y={ARM_TOP} width={VB_W} height={ARM_BOT - ARM_TOP} className="fsc-lane" />
        <rect x="0" y={FOOT_TOP} width={VB_W} height={FOOT_BOT - FOOT_TOP} className="fsc-lane" />
        <line x1="0" x2={VB_W} y1={yArm(1)} y2={yArm(1)} className="fsc-target" vectorEffect="non-scaling-stroke" />
        <line x1="0" x2={VB_W} y1={yArm(0)} y2={yArm(0)} className="fsc-base" vectorEffect="non-scaling-stroke" />
        {downs.map(([a, b], i) => (
          <rect key={i} x={a} y={FOOT_TOP} width={Math.max(2, b - a)} height={FOOT_BOT - FOOT_TOP} className="fsc-down" />
        ))}
        {marks.map(m => (
          <line key={m.t} x1={x(m.t)} x2={x(m.t)} y1={ARM_TOP} y2={ARM_BOT} className={`fsc-mark tone-${m.tone}`} vectorEffect="non-scaling-stroke" />
        ))}
        {armArea && <path d={armArea} fill="url(#fscArea)" />}
        {armPath && <path d={armPath} className="fsc-arm" stroke="url(#fscArm)" vectorEffect="non-scaling-stroke" />}
        {footPath && <path d={footPath} className="fsc-foot" vectorEffect="non-scaling-stroke" />}
      </svg>
      {/* labels sit in HTML so they don't stretch with the SVG */}
      <span className="fsc-trace-lab" style={{ top: `${(yArm(1) / 120) * 100}%` }}>balls</span>
      <span className="fsc-trace-lab" style={{ top: `${(yArm(0) / 120) * 100}%` }}>shoulder</span>
      <span className="fsc-trace-lab is-foot" style={{ top: `${(FOOT_TOP / 120) * 100}%` }}>lifted foot</span>
      {marks.map(m => (
        <span key={m.t} className={`fsc-trace-rep tone-${m.tone}`} style={{ left: `${(x(m.t) / VB_W) * 100}%` }}>{m.label}</span>
      ))}
      {last && (
        <span className="fsc-trace-now" style={{ left: `${(last.x / VB_W) * 100}%`, top: `${(last.y / 120) * 100}%` }} />
      )}
    </div>
  );
}

function TrendArrow({ trend }: { trend: 'up' | 'down' | 'still' }) {
  if (trend === 'still') return <span className="fsc-trend is-still">•</span>;
  return <span className={`fsc-trend is-${trend}`}>{trend === 'up' ? '▲' : '▼'}</span>;
}

function CueIcon({ tone }: { tone: 'good' | 'info' | 'warn' | 'bad' }) {
  if (tone === 'good') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tone === 'info') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 19V6M6.5 11.5L12 6l5.5 5.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.5L22 20.5H2L12 3.5z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M12 10v4.5M12 17.4v.1" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
