'use client';

/**
 * FiveReportScreen — the detailed report for the levelled activities (Stapu,
 * Kathak, Mango, Monsoon, Shikara, Tea Garden, Hampi, Walk Speed, Four-Stage
 * Balance, Arm Curl, Push-up), in the light Ayu theme (src/styles/ayu.css).
 *
 * Same sections, same order as the kriya-v3 result screen it was ported
 * from: what did I score → what was actually measured → where did it land →
 * is one side behind / what this reads → my line → one direction of six →
 * what now.
 *
 * Rules kept from the port:
 *   · A run with no reading shows no score and no band — never a 0.
 *   · Strength and Posture never show a number ("Coming soon").
 *   · A practice level is recorded, not scored; a "coming soon" activity
 *     shows its result in plain units instead of a score.
 *   · No sign-in, share, PDF or server history: the line is this run alone.
 */

import React from 'react';
import {
  ArrowLeft, ArrowRight, BarChart3, Compass, Info, LineChart, PersonStanding, RotateCcw, ScanLine, ShieldCheck, Sparkles,
} from 'lucide-react';

import { AyuLockup, areaColour } from '@/components/ayu/brand';
import { ActivityRail, BodyMap, ResultHero, ScoreDial } from '@/components/ayu/report-parts';
import type { GameConfig } from '@/config/games/types';
import { fiveInOrder, activityParam, type Param } from '@/config/isotropy/five-activities';
import {
  FIVE_REPORT_ENTRIES, SIX_DIRECTIONS, type FiveReportEntry, type MeasuredRow, type PracticeVerdict, type ResultVerdict,
} from '@/lib/isotropy/five-report-model';

/** Parameters with no measurement behind them yet: never a number. */
const ROADMAP = new Set<string>(['Strength', 'Posture']);

