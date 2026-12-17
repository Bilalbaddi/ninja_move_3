'use client';

/**
 * MonsoonLevelGate — the lock in front of a gated Monsoon Lane level. The
 * Flooded Lane opens only when this device holds a clean First Showers record
 * (the whole two-minute march, not one splash); outside production `?unlock=1`
 * opens it for testing. While locked the shell is not mounted, so no camera
 * is requested.
 *
 * The lock screen is the flooded lane at night: lightning over the chawl
 * roofs, the rain slanting down, and across the water a striped municipal
 * barrier on two traffic cones with a padlocked tag hanging from it, its
 * hazard lamps blinking on the flood. A rain-spotted paper card says what
 * opens it. The High Tide (Level 3) is locked behind the Flooded Lane, and its
 * lock screen is the high tide itself: a full moon over the roofs, and across
 * the water the bamboo pole lashed over two blue drums, its red cloth
 * streaming, the padlocked tag hanging from it, a wave washing past.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import { getGamePalette } from '@/config/games/palette';
import type { GameConfig } from '@/config/games/types';
import { hasCleanRun, monsoonLockCopy, resolveMonsoonLock } from '@/lib/monsoon-lane/monsoon-lock';
import { CREAM, DRY_GOLD, INK, PLATE_BLUE, PLATE_BLUE_DEEP, SODIUM, TARP_BLUE, monsoonRgba } from '@/lib/monsoon-lane/monsoon-palette';
import { PaperBoat, rainTile, rand } from './monsoon-lane-scene';
import { MONSOON_DEVANAGARI, MONSOON_SERIF } from './monsoon-fonts';

const RAIN = rainTile(1601, 200, 22, 38, 0.5, 1.2);

/** The skyline of chawl roofs and water tanks along the top. */
const ROOFS = (() => {
  const r = rand(77);
  const out: { x: number; w: number; h: number; tank: boolean; lit: number[] }[] = [];
  let x = -10;
  while (x < 420) {
    const w = 26 + r() * 40;
    out.push({ x, w, h: 40 + r() * 70, tank: r() < 0.5, lit: Array.from({ length: 6 }, () => r()) });
    x += w;
  }
  return out;
})();

