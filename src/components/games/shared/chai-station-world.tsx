'use client';

/**
 * ChaiStationWorld — the platform at Kozhikode railway station in the first
 * light of morning, behind the camera window, for every Arm Curl level ("The
 * Chai Stall").
 *
 * One SVG, painted back to front: a sky going from cool morning blue to the
 * peach of sunrise, the low sun in the haze, the Western Ghats in layers of
 * blue mist, coconut palms and banana plants with red-tiled Kerala roofs among
 * them, the overhead line masts and their wires, two tracks on their ballast,
 * then our platform: its yellow edge line, the cast-iron columns and the
 * underside of the long roof, the yellow station board in Malayalam, Hindi and
 * English, a porter in his red shirt resting on a luggage trolley, a dog
 * asleep, a bench, and crows on the wires. It is drawn for a 1600 × 900 canvas
 * anchored at the bottom, so a phone on its side sees the middle and a laptop
 * the whole platform.
 *
 * Level 1 (before the first train): the platform is quiet. `trainComing`
 * brings the headlight of the first train round the far curve at the end.
 *
 * Only transform/opacity CSS loops move here (crows, drifting mist, the sun's
 * haze, the train's light): no filters in anything that animates.
 */

import React, { useMemo } from 'react';
import { CHAI_DISPLAY } from './chai-fonts';
import { GHAT_DEVANAGARI } from './ghat-fonts';
import { INK, LATERITE, LEAF_DEEP, RAIL_YELLOW, TILE, rgba } from './chai-palette';
import { TrainSet } from './chai-train';
import { MarigoldSwag, OnamBanner, PookalamArt, Thoranam } from './chai-onam';

/** A small seeded random source, so the grove is the same every time. */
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

export const CHAI_WORLD_CSS = `
@keyframes cs-world-in { from { opacity: 0; transform: scale(1.035); } to { opacity: 1; transform: scale(1); } }
@keyframes cs-mist { 0% { transform: translateX(0); } 100% { transform: translateX(-160px); } }
@keyframes cs-mist-b { 0% { transform: translateX(0); } 100% { transform: translateX(140px); } }
@keyframes cs-haze { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
@keyframes cs-crow { 0% { transform: translate(-120px, 0); } 100% { transform: translate(1760px, -60px); } }
@keyframes cs-flap { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(-0.55); } }
@keyframes cs-frond { 0%, 100% { transform: rotate(-1.4deg); } 50% { transform: rotate(1.6deg); } }
@keyframes cs-peck { 0%, 70%, 100% { transform: rotate(0deg); } 80% { transform: rotate(24deg); } 90% { transform: rotate(4deg); } }
@keyframes cs-breathe { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(1.035); } }
@keyframes cs-train { 0% { transform: translateX(-260px) scale(0.55); opacity: 0; } 18% { opacity: 1; } 100% { transform: translateX(120px) scale(1); opacity: 1; } }
@keyframes cs-beam { 0%, 100% { opacity: 0.75; } 50% { opacity: 1; } }
.cs-world { animation: cs-world-in 1.6s cubic-bezier(.2,.7,.2,1) both; }
.cs-mist { animation: cs-mist 46s ease-in-out infinite alternate; }
.cs-mist-b { animation: cs-mist-b 58s ease-in-out infinite alternate; }
.cs-haze { animation: cs-haze 7s ease-in-out infinite; }
.cs-crow { animation: cs-crow 38s linear infinite; }
.cs-crow-2 { animation: cs-crow 52s linear -21s infinite; }
.cs-wing { transform-box: fill-box; transform-origin: 50% 100%; animation: cs-flap 0.42s ease-in-out infinite; }
.cs-frond { transform-box: fill-box; transform-origin: 50% 100%; animation: cs-frond 6.5s ease-in-out infinite; }
.cs-frond-2 { transform-box: fill-box; transform-origin: 50% 100%; animation: cs-frond 8s ease-in-out -3s infinite; }
.cs-peck { transform-box: fill-box; transform-origin: 30% 90%; animation: cs-peck 3.4s ease-in-out infinite; }
.cs-breathe { transform-box: fill-box; transform-origin: 50% 100%; animation: cs-breathe 3.2s ease-in-out infinite; }
.cs-train { transform-box: view-box; transform-origin: 150px 630px; animation: cs-train 7s cubic-bezier(.3,.1,.3,1) both; }
.cs-beam { animation: cs-beam 1.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .cs-mist, .cs-mist-b, .cs-haze, .cs-crow, .cs-crow-2, .cs-wing, .cs-frond, .cs-frond-2, .cs-peck, .cs-breathe, .cs-beam { animation: none !important; }
  .cs-train { animation-duration: 0.01s !important; }
}
`;

