'use client';

/**
 * The Ayu report kit for the older per-game reports (Fish Tap, Snake
 * Strike, Wave Sweep, High Kick, the stances…). Each of those reports keeps
 * its own scoring and its own words; this file only gives them one look,
 * the same as the home page and the levelled reports:
 *
 *   ClassicReport   the page: top bar, cover, sections, note, sticky buttons
 *   AgeHero         the dark hero: age dial, the line under it, three figures
 *   CoachNote       the recommendation, right under the hero
 *   Panels / Panel  the two-column sections
 *   Tiles           big figures with a label (and an optional line under)
 *   Ledger          label → value rows
 *   Callout         a tinted note (good / warn / bad / info / gold)
 *   ScoreBreakdown  "How your score was calculated", folded away
 *   Meter           a thin filled bar
 *
 * Nothing here computes a score: every number arrives as a prop.
 */

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight, Calculator, ChevronDown, Compass, Lightbulb, RotateCcw, Sparkles, type LucideIcon,
} from 'lucide-react';

import { areaColour } from '@/components/ayu/brand';
import { ActivityRail, ScoreDial } from '@/components/ayu/report-parts';
import { CountUp, HeroBackdrop, ReportCover, ReportDisclaimer, ReportTopBar } from '@/components/ayu/report-frame';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { activityParam } from '@/config/isotropy/five-activities';

// ── tones ────────────────────────────────────────────────────────────────────

export type Tone = 'good' | 'bad' | 'warn' | 'info' | 'teal' | 'gold' | 'ink' | 'mute' | 'violet';

/** Colours that read on white. */
export const TONE: Readonly<Record<Tone, string>> = Object.freeze({
  good: '#0E9F7E',
  bad: '#E2553A',
  warn: '#D98A00',
  info: '#1E78E4',
  teal: '#0FA3B1',
  gold: '#C98A00',
  ink: '#0E1B3D',
  mute: '#8795AE',
  violet: '#7B5CF0',
});

const toneColour = (t?: Tone | string): string => (t ? (TONE as Record<string, string>)[t] ?? t : TONE.ink);

/** How far the measured age sits from the real one: younger is good. */
export function ageTone(diff: number, near = 5, far = 15): Tone {
  if (diff <= 0) return 'good';
  if (diff <= near) return 'teal';
  if (diff <= far) return 'warn';
  return 'bad';
}

/** A percentage on the usual four bands. */
export function pctTone(pct: number): Tone {
  if (pct >= 76) return 'good';
  if (pct >= 51) return 'info';
  if (pct >= 26) return 'warn';
  return 'bad';
}

// ── page ────────────────────────────────────────────────────────────────────

export interface ClassicReportProps {
  /** The registry id, for the title, area, picture and "keep moving" rail. */
  gameId: string;
  /** The old eyebrow, e.g. "Pearl Spot Hunt · Level 3 · The Sangam Rush". */
  kicker?: string;
  /** Extra bits for the line under the title, e.g. "45 s active". */
  meta?: (string | null | undefined | false)[];
  /** Score 0–100 for the little ring on the cover. */
  score?: number | null;
  /** The game's own safety note. */
  disclaimer: React.ReactNode;
  onPlayAgain: () => void;
  children: React.ReactNode;
}

export function ClassicReport({
  gameId,
  kicker,
  meta,
  score = null,
  disclaimer,
  onPlayAgain,
  children,
}: ClassicReportProps): React.ReactElement {
  const config = getGameConfig(gameId) ?? null;
  const area = config ? activityParam(config) ?? null : null;
  const title = config?.name ?? kicker ?? 'Your results';
  // The old eyebrow repeats the title and ends in an internal code ("NN6");
  // keep only what it adds, usually the world's name.
  const titleBits = new Set(title.split(' · ').map((b) => b.trim().toLowerCase()));
  const extra = (kicker ?? '')
    .split(' · ')
    .map((b) => b.trim())
    .filter((b) => b && !titleBits.has(b.toLowerCase()) && !/^[A-Z]{1,4}\d{1,2}(-L\d+)?$/.test(b))
    .join(' · ');
  const metaBits = (meta ?? []).map((m) => (typeof m === 'string' && m ? m[0].toUpperCase() + m.slice(1) : m));
  const others = React.useMemo(() => {
    if (!config) return [];
    const base = (n: string) => n.replace(/\s*·\s*Level\s*\d+\s*$/i, '');
    const mine = base(config.name);
    const pool = VISIBLE_GAME_CONFIGS.filter((g) => g.id !== config.id && base(g.name) !== mine);
    const same = pool.filter((g) => activityParam(g) === area);
    const rest = pool.filter((g) => activityParam(g) !== area);
    return [...same, ...rest].slice(0, 10);
  }, [config, area]);

  return (
    <div className="ayu ayu-report">
      <div className="ayu-aura" aria-hidden="true">
        <span className="a1" />
        <span className="a2" />
      </div>
      <div className="ayu-rwrap">
        <ReportTopBar onRetake={onPlayAgain} retakeLabel="Play again" />
        <ReportCover
          config={config}
          area={area}
          title={title}
          kicker={extra || null}
          meta={metaBits}
          score={score}
        />
        <div className="ayu-cstack">{children}</div>

        {others.length > 0 && (
          <section className="ayu-panel ayu-rise" style={{ ['--i' as string]: '9', marginTop: 20 }}>
            <div className="ayu-panel-h">
              <h2>
                <span className="ayu-panel-ic"><Compass size={17} /></span>
                Keep moving
              </h2>
              <span className="ayu-panel-tag">{area ? `More ${area.toLowerCase()} first` : 'More activities'}</span>
            </div>
            <button type="button" className="ayu-act" onClick={onPlayAgain}>
              <span className="ayu-act-i"><RotateCcw size={18} /></span>
              <span>
                <b>Retest in 7 days</b>
                <span>One reading is a number. Two is a direction, and the direction is the point.</span>
              </span>
            </button>
            <ActivityRail configs={others} />
          </section>
        )}

        <p className="ayu-fine">A wellness reading, not a diagnosis.</p>
        <ReportDisclaimer>{disclaimer}</ReportDisclaimer>
      </div>

      <div className="ayu-cta-bar">
        <div className="ayu-rwrap ayu-cta-in">
          <button type="button" className="ayu-btn ayu-btn-ghost" onClick={onPlayAgain}>
            <RotateCcw size={16} /> Play again
          </button>
          <Link href="/?view=browse" className="ayu-btn ayu-btn-grad">
            All activities <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </div>
  );
}

