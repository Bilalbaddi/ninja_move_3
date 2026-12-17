'use client';

/**
 * chai-train.tsx — the trains at Kozhikode for the counted Arm Curl levels
 * ("The Chai Stall"), drawn inside ChaiStationWorld's 1600 × 900 canvas.
 *
 *   blue    the seven o'clock train (Level 2, the first arm): long blue
 *           sleeper coaches with cream lines, barred windows with travellers
 *           behind them, a man leaning out of an open door. It stands on the
 *           near track, right behind our platform.
 *   maroon  the train on the other line (Level 2, the second arm): maroon
 *           and cream coaches on the far track, a little smaller.
 *
 * A coach is drawn facing the platform, its rail at (0, 0), 600 long. The
 * motion (rolling in, pulling out) is a CSS transform on the set's group:
 * transform only, nothing filtered, so it stays smooth on a phone.
 */

import React, { useMemo } from 'react';
import { CHAI_DISPLAY } from './chai-fonts';
import { CRIMSON, MarigoldSwag } from './chai-onam';

export const CHAI_TRAIN_CSS = `
@keyframes ct-in-left { 0% { transform: translateX(-1900px); } 100% { transform: translateX(0); } }
@keyframes ct-in-right { 0% { transform: translateX(1900px); } 100% { transform: translateX(0); } }
@keyframes ct-out-right { 0% { transform: translateX(0); } 100% { transform: translateX(2300px); } }
@keyframes ct-rock { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.2px); } }
@keyframes ct-steam { 0% { transform: translate(0, 0) scale(0.5); opacity: 0; } 25% { opacity: 0.55; } 100% { transform: translate(-30px, -70px) scale(1.6); opacity: 0; } }
.ct-in-left { animation: ct-in-left 5.2s cubic-bezier(.12,.55,.25,1) both; }
.ct-in-right { animation: ct-in-right 6s cubic-bezier(.12,.55,.25,1) 1.2s both; }
.ct-out-right { animation: ct-out-right 8s cubic-bezier(.55,0,.85,.55) both; }
.ct-rock { animation: ct-rock 2.8s ease-in-out infinite; }
.ct-idle-steam { transform-box: fill-box; transform-origin: 50% 50%; animation: ct-steam 3.6s ease-out var(--d, 0s) infinite both; }
@media (prefers-reduced-motion: reduce) {
  .ct-in-left, .ct-in-right, .ct-out-right { animation-duration: 0.01s !important; animation-delay: 0s !important; }
  .ct-rock, .ct-idle-steam { animation: none !important; }
}
`;

export type TrainLivery = 'blue' | 'maroon';

interface Livery {
  body: string;
  bodyTop: string;
  bodyLow: string;
  band: string;
  line: string;
  frame: string;
  roof: string;
  roofRib: string;
  plate: string;
  plateInk: string;
}

const LIVERY: Readonly<Record<TrainLivery, Livery>> = Object.freeze({
  blue: {
    body: '#28568A', bodyTop: '#3A6FA8', bodyLow: '#1D426D', band: '#E9DAA6', line: '#F3E7BC', frame: '#5D86B4',
    roof: '#A3ABB0', roofRib: '#7D868C', plate: '#F4ECD2', plateInk: '#1D2B3D',
  },
  maroon: {
    body: '#7C2533', bodyTop: '#963343', bodyLow: '#5C1A25', band: '#EADCB6', line: '#F6EBCB', frame: '#B05A64',
    roof: '#9DA2A2', roofRib: '#787E80', plate: '#F4ECD2', plateInk: '#3A1A1E',
  },
});