/** Seven in the morning (Level 2): the sun up over the Ghats, a clear sky. */
const MORNING_STOPS: [number, string][] = [
  [0, '#6FA6CF'],
  [0.3, '#A2C8DE'],
  [0.52, '#DCE6DE'],
  [0.68, '#F6E6C4'],
  [0.82, '#FBEBCB'],
  [1, '#FFF4DE'],
];

/** Onam (Level 3): a clear afternoon after the monsoon, deep blue overhead, gold at the horizon. */
const ONAM_STOPS: [number, string][] = [
  [0, '#3D82C4'],
  [0.26, '#79B2DC'],
  [0.48, '#C7DFE0'],
  [0.64, '#F6E3B4'],
  [0.8, '#FFD892'],
  [1, '#FFEBC4'],
];

const SKY_STOPS: [number, string][] = [
  [0, '#8FB8CC'],
  [0.28, '#B9D2D6'],
  [0.5, '#E7DFC9'],
  [0.66, '#F9D9AE'],
  [0.8, '#FCE3BC'],
  [1, '#FFF1D6'],
];

/** A coconut palm, its foot at (0, 0): a leaning, ringed trunk and a crown of fronds. */
function Palm({ x, y, h, lean, tone, crown, sway = 0 }: { x: number; y: number; h: number; lean: number; tone: string; crown: string; sway?: number }) {
  const topX = lean * h;
  const midX = lean * h * 0.35;
  const w0 = Math.max(3, h * 0.035);
  const w1 = Math.max(2, h * 0.02);
  const fronds = [-150, -118, -86, -58, -30, -4, 22, 48, 80, 112, 142, 168];
  const frondLen = h * 0.33;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d={`M${-w0} 0 Q ${midX - w0} ${-h * 0.5} ${topX - w1} ${-h} L ${topX + w1} ${-h} Q ${midX + w0} ${-h * 0.5} ${w0} 0 Z`}
        fill={tone}
      />
      <g className={sway % 2 ? 'cs-frond' : 'cs-frond-2'}>
        {fronds.map((deg, i) => {
          const r = (deg * Math.PI) / 180;
          const droop = Math.abs(Math.cos(r)) * 0.55 + 0.25;
          const ex = Math.cos(r) * frondLen;
          const ey = Math.sin(r) * frondLen * 0.55 + frondLen * droop * 0.55;
          const cx = Math.cos(r) * frondLen * 0.55;
          const cy = Math.sin(r) * frondLen * 0.4 - frondLen * 0.18;
          const wd = frondLen * 0.11;
          return (
            <path
              key={i}
              d={`M${topX} ${-h} Q ${topX + cx} ${-h + cy - wd} ${topX + ex} ${-h + ey} Q ${topX + cx} ${-h + cy + wd} ${topX} ${-h} Z`}
              fill={crown}
              opacity={0.92}
            />
          );
        })}
        <circle cx={topX - h * 0.012} cy={-h + h * 0.022} r={h * 0.018} fill={tone} />
        <circle cx={topX + h * 0.016} cy={-h + h * 0.028} r={h * 0.016} fill={tone} />
      </g>
    </g>
  );
}

/** A banana plant, foot at (0, 0): broad torn leaves. */
function Banana({ x, y, s, tone }: { x: number; y: number; s: number; tone: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={tone}>
      <path d="M-4 0 L -3 -60 L 3 -60 L 4 0 Z" />
      <path d="M0 -58 C -20 -82 -58 -86 -78 -70 C -52 -72 -26 -64 0 -54 Z" />
      <path d="M0 -60 C 18 -90 54 -98 76 -84 C 50 -82 24 -72 0 -56 Z" />
      <path d="M0 -62 C -6 -92 -2 -118 12 -128 C 8 -104 6 -84 2 -60 Z" />
      <path d="M0 -50 C 24 -60 52 -54 66 -38 C 44 -46 22 -46 0 -44 Z" />
      <path d="M0 -48 C -24 -56 -50 -48 -62 -30 C -40 -40 -20 -42 0 -42 Z" />
    </g>
  );
}

