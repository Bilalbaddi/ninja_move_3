'use client';

/**
 * AyuHomeScreen — the home page, as two screens that each fit the window:
 *
 *  1. Landing: the pitch, a rotating showcase of the programmes and the three
 *     steps. One button ("Explore activities") moves on to the catalogue.
 *  2. Catalogue: search on top, filter tabs, and the activities laid out a
 *     page at a time. "Next page" / "Previous" (or the arrow keys, or a swipe)
 *     move between pages; nothing scrolls.
 *
 * The screen, filter, search and page live in the URL (`?view=browse&filter=
 * Balance&q=kathak&page=2`), so the back button and coming back from a game
 * land where the user left. Every registered game is reachable; levels of one
 * game share a card and each level has its own button.
 */

import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity, ArrowLeft, ArrowRight, Camera, Clock, FileBarChart2, Footprints, HeartPulse, Layers, Move, Play,
  ScanLine, Search, ShieldCheck, Sparkles, Waves, X, Zap, Dumbbell,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { AyuLockup, AyuMark, AyuWaves, areaColour, ayuSecsRange } from '@/components/ayu/brand';
import {
  AYU_AREAS, DEFAULT_AYU_STATE, ayuStateFrom, type AyuArea, type AyuCollection, type AyuFilter, type AyuHomeModel,
  type AyuHomeState,
} from '@/lib/ayu/home-types';

function urlFor(s: AyuHomeState): string {
  if (s.view === 'home') return '/';
  const p = new URLSearchParams({ view: 'browse' });
  if (s.filter !== 'all') p.set('filter', s.filter);
  if (s.q.trim()) p.set('q', s.q.trim());
  if (s.page > 0) p.set('page', String(s.page + 1));
  return `/?${p.toString()}`;
}

// ── shared bits ──────────────────────────────────────────────────────────

const AREA_ICON: Readonly<Record<string, LucideIcon>> = {
  Balance: Waves,
  Mobility: Footprints,
  Reflex: Zap,
  Flexibility: Move,
  Strength: Dumbbell,
  Endurance: HeartPulse,
};

const AREA_BLURB: Readonly<Record<AyuArea, string>> = {
  Balance: 'Stability on one and two feet',
  Mobility: 'How freely your joints move',
  Reflex: 'How fast you react',
  Flexibility: 'Range at hips, spine and shoulders',
  Strength: 'Repetitions under load',
  Endurance: 'How long you keep going',
};

/** The picture at the top of a card, or a drawn tile in the area colour. */
function CardArt({ c, eager = false, sizes }: { c: AyuCollection; eager?: boolean; sizes: string }): React.ReactElement {
  const col = areaColour(c.area);
  if (c.image) {
    return (
      <Image
        className={`ayu-art-img${c.tightCrop ? ' tight' : ''}`}
        src={c.image}
        alt=""
        fill
        sizes={sizes}
        quality={72}
        priority={eager}
      />
    );
  }
  const Icon = AREA_ICON[c.area] ?? Activity;
  return (
    <span
      className="ayu-art-drawn"
      style={{ background: `radial-gradient(90% 80% at 50% 45%, ${col}2e, transparent 70%), linear-gradient(160deg, #F3F8FE, ${col}24)` }}
    >
      <span className="ayu-art-ring" style={{ borderColor: `${col}40` }} />
      <span className="ayu-art-ring r2" style={{ borderColor: `${col}26` }} />
      <span className="ayu-art-ring r3" style={{ borderColor: `${col}18` }} />
      <span className="ayu-art-icon" style={{ color: col, boxShadow: `0 18px 40px -14px ${col}99` }}>
        <Icon size={34} strokeWidth={1.8} />
      </span>
    </span>
  );
}

