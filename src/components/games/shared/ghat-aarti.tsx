'use client';

/**
 * ghat-aarti.tsx — what Level 2 (The Lamp Lighter's Walk) adds to the evening
 * on the ghats. The story (Build Spec B1, Level 2): "The priest hands you a
 * burning taper. Walk along the river the way you walk every day, and the
 * lamps light as you pass between the two posts. Walk the path twice; the
 * river remembers your better walk."
 *
 *   Pujari        the priest on his wooden chowki at the start of the path,
 *                 backlit by the last of the sky and lit from the front by
 *                 the five-wick lamp he holds. He waves it slowly while you
 *                 walk and in full circles of aarti at the end.
 *   TaperFlame    the flame he hands you: it leaves his lamp when you stand
 *                 at the start, travels with you along the path with a trail
 *                 of sparks, and bursts into each lamp post as you pass it.
 *                 Drawn on its own canvas over the camera window.
 *   StoryCaption  the story moment, said once as the ghat is revealed.
 *   ScoredEnding  "The lamps are lit." with both walks and the better one
 *                 garlanded (shown only after the last walk: never a race).
 *
 * Positions are screen pixels in the layer's box. Never interactive. Nothing
 * here counts anything: every number shown is the engine's own.
 */
import React, { useEffect, useRef } from 'react';
import { BRASS, BRASS_LIGHT, CREAM, CREAM_DIM, MARIGOLD, MARIGOLD_LIGHT, SAFFRON, rgba } from '@/lib/walk-speed/ghat-palette';
import type { WalkResultView } from '@/lib/walk-speed/walk-round';
import { GHAT_BODY, GHAT_DEVANAGARI, GHAT_DISPLAY } from './ghat-fonts';
import { DiyaSvg } from './ghat-world';

export const GHAT_AARTI_CSS = `
@keyframes ga-wave { 0%, 100% { transform: rotate(-9deg); } 50% { transform: rotate(7deg); } }
@keyframes ga-bob { 0%, 100% { transform: translateY(-3px); } 50% { transform: translateY(3px); } }
@keyframes ga-circle-x { 0%, 100% { transform: translateX(-9px); } 50% { transform: translateX(9px); } }
@keyframes ga-circle-y { 0%, 100% { transform: translateY(-9px); } 50% { transform: translateY(9px); } }
@keyframes ga-flicker { 0%, 100% { opacity: 0.9; } 30% { opacity: 1; } 60% { opacity: 0.78; } 80% { opacity: 0.96; } }
@keyframes ga-smoke { 0% { transform: translate(0, 0) scale(0.6); opacity: 0; } 15% { opacity: 0.5; } 100% { transform: translate(var(--ga-sx), -46px) scale(1.8); opacity: 0; } }
@keyframes ga-cap-in { 0% { opacity: 0; transform: translateY(10px); letter-spacing: 0.02em; } 18% { opacity: 1; transform: translateY(0); } 82% { opacity: 1; } 100% { opacity: 0; transform: translateY(-6px); } }
@keyframes ga-plaque { 0% { opacity: 0; transform: translateY(8px) scale(0.94); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes ga-crown { 0% { transform: scale(0) rotate(-30deg); } 70% { transform: scale(1.15) rotate(4deg); } 100% { transform: scale(1) rotate(0deg); } }
.ga-wave { transform-box: view-box; transform-origin: 72px 74px; animation: ga-wave 4.8s ease-in-out infinite; }
.ga-wave.ga-aarti { animation-duration: 2.2s; }
.ga-circle-x { animation: ga-circle-x 1.6s ease-in-out infinite; }
.ga-circle-y { animation: ga-circle-y 1.6s ease-in-out -0.4s infinite; }
.ga-still { animation: none; }
.ga-flicker { animation: ga-flicker 0.7s ease-in-out infinite; }
.ga-smoke { transform-box: fill-box; animation: ga-smoke 3.6s ease-out infinite; }
.ga-cap { animation: ga-cap-in 6.2s ease-out both; }
.ga-plaque { animation: ga-plaque 0.6s cubic-bezier(.2,.8,.3,1.1) both; }
.ga-crown { animation: ga-crown 0.7s cubic-bezier(.2,.8,.3,1.2) both; }
@media (prefers-reduced-motion: reduce) {
  .ga-wave, .ga-circle-x, .ga-circle-y, .ga-flicker, .ga-smoke, .ga-crown, .ga-plaque { animation: none !important; }
  .ga-cap { animation-duration: 6.2s; }
}
`;