/** A Kerala house among the palms: a white wall on a laterite plinth under a steep two-tier tiled roof. */
function KeralaHouse({ x, y, s, haze }: { x: number; y: number; s: number; haze: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={1 - haze * 0.5}>
      <rect x={-60} y={-38} width={120} height={38} fill="#EFE6D4" />
      <rect x={-62} y={-8} width={124} height={8} fill={LATERITE} />
      <rect x={-14} y={-30} width={22} height={30} fill="#6B3E24" />
      <rect x={24} y={-28} width={18} height={14} fill="#4C3426" />
      <rect x={-44} y={-28} width={18} height={14} fill="#4C3426" />
      <path d="M-78 -36 L -40 -70 L 40 -70 L 78 -36 Z" fill={TILE} />
      <path d="M-40 -70 L -18 -92 L 18 -92 L 40 -70 Z" fill="#B95434" />
      <path d="M-18 -92 L 0 -104 L 18 -92 Z" fill="#8E3A22" />
      {[-60, -44, -28, -12, 4, 20, 36, 52, 68].map(t => (
        <path key={t} d={`M${t} -38 L ${t * 0.55} -69`} stroke="rgba(80,25,12,0.35)" strokeWidth={1.2} />
      ))}
      <path d="M-78 -36 L 78 -36" stroke="#6E2A18" strokeWidth={2} />
    </g>
  );
}

/** An overhead line mast: a lattice pole with its cantilever arm, foot at (0, 0). */
function Mast({ x, y, h, tone }: { x: number; y: number; h: number; tone: string }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={tone} fill="none" strokeLinecap="round">
      <path d={`M-3 0 L -2 ${-h} M3 0 L 2 ${-h}`} strokeWidth={2} />
      {Array.from({ length: Math.floor(h / 14) }, (_, i) => (
        <path key={i} d={`M-3 ${-i * 14} L 3 ${-i * 14 - 14}`} strokeWidth={0.9} />
      ))}
      <path d={`M0 ${-h + 8} L 70 ${-h + 8} M0 ${-h + 24} L 70 ${-h + 10}`} strokeWidth={1.6} />
      <circle cx={68} cy={-h + 14} r={2.4} fill={tone} />
    </g>
  );
}

/** A crow, side-on, perched (feet at 0, 0). */
function PerchedCrow({ x, y, s, flip = false }: { x: number; y: number; s: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <g className="cs-peck">
        <path d="M-10 -6 C -12 -14 -4 -20 4 -19 C 9 -24 16 -22 17 -18 L 23 -17 L 17 -14 C 16 -10 12 -8 8 -7 L -2 -4 L -16 -1 Z" fill="#1C1A1E" />
        <path d="M-2 -10 C 0 -13 4 -14 8 -13" stroke="#4A4652" strokeWidth={1.4} fill="none" />
        <circle cx={13} cy={-18.5} r={1} fill="#D9D2C3" />
      </g>
      <path d="M-1 -4 L -2 0 M3 -5 L 3 0" stroke="#1C1A1E" strokeWidth={1.4} />
    </g>
  );
}

/** A crow flying right. */
function FlyingCrow({ y, s, cls }: { y: number; s: number; cls: string }) {
  return (
    <g className={cls}>
      <g transform={`translate(0 ${y}) scale(${s})`}>
        <path d="M-10 0 C -4 -3 6 -3 12 0 C 6 2 -4 2 -10 0 Z" fill="#232026" />
        <g className="cs-wing">
          <path d="M-2 -1 C -6 -12 -14 -16 -22 -14 C -14 -10 -8 -5 -2 -1 Z M2 -1 C 6 -12 12 -15 20 -14 C 12 -10 8 -5 2 -1 Z" fill="#2B2730" />
        </g>
      </g>
    </g>
  );
}

/** The porter in his red shirt and brass badge, resting on a luggage trolley (feet at 0, 0). */
function PorterOnTrolley({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* the trolley */}
      <rect x={-70} y={-26} width={150} height={10} rx={2} fill="#5B4A3C" />
      <rect x={-70} y={-28} width={150} height={4} fill="#7A6654" />
      <circle cx={-50} cy={-8} r={9} fill="#2C2622" />
      <circle cx={60} cy={-8} r={9} fill="#2C2622" />
      <circle cx={-50} cy={-8} r={3} fill="#8A7A6A" />
      <circle cx={60} cy={-8} r={3} fill="#8A7A6A" />
      <path d="M80 -24 L 104 -64" stroke="#5B4A3C" strokeWidth={5} strokeLinecap="round" />
      {/* a steel trunk and a bedroll */}
      <rect x={14} y={-58} width={56} height={30} rx={3} fill="#3D5873" />
      <rect x={14} y={-58} width={56} height={6} fill="#4F6F8F" />
      <rect x={38} y={-50} width={8} height={6} rx={1} fill="#C99A40" />
      <rect x={-6} y={-46} width={22} height={18} rx={9} fill="#9B6B47" />
      {/* the porter, sitting, legs over the side */}
      <path d="M-40 -28 L -44 -2 L -36 -2 L -32 -26 Z" fill="#F1E9D8" />
      <path d="M-26 -28 L -26 -2 L -18 -2 L -18 -28 Z" fill="#E9E0CC" />
      <path d="M-52 -30 C -54 -56 -46 -72 -30 -74 C -16 -72 -10 -58 -12 -30 Z" fill="#C42D25" />
      <path d="M-52 -30 L -12 -30 L -12 -26 L -52 -26 Z" fill="#EDE4D0" />
      <circle cx={-26} cy={-58} r={5} fill="#D9A84E" stroke="#8A6220" strokeWidth={1} />
      <path d="M-14 -62 C -6 -56 -2 -48 0 -40" stroke="#5E3A24" strokeWidth={6} strokeLinecap="round" fill="none" />
      <circle cx={-31} cy={-84} r={9} fill="#5E3A24" />
      <path d="M-41 -86 C -40 -96 -22 -98 -21 -86 C -26 -89 -36 -89 -41 -86 Z" fill="#F2EBDC" />
    </g>
  );
}