function AreaBadge({ area }: { area: string }): React.ReactElement {
  const col = areaColour(area);
  return (
    <span className="ayu-badge" style={{ color: col, borderColor: `${col}33` }}>
      <i style={{ background: col }} />
      {area}
    </span>
  );
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

// ── landing ──────────────────────────────────────────────────────────────

const STEPS = [
  { icon: Camera, t: 'Set up your camera', p: 'Step back until your whole body is in frame.' },
  { icon: Activity, t: 'Move with guidance', p: 'Pose tracking reads every rep, hold and reach.' },
  { icon: FileBarChart2, t: 'Read your report', p: 'Your score, what it means, and one next step.' },
] as const;

/** The rotating stack of programme cards on the right of the landing screen. */
function Showcase({ items }: { items: AyuCollection[] }): React.ReactElement | null {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = items.length;

  useEffect(() => {
    if (n < 2 || paused || prefersReducedMotion()) return undefined;
    const t = window.setInterval(() => setAt((i) => (i + 1) % n), 4800);
    return () => window.clearInterval(t);
  }, [n, paused]);

  if (n === 0) return null;
  const cur = items[at];
  const left = items[(at + 1) % n];
  const right = items[(at + 2) % n];
  const first = cur.levels[0];

  return (
    <div
      className="ayu-show"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="ayu-show-glow" aria-hidden="true" />

      {n > 2 && (
        <span key={`l-${left.key}`} className="ayu-show-card ayu-show-back l" aria-hidden="true">
          <CardArt c={left} sizes="320px" />
        </span>
      )}
      {n > 1 && (
        <span key={`r-${right.key}`} className="ayu-show-card ayu-show-back r" aria-hidden="true">
          <CardArt c={right} sizes="320px" />
        </span>
      )}

      <div className="ayu-show-card ayu-show-main">
        {items.map((c, i) => (
          <span key={c.key} className={`ayu-show-slide${i === at ? ' on' : ''}`} aria-hidden={i !== at}>
            <CardArt c={c} eager={i === 0} sizes="(min-width: 1000px) 440px, 80vw" />
          </span>
        ))}
        <span className="ayu-show-shade" aria-hidden="true" />
        <span className="ayu-show-scan" aria-hidden="true" />
        <span className="ayu-show-corners" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="ayu-show-live">
          <i /> Live pose tracking
        </span>
        <div className="ayu-show-info" key={cur.key}>
          <AreaBadge area={cur.area} />
          <h3>{cur.name}</h3>
          <p>
            <Layers size={13} /> {cur.levels.length > 1 ? `${cur.levels.length} levels` : 'Single session'}
            <span>·</span>
            <Clock size={13} /> {ayuSecsRange(cur.minSecs, cur.maxSecs)}
          </p>
          <Link href={first.href} className="ayu-show-play" aria-label={`Start ${cur.name}`}>
            <Play size={18} fill="currentColor" />
          </Link>
        </div>
      </div>

      <div className="ayu-float ayu-float-a">
        <span className="ayu-float-i">
          <ScanLine size={16} />
        </span>
        <span>
          <b>33 body points</b>
          <em>tracked every frame</em>
        </span>
      </div>
      <div className="ayu-float ayu-float-b">
        <svg className="ayu-ring" viewBox="0 0 44 44" aria-hidden="true">
          <defs>
            <linearGradient id="ayu-ring-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#17C9A6" />
              <stop offset="1" stopColor="#1F6FE2" />
            </linearGradient>
          </defs>
          <circle cx="22" cy="22" r="18" fill="none" stroke="#E6EEF8" strokeWidth="4" />
          <circle
            cx="22"
            cy="22"
            r="18"
            fill="none"
            stroke="url(#ayu-ring-g)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${0.82 * 113.1} 113.1`}
            transform="rotate(-90 22 22)"
          />
          <text x="22" y="26.5" textAnchor="middle">82</text>
        </svg>
        <span>
          <b>Report in seconds</b>
          <em>sample balance score</em>
        </span>
      </div>
      <div className="ayu-float ayu-float-c">
        <Camera size={15} /> Camera only · no wearables
      </div>

      {n > 1 && (
        <div className="ayu-show-dots" role="group" aria-label="Showcased programmes">
          {items.map((c, i) => (
            <button
              key={c.key}
              type="button"
              className={i === at ? 'on' : ''}
              aria-label={`Show ${c.name}`}
              aria-pressed={i === at}
              onClick={() => setAt(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Landing({
  model,
  onBrowse,
}: {
  model: AyuHomeModel;
  onBrowse: (filter: AyuFilter) => void;
}): React.ReactElement {
  const { featured, library, activityCount, areaCounts } = model;
  const areas = AYU_AREAS.filter((a) => areaCounts[a] > 0);
  const showcase = useMemo(() => {
    const withArt = featured.filter((c) => c.image);
    return (withArt.length >= 3 ? withArt : library.filter((c) => c.image)).slice(0, 8);
  }, [featured, library]);

  return (
    <div className="ayu-screen ayu-land" key="home">
      <header className="ayu-nav">
        <div className="ayu-wrap ayu-nav-in">
          <Link href="/" aria-label="Ayu Plus home">
            <AyuLockup />
          </Link>
          <nav className="ayu-nav-links" aria-label="Sections">
            <button type="button" onClick={() => onBrowse('all')}>
              Activities
            </button>
            <button type="button" onClick={() => onBrowse('programmes')}>
              Programmes
            </button>
            <a href="#how">How it works</a>
          </nav>
          <button type="button" className="ayu-btn ayu-btn-grad ayu-btn-sm" onClick={() => onBrowse('all')}>
            Start an assessment
          </button>
        </div>
      </header>

      <main className="ayu-wrap ayu-land-main">
        <div className="ayu-land-grid">
          <div className="ayu-land-copy">
            <span className="ayu-eyebrow-chip ayu-fade" style={{ ['--d' as string]: '0ms' }}>
              <Sparkles size={14} /> Camera-based movement assessment
            </span>
            <h1 className="ayu-land-h ayu-fade" style={{ ['--d' as string]: '80ms' }}>
              Know how your body <span className="ayu-grad-text">truly moves</span>
            </h1>
            <p className="ayu-land-p ayu-fade" style={{ ['--d' as string]: '160ms' }}>
              {activityCount} guided activities across balance, mobility, reflex, flexibility and strength. Measured
              with just your camera, scored in seconds, explained in plain language.
            </p>
            <div className="ayu-land-cta ayu-fade" style={{ ['--d' as string]: '240ms' }}>
              <button type="button" className="ayu-btn ayu-btn-grad ayu-btn-lg" onClick={() => onBrowse('all')}>
                Explore activities
                <span className="ayu-btn-arrow">
                  <ArrowRight size={18} />
                </span>
              </button>
              <button type="button" className="ayu-btn ayu-btn-ghost ayu-btn-lg" onClick={() => onBrowse('programmes')}>
                <Layers size={17} /> <span className="ayu-only-wide">Levelled programmes</span>
                <span className="ayu-only-narrow">Programmes</span>
              </button>
            </div>
            <dl className="ayu-land-stats ayu-fade" style={{ ['--d' as string]: '320ms' }}>
              <div>
                <dt>{activityCount}</dt>
                <dd>Guided activities</dd>
              </div>
              <div>
                <dt>{featured.length}</dt>
                <dd>Levelled programmes</dd>
              </div>
              <div>
                <dt>{areas.length}</dt>
                <dd>Movement areas</dd>
              </div>
              <div>
                <dt>0</dt>
                <dd>Wearables needed</dd>
              </div>
            </dl>
          </div>

          <div className="ayu-land-visual ayu-fade" style={{ ['--d' as string]: '200ms' }}>
            <Showcase items={showcase} />
          </div>
        </div>

        <ol id="how" className="ayu-land-steps ayu-fade" style={{ ['--d' as string]: '420ms' }} aria-label="How it works">
          {STEPS.map((s, i) => (
            <li key={s.t}>
              <span className="ayu-land-step-i">
                <s.icon size={19} />
              </span>
              <span>
                <b>
                  <em>0{i + 1}</em> {s.t}
                </b>
                <small>{s.p}</small>
              </span>
            </li>
          ))}
        </ol>
      </main>
      <AyuWaves className="ayu-land-waves" />
    </div>
  );
}

// ── catalogue ────────────────────────────────────────────────────────────

function BrowseCard({ c, i, eager }: { c: AyuCollection; i: number; eager: boolean }): React.ReactElement {
  const first = c.levels[0];
  const multi = c.levels.length > 1;
  return (
    <article className="ayu-card ayu-rise" style={{ ['--i' as string]: String(i) }}>
      <Link href={first.href} className="ayu-card-art" aria-label={`Start ${c.name}`}>
        <CardArt c={c} eager={eager} sizes="(min-width: 1400px) 320px, (min-width: 900px) 25vw, 50vw" />
        <span className="ayu-card-shade" />
        <span className="ayu-card-badge">
          <AreaBadge area={c.area} />
          {multi && (
            <span className="ayu-chip-glass">
              <Layers size={11} /> {c.levels.length} levels
            </span>
          )}
        </span>
        <span className="ayu-card-play">
          <Play size={14} fill="currentColor" />
        </span>
      </Link>
      <div className="ayu-card-body">
        <Link href={first.href} className="ayu-card-name">
          {c.name}
        </Link>
        <p className="ayu-card-blurb">{c.blurb}</p>
        <div className="ayu-card-foot">
          <span className="ayu-meta">
            <Clock size={13} /> {ayuSecsRange(c.minSecs, c.maxSecs)}
          </span>
          {multi ? (
            <span className="ayu-pills">
              {c.levels.map((l, n) => (
                <Link
                  key={l.id}
                  href={l.href}
                  className="ayu-pill-lv"
                  title={l.levelName ? `${l.label} — ${l.levelName}` : l.label}
                >
                  L{n + 1}
                </Link>
              ))}
            </span>
          ) : (
            <Link href={first.href} className="ayu-start">
              Start <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

interface Fit {
  cols: number;
  rows: number;
}

/** How many cards fit the stage without scrolling. */
function useGridFit(active: boolean): [React.RefObject<HTMLDivElement>, Fit] {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit>({ cols: 4, rows: 2 });
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return undefined;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      const small = width < 640;
      const gap = small ? 12 : 20;
      const minW = small ? 150 : 250;
      const minH = small ? 228 : 290;
      const cols = Math.max(1, Math.min(5, Math.floor((width + gap) / (minW + gap))));
      const rows = Math.max(1, Math.min(3, Math.floor((height + gap) / (minH + gap))));
      setFit((f) => (f.cols === cols && f.rows === rows ? f : { cols, rows }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [active]);
  return [ref, fit];
}

function Catalogue({
  model,
  state,
  set,
  onHome,
}: {
  model: AyuHomeModel;
  state: AyuHomeState;
  set: (patch: Partial<AyuHomeState>) => void;
  onHome: () => void;
}): React.ReactElement {
  const { featured, library, areaCounts } = model;
  const { filter, q, page } = state;
  const deferred = useDeferredValue(q);
  const [stageRef, fit] = useGridFit(true);
  const [dir, setDir] = useState<'next' | 'prev'>('next');
  const searchRef = useRef<HTMLInputElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  /** Programmes first, then everything else in registry order. */
  const ordered = useMemo(() => [...featured, ...library.filter((c) => !featured.includes(c))], [featured, library]);
  const areas = AYU_AREAS.filter((a) => areaCounts[a] > 0);

  const shown = useMemo(() => {
    const words = deferred.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const pool = filter === 'programmes' ? featured : filter === 'all' ? ordered : ordered.filter((c) => c.area === filter);
    return pool.filter((c) => words.every((w) => c.search.includes(w)));
  }, [ordered, featured, filter, deferred]);

  const perPage = fit.cols * fit.rows;
  const pageCount = Math.max(1, Math.ceil(shown.length / perPage));
  const cur = Math.min(page, pageCount - 1);
  const items = shown.slice(cur * perPage, cur * perPage + perPage);

  const go = useCallback(
    (to: number) => {
      const next = Math.max(0, Math.min(pageCount - 1, to));
      if (next === cur) return;
      setDir(next > cur ? 'next' : 'prev');
      set({ page: next });
    },
    [cur, pageCount, set],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        go(cur + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        go(cur - 1);
      } else if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cur, go]);

  const tabs: { id: AyuFilter; label: string; count: number; colour?: string; title?: string }[] = [
    { id: 'all', label: 'All', count: ordered.length },
    { id: 'programmes', label: 'Programmes', count: featured.length, title: 'Games with levels that build' },
    ...areas.map((a) => ({ id: a, label: a, count: areaCounts[a], colour: areaColour(a), title: AREA_BLURB[a] })),
  ];

  const from = shown.length === 0 ? 0 : cur * perPage + 1;
  const to = Math.min(shown.length, (cur + 1) * perPage);
  const manyPages = pageCount > 14;

  return (
    <div className="ayu-screen ayu-cat" key="browse">
      <header className="ayu-cat-head">
        <div className="ayu-wrap ayu-cat-top">
          <div className="ayu-cat-brand">
            <button type="button" className="ayu-icon-btn" onClick={onHome} aria-label="Back to home">
              <ArrowLeft size={18} />
            </button>
            <button type="button" className="ayu-cat-logo" onClick={onHome} aria-label="Ayu Plus home">
              <AyuLockup />
            </button>
          </div>

          <form
            className="ayu-cat-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              searchRef.current?.blur();
            }}
          >
            <Search size={19} />
            <input
              ref={searchRef}
              type="search"
              value={q}
              onChange={(e) => set({ q: e.target.value, page: 0 })}
              placeholder="Search activities — balance, Kathak, walk speed…"
              aria-label="Search activities"
            />
            {q ? (
              <button type="button" className="ayu-search-clear" onClick={() => set({ q: '', page: 0 })} aria-label="Clear search">
                <X size={15} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </form>

          <span className="ayu-cat-count">
            <b>{shown.length}</b> {shown.length === 1 ? 'activity world' : 'activity worlds'}
          </span>
        </div>

        <div className="ayu-wrap ayu-cat-bar">
          <div className="ayu-tabs" role="group" aria-label="Filter activities">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`ayu-tab${filter === t.id ? ' on' : ''}`}
                aria-pressed={filter === t.id}
                title={t.title}
                onClick={() => {
                  setDir('next');
                  set({ filter: t.id, page: 0 });
                }}
              >
                {t.id === 'programmes' ? <Layers size={13} /> : t.colour ? <i style={{ background: t.colour }} /> : null}
                {t.label} <em>{t.count}</em>
              </button>
            ))}
          </div>
        </div>
      </header>

      <main
        className="ayu-wrap ayu-cat-stage"
        onTouchStart={(e) => {
          const p = e.touches[0];
          touch.current = { x: p.clientX, y: p.clientY };
        }}
        onTouchEnd={(e) => {
          const s = touch.current;
          touch.current = null;
          if (!s) return;
          const p = e.changedTouches[0];
          const dx = p.clientX - s.x;
          const dy = p.clientY - s.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? cur + 1 : cur - 1);
        }}
      >
        <div className="ayu-cat-fit" ref={stageRef}>
          {shown.length > 0 ? (
            <div
              key={`${filter}|${deferred}|${cur}|${perPage}`}
              className={`ayu-cat-page from-${dir}`}
              style={{
                gridTemplateColumns: `repeat(${fit.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${fit.rows}, minmax(0, 1fr))`,
              }}
            >
              {items.map((c, i) => (
                <BrowseCard key={c.key} c={c} i={i} eager={cur === 0 && i < fit.cols} />
              ))}
            </div>
          ) : (
            <div className="ayu-empty">
              <AyuMark size={40} id="ayu-empty-mark" />
              <h3>No activities match “{q}”</h3>
              <p>Try another word, or clear the filters.</p>
              <button type="button" className="ayu-btn ayu-btn-ghost" onClick={() => set({ q: '', filter: 'all', page: 0 })}>
                Clear filters
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="ayu-wrap ayu-cat-pager">
        <button type="button" className="ayu-btn ayu-btn-ghost ayu-pager-prev" onClick={() => go(cur - 1)} disabled={cur === 0}>
          <ArrowLeft size={17} /> <span>Previous</span>
        </button>

        <div className="ayu-pager-mid">
          {!manyPages && pageCount > 1 && (
            <div className="ayu-pager-dots" role="group" aria-label="Pages">
              {Array.from({ length: pageCount }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className={i === cur ? 'on' : ''}
                  aria-label={`Page ${i + 1}`}
                  aria-current={i === cur ? 'page' : undefined}
                  onClick={() => go(i)}
                />
              ))}
            </div>
          )}
          <span className="ayu-pager-txt">
            Page <b>{cur + 1}</b> of {pageCount}
            {shown.length > 0 && (
              <em>
                {' '}
                · showing {from}–{to} of {shown.length}
              </em>
            )}
          </span>
        </div>

        <button
          type="button"
          className="ayu-btn ayu-btn-grad ayu-pager-next"
          onClick={() => go(cur + 1)}
          disabled={cur >= pageCount - 1}
        >
          <span>Next page</span>
          <span className="ayu-btn-arrow">
            <ArrowRight size={17} />
          </span>
        </button>
      </footer>

      <p className="ayu-wrap ayu-cat-fine">
        <ShieldCheck size={13} /> A movement-performance reading for general wellness. Not a medical diagnosis.
      </p>
    </div>
  );
}

// ── the page ─────────────────────────────────────────────────────────────

export interface AyuHomeScreenProps {
  model: AyuHomeModel;
  /** The state the URL asked for (read on the server, so there is no flash). */
  initial?: Partial<AyuHomeState>;
}

export default function AyuHomeScreen({ model, initial }: AyuHomeScreenProps): React.ReactElement {
  const [state, setState] = useState<AyuHomeState>({ ...DEFAULT_AYU_STATE, ...initial });

  // Keep the URL in step (replace), so a reload or coming back from a game
  // lands on the same screen, filter and page.
  useEffect(() => {
    const url = urlFor(state);
    if (url !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [state]);

  // Back / forward between the two screens.
  useEffect(() => {
    const onPop = () => {
      const p = new URLSearchParams(window.location.search);
      setState(ayuStateFrom((k) => p.get(k)));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const set = useCallback((patch: Partial<AyuHomeState>) => setState((s) => ({ ...s, ...patch })), []);

  const browse = useCallback((filter: AyuFilter) => {
    const next: AyuHomeState = { view: 'browse', filter, q: '', page: 0 };
    window.history.pushState(window.history.state, '', urlFor(next));
    setState(next);
    window.scrollTo({ top: 0 });
  }, []);

  const home = useCallback(() => {
    const next: AyuHomeState = { ...DEFAULT_AYU_STATE };
    window.history.pushState(window.history.state, '', urlFor(next));
    setState(next);
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <div className={`ayu ayu-app is-${state.view}`}>
      <div className="ayu-aura" aria-hidden="true">
        <span className="a1" />
        <span className="a2" />
        <span className="a3" />
      </div>
      {state.view === 'home' ? (
        <Landing model={model} onBrowse={browse} />
      ) : (
        <Catalogue model={model} state={state} set={set} onHome={home} />
      )}
    </div>
  );
}
