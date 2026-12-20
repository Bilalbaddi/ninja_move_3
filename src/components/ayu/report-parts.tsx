'use client';

/**
 * Ayu-theme report pieces: the score dial, the body map, the plain-units
 * result, and the "do this next" rail. They compute nothing about health:
 * every number arrives as a prop, and a missing number renders as "not
 * measured", never as 0.
 */

import React, { useEffect, useId, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Clock } from 'lucide-react';

import { BODY_MESH_D, BodyShapes, REGION_SPLIT, REGION_XY } from '@/components/isotropy/body-silhouette';
import { areaColour, ayuSecs } from '@/components/ayu/brand';
import type { GameConfig } from '@/config/games/types';
import { activityParam } from '@/config/isotropy/five-activities';
import { introMediaFor } from '@/config/isotropy/intro-media';
import type { ResultVerdict } from '@/lib/isotropy/five-report-model';

/** A ring that fills to `score` (0–100) with the brand gradient; the centre is supplied. */
export function ScoreDial({
  score,
  children,
  label,
}: {
  score: number | null;
  children: React.ReactNode;
  label: string;
}): React.ReactElement {
  const uid = useId().replace(/:/g, '');
  const R = 100;
  const C = 2 * Math.PI * R;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) {
      setShown(score ?? 0);
      return;
    }
    const t = setTimeout(() => setShown(score ?? 0), 120);
    return () => clearTimeout(t);
  }, [score]);
  const frac = Math.max(0, Math.min(100, shown)) / 100;
  return (
    <div className="ayu-dial" role="img" aria-label={label}>
      <svg viewBox="0 0 236 236" aria-hidden="true">
        <defs>
          <linearGradient id={`dial-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3FE3C2" />
            <stop offset=".55" stopColor="#38B6F0" />
            <stop offset="1" stopColor="#7FA8FF" />
          </linearGradient>
        </defs>
        <circle cx="118" cy="118" r={R + 13} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="1" />
        <g stroke="rgba(214,232,255,.28)" strokeWidth="1.4" strokeLinecap="round">
          {Array.from({ length: 48 }, (_, i) => {
            const a = (i / 48) * Math.PI * 2;
            const r0 = i % 4 === 0 ? R - 22 : R - 19;
            return (
              <line
                key={i}
                x1={(118 + Math.cos(a) * r0).toFixed(2)}
                y1={(118 + Math.sin(a) * r0).toFixed(2)}
                x2={(118 + Math.cos(a) * (R - 15)).toFixed(2)}
                y2={(118 + Math.sin(a) * (R - 15)).toFixed(2)}
                opacity={i % 4 === 0 ? 1 : 0.5}
              />
            );
          })}
        </g>
        <circle cx="118" cy="118" r={R} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="14" />
        {score !== null && (
          <circle
            className="ayu-dial-arc"
            cx="118"
            cy="118"
            r={R}
            fill="none"
            stroke={`url(#dial-${uid})`}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - frac)}
          />
        )}
      </svg>
      <div className="ayu-dial-c">{children}</div>
    </div>
  );
}

