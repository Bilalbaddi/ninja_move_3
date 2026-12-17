'use client';

/**
 * FiveReportScreen — the detailed report for the five activities, in the
 * reference's result-screen design
 * (kriya-v3-main/src/components/isotropy/screens/report.tsx).
 *
 * Same sections, same classes, same order: what did I score → what was
 * actually measured → is one side behind → where did it land → what this
 * reads → my line → what now → one direction of six.
 *
 * Differences from the reference, and why:
 *   · The entry (regions, "what this reads") comes from `five-report-model.ts`,
 *     because the five are not in the reference catalogue.
 *   · No sign-in, share, PDF or server history: this app has none. The history
 *     line is this run alone, which TrendLine shows as a first reading.
 *   · "Do this next" links to the other four activities.
 *   · The reference's block class `iso` is `iso-blk` here, because `.iso` is
 *     the scope class of the ported stylesheet.
 *   · A run with no reading shows no score and no band — never a 0.
 */

import React from 'react';
import Link from 'next/link';

import MuscleAgeCard from '@/components/isotropy/muscle-age-card';
import ResultCard from '@/components/isotropy/result-card';
import MiniHeatMap from '@/components/isotropy/mini-heat-map';
import TrendLine from '@/components/isotropy/trend-line';
import MotionGlyph, { glyphFor } from '@/components/isotropy/motion-glyph';
import { HealthDisclaimer } from '@/components/shared/health-disclaimer';
import type { GameConfig } from '@/config/games/types';
import { PARAM_COLOUR, fiveInOrder, activityParam, type Param } from '@/config/isotropy/five-activities';
import { humanSecs } from '@/lib/isotropy/human-secs';
import {
  FIVE_REPORT_ENTRIES, SIX_DIRECTIONS, type FiveReportEntry, type MeasuredRow, type PracticeVerdict, type ResultVerdict,
} from '@/lib/isotropy/five-report-model';

const band = (s: number): [string, string] =>
  s >= 90
    ? ['Strong', 'var(--lp-good)']
    : s >= 75
      ? ['Good', 'var(--lp-acc)']
      : s >= 60
        ? ['Fair', '#F5C542']
        : ['Needs work', '#FF8A6B'];

export interface FiveReportScreenProps {
  config: GameConfig;
  /** Every visible config, for the "do this next" rail. */
  allConfigs: readonly GameConfig[];
  /** The player's age. */
  age: number | null;
  /** 0–100, or null when the run produced no reading. */
  score: number | null;
  /** Years, or null when the run produced no reading. */
  musculage: number | null;
  /** Engine counts for "What we measured". */
  rows: MeasuredRow[];
  /**
   * A practice level's verdict ("Practice done." and one line), shown in
   * place of a score: practice is recorded, not scored. Absent for a scored
   * level.
   */
  practice?: PracticeVerdict | null;
  /**
   * The result of an activity whose Isotropy is "coming soon" (Strength): in
   * plain units with its range, shown in place of the Muscle Age card and
   * the score, which stay hidden until the Isotropy opens (Build Spec A9).
   */
  result?: ResultVerdict | null;
  onRetake: () => void;
  onHome: () => void;
  /** The next activity in play order, or null after the last one. */
  next: GameConfig | null;
  onNext: () => void;
}