/** A small seeded random source, so the coaches look the same every time. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const L = 600;
const BODY_TOP = -206;
const BODY_BOT = -40;
const WIN_TOP = -160;
const WIN_H = 44;
const SKINS = ['#8C5A3B', '#6E4329', '#A8714C', '#7A4A30', '#B98A64', '#5E3A24'];
const HAIRS = ['#1E1612', '#2A1E18', '#3B2A20', '#D9D4CB', '#141010'];
const CLOTHES = ['#E8E2D2', '#C9483A', '#3E6FA8', '#E2B23C', '#5B8F4E', '#B05A8C', '#F2EFE6', '#2F3A4A'];

interface Window {
  x: number;
  who: null | { skin: string; hair: string; cloth: string; dx: number; face: boolean; two: boolean };
}

/** One coach, its left end at (x, 0) on the rail. */
function Coach({ x, livery, code, seed, leaning, festive = false, board = false }: {
  x: number; livery: TrainLivery; code: string; seed: number; leaning: boolean;
  /** Onam (Level 3): marigolds along the coach, every window full, hands waving. */
  festive?: boolean;
  /** The Onam Special's board (the middle coach). */
  board?: boolean;
}) {
  const lv = LIVERY[livery];
  const windows = useMemo<Window[]>(() => {
    const r = rng(seed);
    return Array.from({ length: 12 }, (_, i) => ({
      x: 74 + i * 38,
      who: r() < (festive ? 0.9 : 0.62)
        ? {
            skin: SKINS[Math.floor(r() * SKINS.length)],
            hair: HAIRS[Math.floor(r() * HAIRS.length)],
            cloth: CLOTHES[Math.floor(r() * CLOTHES.length)],
            dx: (r() - 0.5) * 8,
            face: r() < 0.55,
            two: r() < 0.25,
          }
        : null,
    }));
  }, [seed, festive]);
  const gid = `ct-body-${livery}`;
  return (
    <g transform={`translate(${x} 0)`}>
      {/* the roof */}
      <path d={`M6 ${BODY_TOP} C 10 ${BODY_TOP - 14} 24 ${BODY_TOP - 20} 46 ${BODY_TOP - 20} L ${L - 46} ${BODY_TOP - 20} C ${L - 24} ${BODY_TOP - 20} ${L - 10} ${BODY_TOP - 14} ${L - 6} ${BODY_TOP} Z`} fill={lv.roof} />
      {Array.from({ length: 14 }, (_, i) => (
        <path key={i} d={`M${40 + i * 38} ${BODY_TOP - 19} L ${40 + i * 38} ${BODY_TOP - 1}`} stroke={lv.roofRib} strokeWidth={1.4} opacity={0.7} />
      ))}
      {[120, 300, 480].map(vx => <ellipse key={vx} cx={vx} cy={BODY_TOP - 21} rx={16} ry={5} fill={lv.roofRib} />)}
      {/* the body */}
      <rect x={4} y={BODY_TOP} width={L - 8} height={BODY_BOT - BODY_TOP} rx={6} fill={`url(#${gid})`} />
      <rect x={4} y={BODY_TOP + 4} width={L - 8} height={4} fill={lv.line} opacity={0.75} />
      <rect x={4} y={WIN_TOP + WIN_H + 12} width={L - 8} height={7} fill={lv.band} />
      <rect x={4} y={WIN_TOP + WIN_H + 24} width={L - 8} height={2.5} fill={lv.line} opacity={0.8} />
      <rect x={4} y={BODY_BOT - 8} width={L - 8} height={8} fill={lv.bodyLow} />
      {/* the windows: barred, with travellers behind them */}
      {windows.map((w, i) => (
        <g key={i}>
          <rect x={w.x - 2} y={WIN_TOP - 2} width={30} height={WIN_H + 4} rx={4} fill={lv.frame} />
          <rect x={w.x} y={WIN_TOP} width={26} height={WIN_H} rx={3} fill="#17202C" />
          {w.who ? (
            <g>
              {w.who.two ? (
                <g opacity={0.8}>
                  <circle cx={w.x + 19 + w.who.dx * 0.3} cy={WIN_TOP + 22} r={6} fill={HAIRS[0]} />
                  <path d={`M${w.x + 11} ${WIN_TOP + WIN_H} C ${w.x + 12} ${WIN_TOP + 30} ${w.x + 26} ${WIN_TOP + 30} ${w.x + 27} ${WIN_TOP + WIN_H} Z`} fill="#3A3A44" />
                </g>
              ) : null}
              <path d={`M${w.x + 2 + w.who.dx} ${WIN_TOP + WIN_H} C ${w.x + 3 + w.who.dx} ${WIN_TOP + 30} ${w.x + 21 + w.who.dx} ${WIN_TOP + 30} ${w.x + 22 + w.who.dx} ${WIN_TOP + WIN_H} Z`} fill={w.who.cloth} opacity={0.9} />
              <circle cx={w.x + 12 + w.who.dx} cy={WIN_TOP + 22} r={7.2} fill={w.who.face ? w.who.skin : '#2A2630'} />
              <path d={`M${w.x + 4.8 + w.who.dx} ${WIN_TOP + 21} C ${w.x + 5 + w.who.dx} ${WIN_TOP + 12} ${w.x + 19 + w.who.dx} ${WIN_TOP + 12} ${w.x + 19.4 + w.who.dx} ${WIN_TOP + 20} C ${w.x + 15 + w.who.dx} ${WIN_TOP + 17} ${w.x + 9 + w.who.dx} ${WIN_TOP + 17} ${w.x + 4.8 + w.who.dx} ${WIN_TOP + 21} Z`} fill={w.who.hair} />
            </g>
          ) : null}
          {festive && w.who && i % 3 === 1 ? (
            <g>
              {/* a hand waving out of the window */}
              <path d={`M${w.x + 18 + w.who.dx * 0.5} ${WIN_TOP + 34} L ${w.x + 30} ${WIN_TOP - 6}`} stroke={w.who.skin} strokeWidth={5} strokeLinecap="round" />
              <circle cx={w.x + 31} cy={WIN_TOP - 9} r={4.4} fill={w.who.skin} />
            </g>
          ) : null}
          {/* the bars, and a little morning sky on the glass */}
          {[10, 20, 30].map(by => (
            <path key={by} d={`M${w.x} ${WIN_TOP + by} L ${w.x + 26} ${WIN_TOP + by}`} stroke="rgba(230, 236, 240, 0.85)" strokeWidth={1.8} />
          ))}
          <path d={`M${w.x + 2} ${WIN_TOP + 3} L ${w.x + 10} ${WIN_TOP + 3} L ${w.x + 3} ${WIN_TOP + 14} Z`} fill="rgba(255, 255, 255, 0.18)" />
        </g>
      ))}
      {/* the doors at each end */}
      {[18, L - 54].map((dx, i) => {
        const open = leaning && i === 1;
        return (
          <g key={dx}>
            <rect x={dx} y={BODY_TOP + 16} width={36} height={BODY_BOT - BODY_TOP - 18} rx={3} fill={open ? '#141A22' : lv.bodyLow} stroke={lv.frame} strokeWidth={2} />
            {open ? (
              <g>
                {/* a traveller leaning out of the open door, holding the rail */}
                <path d={`M${dx + 8} ${BODY_BOT - 4} L ${dx + 10} ${BODY_TOP + 70} C ${dx + 12} ${BODY_TOP + 52} ${dx + 30} ${BODY_TOP + 52} ${dx + 34} ${BODY_TOP + 66} L ${dx + 30} ${BODY_BOT - 4} Z`} fill="#E9E3D3" />
                <circle cx={dx + 26} cy={BODY_TOP + 40} r={10} fill="#8C5A3B" />
                <path d={`M${dx + 16} ${BODY_TOP + 38} C ${dx + 16} ${BODY_TOP + 26} ${dx + 34} ${BODY_TOP + 26} ${dx + 36} ${BODY_TOP + 36} C ${dx + 30} ${BODY_TOP + 33} ${dx + 22} ${BODY_TOP + 33} ${dx + 16} ${BODY_TOP + 38} Z`} fill="#1E1612" />
                <path d={`M${dx + 30} ${BODY_TOP + 70} L ${dx + 44} ${BODY_TOP + 52}`} stroke="#8C5A3B" strokeWidth={6} strokeLinecap="round" />
                <path d={`M${dx + 40} ${BODY_TOP + 30} L ${dx + 40} ${BODY_BOT - 10}`} stroke="#C9CED2" strokeWidth={3} />
              </g>
            ) : (
              <rect x={dx + 8} y={BODY_TOP + 28} width={20} height={30} rx={3} fill="#17202C" />
            )}
            {/* the footboard */}
            <rect x={dx - 2} y={BODY_BOT + 2} width={40} height={6} fill="#3A3A3E" />
          </g>
        );
      })}
      {/* the coach's plate (and on the Onam Special's middle coach, its board) */}
      {board ? (
        <g transform={`translate(${L / 2} ${BODY_TOP + 29})`}>
          <rect x={-104} y={-15} width={208} height={26} rx={4} fill="#FFF8E6" stroke={CRIMSON} strokeWidth={2} />
          <text x={-6} y={4.5} textAnchor="end" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={15} fill={CRIMSON}>ഓണം സ്പെഷ്യൽ</text>
          <text x={4} y={4.5} textAnchor="start" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={13} letterSpacing={1} fill={lv.plateInk}>ONAM SPECIAL</text>
        </g>
      ) : (
        <g transform={`translate(${L / 2} ${BODY_TOP + 30})`}>
          <rect x={-30} y={-13} width={60} height={22} rx={4} fill={lv.plate} stroke={lv.plateInk} strokeWidth={1.5} />
          <text x={0} y={4} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={15} fill={lv.plateInk}>{code}</text>
        </g>
      )}
      {festive ? (
        <g>
          {/* marigolds strung along the coach under the roof */}
          {[0, 1, 2, 3].map(k => (
            <MarigoldSwag key={k} x0={14 + k * 143} y0={BODY_TOP + 6} x1={14 + (k + 1) * 143} y1={BODY_TOP + 6} sag={9} r={5.4} tassels={k === 0 || k === 3} />
          ))}
        </g>
      ) : null}
      {/* the underframe, the bogies and their wheels on the rail */}
      <rect x={30} y={BODY_BOT} width={L - 60} height={16} fill="#25272B" />
      {[90, 230, 370].map(bx => <rect key={bx} x={bx} y={BODY_BOT + 8} width={70} height={14} rx={2} fill="#1A1C1F" />)}
      {[60, L - 160].map(bx => (
        <g key={bx}>
          <rect x={bx} y={-26} width={100} height={12} rx={3} fill="#2F3134" />
          {[18, 82].map(wx => (
            <g key={wx}>
              <circle cx={bx + wx} cy={-10} r={11} fill="#1C1D20" />
              <circle cx={bx + wx} cy={-10} r={4} fill="#6B6F75" />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

/**
 * A rake of three coaches standing on a track at (0, railY), scaled for its
 * distance. `motion`: 'arrive' rolls it in, 'leave' pulls it out, 'stand' is
 * still (and rocks a hair, as a standing train does when people climb in).
 */
export function TrainSet({ livery, railY, scale = 1, motion, from = 'left', festive = false }: {
  livery: TrainLivery; railY: number; scale?: number; motion: 'arrive' | 'stand' | 'leave'; from?: 'left' | 'right';
  /** The Onam Special (Level 3): garlanded, full, waving. */
  festive?: boolean;
}) {
  const lv = LIVERY[livery];
  const codes = livery === 'blue' ? ['S4', 'S5', 'S6'] : ['D2', 'D3', 'D4'];
  const cls = motion === 'leave' ? 'ct-out-right' : motion === 'arrive' ? (from === 'left' ? 'ct-in-left' : 'ct-in-right') : undefined;
  return (
    <g transform={`translate(0 ${railY}) scale(${scale})`}>
      <defs>
        <linearGradient id={`ct-body-${livery}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lv.bodyTop} />
          <stop offset="0.45" stopColor={lv.body} />
          <stop offset="1" stopColor={lv.bodyLow} />
        </linearGradient>
      </defs>
      {/* its shadow on the ballast */}
      <rect x={-200} y={-6} width={2200} height={12} fill="rgba(30, 22, 16, 0.28)" />
      <g className={cls}>
        <g className={motion === 'stand' ? 'ct-rock' : undefined}>
          {[-120, 500, 1120].map((cx, i) => (
            <g key={cx}>
              <Coach x={cx} livery={livery} code={codes[i]} seed={(livery === 'blue' ? 7 : 31) + i * 13} leaning={i === 1} festive={festive} board={festive && i === 1} />
              {/* the bellows between coaches */}
              {i < 2 ? <rect x={cx + L - 6} y={BODY_TOP + 20} width={32} height={BODY_BOT - BODY_TOP - 30} fill="#2A2A2E" /> : null}
            </g>
          ))}
        </g>
      </g>
    </g>
  );
}