/** The body map on a light card: soft blooms over the figure, per-region bars beside it. */
export function BodyMap({
  lit,
  colour,
  values,
  note,
}: {
  lit: string[];
  colour: string;
  values?: Record<string, number>;
  note?: string;
}): React.ReactElement {
  const uid = useId().replace(/:/g, '');
  const ranked = [...lit].sort((a, b) => (values?.[b] ?? 0) - (values?.[a] ?? 0));
  const unread = 10 - lit.length;
  const intensity = (r: string) => {
    const v = values?.[r];
    return v == null ? 0.85 : 0.5 + ((Math.max(40, Math.min(100, v)) - 40) / 60) * 0.5;
  };
  return (
    <div className="ayu-body">
      <svg viewBox="0 0 120 200" aria-hidden="true">
        <defs>
          <radialGradient id={`bg-${uid}`}>
            <stop offset="0" stopColor={colour} stopOpacity=".95" />
            <stop offset=".45" stopColor={colour} stopOpacity=".4" />
            <stop offset="1" stopColor={colour} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`fig-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#E9F2FC" />
            <stop offset="1" stopColor="#DCE8F6" />
          </linearGradient>
          <mask id={`bm-${uid}`}>
            <g fill="#fff" stroke="#fff">
              <BodyShapes />
            </g>
          </mask>
          <mask id={`rim-${uid}`}>
            <g fill="#fff" stroke="#fff">
              <BodyShapes grow={1.2} />
            </g>
            <g fill="#000" stroke="#000">
              <BodyShapes />
            </g>
          </mask>
        </defs>
        <g mask={`url(#bm-${uid})`}>
          <rect width="120" height="200" fill={`url(#fig-${uid})`} />
          <path d={BODY_MESH_D} fill="none" stroke="rgba(30,120,228,.22)" strokeWidth=".3" />
          {ranked.map((r) => {
            const p = REGION_XY[r];
            if (!p) return null;
            const [x, y, rad] = p;
            const sp = REGION_SPLIT[r];
            const op = intensity(r);
            return sp ? (
              <g key={r}>
                <circle cx={x - sp} cy={y} r={rad} fill={`url(#bg-${uid})`} opacity={op} />
                <circle cx={x + sp} cy={y} r={rad} fill={`url(#bg-${uid})`} opacity={op} />
              </g>
            ) : (
              <circle key={r} cx={x} cy={y} r={rad} fill={`url(#bg-${uid})`} opacity={op} />
            );
          })}
        </g>
        <rect width="120" height="200" fill="#8FB4E0" mask={`url(#rim-${uid})`} />
      </svg>
      <div className="ayu-body-list">
        {note ? (
          <p className="ayu-body-off" style={{ fontSize: 13.5 }}>
            {note}
          </p>
        ) : (
          <>
            {ranked.map((r) => {
              const v = values?.[r];
              return v != null ? (
                <div className="ayu-body-r" key={r}>
                  <span>{r}</span>
                  <span className="ayu-track">
                    <i style={{ width: `${v}%`, background: `linear-gradient(90deg, ${colour}99, ${colour})` }} />
                  </span>
                  <span className="ayu-body-v">{v}</span>
                </div>
              ) : (
                <div className="ayu-body-r map" key={r}>
                  <i className="ayu-body-dot" style={{ background: colour }} />
                  <span>{r}</span>
                </div>
              );
            })}
            {unread > 0 && (
              <p className="ayu-body-off">
                {unread} {unread === 1 ? 'region is' : 'regions are'} not read by this assessment. We leave them
                unshaded rather than guess.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** A plain-units result (Strength, Endurance): the figure, where it sits in the typical range, each side. */
export function ResultHero({ verdict, colour }: { verdict: ResultVerdict; colour: string }): React.ReactElement {
  const { figure, range, sides } = verdict;
  const fig = figure ? Number(figure.value) : null;
  const top = Math.max(range ? range.hi + 6 : 0, ...sides.map((s) => s.value), fig ?? 0, 10) * 1.08;
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / top) * 100)).toFixed(1)}%`;
  return (
    <div data-testid="result-card">
      <div className="ayu-dial-k" style={{ textAlign: 'left' }}>
        Your result
      </div>
      {figure ? (
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <span className="ayu-dial-v" style={{ fontSize: 'clamp(56px, 9vw, 84px)' }}>
            {figure.value}
          </span>
          <span style={{ fontSize: 20, fontWeight: 500 }}>{figure.unit}</span>
          <span style={{ flexBasis: '100%', fontSize: 13.5, color: 'rgba(214,232,255,.8)' }}>{figure.caption}</span>
        </div>
      ) : (
        <div style={{ marginTop: 6 }}>
          <span className="ayu-dial-v" aria-label="Not measured">
            —
          </span>
          <div style={{ fontSize: 13.5, color: 'rgba(214,232,255,.8)', marginTop: 4 }}>Not measured this time</div>
        </div>
      )}
      {range && fig !== null ? (
        <div style={{ marginTop: 22 }} aria-label={`${range.label}: ${range.lo} to ${range.hi}`}>
          <div style={{ position: 'relative', height: 28 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 12, height: 5, borderRadius: 99, background: 'rgba(255,255,255,.14)' }} />
            <div
              style={{
                position: 'absolute',
                left: pct(range.lo),
                width: `calc(${pct(range.hi)} - ${pct(range.lo)})`,
                top: 9,
                height: 11,
                borderRadius: 99,
                background: 'rgba(63,227,194,.3)',
                border: '1px solid rgba(63,227,194,.6)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: pct(fig),
                top: 2,
                width: 18,
                height: 24,
                marginLeft: -9,
                borderRadius: 9,
                background: '#fff',
                boxShadow: `0 0 0 4px ${colour}, 0 8px 18px rgba(0,0,0,.25)`,
              }}
            />
          </div>
          <div style={{ position: 'relative', height: 18, fontSize: 12, color: 'rgba(214,232,255,.75)' }}>
            <span style={{ position: 'absolute', left: pct(range.lo), transform: 'translateX(-50%)' }}>{range.lo}</span>
            <span style={{ position: 'absolute', left: pct(range.hi), transform: 'translateX(-50%)' }}>{range.hi}</span>
          </div>
          <div style={{ fontSize: 12.5, color: 'rgba(214,232,255,.85)', marginTop: 4 }}>{range.label}</div>
        </div>
      ) : null}
      {sides.length > 0 && (
        <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
          {sides.map((s) => (
            <div key={s.label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6, color: 'rgba(225,236,255,.85)' }}>
                <span>{s.label}</span>
                <b style={{ color: '#fff', fontWeight: 600 }}>{s.value}</b>
              </div>
              <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,.12)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: pct(s.value), borderRadius: 99, background: 'linear-gradient(90deg, #3FE3C2, #38B6F0)' }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The best known picture for an activity, without touching the disk. */
export function pictureFor(config: GameConfig): string | null {
  const media = introMediaFor(config.id);
  if (media?.video) return media.video.replace(/\.mp4$/, '.jpg');
  const candidates = [
    media?.poster,
    config.isotropySetup?.levelCard.cardImage,
    config.basicInfo?.heroImage,
  ];
  return candidates.find((s) => s && s.startsWith('/') && !s.includes('placeholder')) ?? null;
}

function RailCard({ config }: { config: GameConfig }): React.ReactElement {
  const area = activityParam(config) ?? 'Balance';
  const col = areaColour(area);
  const [src, setSrc] = useState<string | null>(() => pictureFor(config));
  return (
    <Link href={`/app/games/${config.id}`} className="ayu-mini">
      <span
        className="ayu-mini-art"
        style={{ background: `radial-gradient(90% 80% at 50% 45%, ${col}2e, transparent 70%), linear-gradient(160deg, #F3F8FE, ${col}24)` }}
      >
        {src && (
          <Image
            className={`ayu-art-img${/step-\d/.test(src) ? ' tight' : ''}`}
            src={src}
            alt=""
            fill
            sizes="200px"
            quality={70}
            onError={() => setSrc(null)}
          />
        )}
      </span>
      <span className="ayu-mini-b">
        <b>{config.name}</b>
        <em>
          <i style={{ background: col }} />
          {area} · <Clock size={11} /> {ayuSecs(config.durationSeconds)}
        </em>
      </span>
    </Link>
  );
}

/** Other activities, scrolling sideways. */
export function ActivityRail({ configs }: { configs: readonly GameConfig[] }): React.ReactElement {
  return (
    <div className="ayu-rail">
      {configs.map((g) => (
        <RailCard key={g.id} config={g} />
      ))}
    </div>
  );
}
