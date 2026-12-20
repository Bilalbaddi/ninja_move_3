'use client';

/**
 * The frame every report shares in the Ayu theme: the top bar, the cover
 * (title, area, date and a tilted picture of the activity, like the home
 * page's showcase), the hero card's backdrop, a count-up number, and the
 * closing note and sticky buttons. Used by the levelled report
 * (five-report), the world report (GameReportV6) and the older per-game
 * reports (classic-report).
 */

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, CheckCircle2, Clock, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';

import { AyuLockup, AyuMark, areaColour, ayuSecs } from '@/components/ayu/brand';
import { pictureFor } from '@/components/ayu/report-parts';
import type { GameConfig } from '@/config/games/types';

/** "20 Dec 2026", filled in after mount so server and client agree. */
export function useToday(): string {
  const [d, setD] = useState('');
  useEffect(() => {
    setD(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }));
  }, []);
  return d;
}

/** Counts up to `value` once, easing out; prints the final value straight away when motion is reduced. */
export function CountUp({ value, ms = 1400 }: { value: number; ms?: number }): React.ReactElement {
  const [n, setN] = useState(0);
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced || !Number.isFinite(value)) {
      setN(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setN(Math.round(value * e));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{n}</>;
}

/** Home · lockup · try again. */
export function ReportTopBar({
  onHome,
  homeHref = '/',
  homeLabel = 'Home',
  onRetake,
  retakeLabel = 'Try again',
}: {
  onHome?: () => void;
  homeHref?: string;
  homeLabel?: string;
  onRetake: () => void;
  retakeLabel?: string;
}): React.ReactElement {
  return (
    <div className="ayu-rbar" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      {onHome ? (
        <button type="button" className="ayu-pillbtn" onClick={onHome}>
          <ArrowLeft size={16} /> {homeLabel}
        </button>
      ) : (
        <Link href={homeHref} className="ayu-pillbtn">
          <ArrowLeft size={16} /> {homeLabel}
        </Link>
      )}
      <AyuLockup size="sm" />
      <button type="button" className="ayu-pillbtn" onClick={onRetake}>
        <RotateCcw size={15} /> {retakeLabel}
      </button>
    </div>
  );
}

/** "Stapu Champion · Level 1" → ["Stapu Champion", "Level 1"]. */
export function splitLevel(name: string): [string, string | null] {
  const m = name.match(/^(.*?)\s*·\s*(Level\s*\d+)\s*$/i);
  return m ? [m[1], m[2]] : [name, null];
}

/** The picture card on the right of the cover. */
function CoverArt({ config, colour, score }: { config: GameConfig | null; colour: string; score: number | null }) {
  const [src, setSrc] = useState<string | null>(() => (config ? pictureFor(config) : null));
  return (
    <div className="ayu-cover-art" aria-hidden="true">
      <div className="ayu-cover-glow" style={{ background: `radial-gradient(closest-side, ${colour}40, rgba(40,120,240,.16) 60%, transparent)` }} />
      <div className="ayu-cover-back" />
      <div className="ayu-cover-card">
        {src ? (
          <Image
            className={`ayu-art-img${/step-\d/.test(src) ? ' tight' : ''}`}
            src={src}
            alt=""
            fill
            sizes="320px"
            quality={72}
            priority
            onError={() => setSrc(null)}
          />
        ) : (
          <span className="ayu-cover-drawn" style={{ background: `radial-gradient(90% 80% at 50% 40%, ${colour}33, transparent 70%), linear-gradient(160deg, #F3F8FE, ${colour}26)` }}>
            <AyuMark size={64} id="ayu-cover-mark" />
          </span>
        )}
        <span className="ayu-cover-shade" />
        <span className="ayu-cover-scan" />
      </div>
      <span className="ayu-cover-chip">
        <CheckCircle2 size={15} /> Report ready
      </span>
      {score != null && (
        <span className="ayu-cover-score">
          <svg viewBox="0 0 44 44" className="ayu-ring">
            <defs>
              <linearGradient id="ayu-cover-ring" x1="0" y1="0" x2="1" y2="1">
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
              stroke="url(#ayu-cover-ring)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 18}
              strokeDashoffset={2 * Math.PI * 18 * (1 - Math.max(0, Math.min(100, score)) / 100)}
              transform="rotate(-90 22 22)"
            />
            <text x="22" y="26.5" textAnchor="middle">{Math.round(score)}</text>
          </svg>
          <span>
            <b>Score today</b>
            <em>out of 100</em>
          </span>
        </span>
      )}
    </div>
  );
}

/** The heading block: area, status, title (+ level chip), the line under it, and the picture. */
export function ReportCover({
  config,
  area,
  title,
  kicker,
  meta = [],
  status = 'Assessment complete',
  score = null,
}: {
  config: GameConfig | null;
  area: string | null;
  title: string;
  /** Small line above the title, e.g. the world name. */
  kicker?: string | null;
  /** Bits after the date, e.g. "30 sec round". */
  meta?: (string | null | undefined | false)[];
  status?: string;
  score?: number | null;
}): React.ReactElement {
  const today = useToday();
  const colour = areaColour(area ?? 'Balance');
  const [name, level] = splitLevel(title);
  const bits = meta.filter(Boolean) as string[];
  return (
    <header className="ayu-cover ayu-fade">
      <div className="ayu-cover-txt">
        <div className="ayu-rhead-top">
          {area && (
            <span className="ayu-badge" style={{ color: colour, borderColor: `${colour}33` }}>
              <i style={{ background: colour }} />
              {area}
            </span>
          )}
          <span className="ayu-done">
            <Sparkles size={13} /> {status}
          </span>
        </div>
        {kicker ? <p className="ayu-cover-kicker">{kicker}</p> : null}
        <h1 className="ayu-cover-h">
          {name}
          {level && <span className="ayu-cover-lv">{level}</span>}
        </h1>
        <p className="ayu-cover-meta">
          <span>Your movement report</span>
          {today && (
            <span>
              <CalendarDays size={14} /> {today}
            </span>
          )}
          {config && (
            <span>
              <Clock size={14} /> {ayuSecs(config.durationSeconds)}
            </span>
          )}
          {bits.map((b) => (
            <span key={b}>{b}</span>
          ))}
        </p>
      </div>
      <CoverArt config={config} colour={colour} score={score} />
    </header>
  );
}

/** Soft light lines and a dotted field behind the dark hero card's content. */
export function HeroBackdrop(): React.ReactElement {
  const lines = [
    'M0 150 C 180 90, 360 210, 560 140 S 900 80, 1100 150',
    'M0 175 C 220 120, 400 230, 620 170 S 940 110, 1100 180',
    'M0 125 C 240 175, 460 70, 680 130 S 980 190, 1100 115',
  ];
  return (
    <svg className="ayu-hero-bd" viewBox="0 0 1100 240" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ayu-hero-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5CF0CF" stopOpacity="0" />
          <stop offset=".35" stopColor="#5CF0CF" />
          <stop offset="1" stopColor="#8FB8FF" />
        </linearGradient>
        <pattern id="ayu-hero-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#fff" opacity=".09" />
        </pattern>
      </defs>
      <rect width="1100" height="240" fill="url(#ayu-hero-dots)" />
      {lines.map((d, i) => (
        <path key={d} d={d} fill="none" stroke="url(#ayu-hero-line)" strokeWidth={1.2} opacity={0.32 - i * 0.07} className={`ayu-wave ayu-wave-${i + 1}`} />
      ))}
    </svg>
  );
}

/** The closing wellness note. */
export function ReportDisclaimer({ children }: { children?: React.ReactNode }): React.ReactElement {
  return (
    <div className="ayu-disclaimer" role="note" aria-label="Health disclaimer">
      <ShieldCheck size={16} />
      <span>
        {children ??
          'This is an assessment of movement performance for general wellness awareness only. It is not a medical diagnosis, and it is not a replacement for professional medical advice. Consult a healthcare professional before starting a new exercise programme, or if you have any concerns about your results.'}
      </span>
    </div>
  );
}