/** A dog asleep on the platform, curled. */
function SleepingDog({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={2} rx={34} ry={4} fill="rgba(40,26,16,0.22)" />
      <g className="cs-breathe">
        <path d="M-30 0 C -34 -16 -14 -26 6 -24 C 24 -22 34 -12 30 0 Z" fill="#B07A45" />
        <path d="M14 -10 C 22 -14 32 -10 32 -2 L 18 0 Z" fill="#9A6838" />
        <path d="M22 -12 L 26 -20 L 29 -11 Z" fill="#7E5530" />
        <path d="M-30 0 C -38 -4 -40 -10 -34 -12" stroke="#9A6838" strokeWidth={4} fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
}

/** A bench with a man reading the morning paper (feet at 0, 0). */
function BenchReader({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-70} y={-34} width={140} height={7} rx={2} fill="#3F5E57" />
      <rect x={-70} y={-62} width={140} height={6} rx={2} fill="#3F5E57" />
      <rect x={-70} y={-50} width={140} height={6} rx={2} fill="#3F5E57" />
      <path d="M-60 -27 L -62 0 M60 -27 L 62 0 M-60 -62 L -60 -27 M60 -62 L 60 -27" stroke="#2C3A36" strokeWidth={4} />
      <path d="M-8 -34 L -10 -2 L -2 -2 L 2 -30 Z" fill="#EDE5D2" />
      <path d="M6 -34 L 8 -2 L 16 -2 L 14 -32 Z" fill="#E4DCC8" />
      <path d="M-14 -34 C -16 -60 -8 -76 6 -76 C 20 -74 24 -58 22 -34 Z" fill="#E7EEF0" />
      <circle cx={4} cy={-86} r={9} fill="#6A4128" />
      <path d="M-5 -90 C -3 -97 11 -98 13 -90 C 8 -93 0 -93 -5 -90 Z" fill="#3A2A20" />
      {/* the paper, held open */}
      <path d="M-22 -86 L 30 -88 L 32 -54 L -20 -52 Z" fill="#F4EFE2" />
      <path d="M4 -87 L 6 -53" stroke="#C9C1AE" strokeWidth={1} />
      {[-80, -74, -68, -62].map(ty => (
        <path key={ty} d={`M-16 ${ty} L 0 ${ty} M10 ${ty - 1} L 26 ${ty - 1}`} stroke="#9C9484" strokeWidth={1.4} />
      ))}
    </g>
  );
}

/** A big white cloud of the clear season, built of puffs (its base at y). */
function Cumulus({ x, y, s }: { x: number; y: number; s: number }) {
  const puffs: [number, number, number][] = [[-70, -10, 34], [-34, -30, 44], [8, -40, 52], [52, -26, 40], [86, -8, 28], [-10, -6, 40], [40, -4, 34]];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {puffs.map(([px, py, r], i) => <circle key={`s${i}`} cx={px + 4} cy={py + 8} r={r} fill="#C9D9E6" opacity={0.7} />)}
      {puffs.map(([px, py, r], i) => <circle key={i} cx={px} cy={py} r={r} fill="#FFFFFF" />)}
      <rect x={-100} y={-4} width={200} height={16} rx={8} fill="#E9F0F4" />
    </g>
  );
}

/** One standing traveller, feet at (0, 0), about 100 tall, facing right (`flip` faces left). */
function Walker({ x, y, s, skin, top, lower, border, hair, flip = false, bun = false, children }: {
  x: number; y: number; s: number; skin: string; top: string; lower: string; border?: string; hair: string; flip?: boolean; bun?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={1} rx={20} ry={3} fill="rgba(40, 26, 16, 0.22)" />
      <path d="M-14 -42 L 14 -42 L 17 0 L -17 0 Z" fill={lower} />
      {border ? <path d="M-16.5 -7 L 16.5 -7 L 17 -3 L -17 -3 Z" fill={border} /> : null}
      <path d="M-15 -42 C -16 -62 -10 -76 0 -77 C 10 -76 16 -62 15 -42 Z" fill={top} />
      <path d="M12 -72 L 18 -50 L 16 -36" stroke={skin} strokeWidth={5} strokeLinecap="round" fill="none" />
      <path d="M-3 -78 L -3 -82 L 4 -82 L 4 -78 Z" fill={skin} />
      <circle cx={1} cy={-90} r={9} fill={skin} />
      <path d="M-8 -91 C -8 -100 8 -102 10 -93 C 4 -96 -2 -96 -8 -91 Z" fill={hair} />
      {bun ? <circle cx={-8} cy={-92} r={4.6} fill={hair} /> : null}
      {children}
    </g>
  );
}