// ── hero ────────────────────────────────────────────────────────────────────

export interface AgeHeroProps {
  /** e.g. "Reflex Age", "Mobility Age". */
  label: string;
  age: number;
  userAge: number;
  /** 0–100; fills the dial. */
  score: number;
  /** The label under the score figure, e.g. "Display score". */
  scoreLabel?: string;
  /** The game's own reading of the age gap. */
  interpretation: React.ReactNode;
}

export function AgeHero({ label, age, userAge, score, scoreLabel = 'Overall score', interpretation }: AgeHeroProps): React.ReactElement {
  const gap = Math.round(userAge) - Math.round(age);
  const shown = Math.max(0, Math.min(100, Math.round(score)));
  const band = gap > 0 ? `${gap} ${gap === 1 ? 'year' : 'years'} younger than your age` : gap < 0 ? `${-gap} ${gap === -1 ? 'year' : 'years'} above your age` : 'Right at your age';
  return (
    <section className="ayu-panel ayu-hero-card ayu-rise" style={{ ['--i' as string]: '1' }}>
      <HeroBackdrop />
      <div className="ayu-hero-grid">
        <ScoreDial score={shown} label={`${label} ${age}`}>
          <span className="ayu-dial-k">{label}</span>
          <span className="ayu-dial-v">
            <CountUp value={Math.round(age)} />
          </span>
          <span className="ayu-dial-u">years</span>
        </ScoreDial>
        <div className="ayu-hero-txt">
          <span className="ayu-dial-k">Your result today</span>
          <h2 style={{ marginTop: 8 }}>
            Your {label.toLowerCase()} is <b>{Math.round(age)}</b>. You are {Math.round(userAge)}.
          </h2>
          <p>{interpretation}</p>
          <span className="ayu-band">
            <i style={{ background: gap > 0 ? '#3FE3C2' : gap < 0 ? '#FFC978' : '#7CC8FF' }} />
            {band}
          </span>
          <div className="ayu-kpis">
            <div className="ayu-kpi">
              <b>
                <CountUp value={shown} />
              </b>
              <em>{scoreLabel} / 100</em>
            </div>
            <div className="ayu-kpi">
              <b>{Math.round(userAge)}</b>
              <em>Your age</em>
            </div>
            <div className={`ayu-kpi${gap > 0 ? ' up' : gap < 0 ? ' down' : ''}`}>
              <b>{Math.abs(gap)}</b>
              <em>{gap > 0 ? 'Years younger' : gap < 0 ? 'Years to reclaim' : 'Right at your age'}</em>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The recommendation, given pride of place under the hero. */
export function CoachNote({ title, tone = 'info', children }: { title: React.ReactNode; tone?: Tone; children: React.ReactNode }): React.ReactElement {
  const c = toneColour(tone);
  return (
    <section className="ayu-coach ayu-rise" style={{ ['--i' as string]: '2', ['--tone' as string]: c }}>
      <span className="ayu-coach-i">
        <Lightbulb size={20} />
      </span>
      <div>
        <span className="ayu-coach-k">Coach&apos;s note</span>
        <b style={{ color: c }}>{title}</b>
        <p>{children}</p>
      </div>
    </section>
  );
}

// ── sections ────────────────────────────────────────────────────────────────

/**
 * Two columns on a wide screen. A half-width panel that would sit alone on
 * its row (next to a wide one, or last) takes the whole row instead, so the
 * grid never shows a hole.
 */
export function Panels({ children }: { children: React.ReactNode }): React.ReactElement {
  const items = React.Children.toArray(children).filter(React.isValidElement) as React.ReactElement<{ wide?: boolean }>[];
  const out: React.ReactElement[] = [];
  for (let k = 0; k < items.length; k++) {
    const el = items[k];
    if (el.props.wide) {
      out.push(el);
      continue;
    }
    const next = items[k + 1];
    if (next && !next.props.wide) {
      out.push(el, next);
      k++;
    } else {
      out.push(React.cloneElement(el, { wide: true }));
    }
  }
  return <div className="ayu-cgrid">{out}</div>;
}

export function Panel({
  icon: Icon = Sparkles,
  title,
  tag,
  wide = false,
  i = 3,
  children,
}: {
  icon?: LucideIcon;
  title: React.ReactNode;
  tag?: React.ReactNode;
  wide?: boolean;
  i?: number;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section className={`ayu-panel ayu-rise${wide ? ' ayu-span2' : ''}`} style={{ ['--i' as string]: String(i) }}>
      <div className="ayu-panel-h">
        <h2>
          <span className="ayu-panel-ic">
            <Icon size={17} />
          </span>
          {title}
        </h2>
        {tag != null && <span className="ayu-panel-tag">{tag}</span>}
      </div>
      <div className="ayu-panel-b">{children}</div>
    </section>
  );
}

export interface TileItem {
  label: React.ReactNode;
  value: React.ReactNode;
  tone?: Tone | string;
  /** Small lines under the label. */
  sub?: React.ReactNode;
  /** Fills a thin bar under the figure (0–100). */
  meter?: number;
}

export function Tiles({ items, min = 128 }: { items: TileItem[]; min?: number }): React.ReactElement {
  return (
    <div className="ayu-tiles" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, calc(50% - 5px)), 1fr))` }}>
      {items.map((t, k) => {
        const c = toneColour(t.tone);
        return (
          <div className="ayu-tile" key={k} style={{ ['--tone' as string]: c }}>
            <span className="ayu-tile-v" style={{ color: c }}>
              {t.value}
            </span>
            <span className="ayu-tile-k">{t.label}</span>
            {t.meter != null && <Meter value={t.meter} tone={t.tone} />}
            {t.sub != null && <span className="ayu-tile-s">{t.sub}</span>}
          </div>
        );
      })}
    </div>
  );
}

export interface LedgerRow {
  label: React.ReactNode;
  value: React.ReactNode;
  tone?: Tone | string;
  /** Draws the row a touch stronger (a total). */
  strong?: boolean;
}

export function Ledger({ rows }: { rows: LedgerRow[] }): React.ReactElement {
  return (
    <dl className="ayu-ledger">
      {rows.map((r, k) => (
        <div key={k} className={r.strong ? 'strong' : undefined}>
          <dt>{r.label}</dt>
          <dd style={r.tone ? { color: toneColour(r.tone) } : undefined}>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Callout({ tone = 'info', title, children }: { tone?: Tone; title?: React.ReactNode; children?: React.ReactNode }): React.ReactElement {
  const c = toneColour(tone);
  return (
    <div className="ayu-callout" style={{ ['--tone' as string]: c }}>
      <i />
      <p>
        {title != null && <b>{title} </b>}
        {children}
      </p>
    </div>
  );
}

export function Meter({ value, tone }: { value: number; tone?: Tone | string }): React.ReactElement {
  const c = toneColour(tone ?? 'info');
  const w = Math.max(0, Math.min(100, value));
  return (
    <span className="ayu-track ayu-meter">
      <i style={{ width: `${w}%`, background: `linear-gradient(90deg, ${c}88, ${c})` }} />
    </span>
  );
}

/** The scoring pipeline, folded away under one line. */
export function ScoreBreakdown({ rows, note }: { rows: LedgerRow[]; note?: React.ReactNode }): React.ReactElement {
  return (
    <details className="ayu-panel ayu-span2 ayu-fold ayu-rise" style={{ ['--i' as string]: '8' }}>
      <summary>
        <span className="ayu-panel-ic">
          <Calculator size={17} />
        </span>
        <span className="ayu-fold-t">
          <b>How your score was calculated</b>
          <em>Every step from what you did to the age above</em>
        </span>
        <ChevronDown size={18} className="ayu-fold-c" />
      </summary>
      <div className="ayu-fold-b">
        <Ledger rows={rows} />
        {note != null && <p className="ayu-body-off" style={{ marginTop: 12 }}>{note}</p>}
      </div>
    </details>
  );
}

/** For a section whose colour follows the activity's area. */
export function useAreaColour(gameId: string): string {
  const config = getGameConfig(gameId);
  return areaColour((config && activityParam(config)) ?? 'Balance');
}