function Play(): React.ReactElement {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

export default function FiveReportScreen({
  config,
  allConfigs,
  age,
  score,
  musculage,
  rows,
  practice = null,
  result = null,
  onRetake,
  onHome,
  next,
  onNext,
}: FiveReportScreenProps): React.ReactElement {
  const param: Param = activityParam(config) ?? 'Balance';
  const c = PARAM_COLOUR[param];
  const entry: FiveReportEntry = FIVE_REPORT_ENTRIES[config.id] ?? { ht: [], responseOnly: false, reads: '' };
  const hasReading = score !== null;
  const [bn, bc] = hasReading ? band(score) : ['No reading', 'var(--lp-mute)'];

  const values: Record<string, number> = {};
  if (hasReading) entry.ht.forEach((r) => { values[r] = score; });

  const others = fiveInOrder(allConfigs).filter((g) => g.id !== config.id);
  // The directions strip: the six, and this activity's own when it reads one
  // beyond them (Endurance, coming soon).
  const directions: readonly Param[] = SIX_DIRECTIONS.includes(param) ? SIX_DIRECTIONS : [...SIX_DIRECTIONS, param];

  return (
    <div className="iso" style={{ maxWidth: 'var(--shell, 748px)', margin: '0 auto', paddingBottom: 28 }}>
      {/* top bar */}
      <div
        className="pad"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 'calc(12px + env(safe-area-inset-top))' }}
      >
        <button type="button" className="tbtn" onClick={onHome}>
          ← Home
        </button>
        <button type="button" className="tbtn" onClick={onRetake}>
          Try again
        </button>
      </div>

      <div className="pad">
        <section className="hero2" style={{ paddingTop: 8, paddingBottom: 4 }}>
          <span className="hero2-lab" style={{ color: c }}>
            {config.name} · complete
          </span>
        </section>

        {/* 1 · the number (or, while the Isotropy is coming soon, the result in plain units) */}
        {result ? (
          <ResultCard verdict={result} colour={c} param={param} />
        ) : (
        <MuscleAgeCard
          age={musculage}
          actualAge={age}
          score={score}
          systems={[
            { name: param, value: score },
            ...SIX_DIRECTIONS.filter((p) => p !== param).map((p) => ({ name: p, value: null })),
          ].slice(0, 6)}
        />
        )}

        {result ? (
          <p className="verdict">
            <b style={{ color: c }}>{result.headline}</b> {result.line}{' '}
            <span className="verdict-b" style={{ color: 'var(--lp-mute)' }}>
              {result.band}
            </span>
          </p>
        ) : practice ? (
          <p className="verdict">
            <b style={{ color: c }}>{practice.headline}</b> {practice.line}{' '}
            <span className="verdict-b" style={{ color: 'var(--lp-mute)' }}>
              {practice.band}
            </span>
          </p>
        ) : (
        <p className="verdict">
          {musculage != null && age != null ? (
            <>
              Your {param.toLowerCase()} moves like <b style={{ color: c }}>{musculage}</b>. You are {age}.{' '}
            </>
          ) : musculage != null ? (
            <>
              Your {param.toLowerCase()} moves like <b style={{ color: c }}>{musculage}</b>.{' '}
            </>
          ) : (
            <>This session did not produce a valid reading. </>
          )}
          <span className="verdict-b" style={{ color: bc }}>
            {bn}
          </span>
        </p>
        )}

        {/* 2 · what was actually measured */}
        <section className="hm2-sec">
          <div className="hm2-head">
            <span className="hm2-title">What we measured</span>
          </div>
          <div className="meas">
            {rows.map((r) => (
              <div className="meas-r" key={r.label}>
                <span className="meas-k">{r.label}</span>
                <span className="meas-v">{r.value}</span>
              </div>
            ))}
            {hasReading ? (
              <div className="meas-r">
                <span className="meas-k">{param} score</span>
                <span className="meas-v">{score}</span>
              </div>
            ) : null}
          </div>
        </section>

        {/* 3 · sides — combined, unless the activity reads each side on its own */}
        {practice ? null : entry.sidesNote ? (
          <div className="note">
            <b>Left and right.</b> {entry.sidesNote}
          </div>
        ) : (
          <div className="note">
            <b>One combined reading.</b> This activity does not separate sides. To see left against right,
            try one that does.
          </div>
        )}

        {/* 4 · where it landed */}
        <section className="hm2-sec">
          <div className="hm2-head">
            <span className="hm2-title">Where it landed</span>
            <span className="hm2-all" style={{ pointerEvents: 'none' }}>
              {entry.ht.length} of 10
            </span>
          </div>
          <MiniHeatMap
            lit={entry.ht}
            colour={c}
            values={hasReading ? values : undefined}
            variant="reading"
            note={
              entry.responseOnly
                ? 'This reading colours no body region. Reflex measures how fast you answer, not how strong a muscle is.'
                : undefined
            }
          />
        </section>

        {/* 5 · what this reads */}
        {entry.reads ? (
          <div className="note">
            <b>What this reads.</b> {entry.reads}
          </div>
        ) : null}

        {/* 6 · continuity — a practice level adds nothing to the line */}
        {practice || result ? null : (
          <section className="hm2-sec">
            <div className="hm2-head">
              <span className="hm2-title">Your line</span>
            </div>
            <TrendLine history={hasReading ? [score] : []} colour={c} />
          </section>
        )}

        {/* 7 · what now */}
        <section className="hm2-sec">
          <div className="hm2-head">
            <span className="hm2-title">Do this next</span>
          </div>
          <button
            type="button"
            className="act"
            style={{ ['--lc' as string]: c, color: 'inherit', font: 'inherit' }}
            onClick={onRetake}
          >
            <span className="act-i">↻</span>
            {practice ? (
              <span className="act-b">
                <b>{practice.again?.title ?? 'Walk it again'}</b>
                <span>{practice.again?.line ?? 'Practise as often as you like. The next level times the same walk.'}</span>
              </span>
            ) : (
              <span className="act-b">
                <b>Retest in 7 days</b>
                <span>One reading is a number. Two is a direction — and the direction is the point.</span>
              </span>
            )}
          </button>
          <div className="railx hm2-rail">
            {others.map((g) => {
              const p = activityParam(g) ?? 'Balance';
              const gc = PARAM_COLOUR[p];
              return (
                <Link key={g.id} className="gcard" href={`/app/games/${g.id}`} style={{ ['--gc' as string]: gc }}>
                  <span className="gcard-tile">
                    <MotionGlyph kind={glyphFor(p)} colour={gc} />
                  </span>
                  <span className="gcard-name">{g.name}</span>
                  <span className="gcard-param">{p}</span>
                  <span className="gcard-foot">
                    <span className="gcard-secs">{humanSecs(g.durationSeconds)}</span>
                    <span className="gcard-play">
                      <Play />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <div className="iso-blk">
          <span className="hero2-lab">One direction of {directions.length === 7 ? 'seven' : 'six'}</span>
          <div className="iso-d">
            {directions.map((p) => (
              <i key={p} className={p === param ? 'on' : ''} style={p === param ? { background: c } : undefined} />
            ))}
          </div>
          <p className="hm2-lede" style={{ margin: 0 }}>
            Isotropy ranks you on your <b>weakest</b> direction, not your best. One strong reading does not tell you
            where you stand — only where you are not the problem.
          </p>
        </div>

        <p className="tiny" style={{ textAlign: 'center', marginTop: 14, color: 'var(--lp-faint)' }}>
          {practice
            ? 'Practice: recorded, not scored. A wellness reading, not a diagnosis.'
            : result
              ? `${param} is coming soon: your result is recorded and shown in plain units, with no ${param.toLowerCase()} score yet. A wellness reading, not a diagnosis.`
            : 'Age-normalised against your cohort. A wellness reading, not a diagnosis.'}
        </p>

        <div style={{ marginTop: 14 }}>
          <HealthDisclaimer />
        </div>
      </div>

      <div className="wsc-cta pad">
        <button type="button" className="ibtn" onClick={next ? onNext : onHome}>
          {next ? `Next: ${next.name}` : 'All activities'}
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  );
}
