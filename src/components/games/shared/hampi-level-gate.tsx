'use client';

/**
 * HampiLevelGate — the lock in front of a gated Boulders of Hampi level. The
 * Boulder Field opens only when this device holds a clean River Bank, a clean
 * Stapu Champion Big Court and a clean run of Monsoon Lane (the source: the
 * leaping levels "open only after clean results in Stapu Champion and
 * Monsoon Lane"); outside production `?unlock=1` opens it for testing. While
 * locked the shell is not mounted, so no camera is requested.
 *
 * The lock screen is the way up into the boulder field in the morning: the
 * path climbs between two great boulders to an old stone gateway, two
 * granite pillars under a carved lintel, the field of boulders heaped beyond
 * and the gopuram rising over it. Three lamps stand on the lintel, one for
 * each clean result: each one held on this device burns. Below, a granite
 * tablet edged in temple gold lists the three, each with its own way there.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import type { GameConfig } from '@/config/games/types';
import { hampiLockCopy, hampiRequirementStatus, hasHampiCleanRun, resolveHampiLock, type HampiRequirement } from '@/lib/hampi/hampi-lock';
import { CREAM, CREAM_DIM, GOLD, GOLD_DEEP, GOLD_LIGHT, STONE, STONE_DEEP, hampiRgba } from '@/lib/hampi/hampi-palette';
import { HAMPI_DISPLAY, HAMPI_KANNADA } from './hampi-fonts';

const CSS = `
.hpg-lock { position: relative; min-height: 100dvh; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end;
  background: linear-gradient(180deg, #2B5FA6 0%, #6FA3D3 22%, #F2D7AE 40%, #C98E6E 52%, #6E4434 72%, #2A1B17 100%); }
.hpg-hero { position: absolute; left: 0; top: 0; width: 100%; height: 64vh; }
.hpg-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: hpg-flame 1.3s ease-in-out infinite; }
.hpg-glow { animation: hpg-glow 2.6s ease-in-out infinite; }
.hpg-kite { animation: hpg-kite 30s linear infinite; transform-box: view-box; transform-origin: 112px 70px; }
.hpg-cloud { animation: hpg-cloud 40s ease-in-out infinite alternate; }
.hpg-mote { position: absolute; width: 4px; height: 4px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(circle, rgba(255, 250, 230, 1) 0%, rgba(255, 230, 180, 0) 70%); animation: hpg-mote linear infinite; }
.hpg-card { position: relative; margin: 0 16px; padding: 22px 20px 18px; border-radius: 16px;
  background: radial-gradient(140% 120% at 15% 0%, rgba(255, 220, 190, 0.13), rgba(255, 220, 190, 0) 50%), linear-gradient(175deg, ${STONE} 0%, ${STONE_DEEP} 100%);
  box-shadow: 0 0 0 1.5px ${GOLD}, 0 0 0 5px ${STONE_DEEP}, 0 0 0 6px ${hampiRgba(GOLD, 0.45)}, 0 26px 52px rgba(16, 6, 4, 0.6); }
.hpg-req { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 12px; text-align: left; width: 100%;
  background: rgba(255, 230, 200, 0.05); border: 1px solid ${hampiRgba(GOLD, 0.28)}; }
.hpg-req[data-met="1"] { background: ${hampiRgba(GOLD, 0.12)}; border-color: ${hampiRgba(GOLD, 0.6)}; }
button.hpg-req { cursor: pointer; font: inherit; color: inherit; }
button.hpg-req:hover { border-color: ${GOLD_LIGHT}; }
.hpg-btn { width: 100%; border-radius: 999px; padding: 14px 20px; font: 800 15px/1 var(--font-inter), Inter, system-ui, sans-serif; letter-spacing: 0.02em; cursor: pointer; }
@keyframes hpg-flame { 0%, 100% { transform: scale(1, 1) rotate(-2deg); } 50% { transform: scale(0.88, 1.12) rotate(2deg); } }
@keyframes hpg-glow { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
@keyframes hpg-kite { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes hpg-cloud { from { transform: translateX(-10px); } to { transform: translateX(14px); } }
@keyframes hpg-mote { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 0.9; } 85% { opacity: 0.9; } 100% { transform: translate(18px, -60px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .hpg-flame, .hpg-glow, .hpg-kite, .hpg-cloud, .hpg-mote { animation: none; } .hpg-mote { display: none; } }
@media (min-aspect-ratio: 1/1) { .hpg-card { max-width: 580px; margin: 0 auto; } .hpg-hero { height: 70vh; } }
`;

function hash(i: number, salt: number): number {
  const v = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** A granite boulder in the hero, lit from the left: body, shade, a rim of sun, a rain streak. */
