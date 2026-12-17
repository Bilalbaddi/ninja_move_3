'use client';

/**
 * MangoLevelGate — the lock in front of a gated Mango Season level. The
 * Heavy Bough opens only when this device holds a clean Low Branches record
 * (every mango golden, every squat clean, no stumble), and Before the Rain
 * only with a clean Heavy Bough record; outside production `?unlock=1` opens
 * it for testing. While locked the shell is not mounted, so
 * no camera is requested.
 *
 * The lock screen is the orchard at rest: the canopy, the heavy bough's fruit
 * hanging out of reach behind a carved wooden tag, a monkey on the wall, and
 * a paper card saying what opens it. Before the Rain's lock sits under the
 * gathering monsoon: slate clouds roll over the canopy.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import { getGamePalette } from '@/config/games/palette';
import type { GameConfig } from '@/config/games/types';
import { hasCleanRun, mangoLockCopy, resolveMangoLock } from '@/lib/mango-season/mango-lock';
import { INK, LATERITE, LEAF_DEEP, MANGO_GOLD, MANGO_SAFFRON, mangoRgba } from '@/lib/mango-season/mango-palette';
import { Canopy, Fruit, Macaque, OrchardDefs, buildCanopy, fruitBunch, rand } from './mango-orchard';
import { MANGO_DEVANAGARI, MANGO_SERIF } from './mango-fonts';

const CANOPY = buildCanopy(29, true);
const HANGING = (() => {
  const r = rand(5);
  return [...fruitBunch(r, 120, 18, 3, 1.5), ...fruitBunch(r, 40, 10, 2, 1.2), ...fruitBunch(r, 200, 14, 2, 1.25)];
})();

const CSS = `
.mg-root { position: relative; min-height: 100dvh; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end;
  background:
    radial-gradient(ellipse 70% 50% at 85% 0%, rgba(255, 232, 170, 0.45), rgba(255, 232, 170, 0) 70%),
    radial-gradient(ellipse 90% 60% at 50% 110%, rgba(150, 70, 36, 0.55), rgba(150, 70, 36, 0) 70%),
    linear-gradient(180deg, #2C5A34 0%, ${LEAF_DEEP} 46%, #1E2A16 100%); }
.mg-canopy { position: absolute; left: -6vw; top: -2vh; width: max(560px, 112vw); height: auto; overflow: visible;
  filter: drop-shadow(0 14px 18px rgba(8, 16, 4, 0.5)); }
.mg-fruit { position: absolute; left: 50%; top: 6vh; width: min(320px, 74vw); transform: translateX(-50%); overflow: visible;
  filter: drop-shadow(0 18px 18px rgba(8, 16, 4, 0.45)); }
.mg-tag { position: absolute; left: 50%; top: calc(6vh + min(150px, 35vw)); transform: translateX(-50%) rotate(-3deg);
  animation: mg-swing 5s ease-in-out infinite; transform-origin: 50% -40px; }
.mg-wall { position: absolute; left: 0; bottom: 0; width: min(240px, 46vw); height: auto; opacity: 0.95; }
.mg-card { position: relative; margin: 0 16px; padding: 22px 22px 20px; border-radius: 8px;
  background: radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0) 60%), linear-gradient(176deg, #FBF1DA 0%, #F6E6C4 72%, #EED8AA 100%);
  box-shadow: 0 26px 52px rgba(10, 6, 2, 0.55), inset 0 0 0 1px rgba(160, 110, 50, 0.25), inset 0 -3px 0 rgba(160, 110, 50, 0.18); }
.mg-btn { width: 100%; border-radius: 999px; padding: 15px 20px; font: 800 15px/1 var(--font-inter), Inter, system-ui, sans-serif; letter-spacing: 0.02em; }
.mg-storm { background:
    radial-gradient(ellipse 60% 40% at 90% 4%, rgba(255, 214, 150, 0.35), rgba(255, 214, 150, 0) 70%),
    radial-gradient(ellipse 90% 60% at 50% 110%, rgba(150, 70, 36, 0.5), rgba(150, 70, 36, 0) 70%),
    linear-gradient(180deg, #3C4258 0%, #33473E 30%, ${LEAF_DEEP} 56%, #1E2A16 100%); }
.mg-cloud { position: absolute; border-radius: 50%; filter: blur(10px);
  background: radial-gradient(ellipse at 62% 30%, rgba(236, 226, 214, 0.75), rgba(120, 126, 146, 0.75) 45%, rgba(58, 64, 86, 0) 72%);
  animation: mg-cloud 18s ease-in-out infinite alternate; }
@keyframes mg-cloud { from { transform: translateX(-12px); } to { transform: translateX(16px); } }
@keyframes mg-swing { 0%, 100% { transform: translateX(-50%) rotate(-3deg); } 50% { transform: translateX(-50%) rotate(3deg); } }
@media (prefers-reduced-motion: reduce) { .mg-tag, .mg-cloud { animation: none; } }
@media (min-aspect-ratio: 1/1) { .mg-canopy { width: 70vw; } .mg-card { max-width: 560px; margin: 0 auto; } }
`;

function LockTag({ level }: { level: number }) {
  return (
    <svg width={96} height={118} viewBox="-48 -60 96 118" aria-hidden="true" style={{ overflow: 'visible' }}>
      <path d="M-14 -60 L -8 -30 M 14 -60 L 8 -30" stroke="#B9935A" strokeWidth={2.2} strokeDasharray="4 2" />
      <rect x={-38} y={-30} width={76} height={86} rx={12} fill="#7A4626" />
      <rect x={-34} y={-26} width={68} height={78} rx={9} fill="url(#mg-teak)" stroke={mangoRgba(MANGO_SAFFRON, 0.7)} strokeWidth={1.5} />
      <circle cx={0} cy={-18} r={3.4} fill="#3A2210" />
      {/* A carved padlock. */}
      <path d="M-11 6 L -11 -2 C -11 -10, 11 -10, 11 -2 L 11 6" stroke={MANGO_GOLD} strokeWidth={4} fill="none" strokeLinecap="round" />
      <rect x={-17} y={5} width={34} height={27} rx={5} fill={MANGO_SAFFRON} />
      <rect x={-17} y={5} width={34} height={6} rx={3} fill="rgba(255, 255, 255, 0.35)" />
      <circle cx={0} cy={17} r={3.4} fill={INK} />
      <path d="M0 18 L 0 25" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      <text x={0} y={46} textAnchor="middle" style={{ font: '800 8px var(--font-inter), Inter, sans-serif', letterSpacing: '0.18em' }} fill={mangoRgba(MANGO_SAFFRON, 0.95)}>LEVEL {level}</text>
      <defs>
        <linearGradient id="mg-teak" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9A6236" />
          <stop offset="0.5" stopColor="#7A4626" />
          <stop offset="1" stopColor="#5C3219" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function WallCorner() {
  return (
    <svg className="mg-wall" viewBox="0 0 240 190" aria-hidden="true" style={{ overflow: 'visible' }}>
      <path d="M0 70 L 200 74 L 200 190 L 0 190 Z" fill="url(#mo-laterite)" />
      {[0, 1, 2, 3].map(row => (
        <path key={row} d={`M0 ${102 + row * 28} L 200 ${102 + row * 28}`} stroke="rgba(60, 24, 12, 0.5)" strokeWidth={2.2} />
      ))}
      <path d="M-4 62 L 206 66 L 206 78 L -4 74 Z" fill="#C9744C" />
      <g transform="translate(110 66) scale(1.1)"><Macaque dir={1} eating look={-6} /></g>
    </svg>
  );
}