/** Onam on the platform: families going home with their luggage and their sadya bananas, and a pookalam laid by the station staff. */
function FestivalPlatform() {
  return (
    <g>
      {/* the pookalam on the platform floor, seen low */}
      <g transform="translate(600 836) scale(1 0.26)">
        <PookalamArt r={150} id="cs-pk" />
      </g>
      {/* a family: the father with the suitcase, the mother in a kasavu saree, their girl in a pattu pavada */}
      <Walker x={760} y={764} s={1.05} skin="#8C5A3B" top="#F4E9CC" lower="#FBF7EC" border="#D4A63A" hair="#1E1612">
        <path d="M18 -36 L 30 -2" stroke="#3A3A40" strokeWidth={2.4} />
        <rect x={24} y={-30} width={20} height={30} rx={3} fill="#6B2C3A" />
        <rect x={24} y={-20} width={20} height={4} fill="#D4A63A" />
      </Walker>
      <Walker x={812} y={764} s={1} skin="#9A6A48" top="#2F7D4F" lower="#FBF5E4" border="#D4A63A" hair="#2A1E18" bun>
        <path d="M14 -76 C 6 -60 -6 -50 -14 -40" stroke="#FBF4E2" strokeWidth={6} fill="none" />
        <path d="M14 -76 C 6 -60 -6 -50 -14 -40" stroke="#D4A63A" strokeWidth={1.4} fill="none" />
      </Walker>
      <Walker x={846} y={764} s={0.62} skin="#A8714C" top="#B5173A" lower="#2E8A57" border="#D4A63A" hair="#1A1210" />
      {/* a man carrying a whole bunch of nendran bananas on his shoulder */}
      <Walker x={1060} y={762} s={1.05} skin="#6E4329" top="#5FAE8C" lower="#2E6F8F" hair="#141010" flip>
        <path d="M-4 -82 L -26 -54" stroke="#6E8A3A" strokeWidth={4} />
        {[0, 1, 2, 3].map(r => (
          <path key={r} d={`M${-8 - r * 5} ${-80 + r * 7} c -10 2 -16 10 -14 18 M${-8 - r * 5} ${-80 + r * 7} c 2 10 -2 18 -8 22`} stroke={r < 2 ? '#C9D24A' : '#E8C83C'} strokeWidth={5} strokeLinecap="round" fill="none" />
        ))}
      </Walker>
      {/* a grandfather in a kasavu mundu with his umbrella */}
      <Walker x={1150} y={766} s={0.98} skin="#9A6A48" top="#FBF7EC" lower="#FBF7EC" border="#D4A63A" hair="#E4DFD6" flip>
        <path d="M-18 -46 L -22 0" stroke="#1A1A1E" strokeWidth={3} />
        <path d="M-22 0 C -26 2 -28 -2 -26 -4" stroke="#1A1A1E" strokeWidth={2.4} fill="none" />
      </Walker>
    </g>
  );
}

/** The second kuruthola string, sagging twice between three poles beyond the tracks. */
function skyString(x: number): number {
  return 262 + Math.abs(Math.sin((x / 800) * Math.PI)) * 26;
}

export type TrainMotion = 'arrive' | 'stand' | 'leave';

export interface ChaiStationWorldProps {
  shown: boolean;
  /** The first train's headlight comes round the far curve (the ending). */
  trainComing?: boolean;
  /** 'dawn' before the first train (Level 1), 'morning' at seven (Level 2), 'onam' for the festival rush (Level 3). */
  mood?: 'dawn' | 'morning' | 'onam';
  /** The blue train on the near track, right behind the platform (Level 2, the first arm). */
  nearTrain?: TrainMotion | null;
  /** The maroon train on the far track (Level 2, the second arm). */
  farTrain?: TrainMotion | null;
}