const CSS = `
.mg-mon { position: relative; min-height: 100dvh; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end;
  background: linear-gradient(180deg, #070C16 0%, #131D30 34%, #1E2C40 58%, #0E1822 100%); }
.mg-mon-sky { position: absolute; left: 0; top: 0; width: 100%; height: 36vh; }
.mg-mon-flash { position: absolute; inset: 0; opacity: 0; mix-blend-mode: screen; pointer-events: none;
  background: radial-gradient(ellipse 70% 40% at 70% 0%, rgba(214, 226, 255, 0.5), rgba(214, 226, 255, 0) 70%);
  animation: mg-mon-flash 9s linear infinite; }
.mg-mon-rain { position: absolute; inset: -20vh -20vw; transform: rotate(14deg); pointer-events: none; }
.mg-mon-rain > div { position: absolute; left: 0; right: 0; top: -100%; height: 300%; background-image: ${RAIN}; background-size: 200px 200px;
  animation: mg-mon-fall 520ms linear infinite; opacity: 0.8; }
.mg-mon-barrier { position: absolute; left: 50%; top: 13vh; width: min(380px, 92vw); transform: translateX(-50%); overflow: visible; }
.mg-mon-moon { position: absolute; right: 12%; top: calc(4vh + env(safe-area-inset-top, 0px)); width: 64px; height: 64px; border-radius: 50%;
  background: radial-gradient(circle at 42% 38%, #FFFEF6 0%, #F3EEDA 60%, #D6CFB4 100%);
  box-shadow: 0 0 40px 14px rgba(200, 216, 255, 0.28), 0 0 120px 40px rgba(170, 190, 240, 0.14); }
.mg-mon-cloth { transform-box: view-box; transform-origin: 190px 80px; animation: mg-mon-cloth 900ms ease-in-out infinite; }
.mg-mon-wash { animation: mg-mon-wash 6s ease-in-out infinite; }
@keyframes mg-mon-cloth { 0%, 100% { transform: skewY(-4deg); } 50% { transform: skewY(5deg); } }
@keyframes mg-mon-wash { 0% { transform: translateX(-60px); opacity: 0; } 25% { opacity: 0.9; } 70% { opacity: 0.6; } 100% { transform: translateX(80px); opacity: 0; } }
.mg-mon-tag { transform-origin: 190px 92px; animation: mg-mon-swing 4.6s ease-in-out infinite; }
.mg-mon-blink { animation: mg-mon-blink 1.6s ease-in-out infinite; }
.mg-mon-blink.mg-b { animation-delay: -0.8s; }
.mg-mon-ring { transform-box: fill-box; transform-origin: 50% 50%; animation: mg-mon-ring 2.2s ease-out infinite; }
.mg-mon-card { position: relative; margin: 0 16px; padding: 22px 22px 20px; border-radius: 6px;
  background: radial-gradient(120% 90% at 0% 0%, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0) 60%), linear-gradient(176deg, #FBF6EA 0%, #F2EAD8 70%, #E8DDC6 100%);
  box-shadow: 0 26px 52px rgba(2, 6, 14, 0.6), inset 0 0 0 1px rgba(120, 110, 90, 0.25), inset 0 -3px 0 rgba(120, 110, 90, 0.18); }
.mg-mon-card::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 6px; border-radius: 6px 0 0 6px; background: linear-gradient(180deg, ${TARP_BLUE}, #1C4B7E); }
.mg-mon-spot { position: absolute; border-radius: 50%; background: radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.6), rgba(120, 140, 170, 0.18) 60%, rgba(120, 140, 170, 0) 70%); }
.mg-mon-btn { width: 100%; border-radius: 999px; padding: 15px 20px; font: 800 15px/1 var(--font-inter), Inter, system-ui, sans-serif; letter-spacing: 0.02em; }
@keyframes mg-mon-fall { from { transform: translateY(0); } to { transform: translateY(200px); } }
@keyframes mg-mon-flash { 0%, 86% { opacity: 0; } 87% { opacity: 0.8; } 88.4% { opacity: 0.1; } 89.6% { opacity: 1; } 93% { opacity: 0; } 100% { opacity: 0; } }
@keyframes mg-mon-swing { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
@keyframes mg-mon-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.15; } }
@keyframes mg-mon-ring { 0% { transform: scale(0.3); opacity: 0.8; } 100% { transform: scale(1.5); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .mg-mon-rain > div, .mg-mon-tag, .mg-mon-blink, .mg-mon-ring, .mg-mon-cloth, .mg-mon-wash { animation: none; }
  .mg-mon-flash { animation: none; opacity: 0; }
}
@media (min-aspect-ratio: 1/1) { .mg-mon-card { max-width: 560px; margin: 0 auto; } .mg-mon-barrier { top: 8vh; width: min(460px, 50vw); } }
`;

function Skyline() {
  return (
    <svg className="mg-mon-sky" viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="mgm-cloud" cx="0.45" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#4C5770" />
          <stop offset="1" stopColor="#171E2D" />
        </radialGradient>
        <filter id="mgm-soft" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <g filter="url(#mgm-soft)">
        {[[40, 18, 90, 26], [160, 8, 110, 24], [300, 20, 120, 30], [230, 46, 90, 18], [70, 52, 80, 16]].map(([cx, cy, rx, ry], i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#mgm-cloud)" />
        ))}
      </g>
      {ROOFS.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={160 - b.h} width={b.w + 0.5} height={b.h} fill="#141C2A" />
          {b.tank && <rect x={b.x + b.w * 0.3} y={160 - b.h - 8} width={8} height={8} fill="#0B0F17" />}
          {b.lit.map((v, j) => (v < 0.3 ? (
            <rect key={j} x={b.x + 5 + (j % 3) * 9} y={160 - b.h + 10 + Math.floor(j / 3) * 14} width={4} height={5} fill="#FFC46E" opacity={0.85} />
          ) : null))}
        </g>
      ))}
      <path d="M-10 30 Q 200 72 410 26" stroke="#05080D" strokeWidth={1.2} fill="none" />
      <path d="M-10 48 Q 200 84 410 44" stroke="#05080D" strokeWidth={1} fill="none" />
    </svg>
  );
}