const band = (s: number): [string, string] =>
  s >= 90
    ? ['Strong', '#3FE3C2']
    : s >= 75
      ? ['Good', '#7CC8FF']
      : s >= 60
        ? ['Fair', '#FFC978']
        : ['Needs work', '#FF9F86'];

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
  const c = areaColour(param);
  const entry: FiveReportEntry = FIVE_REPORT_ENTRIES[config.id] ?? { ht: [], responseOnly: false, reads: '' };
  const hasReading = score !== null;
  const [bn, bc] = hasReading ? band(score) : ['No reading', 'rgba(214,232,255,.6)'];

  const values: Record<string, number> = {};
  if (hasReading) entry.ht.forEach((r) => { values[r] = score; });

  const others = fiveInOrder(allConfigs).filter((g) => g.id !== config.id);
  // The directions strip: the six, and this activity's own when it reads one
  // beyond them (Endurance, coming soon).
  const directions: readonly Param[] = SIX_DIRECTIONS.includes(param) ? SIX_DIRECTIONS : [...SIX_DIRECTIONS, param];
  const gap = musculage != null && age != null ? age - musculage : null;

  return (
    <div className="ayu ayu-report">
      <div className="ayu-aura" aria-hidden="true">
        <span className="a1" />
        <span className="a2" />
      </div>

      <div className="ayu-rwrap">
        {/* top bar */}
        <div className="ayu-rbar" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <button type="button" className="ayu-pillbtn" onClick={onHome}>
            <ArrowLeft size={16} /> Home
          </button>
          <AyuLockup size="sm" />
          <button type="button" className="ayu-pillbtn" onClick={onRetake}>
            <RotateCcw size={15} /> Try again
          </button>
        </div>

        {/* heading */}
        <header className="ayu-rhead ayu-fade">
          <div className="ayu-rhead-top">
            <span className="ayu-badge" style={{ color: c, borderColor: `${c}33` }}>
              <i style={{ background: c }} />
              {param}
            </span>
            <span className="ayu-done">
              <Sparkles size={13} /> {practice ? 'Practice complete' : 'Assessment complete'}
            </span>
          </div>
          <h1>{config.name}</h1>
          <p>Your movement report · just now</p>
        </header>

        <div className="ayu-rgrid">
          {/* 1 · the number (or the result in plain units, or a practice note) */}
          <section className="ayu-panel ayu-hero-card ayu-span2 ayu-rise" style={{ ['--i' as string]: '1' }}>
            <div className="ayu-hero-grid">
              {result ? (
                <div style={{ minWidth: 0 }}>
                  <ResultHero verdict={result} colour={c} />
                </div>
              ) : (
                <ScoreDial
                  score={practice ? 100 : score}
                  label={musculage != null ? `Muscle Age ${musculage}` : practice ? 'Practice complete' : 'Not measured'}
                >
                  {practice ? (
                    <>
                      <span className="ayu-dial-k">Practice</span>
                      <span className="ayu-dial-v" style={{ fontSize: 52 }}>Done</span>
                      <span className="ayu-dial-u">recorded, not scored</span>
                    </>
                  ) : (
                    <>
                      <span className="ayu-dial-k">Muscle Age</span>
                      <span className="ayu-dial-v">{musculage ?? '—'}</span>
                      <span className="ayu-dial-u">{musculage == null ? 'not measured' : 'years'}</span>
                    </>
                  )}
                </ScoreDial>
              )}

              <div className="ayu-hero-txt">
                {result ? (
                  <h2>
                    <b>{result.headline}</b> {result.line}
                  </h2>
                ) : practice ? (
                  <h2>
                    <b>{practice.headline}</b> {practice.line}
                  </h2>
                ) : musculage != null && age != null ? (
                  <h2>
                    Your {param.toLowerCase()} moves like someone aged <b>{musculage}</b>. You are {age}.
                  </h2>
                ) : musculage != null ? (
                  <h2>
                    Your {param.toLowerCase()} moves like someone aged <b>{musculage}</b>.
                  </h2>
                ) : (
                  <h2>This session did not produce a valid reading.</h2>
                )}
                <p>
                  {result
                    ? `${param} is coming soon: your result is recorded in plain units, with no ${param.toLowerCase()} score yet.`
                    : practice
                      ? 'Practice levels are recorded so you know the movement before the timed level.'
                      : hasReading
                        ? 'Muscle Age compares how you moved today with typical readings for your age group.'
                        : 'Make sure your whole body stays in frame and try again. We never guess a number.'}
                </p>
                <span className="ayu-band">
                  <i style={{ background: result || practice ? '#3FE3C2' : bc }} />
                  {result ? result.band : practice ? practice.band : bn}
                </span>

                {!result && !practice && (
                  <div className="ayu-kpis">
                    <div className="ayu-kpi">
                      <b>{hasReading ? score : '—'}</b>
                      <em>{param} score / 100</em>
                    </div>
                    <div className="ayu-kpi">
                      <b>{age ?? '—'}</b>
                      <em>Your age</em>
                    </div>
                    <div className={`ayu-kpi${gap != null && gap > 0 ? ' up' : gap != null && gap < 0 ? ' down' : ''}`}>
                      <b>{gap == null ? '—' : gap === 0 ? '0' : `${Math.abs(gap)}`}</b>
                      <em>
                        {gap == null ? 'Gap' : gap > 0 ? 'Years younger' : gap < 0 ? 'Years to reclaim' : 'Right at your age'}
                      </em>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 2 · what was actually measured */}
          <section className="ayu-panel ayu-rise" style={{ ['--i' as string]: '2' }}>
            <div className="ayu-panel-h">
              <h2>
                <span className="ayu-panel-ic"><BarChart3 size={17} /></span>
                What we measured
              </h2>
            </div>
            {rows.length > 0 || hasReading ? (
              <div className="ayu-meas">
                {rows.map((r) => (
                  <div className="ayu-meas-r" key={r.label}>
                    <span className="ayu-meas-v">{r.value}</span>
                    <span className="ayu-meas-k">{r.label}</span>
                  </div>
                ))}
                {hasReading ? (
                  <div className="ayu-meas-r">
                    <span className="ayu-meas-v" style={{ color: c }}>{score}</span>
                    <span className="ayu-meas-k">{param} score</span>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="ayu-body-off">Nothing was measured this time.</p>
            )}
          </section>

          {/* 4 · where it landed */}
          <section className="ayu-panel ayu-rise" style={{ ['--i' as string]: '3' }}>
            <div className="ayu-panel-h">
              <h2>
                <span className="ayu-panel-ic"><PersonStanding size={17} /></span>
                Where it landed
              </h2>
              <span className="ayu-panel-tag">{entry.ht.length} of 10 regions</span>
            </div>
            <BodyMap
              lit={entry.ht}
              colour={c}
              values={hasReading ? values : undefined}
              note={
                entry.responseOnly
                  ? 'This reading colours no body region. Reflex measures how fast you answer, not how strong a muscle is.'
                  : undefined
              }
            />
          </section>

          {/* 3 · sides, and 5 · what this reads */}
          <section className="ayu-panel ayu-rise" style={{ ['--i' as string]: '4' }}>
            <div style={{ display: 'grid', gap: 22 }}>
              {practice ? null : (
                <div className="ayu-note">
                  <span className="ayu-note-i"><ScanLine size={18} /></span>
                  <div>
                    <b>{entry.sidesNote ? 'Left and right' : 'One combined reading'}</b>
                    <p>
                      {entry.sidesNote ??
                        'This activity does not separate sides. To see left against right, try one that does.'}
                    </p>
                  </div>
                </div>
              )}
              {entry.reads ? (
                <div className="ayu-note">
                  <span className="ayu-note-i"><Info size={18} /></span>
                  <div>
                    <b>What this reads</b>
                    <p>{entry.reads}</p>
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {/* 6 · continuity — a practice level adds nothing to the line */}
          {practice || result ? null : (
            <section className="ayu-panel ayu-rise" style={{ ['--i' as string]: '5' }}>
              <div className="ayu-panel-h">
                <h2>
                  <span className="ayu-panel-ic"><LineChart size={17} /></span>
                  Your progress
                </h2>
                <span className="ayu-panel-tag">{hasReading ? '1 reading' : 'No readings yet'}</span>
              </div>
              <p className="ayu-lead" style={{ fontWeight: 300 }}>
                {hasReading ? (
                  <>
                    This is your <b style={{ fontWeight: 600 }}>first reading</b> here. One reading is a number; the
                    second turns it into a direction, and the direction is the whole point.
                  </>
                ) : (
                  <>Your line starts with your first valid reading.</>
                )}
              </p>
              <div className="ayu-trend-dots">
                {[0, 1, 2, 3].map((i) => (
                  <i key={i} style={i === 0 && hasReading ? { background: 'var(--ayu-grad)' } : undefined} />
                ))}
              </div>
              <span className="ayu-trend-cap">Retest in 7 days to start the line</span>
            </section>
          )}

          {/* one direction of six */}
          <section className={`ayu-panel ayu-rise${practice || result ? '' : ' ayu-span2'}`} style={{ ['--i' as string]: '6' }}>
            <div className="ayu-panel-h">
              <h2>
                <span className="ayu-panel-ic"><Compass size={17} /></span>
                One direction of {directions.length === 7 ? 'seven' : 'six'}
              </h2>
            </div>
            <div className="ayu-dirs">
              {directions.map((p) => {
                const on = p === param;
                const col = areaColour(p);
                const showNum = on && hasReading && !ROADMAP.has(p) && !result && !practice;
                return (
                  <div key={p} className={`ayu-dir${on ? ' on' : ''}`} style={on ? { borderColor: `${col}55` } : undefined}>
                    <span className="ayu-dir-n">
                      <i style={{ background: on ? col : '#C9D5E6' }} />
                      {p}
                    </span>
                    {showNum ? (
                      <>
                        <div className="ayu-dir-v" style={{ color: col }}>{score}</div>
                        <div className="ayu-track">
                          <i style={{ width: `${score}%`, background: col }} />
                        </div>
                      </>
                    ) : (
                      <div className="ayu-dir-v quiet">
                        {ROADMAP.has(p) ? 'Coming soon' : on ? 'Read today' : 'Not read yet'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="ayu-body-off" style={{ marginTop: 14, fontSize: 13.5 }}>
              Isotropy ranks you on your <b>weakest</b> direction, not your best. One strong reading does not tell you
              where you stand, only where you are not the problem.
            </p>
          </section>

          {/* 7 · what now */}
          <section className="ayu-panel ayu-span2 ayu-rise" style={{ ['--i' as string]: '7' }}>
            <div className="ayu-panel-h">
              <h2>
                <span className="ayu-panel-ic"><Sparkles size={17} /></span>
                Do this next
              </h2>
            </div>
            <button type="button" className="ayu-act" onClick={onRetake}>
              <span className="ayu-act-i"><RotateCcw size={18} /></span>
              {practice ? (
                <span>
                  <b>{practice.again?.title ?? 'Walk it again'}</b>
                  <span>{practice.again?.line ?? 'Practise as often as you like. The next level times the same walk.'}</span>
                </span>
              ) : (
                <span>
                  <b>Retest in 7 days</b>
                  <span>One reading is a number. Two is a direction, and the direction is the point.</span>
                </span>
              )}
            </button>
            {others.length > 0 && <ActivityRail configs={others} />}
          </section>
        </div>

        <p className="ayu-fine">
          {practice
            ? 'Practice: recorded, not scored. A wellness reading, not a diagnosis.'
            : result
              ? `${param} is coming soon: your result is recorded and shown in plain units, with no ${param.toLowerCase()} score yet. A wellness reading, not a diagnosis.`
              : 'Age-normalised against your cohort. A wellness reading, not a diagnosis.'}
        </p>
        <div className="ayu-disclaimer" role="note" aria-label="Health disclaimer">
          <ShieldCheck size={16} />
          <span>
            This is an assessment of movement performance for general wellness awareness only. It is not a medical
            diagnosis, and it is not a replacement for professional medical advice. Consult a healthcare professional
            before starting a new exercise programme, or if you have any concerns about your results.
          </span>
        </div>
      </div>

      <div className="ayu-cta-bar">
        <div className="ayu-rwrap ayu-cta-in">
          <button type="button" className="ayu-btn ayu-btn-ghost" onClick={onRetake}>
            <RotateCcw size={16} /> Try again
          </button>
          <button type="button" className="ayu-btn ayu-btn-grad" onClick={next ? onNext : onHome}>
            {next ? `Next: ${next.name}` : 'All activities'} <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