function HeroBoulder({ cx, cy, rx, ry, dark = 0 }: { cx: number; cy: number; rx: number; ry: number; dark?: number }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#hpg-granite)" />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#hpg-shade)" />
      {dark > 0 ? <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`rgba(40, 18, 12, ${dark})`} /> : null}
      <path d={`M${cx - rx * 0.92} ${cy - ry * 0.2} A ${rx} ${ry} 0 0 1 ${cx - rx * 0.1} ${cy - ry * 0.99}`} stroke="rgba(255, 224, 176, 0.9)" strokeWidth={Math.max(1, rx * 0.05)} fill="none" />
      <path d={`M${cx + rx * 0.2} ${cy - ry * 0.7} q ${rx * 0.04} ${ry * 0.6} ${-rx * 0.02} ${ry * 1.5}`} stroke="rgba(40, 24, 20, 0.25)" strokeWidth={Math.max(1, rx * 0.06)} fill="none" />
    </g>
  );
}

/** A lamp on the lintel: lit when its clean result is on this device. */
function Lamp({ x, y, lit }: { x: number; y: number; lit: boolean }) {
  return (
    <g>
      {lit ? <circle className="hpg-glow" cx={x} cy={y - 7} r={13} fill="url(#hpg-lampglow)" /> : null}
      <path d={`M${x - 6} ${y} Q ${x} ${y + 5} ${x + 6} ${y} L ${x + 4.5} ${y - 2} L ${x - 4.5} ${y - 2} Z`} fill={lit ? '#C9853A' : '#6E5040'} />
      <path d={`M${x - 6.5} ${y - 2} L ${x + 6.5} ${y - 2}`} stroke={lit ? GOLD_LIGHT : '#8C6A56'} strokeWidth={1.2} strokeLinecap="round" />
      {lit ? (
        <path className="hpg-flame" d={`M${x} ${y - 12} C ${x + 2.6} ${y - 8}, ${x + 2.4} ${y - 4}, ${x} ${y - 3} C ${x - 2.4} ${y - 4}, ${x - 2.6} ${y - 8}, ${x} ${y - 12} Z`} fill="#FFD36A" />
      ) : (
        <path d={`M${x} ${y - 2.5} L ${x} ${y - 6}`} stroke="#3E2A22" strokeWidth={1} />
      )}
    </g>
  );
}

/**
 * The way up into the boulder field: the path between two great boulders to
 * an old stone gateway with three lamps on its lintel, the field heaped
 * beyond and the gopuram over it. Drawn for the middle of the view box (x 95
 * to 305), which is all a phone shows of it.
 */