/** The barrier across the flood, a padlocked tag hanging from it. */
function Barrier({ level }: { level: number }) {
  const cone = (x: number, key: string) => (
    <g key={key} transform={`translate(${x} 0)`}>
      <path d="M-26 168 L -22 160 L 22 160 L 26 168 Z" fill="#1C1F24" />
      <path d="M-20 160 L -6 82 L 6 82 L 20 160 Z" fill="url(#mgm-cone)" />
      <path d="M-16.4 140 L -13.6 124 L 13.6 124 L 16.4 140 Z" fill="#F2F4F6" />
      <path d="M-11.6 113 L -9.6 102 L 9.6 102 L 11.6 113 Z" fill="#F2F4F6" />
      <ellipse className="mg-mon-ring" cx={0} cy={168} rx={30} ry={5} fill="none" stroke="rgba(214, 232, 246, 0.6)" strokeWidth={1.2} />
    </g>
  );
  return (
    <svg className="mg-mon-barrier" viewBox="0 0 380 200" aria-hidden="true">
      <defs>
        <linearGradient id="mgm-cone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B33F0C" />
          <stop offset="0.4" stopColor="#FF8A3A" />
          <stop offset="1" stopColor="#A6380A" />
        </linearGradient>
        <clipPath id="mgm-pole"><rect x={40} y={76} width={300} height={12} rx={6} /></clipPath>
        <radialGradient id="mgm-blink" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD27A" stopOpacity={0.95} />
          <stop offset="1" stopColor="#FF9628" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="mgm-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3C5868" stopOpacity={0.85} />
          <stop offset="1" stopColor="#0B141C" stopOpacity={0} />
        </linearGradient>
      </defs>
      {/* The flood under it, the hazard lamps lying on it. */}
      <ellipse cx={190} cy={172} rx={190} ry={22} fill="url(#mgm-water)" />
      <ellipse className="mg-mon-blink" cx={70} cy={182} rx={26} ry={4} fill={monsoonRgba(SODIUM, 0.5)} />
      <ellipse className="mg-mon-blink mg-b" cx={310} cy={182} rx={26} ry={4} fill={monsoonRgba(SODIUM, 0.5)} />
      {cone(70, 'a')}
      {cone(310, 'b')}
      {/* The striped pole. */}
      <g clipPath="url(#mgm-pole)">
        <rect x={40} y={76} width={300} height={12} fill="#F1F0EA" />
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d={`M${30 + i * 22} 88 L ${41 + i * 22} 88 L ${51 + i * 22} 76 L ${40 + i * 22} 76 Z`} fill="#D9302A" />
        ))}
        <rect x={40} y={76} width={300} height={4} fill="rgba(255, 255, 255, 0.4)" />
      </g>
      {/* The hazard lamps. */}
      {[70, 310].map((x, i) => (
        <g key={x}>
          <circle className={i ? 'mg-mon-blink mg-b' : 'mg-mon-blink'} cx={x} cy={64} r={22} fill="url(#mgm-blink)" />
          <rect x={x - 4} y={62} width={8} height={14} fill="#2A2D33" />
          <circle cx={x} cy={64} r={5} fill="#FFD27A" />
        </g>
      ))}
      {/* The tag, hanging and swinging, padlocked. */}
      <g className="mg-mon-tag">
        <path d="M178 88 L 184 106 M 202 88 L 196 106" stroke="#9AA2AA" strokeWidth={1.6} strokeDasharray="3 1.6" />
        <rect x={158} y={104} width={64} height={78} rx={8} fill={PLATE_BLUE_DEEP} />
        <rect x={161} y={107} width={58} height={72} rx={6} fill={PLATE_BLUE} stroke="rgba(246, 240, 226, 0.9)" strokeWidth={1.6} />
        <path d="M181 136 L 181 128 C 181 119, 199 119, 199 128 L 199 136" stroke={DRY_GOLD} strokeWidth={4} fill="none" strokeLinecap="round" />
        <rect x={175} y={135} width={30} height={24} rx={4} fill={DRY_GOLD} />
        <circle cx={190} cy={145} r={3.2} fill={INK} />
        <path d="M190 146 L 190 153" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <text x={190} y={172} textAnchor="middle" style={{ font: '800 7.5px var(--font-inter), Inter, sans-serif', letterSpacing: '0.18em' }} fill={CREAM}>LEVEL {level}</text>
      </g>
    </svg>
  );
}