export default function ChaiStationWorld({ shown, trainComing = false, mood = 'dawn', nearTrain = null, farTrain = null }: ChaiStationWorldProps) {
  const onam = mood === 'onam';
  const morning = mood === 'morning' || onam;
  const sunX = onam ? 360 : 1150;
  const sunY = onam ? 300 : morning ? 300 : 420;
  const grove = useMemo(() => {
    const r = rng(1906);
    const far = Array.from({ length: 26 }, (_, i) => ({ x: -40 + i * 66 + r() * 40, h: 150 + r() * 90, lean: (r() - 0.5) * 0.35 }));
    const near = Array.from({ length: 13 }, (_, i) => ({ x: -20 + i * 132 + r() * 70, h: 230 + r() * 120, lean: (r() - 0.5) * 0.42 }));
    const bananas = Array.from({ length: 10 }, (_, i) => ({ x: 40 + i * 168 + r() * 60, s: 0.75 + r() * 0.45 }));
    return { far, near, bananas };
  }, []);

  if (!shown) return null;

  return (
    <svg
      className="cs-world absolute inset-0 w-full h-full pointer-events-none"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cs-sky" x1="0" y1="0" x2="0" y2="1">
          {(onam ? ONAM_STOPS : morning ? MORNING_STOPS : SKY_STOPS).map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
        </linearGradient>
        <radialGradient id="cs-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFF8E6" stopOpacity="1" />
          <stop offset="0.12" stopColor="#FFEFC8" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#FFD9A0" stopOpacity="0.45" />
          <stop offset="1" stopColor="#FFC983" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cs-mistband" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.5" stopColor="#F7F4EA" stopOpacity="0.7" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cs-ballast" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8E8578" />
          <stop offset="1" stopColor="#6E665C" />
        </linearGradient>
        <linearGradient id="cs-platform" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#CFC6B6" />
          <stop offset="1" stopColor="#A99F8F" />
        </linearGradient>
        <linearGradient id="cs-roof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A3330" />
          <stop offset="1" stopColor="#5A4F48" />
        </linearGradient>
        <linearGradient id="cs-column" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2F4A42" />
          <stop offset="0.45" stopColor="#5E8276" />
          <stop offset="1" stopColor="#2A4039" />
        </linearGradient>
        <radialGradient id="cs-headlight" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFDF2" stopOpacity="1" />
          <stop offset="0.2" stopColor="#FFF2C4" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFE7A0" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Sky and the low sun in the haze. */}
      <rect x={0} y={0} width={1600} height={900} fill="url(#cs-sky)" />
      <g className="cs-haze">
        <circle cx={sunX} cy={sunY} r={morning ? 380 : 330} fill="url(#cs-sun)" />
      </g>
      <circle cx={sunX} cy={sunY} r={morning ? 40 : 34} fill="#FFF8E6" opacity={0.95} />
      {onam ? (
        <g>
          {/* The big white clouds of the clear season after the monsoon. */}
          <Cumulus x={760} y={330} s={1.15} />
          <Cumulus x={1220} y={290} s={0.9} />
          <Cumulus x={1500} y={360} s={0.7} />
          <g opacity={0.6} fill="#FFFFFF">
            <ellipse cx={160} cy={220} rx={150} ry={14} />
            <ellipse cx={980} cy={210} rx={120} ry={11} />
          </g>
        </g>
      ) : (
        <g opacity={0.55} fill="#FFF4E0">
          {/* Soft clouds catching the light. */}
          <ellipse cx={360} cy={250} rx={170} ry={18} />
          <ellipse cx={460} cy={238} rx={110} ry={14} />
          <ellipse cx={980} cy={300} rx={190} ry={16} />
          <ellipse cx={1380} cy={230} rx={150} ry={14} />
        </g>
      )}

      {/* The Western Ghats, layer on layer in the morning mist. */}
      <path d="M0 470 C 120 430 220 440 320 410 C 420 380 520 420 640 400 C 760 380 860 430 980 410 C 1100 390 1220 420 1340 396 C 1440 378 1530 404 1600 392 L 1600 560 L 0 560 Z" fill="#9DB3B8" opacity={0.7} />
      <path d="M0 500 C 140 470 260 486 380 462 C 500 440 600 478 720 462 C 860 444 960 480 1100 460 C 1240 442 1360 472 1600 450 L 1600 580 L 0 580 Z" fill="#7F9C98" opacity={0.75} />
      <g className="cs-mist">
        <rect x={-200} y={440} width={2000} height={110} fill="url(#cs-mistband)" />
      </g>

      {/* The far grove: palms and tiled roofs, hazy. */}
      <g opacity={0.8}>
        {grove.far.map((p, i) => (
          <Palm key={i} x={p.x} y={585} h={p.h} lean={p.lean} tone="#5E7F6C" crown="#5F8A68" sway={i} />
        ))}
      </g>
      <KeralaHouse x={300} y={590} s={0.9} haze={0.5} />
      <KeralaHouse x={880} y={592} s={0.8} haze={0.55} />
      <KeralaHouse x={1420} y={590} s={0.95} haze={0.45} />
      <g className="cs-mist-b">
        <rect x={-200} y={520} width={2000} height={90} fill="url(#cs-mistband)" opacity={0.85} />
      </g>
      {/* The near grove: deeper green. */}
      {grove.bananas.map((b, i) => <Banana key={i} x={b.x} y={624} s={b.s} tone="#3E7A4C" />)}
      {grove.near.map((p, i) => (
        <Palm key={i} x={p.x} y={628} h={p.h} lean={p.lean} tone="#3E5A45" crown={i % 3 ? '#2F6A45' : '#357A4E'} sway={i + 1} />
      ))}
      <rect x={0} y={606} width={1600} height={26} fill={LEAF_DEEP} opacity={0.85} />

      {/* Overhead line masts and their wires. */}
      {[60, 520, 980, 1440].map(mx => <Mast key={mx} x={mx} y={640} h={230} tone="#4A4E50" />)}
      <path d="M0 420 Q 260 432 520 420 T 1040 420 T 1600 420" stroke="#3E4244" strokeWidth={1.4} fill="none" />
      <path d="M0 436 Q 260 446 520 436 T 1040 436 T 1600 436" stroke="#3E4244" strokeWidth={1} fill="none" opacity={0.8} />
      <PerchedCrow x={300} y={428} s={1.1} />
      <PerchedCrow x={336} y={430} s={1} flip />
      <PerchedCrow x={1250} y={428} s={1.05} />

      {/* Two tracks on their ballast. */}
      <rect x={0} y={628} width={1600} height={74} fill="url(#cs-ballast)" />
      {Array.from({ length: 54 }, (_, i) => (
        <rect key={`s1-${i}`} x={i * 30} y={640} width={16} height={7} fill="#5A4A3C" />
      ))}
      <path d="M0 640 L 1600 640 M0 648 L 1600 648" stroke="#B9B6B0" strokeWidth={2.4} />
      {Array.from({ length: 48 }, (_, i) => (
        <rect key={`s2-${i}`} x={i * 34 + 8} y={668} width={20} height={9} fill="#58483A" />
      ))}
      <path d="M0 668 L 1600 668 M0 680 L 1600 680" stroke="#D3D0CA" strokeWidth={3} />

      {/* The first train, coming round the far curve (the ending). */}
      {trainComing ? (
        <g className="cs-train">
          <g className="cs-beam">
            <circle cx={150} cy={630} r={150} fill="url(#cs-headlight)" />
          </g>
          <path d="M40 666 L 200 666 L 214 608 C 214 590 196 580 176 580 L 60 580 C 46 580 40 590 40 604 Z" fill="#2D4E7A" />
          <rect x={40} y={620} width={174} height={10} fill="#E3B23C" />
          <rect x={150} y={592} width={42} height={22} rx={3} fill="#BFD6E6" opacity={0.85} />
          <circle cx={196} cy={642} r={7} fill="#FFFBE8" />
        </g>
      ) : null}

      {/* The trains of the counted levels: the far track first, then the near. */}
      {farTrain ? <TrainSet livery="maroon" railY={648} scale={0.86} motion={farTrain} from="right" festive={onam} /> : null}
      {nearTrain ? <TrainSet livery="blue" railY={681} motion={nearTrain} from="left" festive={onam} /> : null}

      {/* Our platform: the edge, its yellow line, the stone floor. */}
      <rect x={0} y={700} width={1600} height={200} fill="url(#cs-platform)" />
      <rect x={0} y={700} width={1600} height={10} fill="#E9E2D2" />
      <rect x={0} y={718} width={1600} height={7} fill={RAIL_YELLOW} opacity={0.9} />
      {Array.from({ length: 17 }, (_, i) => (
        <path key={i} d={`M${i * 100} 725 L ${i * 100 - 30} 900`} stroke="rgba(90,80,66,0.18)" strokeWidth={1.4} />
      ))}
      <path d="M0 780 L 1600 780 M0 850 L 1600 850" stroke="rgba(90,80,66,0.14)" strokeWidth={1.4} />

      {onam ? (
        <g>
          {/* Onam: the porter is busy, and families crowd the platform on their way home. */}
          <PorterOnTrolley x={250} y={760} s={1.05} />
          <FestivalPlatform />
        </g>
      ) : (
        <g>
          {/* Life on the platform before the first train. */}
          <PorterOnTrolley x={250} y={760} s={1.05} />
          <SleepingDog x={720} y={752} s={1} />
          <BenchReader x={1050} y={760} s={1} />
          <PerchedCrow x={600} y={718} s={1.2} flip />
        </g>
      )}

      {/* The yellow station board: Malayalam, Hindi, English. */}
      <g transform="translate(1260 520)">
        <path d="M-120 60 L -120 220 M120 60 L 120 220" stroke="#2B2A2A" strokeWidth={8} />
        <rect x={-150} y={-60} width={300} height={136} rx={6} fill={RAIL_YELLOW} stroke={INK} strokeWidth={6} />
        <text x={0} y={-16} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={36} fill={INK}>കോഴിക്കോട്</text>
        <text x={0} y={22} textAnchor="middle" fontFamily={GHAT_DEVANAGARI} fontSize={30} fill={INK}>कोझिकोड</text>
        <text x={0} y={60} textAnchor="middle" fontFamily={CHAI_DISPLAY} fontWeight={800} fontSize={32} letterSpacing={3} fill={INK}>KOZHIKODE</text>
        {onam ? <MarigoldSwag x0={-150} y0={-60} x1={150} y1={-60} sag={22} r={9} /> : null}
      </g>

      {/* The underside of the long platform roof, and its cast-iron columns. */}
      <rect x={0} y={0} width={1600} height={120} fill="url(#cs-roof)" />
      {Array.from({ length: 16 }, (_, i) => (
        <path key={i} d={`M${i * 100} 120 L ${i * 100 + 50} 70 L ${i * 100 + 100} 120 M${i * 100} 120 L ${i * 100 + 100} 120`} stroke="#6E625A" strokeWidth={2.2} fill="none" />
      ))}
      <rect x={0} y={118} width={1600} height={8} fill="#7B4E2E" />
      {[90, 1510].map(cx => (
        <g key={cx}>
          <rect x={cx - 11} y={124} width={22} height={600} fill="url(#cs-column)" />
          <path d={`M${cx - 11} 160 C ${cx - 60} 150 ${cx - 90} 130 ${cx - 110} 126 L ${cx - 11} 126 Z M${cx + 11} 160 C ${cx + 60} 150 ${cx + 90} 130 ${cx + 110} 126 L ${cx + 11} 126 Z`} fill="#2F4A42" />
          <rect x={cx - 16} y={700} width={32} height={24} fill="#2A3F38" />
        </g>
      ))}
      {/* Hanging platform lamps, still glowing a little in the dawn. */}
      {[330, 790, 1250].map(lx => (
        <g key={lx}>
          <path d={`M${lx} 126 L ${lx} 168`} stroke="#3A3330" strokeWidth={2} />
          <path d={`M${lx - 16} 168 L ${lx + 16} 168 L ${lx + 10} 186 L ${lx - 10} 186 Z`} fill="#2E2A27" />
          {morning ? null : <ellipse cx={lx} cy={190} rx={30} ry={14} fill={rgba('#FFE3A0', 0.35)} />}
        </g>
      ))}

      {onam ? (
        <g>
          {/* Onam under the roof: kuruthola fringes, marigold swags between the columns, and the greeting. */}
          <Thoranam x0={0} x1={1600} y={126} len={30} seed={7} />
          {[[96, 420], [420, 790], [790, 1160], [1160, 1504]].map(([a, b]) => (
            <MarigoldSwag key={a} x0={a} y0={132} x1={b} y1={132} sag={34} r={11} />
          ))}
          <OnamBanner x={470} y={126} w={270} drop={140} />
          {/* a second string of kuruthola across the sky above the tracks */}
          <path d={`M0 ${skyString(0)} ${Array.from({ length: 33 }, (_, i) => `L ${i * 50} ${skyString(i * 50).toFixed(1)}`).join(' ')}`} stroke="#C9BD6A" strokeWidth={1.6} fill="none" opacity={0.85} />
          {Array.from({ length: 40 }, (_, i) => {
            const x = 20 + i * 40;
            const y = skyString(x);
            return (
              <path key={i} d={`M${x - 8} ${y} L ${x + 8} ${y} L ${x} ${y + 22} Z`} fill={i % 3 === 0 ? '#F28A1B' : i % 3 === 1 ? '#EFE4A2' : '#FFC21F'} opacity={0.95} />
            );
          })}
        </g>
      ) : null}

      {/* Crows crossing the morning sky. */}
      <FlyingCrow y={300} s={1.1} cls="cs-crow" />
      <FlyingCrow y={260} s={0.8} cls="cs-crow-2" />

      {/* A last veil of warm light over everything near the horizon. */}
      <rect x={0} y={380} width={1600} height={260} fill={rgba('#FFE2B0', onam ? 0.1 : morning ? 0.07 : 0.12)} />
      <rect x={0} y={0} width={1600} height={900} fill={rgba(TILE, 0.03)} />
    </svg>
  );
}