function Hero({ lamps }: { lamps: boolean[] }) {
  const field = Array.from({ length: 26 }, (_, i) => {
    const u = hash(i, 1);
    const side = i % 2 ? 1 : -1;
    const y = 128 + hash(i, 2) * 40;
    const r = 5 + (y - 128) * 0.35 + hash(i, 3) * 6;
    return { cx: 200 + side * (40 + u * 180), cy: y, rx: r * 1.25, ry: r * 0.85 };
  }).sort((a, b) => a.cy - b.cy);
  return (
    <svg className="hpg-hero" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="hpg-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFDF0" stopOpacity={1} />
          <stop offset="0.2" stopColor="#FFF0C8" stopOpacity={0.6} />
          <stop offset="1" stopColor="#FFE2A8" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="hpg-granite" cx="0.32" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#F8D0A2" />
          <stop offset="0.4" stopColor="#D69A72" />
          <stop offset="0.8" stopColor="#8F5C48" />
          <stop offset="1" stopColor="#4A2C24" />
        </radialGradient>
        <linearGradient id="hpg-shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0.5" stopColor="rgba(30, 14, 10, 0)" />
          <stop offset="1" stopColor="rgba(30, 14, 10, 0.4)" />
        </linearGradient>
        <linearGradient id="hpg-pillar" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#F2D2AE" />
          <stop offset="0.6" stopColor="#C9946E" />
          <stop offset="1" stopColor="#7E5240" />
        </linearGradient>
        <linearGradient id="hpg-path" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E2B48A" />
          <stop offset="1" stopColor="#8A5A44" />
        </linearGradient>
        <linearGradient id="hpg-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E9BE92" />
          <stop offset="0.5" stopColor="#C98E6A" />
          <stop offset="1" stopColor="#8A5A44" />
        </linearGradient>
        <radialGradient id="hpg-lampglow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE9A8" stopOpacity={0.95} />
          <stop offset="1" stopColor="#FFC85A" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* The morning sun and its cloud. */}
      <circle cx={132} cy={52} r={120} fill="url(#hpg-sun)" />
      <circle cx={132} cy={52} r={9} fill="#FFFEF4" />
      <g className="hpg-cloud" opacity={0.9}>
        <ellipse cx={250} cy={92} rx={46} ry={13} fill="#FFF3E2" />
        <ellipse cx={232} cy={84} rx={22} ry={13} fill="#FFF8EE" />
        <ellipse cx={262} cy={80} rx={18} ry={12} fill="#FFF6EA" />
        <ellipse cx={252} cy={98} rx={44} ry={6} fill="#E6D2CE" opacity={0.6} />
      </g>
      {/* A kite wheeling over the field. */}
      <g className="hpg-kite">
        <path d="M96 64 l -7 -3 l 3 3 l -3 2 Z M96 64 l 7 -3 l -3 3 l 3 2 Z" fill="#7A3A1E" />
      </g>
      {/* The far boulder hills, blue with distance, Matanga's shrine on the crest. */}
      <path d="M-10 128 C 20 110, 40 104, 62 108 C 80 96, 104 94, 122 104 C 140 98, 160 100, 172 110 L 228 112 C 244 98, 270 92, 296 100 C 318 92, 344 96, 360 106 C 380 100, 400 104, 410 112 L 410 132 L -10 132 Z" fill="#A497AE" />
      <rect x={316} y={88} width={8} height={6} fill="#A497AE" />
      <path d="M314 88 L 320 82 L 326 88 Z" fill="#A497AE" />
      {/* The gopuram rising over the field. */}
      <g>
        <path d="M262 126 L 266 72 L 286 72 L 290 126 Z" fill="#F4DEC0" />
        <path d="M276 72 L 290 126 L 284 126 L 274 72 Z" fill="#B48C70" opacity={0.6} />
        {[80, 88, 96, 104, 112, 120].map(y => <rect key={y} x={265 - (126 - y) * 0.02} y={y} width={24 + (126 - y) * 0.04} height={1.4} fill="rgba(110, 70, 56, 0.45)" />)}
        <path d="M264 72 Q 276 62 288 72 Z" fill="#F7E6CC" />
        <path d="M263 72 L 260 64 M 289 72 L 292 64" stroke="#F7E6CC" strokeWidth={2} />
        {[268, 272, 276, 280, 284].map(x => <circle key={x} cx={x} cy={66} r={1.2} fill="#E2B13A" />)}
        <path d="M276 60 L 276 52 L 283 54.5 L 276 57" stroke="#5A3A2A" strokeWidth={0.6} fill="#F08A2B" />
      </g>
      {/* The valley's palms, and the field of boulders heaped across it. */}
      {[150, 168, 238, 304, 322].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 130 q 2 -12 ${i % 2 ? 4 : -3} -22`} stroke="#3A4A22" strokeWidth={1.4} fill="none" />
          <path d={`M${x + (i % 2 ? 4 : -3)} 108 l -9 4 M${x + (i % 2 ? 4 : -3)} 108 l 9 3 M${x + (i % 2 ? 4 : -3)} 108 l -6 -5 M${x + (i % 2 ? 4 : -3)} 108 l 7 -5 M${x + (i % 2 ? 4 : -3)} 108 l 0 -7`} stroke="#34501F" strokeWidth={1.6} strokeLinecap="round" />
        </g>
      ))}
      <rect x={-10} y={130} width={420} height={180} fill="url(#hpg-ground)" />
      <rect x={-10} y={126} width={420} height={8} fill="#8FB35A" />
      {field.map((b, i) => <HeroBoulder key={i} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} dark={b.cy < 140 ? 0.15 : 0} />)}
      {/* The path climbing between two great boulders to the gateway. */}
      <path d="M150 300 C 172 250, 186 214, 190 188 L 210 188 C 214 214, 228 250, 250 300 Z" fill="url(#hpg-path)" />
      {/* The stone gateway: two granite pillars under a carved lintel, three lamps on it. */}
      <g>
        <rect x={168} y={150} width={11} height={44} fill="url(#hpg-pillar)" />
        <rect x={221} y={150} width={11} height={44} fill="url(#hpg-pillar)" />
        {[158, 168, 178].map(y => <g key={y}><rect x={167} y={y} width={13} height={1.4} fill="rgba(90, 50, 36, 0.5)" /><rect x={220} y={y} width={13} height={1.4} fill="rgba(90, 50, 36, 0.5)" /></g>)}
        <rect x={160} y={140} width={80} height={11} rx={1.5} fill="url(#hpg-pillar)" />
        <rect x={160} y={140} width={80} height={1.6} fill="rgba(255, 240, 214, 0.75)" />
        {[172, 186, 200, 214, 228].map(x => <circle key={x} cx={x} cy={145.5} r={2.6} fill="none" stroke="rgba(110, 66, 48, 0.55)" strokeWidth={0.9} />)}
        <rect x={164} y={136} width={72} height={4.5} fill="#E6BE96" />
        {lamps.map((lit, i) => <Lamp key={i} x={182 + i * 18} y={136} lit={lit} />)}
      </g>
      {/* The two great boulders either side of the path. */}
      <HeroBoulder cx={96} cy={242} rx={92} ry={70} />
      <HeroBoulder cx={312} cy={248} rx={96} ry={72} dark={0.12} />
      <HeroBoulder cx={150} cy={196} rx={30} ry={22} dark={0.1} />
      <HeroBoulder cx={255} cy={200} rx={34} ry={24} dark={0.15} />
      {/* A langur keeping watch from the left boulder. */}
      <g transform="translate(118 168)">
        <path d="M-6 8 C -10 12, -11 18, -8 22" stroke="#958C80" strokeWidth={1.6} fill="none" />
        <path d="M-5 -4 C -9 -2, -10 5, -8 9 C -5 12, 2 12, 4 8 C 5 4, 4 -2, 1 -4 Z" fill="#C9C0B0" />
        <circle cx={0} cy={-7} r={4} fill="#E6DECF" />
        <ellipse cx={1.6} cy={-6.2} rx={2.3} ry={2.8} fill="#1A1614" />
      </g>
    </svg>
  );
}

export interface HampiLevelGateProps {
  config: GameConfig;
}

function RequirementRow({ req, met, onGo }: { req: HampiRequirement; met: boolean; onGo: () => void }) {
  const inner = (
    <>
      <span aria-hidden="true" style={{
        flex: 'none', width: 30, height: 30, borderRadius: 999, display: 'grid', placeItems: 'center',
        background: met ? GOLD : 'rgba(255, 230, 200, 0.06)', border: `1.5px solid ${met ? GOLD_LIGHT : hampiRgba(GOLD, 0.45)}`,
      }}>
        {met ? (
          <svg width={14} height={14} viewBox="0 0 14 14"><path d="M2.5 7.5 L 5.8 10.5 L 11.5 3.5" stroke={STONE_DEEP} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        ) : (
          <svg width={14} height={14} viewBox="0 0 14 14"><path d="M4.5 6.5 V 4.8 C 4.5 2, 9.5 2, 9.5 4.8 V 6.5" stroke={GOLD} strokeWidth={1.6} fill="none" /><rect x={3.2} y={6.2} width={7.6} height={6} rx={1.4} fill={GOLD} /></svg>
        )}
      </span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: 'block', fontFamily: `${HAMPI_DISPLAY}, Georgia, serif`, fontSize: 14, fontWeight: 700, color: met ? GOLD_LIGHT : CREAM, lineHeight: 1.25 }}>{req.name}</span>
        <span style={{ display: 'block', fontSize: 12, color: CREAM_DIM, marginTop: 2, lineHeight: 1.35 }}>{met ? 'Done on this device' : req.detail}</span>
      </span>
      {met ? null : (
        <svg aria-hidden="true" width={16} height={16} viewBox="0 0 16 16" style={{ flex: 'none' }}><path d="M6 3.5 L 10.5 8 L 6 12.5" stroke={GOLD} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      )}
    </>
  );
  if (met) return <div className="hpg-req" data-met="1">{inner}</div>;
  return <button type="button" className="hpg-req" data-met="0" onClick={onGo}>{inner}</button>;
}

export function HampiLevelGate({ config }: HampiLevelGateProps) {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'open' | 'locked'>('checking');
  const [status, setStatus] = useState<{ req: HampiRequirement; met: boolean }[]>([]);

  useEffect(() => {
    setStatus(hampiRequirementStatus(config.id, hasHampiCleanRun));
    setState(resolveHampiLock(
      config.id,
      hasHampiCleanRun,
      new URLSearchParams(window.location.search).get('unlock'),
      process.env.NODE_ENV === 'production',
    ));
  }, [config.id]);

  if (state === 'checking') return <div className="min-h-screen" style={{ background: STONE_DEEP }} />;
  if (state === 'open') return <IsotropyFlowShell key={config.id} config={config} />;

  const copy = hampiLockCopy(config.id);
  const next = status.find(s => !s.met);
  const done = status.filter(s => s.met).length;
  return (
    <div className="hpg-lock" data-testid="hampi-lock" data-level={copy.level}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <Hero lamps={status.map(s => s.met)} />
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className="hpg-mote" aria-hidden="true"
          style={{ left: `${10 + hash(i, 4) * 80}%`, top: `${14 + hash(i, 5) * 40}%`, animationDuration: `${7 + hash(i, 6) * 6}s`, animationDelay: `${-hash(i, 7) * 8}s` }} />
      ))}
      <div style={{ position: 'relative', paddingBottom: 'calc(24px + env(safe-area-inset-bottom))', paddingTop: '46vh' }}>
        <div className="hpg-card">
          <p style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: `${HAMPI_KANNADA}, serif`, fontSize: 20, color: GOLD_LIGHT, lineHeight: 1.4 }}>ಹಂಪಿ</span>
            <span style={{ font: '800 10.5px/1 var(--font-inter), Inter, sans-serif', letterSpacing: '0.2em', textTransform: 'uppercase', color: GOLD }}>
              {copy.eyebrow}
            </span>
          </p>
          <h1 style={{ fontFamily: `${HAMPI_DISPLAY}, Georgia, serif`, fontSize: 'clamp(23px, 6.4vw, 31px)', fontWeight: 700, lineHeight: 1.12, color: CREAM, marginTop: 8, textWrap: 'balance' }}>
            {copy.title}
          </h1>
          <p style={{ fontSize: 14, lineHeight: 1.5, color: 'rgba(248, 235, 208, 0.86)', marginTop: 10 }}>{copy.line}</p>
          <p style={{ font: '800 10px/1 var(--font-inter), Inter, sans-serif', letterSpacing: '0.18em', color: GOLD, marginTop: 16 }}>
            THE THREE LAMPS · {done} OF {status.length} LIT
          </p>
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }} data-testid="hampi-lock-requirements">
            {status.map(s => <RequirementRow key={s.req.name} req={s.req} met={s.met} onGo={() => router.push(s.req.href)} />)}
          </div>
          <p style={{ fontSize: 12, lineHeight: 1.5, color: 'rgba(248, 235, 208, 0.6)', marginTop: 12 }}>{copy.safety}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
            {next ? (
              <button type="button" className="hpg-btn" onClick={() => router.push(next.req.href)}
                style={{ background: GOLD, color: STONE_DEEP, border: 'none', boxShadow: `0 3px 0 ${GOLD_DEEP}, 0 10px 22px ${hampiRgba(GOLD, 0.35)}` }}>
                Go to {next.req.name.split(' · ').pop()}
              </button>
            ) : null}
            <button type="button" className="hpg-btn" onClick={() => router.push('/')}
              style={{ background: 'transparent', color: CREAM, border: `1.5px solid ${hampiRgba(GOLD, 0.55)}` }}>
              {copy.back}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default HampiLevelGate;