export interface MangoLevelGateProps {
  config: GameConfig;
}

export function MangoLevelGate({ config }: MangoLevelGateProps) {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'open' | 'locked'>('checking');

  useEffect(() => {
    setState(resolveMangoLock(
      config.id,
      hasCleanRun,
      new URLSearchParams(window.location.search).get('unlock'),
      process.env.NODE_ENV === 'production',
    ));
  }, [config.id]);

  if (state === 'checking') return <div className="min-h-screen" style={{ background: LEAF_DEEP }} />;
  if (state === 'open') return <IsotropyFlowShell key={config.id} config={config} />;

  const palette = getGamePalette(config.id);
  const copy = mangoLockCopy(config.id);
  const stormy = copy.level === 3;
  return (
    <div className={stormy ? 'mg-root mg-storm' : 'mg-root'} data-testid="mango-lock" data-level={copy.level}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <OrchardDefs />
      {stormy && (
        <>
          <div className="mg-cloud" style={{ left: '-18vw', top: '-6vh', width: '80vw', height: '30vh' }} />
          <div className="mg-cloud" style={{ left: '30vw', top: '-10vh', width: '90vw', height: '26vh', animationDelay: '-7s', opacity: 0.85 }} />
          <div className="mg-cloud" style={{ left: '-10vw', top: '14vh', width: '70vw', height: '16vh', animationDelay: '-12s', opacity: 0.6 }} />
        </>
      )}
      <svg className="mg-canopy" viewBox="-20 -20 560 200" aria-hidden="true"><Canopy model={CANOPY} id="mo-left" /></svg>
      <svg className="mg-fruit" viewBox="0 0 240 140" aria-hidden="true">
        <path d="M-20 14 C 60 24, 180 26, 260 6" stroke="#5A3A22" strokeWidth={9} fill="none" strokeLinecap="round" />
        {HANGING.map((f, i) => <Fruit key={i} f={f} />)}
      </svg>
      <div className="mg-tag"><LockTag level={copy.level} /></div>
      <WallCorner />

      <div style={{ position: 'relative', paddingBottom: 'calc(24px + env(safe-area-inset-bottom))', paddingTop: '44vh' }}>
        <div className="mg-card">
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontFamily: `${MANGO_DEVANAGARI}, serif`, fontSize: 18, color: LATERITE }}>आंबा</span>
            <span style={{ font: '800 10.5px/1 var(--font-inter), Inter, sans-serif', letterSpacing: '0.2em', textTransform: 'uppercase', color: LATERITE }}>
              {copy.eyebrow}
            </span>
          </p>
          <h1 style={{ fontFamily: `${MANGO_SERIF}, Georgia, serif`, fontSize: 'clamp(26px, 7vw, 34px)', fontWeight: 800, lineHeight: 1.08, color: INK, marginTop: 10, textWrap: 'balance' }}>
            {copy.title}
          </h1>
          <p style={{ fontSize: 14.5, lineHeight: 1.5, color: 'rgba(46, 36, 24, 0.82)', marginTop: 10 }}>{copy.line}</p>
          <p style={{ fontSize: 12, lineHeight: 1.5, color: 'rgba(46, 36, 24, 0.62)', marginTop: 10 }}>{copy.safety}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}>
            <button type="button" className="mg-btn" onClick={() => router.push(copy.ctaHref)}
              style={{ background: palette.accent, color: INK, boxShadow: `0 3px 0 ${LATERITE}, 0 10px 22px ${mangoRgba(MANGO_SAFFRON, 0.35)}` }}>
              {copy.cta}
            </button>
            <button type="button" className="mg-btn" onClick={() => router.push('/')}
              style={{ background: 'transparent', color: INK, border: `1.5px solid ${mangoRgba(LATERITE, 0.45)}` }}>
              {copy.back}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MangoLevelGate;