/** The tag hanging from the marker, padlocked, with the level on it. */
function LockTag({ level }: { level: number }) {
  return (
    <g className="mg-mon-tag">
      <path d="M178 88 L 184 106 M 202 88 L 196 106" stroke="#9AA2AA" strokeWidth={1.6} strokeDasharray="3 1.6" />
      <rect x={158} y={104} width={64} height={78} rx={8} fill={PLATE_BLUE_DEEP} />
      <rect x={161} y={107} width={58} height={72} rx={6} fill={PLATE_BLUE} stroke="rgba(246, 240, 226, 0.9)" strokeWidth={1.6} />
      <path d="M181 136 L 181 128 C 181 119, 199 119, 199 128 L 199 136" stroke={DRY_GOLD} strokeWidth={4} fill="none" strokeLinecap="round" />
      <rect x={175} y={135} width={30} height={24} rx={4} fill={DRY_GOLD} />
      <circle cx={190} cy={145} r={3.2} fill={INK} />
      <path d="M190 146 L 190 153" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <text x={190} y={172} textAnchor="middle" style={{ font: '800 7.5px var(--font-inter), Inter, sans-serif', letterSpacing: '0.18em' }} fill={CREAM}>LEVEL {level}</text>
    </g>
  );
}

/** The High Tide's marker: an old bamboo pole lashed across two blue drums in the tide, a red cloth tied to it. */
function TideMarker({ level }: { level: number }) {
  const drum = (x: number, key: string) => (
    <g key={key}>
      <ellipse cx={x} cy={166} rx={30} ry={5} fill="none" stroke="rgba(214, 232, 246, 0.6)" strokeWidth={1.2} className="mg-mon-ring" style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }} />
      <path d={`M${x - 20} 88 L ${x - 20} 166 A 20 4 0 0 0 ${x + 20} 166 L ${x + 20} 88 Z`} fill="url(#mgt-drum)" />
      <ellipse cx={x} cy={88} rx={20} ry={4} fill="#2B6DC4" />
      <ellipse cx={x} cy={88.6} rx={16} ry={3} fill="#16478A" />
      {[112, 142].map(y => <path key={y} d={`M${x - 20} ${y} A 20 4 0 0 0 ${x + 20} ${y}`} stroke="rgba(150, 200, 250, 0.6)" strokeWidth={1.4} fill="none" />)}
      <rect x={x - 6} y={92} width={2} height={70} fill="rgba(230, 244, 255, 0.3)" />
    </g>
  );
  return (
    <svg className="mg-mon-barrier" viewBox="0 0 380 200" aria-hidden="true">
      <defs>
        <linearGradient id="mgt-drum" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0B2C58" />
          <stop offset="0.3" stopColor="#1F64BC" />
          <stop offset="0.45" stopColor="#6FB0F0" />
          <stop offset="0.6" stopColor="#2A72CC" />
          <stop offset="1" stopColor="#0A2850" />
        </linearGradient>
        <linearGradient id="mgt-cane" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E8D6A8" />
          <stop offset="0.4" stopColor="#BFA36A" />
          <stop offset="1" stopColor="#6E5A34" />
        </linearGradient>
        <linearGradient id="mgt-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3D6266" stopOpacity={0.9} />
          <stop offset="1" stopColor="#09151B" stopOpacity={0} />
        </linearGradient>
      </defs>
      {/* The tide under it, the moon lying on it, a wave washing past. */}
      <ellipse cx={190} cy={172} rx={190} ry={22} fill="url(#mgt-water)" />
      <rect x={250} y={168} width={40} height={2} fill="rgba(236, 244, 255, 0.5)" />
      <rect x={258} y={176} width={26} height={1.6} fill="rgba(236, 244, 255, 0.35)" />
      <path className="mg-mon-wash" d="M60 170 C 90 160, 120 158, 140 164 C 128 163, 124 167, 124 172 Z" fill="rgba(226, 242, 248, 0.75)" />
      {drum(70, 'a')}
      {drum(310, 'b')}
      {/* The pole, with blue rope at each drum. */}
      <rect x={34} y={74} width={312} height={12} rx={6} fill="url(#mgt-cane)" />
      {[62, 96, 132, 168, 212, 248, 284, 318].map(x => <rect key={x} x={x} y={74} width={2.4} height={12} fill="rgba(70, 52, 24, 0.7)" />)}
      {[70, 310].map(x => (
        <g key={x} stroke="#3FA0E8" strokeWidth={2}>
          <path d={`M${x - 10} 72 L ${x + 6} 88`} />
          <path d={`M${x - 4} 72 L ${x + 12} 88`} />
        </g>
      ))}
      {/* The red cloth, streaming in the sea wind. */}
      <g className="mg-mon-cloth">
        <path d="M190 80 C 204 78, 220 84, 236 92 L 230 100 C 216 94, 204 92, 190 90 Z" fill="#E0352C" />
        <path d="M192 86 C 200 96, 206 108, 214 118 L 206 120 C 200 110, 194 98, 188 90 Z" fill="#9C1A16" />
      </g>
      <ellipse cx={190} cy={80} rx={6} ry={8} fill="#7E1414" />
      <LockTag level={level} />
    </svg>
  );
}