// ───────────────────────────────────────────────────────────────────────────
// The priest
// ───────────────────────────────────────────────────────────────────────────

export interface PujariProps {
  /** Where his feet stand (the chowki's top), screen px. */
  x: number;
  baseY: number;
  /** His height, feet to crown, px. */
  height: number;
  /** +1 faces right on screen, −1 left (towards the path). */
  facing: 1 | -1;
  /** The ending: full circles of aarti. */
  aarti: boolean;
}

/** Where the lamp in his hand is, screen px, for the flame to leave from. */
export function pujariLampAt(p: Pick<PujariProps, 'x' | 'baseY' | 'height' | 'facing'>): { x: number; y: number } {
  const k = p.height / 186;
  // The lamp sits at (104, 80) in the 120 × 240 drawing whose feet are at y 222.
  return { x: p.x + p.facing * (104 - 60) * k, y: p.baseY - (222 - 80) * k };
}

/** The priest on his chowki, holding the five-wick lamp: backlit, lit from the front by his own flames. */
export function Pujari({ x, baseY, height, facing, aarti }: PujariProps) {
  // The drawing: 120 × 240, feet at y 222, crown at y 33 (186 units of person).
  const k = height / 186;
  const w = 120 * k;
  const h = 240 * k;
  const left = x - 60 * k;
  const top = baseY - 222 * k;
  return (
    <div
      aria-hidden="true"
      className="absolute pointer-events-none"
      style={{ left, top, width: w, height: h, transform: facing < 0 ? 'scaleX(-1)' : undefined, transformOrigin: '50% 50%' }}
    >
      <svg width={w} height={h} viewBox="0 0 120 240" style={{ overflow: 'visible', display: 'block' }}>
        <defs>
          <linearGradient id="gaSkin" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1C0E1A" />
            <stop offset="0.55" stopColor="#4A2422" />
            <stop offset="1" stopColor="#8A4A30" />
          </linearGradient>
          <linearGradient id="gaDhoti" x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0" stopColor="#4A1A12" />
            <stop offset="0.5" stopColor="#9A3C14" />
            <stop offset="1" stopColor="#E0792A" />
          </linearGradient>
          <linearGradient id="gaShawl" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5A1418" />
            <stop offset="0.6" stopColor="#B8341E" />
            <stop offset="1" stopColor="#F07A2E" />
          </linearGradient>
          <linearGradient id="gaWood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6A3A26" />
            <stop offset="1" stopColor="#2A140E" />
          </linearGradient>
          <linearGradient id="gaBrass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#7A5A1E" />
            <stop offset="0.45" stopColor="#F2D68C" />
            <stop offset="1" stopColor="#7A5A1E" />
          </linearGradient>
          <radialGradient id="gaLampGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FFF2C8" stopOpacity="0.95" />
            <stop offset="0.22" stopColor="#FFC060" stopOpacity="0.55" />
            <stop offset="0.6" stopColor="#FF8A2A" stopOpacity="0.16" />
            <stop offset="1" stopColor="#FF7A1A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="gaFlame" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFBEA" />
            <stop offset="0.5" stopColor="#FFD36E" />
            <stop offset="1" stopColor="#FF7A1A" />
          </linearGradient>
        </defs>

        {/* The light his lamp throws on the stone. */}
        <ellipse cx="86" cy="226" rx="54" ry="7" fill="rgba(255,170,90,0.28)" />

        {/* The chowki: a low wooden platform with turned legs. */}
        <rect x="12" y="221" width="96" height="7" rx="1.5" fill="url(#gaWood)" />
        <rect x="12" y="221" width="96" height="1.2" fill="rgba(255,200,140,0.5)" />
        <rect x="18" y="228" width="5" height="10" fill="#24120C" />
        <rect x="97" y="228" width="5" height="10" fill="#24120C" />

        {/* Feet. */}
        <path d="M49 221 L 49 214 L 58 214 L 64 221 Z" fill="#2A1418" />
        <path d="M62 221 L 62 214 L 71 214 L 78 221 Z" fill="#3E1E1E" />

        {/* The dhoti: saffron cotton, pleated in front. */}
        <path d="M46 120 C 44 150, 40 190, 44 216 L 80 216 C 82 190, 78 150, 74 120 Z" fill="url(#gaDhoti)" />
        <path d="M66 124 C 68 150, 70 186, 72 214" stroke="rgba(40,10,6,0.45)" strokeWidth="1.4" fill="none" />
        <path d="M70 126 C 73 152, 75 186, 77 214" stroke="rgba(255,200,130,0.35)" strokeWidth="1" fill="none" />
        <path d="M46 120 L 74 120 L 74 126 L 46 127 Z" fill="#6A2410" />

        {/* The far arm, holding the small brass bell. */}
        <path d="M48 72 C 42 88, 40 104, 42 124" stroke="#24121A" strokeWidth="8" strokeLinecap="round" fill="none" />
        <path d="M37 126 C 37 120, 47 120, 47 126 L 48 134 L 36 134 Z" fill="url(#gaBrass)" />
        <circle cx="42" cy="136" r="1.8" fill="#7A5A1E" />

        {/* The torso: bare, with the sacred thread across it. */}
        <path d="M44 68 C 42 88, 44 108, 46 122 L 74 122 C 77 106, 79 86, 76 68 C 68 62, 52 62, 44 68 Z" fill="url(#gaSkin)" />
        <path d="M74 70 C 66 90, 56 106, 48 120" stroke="rgba(255,240,210,0.7)" strokeWidth="1" fill="none" />

        {/* The angavastram over the far shoulder, falling down the back. */}
        <path d="M42 66 C 52 62, 60 64, 64 70 C 58 84, 50 98, 40 112 C 38 96, 38 80, 42 66 Z" fill="url(#gaShawl)" />
        <path d="M42 66 C 52 62, 60 64, 64 70" stroke="rgba(255,190,120,0.6)" strokeWidth="1" fill="none" />

        {/* Neck and head: the shikha tuft at the crown, tilak on the brow. */}
        <rect x="55" y="54" width="10" height="12" rx="3" fill="#3A1C1E" />
        <ellipse cx="60" cy="45" rx="11" ry="12.5" fill="url(#gaSkin)" />
        <path d="M51 38 C 50 33, 55 31, 58 33" stroke="#120A10" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M68 38 L 68 44 M70.5 38 L 70.5 44" stroke="#F4E6C8" strokeWidth="1" />
        <path d="M69.2 40 L 69.2 45" stroke="#D2471F" strokeWidth="1.2" />
        <path d="M71 47 L 73 49 L 70 50" stroke="#2A1416" strokeWidth="1.1" fill="none" strokeLinecap="round" />

        {/* The near arm and the five-wick lamp, waving in slow circles. */}
        <g className={aarti ? 'ga-wave ga-aarti' : 'ga-wave'}>
          <path d="M72 74 C 80 84, 86 94, 90 100 C 94 94, 98 88, 102 84" stroke="#4A2422" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <g className={aarti ? 'ga-circle-x' : 'ga-still'}>
            <g className={aarti ? 'ga-circle-y' : 'ga-still'}>
              <circle cx="104" cy="74" r="36" fill="url(#gaLampGlow)" className="ga-flicker" />
              <path d="M102 84 L 102 92" stroke="url(#gaBrass)" strokeWidth="3" strokeLinecap="round" />
              <path d="M90 80 C 92 87, 116 87, 118 80 Z" fill="url(#gaBrass)" />
              <ellipse cx="104" cy="80" rx="14" ry="2.6" fill="#C9A045" />
              {[93, 98.5, 104, 109.5, 115].map((fx, i) => (
                <g key={fx} className="ga-flicker" style={{ animationDelay: `${i * 0.13}s` }}>
                  <path d={`M${fx} 79 C ${fx + 3} ${74 - (i % 2) * 2}, ${fx + 1} ${69 - (i % 2) * 2}, ${fx} ${66 - (i === 2 ? 3 : 0)} C ${fx - 1} ${69 - (i % 2) * 2}, ${fx - 3} ${74 - (i % 2) * 2}, ${fx} 79 Z`} fill="url(#gaFlame)" />
                </g>
              ))}
              {[0, 1, 2].map(i => (
                <circle key={i} cx={98 + i * 6} cy="62" r="2.4" fill="rgba(255,230,210,0.35)" className="ga-smoke"
                  style={{ animationDelay: `${-i * 1.2}s`, ['--ga-sx' as string]: `${(i - 1) * 6}px` }} />
              ))}
            </g>
          </g>
        </g>

        {/* A rim of the sky's rose light on his back. */}
        <path d="M44 68 C 42 88, 44 108, 46 122 M49 34 C 46 40, 47 50, 52 55" stroke={rgba('#E8A0B0', 0.5)} strokeWidth="1" fill="none" />
      </svg>
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// The flame the walker carries
// ───────────────────────────────────────────────────────────────────────────

/** Where the flame should be this frame, screen px; `s` is its size. */
export interface FlamePoint {
  x: number;
  y: number;
  s: number;
}

/** A burst of sparks: when the flame lights a lamp post. */
export interface FlameBurst extends FlamePoint {
  key: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  r: number;
  hot: boolean;
}

export interface TaperFlameProps {
  /** Updated every frame by the layer: where the walker's flame should be, or null when unseen. */
  sourceRef: React.MutableRefObject<FlamePoint | null>;
  /** Where the flame comes from and goes back to: the priest's lamp. */
  home: FlamePoint | null;
  /** The walker carries the flame (at the start, during the bell and the walk). */
  active: boolean;
  /** The latest burst (a lamp post catching). */
  burst: FlameBurst | null;
}

/** The taper's flame and its sparks, on a canvas over the whole layer. */
export function TaperFlame({ sourceRef, home, active, burst }: TaperFlameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ active, home });
  live.current = { active, home };
  const sparksRef = useRef<Spark[]>([]);
  const lastBurst = useRef<number | null>(null);

  useEffect(() => {
    if (!burst || burst.key === lastBurst.current) return;
    lastBurst.current = burst.key;
    const sp = sparksRef.current;
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = burst.s * (2 + Math.random() * 6);
      sp.push({ x: burst.x, y: burst.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - burst.s * 2, life: 0.7 + Math.random() * 0.8, age: 0, r: burst.s * (0.05 + Math.random() * 0.09), hot: Math.random() < 0.4 });
    }
    if (sp.length > 400) sp.splice(0, sp.length - 400);
  }, [burst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let dpr = 1;
    const head = { x: 0, y: 0, s: 0, a: 0, vx: 0 };
    let wasActive = false;
    let spawnAcc = 0;

    const fit = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const drawFlame = (x: number, y: number, s: number, a: number, t: number) => {
      if (a <= 0.01 || s <= 0.5) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, s * 2.6);
      glow.addColorStop(0, 'rgba(255, 240, 190, 0.9)');
      glow.addColorStop(0.25, 'rgba(255, 180, 80, 0.45)');
      glow.addColorStop(0.6, 'rgba(255, 120, 40, 0.12)');
      glow.addColorStop(1, 'rgba(255, 100, 30, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - s * 2.6, y - s * 2.6, s * 5.2, s * 5.2);
      const fl = 1 + Math.sin(t * 0.021) * 0.07 + Math.sin(t * 0.047) * 0.05;
      const lean = Math.sin(t * 0.013) * s * 0.08 - head.vx * 0.02;
      const fh = s * 1.15 * fl;
      const fw = s * 0.42;
      const g = ctx.createLinearGradient(0, y - fh, 0, y + fw * 0.4);
      g.addColorStop(0, 'rgba(255, 252, 235, 1)');
      g.addColorStop(0.45, 'rgba(255, 210, 110, 1)');
      g.addColorStop(1, 'rgba(255, 110, 30, 0.95)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + lean, y - fh);
      ctx.bezierCurveTo(x + fw * 0.9 + lean * 0.4, y - fh * 0.45, x + fw, y + fw * 0.2, x, y + fw * 0.45);
      ctx.bezierCurveTo(x - fw, y + fw * 0.2, x - fw * 0.9 + lean * 0.4, y - fh * 0.45, x + lean, y - fh);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 248, 0.9)';
      ctx.beginPath();
      ctx.ellipse(x + lean * 0.3, y - fh * 0.12, fw * 0.32, fh * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const { active: on, home: hm } = live.current;
      const src = sourceRef.current;
      if (on && !wasActive) {
        // The priest hands the flame over: it leaves his lamp.
        if (hm) { head.x = hm.x; head.y = hm.y; head.s = hm.s; }
        else if (src) { head.x = src.x; head.y = src.y; head.s = src.s; }
        head.a = hm ? 1 : 0;
      }
      wasActive = on;
      const target = on ? src : null;
      if (target && head.a <= 0.02) {
        // Not showing yet (no lamp to come from, or faded out while unseen): start at the walker, never streak in from elsewhere.
        head.x = target.x;
        head.y = target.y;
        head.s = target.s;
      }
      if (target) {
        const k = 1 - Math.exp(-dt / 0.11);
        const nx = head.x + (target.x - head.x) * k;
        head.vx = (nx - head.x) / Math.max(1e-3, dt);
        head.x = nx;
        head.y += (target.y - head.y) * k;
        head.s += (target.s - head.s) * (1 - Math.exp(-dt / 0.3));
        head.a = Math.min(1, head.a + dt * 3);
      } else {
        head.vx = 0;
        head.a = Math.max(0, head.a - dt * (on ? 1.5 : 2.5));
      }

      // Sparks off the flame, more of them as it moves.
      const sp = sparksRef.current;
      if (!reduce && head.a > 0.2 && head.s > 1) {
        spawnAcc += dt * (14 + Math.min(40, Math.abs(head.vx) / Math.max(4, head.s) * 6));
        while (spawnAcc >= 1) {
          spawnAcc -= 1;
          sp.push({
            x: head.x + (Math.random() - 0.5) * head.s * 0.5,
            y: head.y - head.s * 0.3,
            vx: -head.vx * 0.12 + (Math.random() - 0.5) * head.s * 1.2,
            vy: -head.s * (1.2 + Math.random() * 2.2),
            life: 0.5 + Math.random() * 0.7,
            age: 0,
            r: head.s * (0.04 + Math.random() * 0.07),
            hot: Math.random() < 0.3,
          });
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sp.length - 1; i >= 0; i--) {
        const p = sp[i];
        p.age += dt;
        if (p.age >= p.life) { sp.splice(i, 1); continue; }
        p.vy += -9 * dt;
        p.vx *= 1 - dt * 1.6;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const t = 1 - p.age / p.life;
        const r = Math.max(0.6, p.r * (0.6 + t * 0.6));
        ctx.fillStyle = p.hot ? `rgba(255, 246, 210, ${(t * 0.95).toFixed(3)})` : `rgba(255, ${Math.round(150 + t * 70)}, ${Math.round(60 + t * 40)}, ${(t * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      drawFlame(head.x, head.y, head.s, head.a, now);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [sourceRef]);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute left-0 top-0 pointer-events-none" />;
}

// ───────────────────────────────────────────────────────────────────────────
// The story moment, said once as the ghat appears
// ───────────────────────────────────────────────────────────────────────────

export function StoryCaption({ title, line, y, compact, glyph = 'दीप' }: { title: string; line: string; y: number; compact: boolean; glyph?: string }) {
  return (
    <div className="ga-cap absolute left-0 right-0 flex justify-center pointer-events-none" style={{ top: y, zIndex: 20, padding: '0 16px' }} aria-hidden="true">
      <div style={{ textAlign: 'center', maxWidth: 720 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <span style={{ height: 1, width: compact ? 40 : 70, background: `linear-gradient(90deg, transparent, ${rgba(BRASS_LIGHT, 0.8)})` }} />
          <span style={{ fontFamily: GHAT_DEVANAGARI, fontSize: compact ? 18 : 24, color: MARIGOLD, textShadow: `0 0 18px ${rgba(SAFFRON, 0.8)}` }}>{glyph}</span>
          <span style={{ height: 1, width: compact ? 40 : 70, background: `linear-gradient(270deg, transparent, ${rgba(BRASS_LIGHT, 0.8)})` }} />
        </div>
        <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 26 : 'clamp(30px, 4vw, 52px)', lineHeight: 1.05, color: CREAM, textShadow: `0 0 30px ${rgba(SAFFRON, 0.55)}, 0 2px 14px rgba(0,0,0,0.6)` }}>
          {title}
        </div>
        {!compact ? (
          <div style={{ marginTop: 6, fontFamily: GHAT_DISPLAY, fontStyle: 'italic', fontWeight: 600, fontSize: 'clamp(15px, 1.7vw, 21px)', color: CREAM_DIM, textShadow: '0 2px 10px rgba(0,0,0,0.6)' }}>
            {line}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// The ending of a scored level
// ───────────────────────────────────────────────────────────────────────────

const WOOD = 'linear-gradient(170deg, rgba(58, 22, 30, 0.88) 0%, rgba(30, 12, 24, 0.92) 100%)';
const BRASS_RING = `0 0 0 1.5px ${rgba(BRASS, 0.95)}, 0 0 0 4px rgba(24, 8, 16, 0.75), 0 0 0 5px ${rgba(BRASS_LIGHT, 0.35)}, 0 16px 34px rgba(8, 2, 10, 0.5)`;

/** A marigold garland crown over the walk that counts. */
export function Garland({ w }: { w: number }) {
  return (
    <svg width={w} height={w * 0.3} viewBox="0 0 100 30" className="ga-crown" style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
      <path d="M4 6 C 30 30, 70 30, 96 6" stroke="#3E6B2E" strokeWidth="1.4" fill="none" />
      {Array.from({ length: 11 }, (_, i) => {
        const t = i / 10;
        const x = 4 + 92 * t;
        const y = 6 + Math.sin(Math.PI * t) * 17;
        return <circle key={i} cx={x} cy={y} r={i % 2 ? 4.2 : 5} fill={i % 3 === 0 ? SAFFRON : MARIGOLD} />;
      })}
    </svg>
  );
}

export interface ScoredEndingProps {
  /** The walks read, in order. */
  results: WalkResultView[];
  /** The walks the level asked for. */
  walksNeeded: number;
  completed: boolean;
  compact: boolean;
}

/** "The lamps are lit." — both walks, the better one garlanded: the river remembers it. */
export function ScoredEnding({ results, walksNeeded, completed, compact }: ScoredEndingProps) {
  let best = -1;
  results.forEach((r, i) => { if (best < 0 || r.speedMps > results[best].speedMps + 1e-9) best = i; });
  const line = !completed
    ? 'The camera could not read a whole walk. Your report shows what to change.'
    : results.length >= walksNeeded
      ? 'The river remembers your better walk.'
      : 'One walk was read; the river remembers it.';
  return (
    <div className="flex justify-center pointer-events-none" role="status" aria-live="polite">
      <div
        className="go-pop"
        style={{
          display: 'flex', alignItems: 'center', gap: compact ? 12 : 18, flexWrap: 'wrap', justifyContent: 'center',
          padding: compact ? '10px 16px 12px' : '14px 26px 16px', borderRadius: 22, maxWidth: 900,
          background: WOOD, boxShadow: BRASS_RING, backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
        }}
      >
        <div style={{ minWidth: 0, textAlign: 'left' }}>
          <div style={{ display: 'flex', gap: 3, marginBottom: 2 }}>
            {[0, 1, 2].map(i => <div key={i} className="go-glow" style={{ animationDelay: `${i * 0.4}s` }}><DiyaSvg s={compact ? 16 : 20} lit={completed} /></div>)}
          </div>
          <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 26 : 'clamp(28px, 3.4vw, 44px)', lineHeight: 1.02, color: CREAM, textShadow: `0 0 26px ${rgba(SAFFRON, 0.6)}` }}>
            {completed ? 'The lamps are lit.' : 'Not read this time.'}
          </div>
          <div style={{ marginTop: 3, fontFamily: GHAT_DISPLAY, fontStyle: 'italic', fontWeight: 600, fontSize: compact ? 15 : 'clamp(15px, 1.7vw, 21px)', lineHeight: 1.2, color: CREAM_DIM, maxWidth: 360 }}>
            {line}
          </div>
        </div>
        {results.length > 0 ? (
          <div style={{ display: 'flex', gap: compact ? 8 : 12 }}>
            {Array.from({ length: Math.max(walksNeeded, results.length) }, (_, i) => {
              const r = results[i];
              const isBest = i === best && results.length > 1;
              return (
                <div key={i} className="ga-plaque" style={{ animationDelay: `${0.25 + i * 0.18}s`, position: 'relative', paddingTop: isBest ? (compact ? 12 : 16) : 0 }}>
                  {isBest ? <div style={{ position: 'absolute', left: '50%', top: 0, transform: 'translateX(-50%)', width: compact ? 74 : 96 }}><Garland w={compact ? 74 : 96} /></div> : null}
                  <div
                    style={{
                      minWidth: compact ? 86 : 112, padding: compact ? '7px 10px 8px' : '9px 14px 10px', borderRadius: 14, textAlign: 'center',
                      background: isBest ? `linear-gradient(180deg, ${rgba(MARIGOLD, 0.22)}, rgba(40, 14, 22, 0.6))` : 'rgba(30, 12, 24, 0.55)',
                      boxShadow: `0 0 0 1.2px ${rgba(isBest ? MARIGOLD : BRASS, isBest ? 0.95 : 0.55)}${isBest ? `, 0 0 22px ${rgba(SAFFRON, 0.35)}` : ''}`,
                    }}
                  >
                    <div style={{ fontFamily: GHAT_BODY, fontSize: compact ? 9.5 : 10.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: isBest ? MARIGOLD_LIGHT : CREAM_DIM }}>
                      Walk {i + 1}{isBest ? ' · counts' : ''}
                    </div>
                    {r ? (
                      <>
                        <div style={{ fontFamily: GHAT_DISPLAY, fontWeight: 700, fontSize: compact ? 24 : 30, lineHeight: 1.05, color: CREAM, fontVariantNumeric: 'lining-nums tabular-nums', fontFeatureSettings: '"lnum" 1, "tnum" 1' }}>
                          {r.speedMps.toFixed(2)}<span style={{ fontSize: '0.5em', marginLeft: 3, color: CREAM_DIM }}>m/s</span>
                        </div>
                        <div style={{ fontFamily: GHAT_BODY, fontSize: compact ? 10.5 : 11.5, color: CREAM_DIM, fontVariantNumeric: 'tabular-nums' }}>
                          {r.timeSec.toFixed(2)} s · {r.stops === 0 ? 'no stops' : r.stops === 1 ? '1 stop' : `${r.stops} stops`}
                        </div>
                      </>
                    ) : (
                      <div style={{ fontFamily: GHAT_DISPLAY, fontStyle: 'italic', fontSize: compact ? 15 : 17, color: CREAM_DIM, padding: '6px 0' }}>not read</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