export interface MonsoonLevelGateProps {
  config: GameConfig;
}

export function MonsoonLevelGate({ config }: MonsoonLevelGateProps) {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'open' | 'locked'>('checking');

  useEffect(() => {
    setState(resolveMonsoonLock(
      config.id,
      hasCleanRun,
      new URLSearchParams(window.location.search).get('unlock'),
      process.env.NODE_ENV === 'production',
    ));
  }, [config.id]);

  if (state === 'checking') return <div className="min-h-screen" style={{ background: '#0E1822' }} />;
  if (state === 'open') return <IsotropyFlowShell key={config.id} config={config} />;

  const palette = getGamePalette(config.id);
  const copy = monsoonLockCopy(config.id);
  return (
    <div className="mg-mon" data-testid="monsoon-lock" data-level={copy.level}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <Skyline />
      {copy.level === 3 && <div className="mg-mon-moon" />}
      <div className="mg-mon-flash" />
      <div className="mg-mon-rain"><div /></div>
      {copy.level === 3 ? <TideMarker level={copy.level} /> : <Barrier level={copy.level} />}

      <div style={{ position: 'relative', paddingBottom: 'calc(24px + env(safe-area-inset-bottom))', paddingTop: '46vh' }}>
        <div className="mg-mon-card">
          <span className="mg-mon-spot" style={{ left: '78%', top: '12%', width: 9, height: 9 }} />
          <span className="mg-mon-spot" style={{ left: '88%', top: '62%', width: 6, height: 6 }} />
          <svg viewBox="-18 -18 36 26" width={44} height={32} aria-hidden="true" style={{ position: 'absolute', right: 18, top: 16, opacity: 0.9 }}>
            <PaperBoat s={1.1} />
          </svg>
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontFamily: `${MONSOON_DEVANAGARI}, serif`, fontSize: 17, fontWeight: 800, color: PLATE_BLUE }}>मान्सून गल्ली</span>
            <span style={{ font: '800 10.5px/1 var(--font-inter), Inter, sans-serif', letterSpacing: '0.2em', textTransform: 'uppercase', color: TARP_BLUE }}>
              {copy.eyebrow}
            </span>
          </p>
          <h1 style={{ fontFamily: `${MONSOON_SERIF}, Georgia, serif`, fontSize: 'clamp(25px, 7vw, 33px)', fontWeight: 700, lineHeight: 1.1, color: INK, marginTop: 10, paddingRight: 40, textWrap: 'balance' }}>
            {copy.title}
          </h1>
          <p style={{ fontSize: 14.5, lineHeight: 1.5, color: 'rgba(31, 36, 48, 0.82)', marginTop: 10 }}>{copy.line}</p>
          <p style={{ fontSize: 12, lineHeight: 1.5, color: 'rgba(31, 36, 48, 0.62)', marginTop: 10 }}>{copy.safety}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 18 }}>
            <button type="button" className="mg-mon-btn" onClick={() => router.push(copy.ctaHref)}
              style={{ background: palette.accent, color: INK, boxShadow: `0 3px 0 ${PLATE_BLUE}, 0 10px 22px ${monsoonRgba(palette.accent, 0.35)}` }}>
              {copy.cta}
            </button>
            <button type="button" className="mg-mon-btn" onClick={() => router.push('/')}
              style={{ background: 'transparent', color: INK, border: `1.5px solid ${monsoonRgba(PLATE_BLUE, 0.45)}` }}>
              {copy.back}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MonsoonLevelGate;
