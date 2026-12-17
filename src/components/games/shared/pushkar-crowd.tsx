'use client';

/**
 * pushkar-crowd.tsx — the crowd that gathers to watch the new apprentice
 * (Four-Stage Balance · Level 2, "Up on the Low Rope": "A crowd gathers to
 * watch the new apprentice"). Painted fairgoers in the look of Dadi Nat and
 * the drummer: men in leheriya safas and white dhotis, women in ghagras with
 * bandhani odhnis, an elder with his lathi, a woman carrying a basket of
 * marigolds, children with paper pinwheels.
 *
 *   CROWD_GROUPS     who stands where: group 0 is there from the start, and one
 *                    more group arrives with every stance held.
 *   CrowdGroup       one group, drawn facing right (the layer mirrors the
 *                    right-hand groups so everyone faces the player).
 *   CrowdDefs        the shared patterns, rendered once (never display:none,
 *                    so the patterns always resolve).
 *
 * `cheerKey` restarts the cheer (arms up, children jumping) each time it
 * changes; between cheers they breathe and shift their weight.
 */

import React from 'react';
import { MARIGOLD, RANI, TURQUOISE } from './pushkar-palette';

export const PUSHKAR_CROWD_CSS = `
@keyframes pkx-breathe { 0%, 100% { transform: rotate(-0.7deg); } 50% { transform: rotate(0.8deg) translateY(-0.6px); } }
@keyframes pkx-cheer-l { 0% { transform: rotate(0deg); } 14% { transform: rotate(152deg); } 30% { transform: rotate(130deg); } 46% { transform: rotate(158deg); } 62% { transform: rotate(134deg); } 80% { transform: rotate(150deg); } 100% { transform: rotate(0deg); } }
@keyframes pkx-cheer-r { 0% { transform: rotate(0deg); } 14% { transform: rotate(-150deg); } 30% { transform: rotate(-128deg); } 46% { transform: rotate(-156deg); } 62% { transform: rotate(-132deg); } 80% { transform: rotate(-148deg); } 100% { transform: rotate(0deg); } }
@keyframes pkx-jump { 0%, 100% { transform: translateY(0); } 18% { transform: translateY(-14px); } 34% { transform: translateY(0); } 52% { transform: translateY(-11px); } 68% { transform: translateY(0); } }
@keyframes pkx-spin { to { transform: rotate(360deg); } }
@keyframes pkx-arrive { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
.pkx-body { transform-box: view-box; transform-origin: 60px 296px; animation: pkx-breathe 4.2s ease-in-out infinite; }
.pkx-arm { transform-box: view-box; }
.pkx-cheer .pkx-arm-l { animation: pkx-cheer-l 2.3s ease-in-out both; }
.pkx-cheer .pkx-arm-r { animation: pkx-cheer-r 2.3s ease-in-out both; }
.pkx-cheer .pkx-hop { animation: pkx-jump 1.6s ease-out both; }
.pkx-spin { transform-box: fill-box; transform-origin: 50% 50%; animation: pkx-spin 1.4s linear infinite; }
.pkx-cheer .pkx-spin { animation-duration: 0.45s; }
.pkx-arrive { animation: pkx-arrive 1.1s cubic-bezier(.2,.7,.2,1) both; }
@media (prefers-reduced-motion: reduce) {
  .pkx-body, .pkx-spin, .pkx-cheer .pkx-arm-l, .pkx-cheer .pkx-arm-r, .pkx-cheer .pkx-hop { animation: none !important; }
  .pkx-arrive { animation-duration: 0.01s !important; }
}
`;

type Kind = 'safa' | 'odhni' | 'elder' | 'basket' | 'kid';

interface Fig {
  kind: Kind;
  /** Left edge in the group's viewBox. */
  x: number;
  /** Feet lift (further back stands a little higher). */
  dy?: number;
  /** Size (1 = an adult). */
  s?: number;
  skin: string;
  /** Safa / odhni / shirt colour. */
  a: string;
  /** Kurta / ghagra / shorts colour. */
  b: string;
  delay?: number;
}

export interface CrowdGroupDef {
  side: 'left' | 'right';
  /** 0 nearest, 2 furthest back. */
  depth: 0 | 1 | 2;
  /** Width of the group's viewBox (its height is 300). */
  w: number;
  figs: Fig[];
}

const SKINS = ['#8E5B3D', '#A8673F', '#6E4129', '#B97A57', '#7A4A30'];

/** Group 0 is there from the start; group i arrives when the i-th stance is held. */
export const CROWD_GROUPS: readonly CrowdGroupDef[] = Object.freeze([
  {
    side: 'right', depth: 0, w: 200,
    figs: [
      { kind: 'odhni', x: 0, skin: SKINS[1], a: '#E8771F', b: '#A3172E', delay: -0.6 },
      { kind: 'safa', x: 70, skin: SKINS[0], a: '#E2402A', b: '#F7F1E4', delay: -2.1 },
    ],
  },
  {
    side: 'left', depth: 0, w: 260,
    figs: [
      { kind: 'elder', x: 0, skin: SKINS[2], a: '#F4EEE0', b: '#F2EAD8', delay: -1.4 },
      { kind: 'basket', x: 68, skin: SKINS[3], a: RANI, b: '#1F5A3A', delay: -3.0 },
      { kind: 'kid', x: 140, s: 0.6, skin: SKINS[1], a: TURQUOISE, b: '#2A3A78', delay: -0.2 },
    ],
  },
  {
    side: 'right', depth: 1, w: 250,
    figs: [
      { kind: 'safa', x: 0, dy: 2, skin: SKINS[4], a: '#F6A21E', b: '#F2E4C8', delay: -1.1 },
      { kind: 'kid', x: 72, s: 0.58, skin: SKINS[3], a: '#E2402A', b: '#1F2C5C', delay: -2.4 },
      { kind: 'odhni', x: 120, skin: SKINS[0], a: TURQUOISE, b: '#2A3A78', delay: -0.9 },
    ],
  },
  {
    side: 'left', depth: 1, w: 250,
    figs: [
      { kind: 'odhni', x: 0, skin: SKINS[4], a: '#F6A21E', b: RANI, delay: -1.8 },
      { kind: 'safa', x: 64, dy: -2, skin: SKINS[1], a: RANI, b: '#F7F1E4', delay: -0.4 },
      { kind: 'safa', x: 128, skin: SKINS[3], a: TURQUOISE, b: '#EFE6D2', delay: -2.7 },
    ],
  },
  {
    side: 'right', depth: 2, w: 320,
    figs: [
      { kind: 'basket', x: 0, skin: SKINS[0], a: '#E8771F', b: '#2A3A78', delay: -2.2 },
      { kind: 'safa', x: 70, skin: SKINS[2], a: '#C8281E', b: '#F7F1E4', delay: -0.7 },
      { kind: 'kid', x: 140, s: 0.62, skin: SKINS[4], a: MARIGOLD, b: '#6B3A2E', delay: -1.5 },
      { kind: 'odhni', x: 186, skin: SKINS[1], a: RANI, b: '#1F5A3A', delay: -3.3 },
    ],
  },
]);

/** The shared patterns. Render once, before any group. */
export function CrowdDefs() {
  return (
    <svg width={0} height={0} style={{ position: 'absolute', overflow: 'hidden' }} aria-hidden="true">
      <defs>
        <pattern id="pkx-leheriya" x="0" y="0" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
          <rect width="8" height="2.6" fill="#FFE07A" opacity="0.85" />
        </pattern>
        <pattern id="pkx-dots" x="0" y="0" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
          <circle cx="2.4" cy="2.4" r="1.2" fill="#FFF3D6" opacity="0.92" />
          <circle cx="6.8" cy="6.8" r="1" fill="#FFE07A" opacity="0.85" />
        </pattern>
        <pattern id="pkx-hem" x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#E9B44C" />
          <path d="M0 6 L6 1 L12 6 L6 11 Z" fill="#7A1A2C" />
          <circle cx="6" cy="6" r="1.5" fill="#F4F8FF" />
        </pattern>
        <pattern id="pkx-weave" x="0" y="0" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#9A6A34" />
          <path d="M0 3 L3 0 M3 6 L6 3" stroke="#6E4520" strokeWidth="1.2" />
        </pattern>
        <linearGradient id="pkx-shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1A0A06" stopOpacity="0.28" />
          <stop offset="0.45" stopColor="#1A0A06" stopOpacity="0" />
          <stop offset="0.8" stopColor="#FFE6B8" stopOpacity="0" />
          <stop offset="1" stopColor="#FFE6B8" stopOpacity="0.22" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function shade(hex: string, k: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  const r = c((n >> 16) & 255);
  const g = c((n >> 8) & 255);
  const b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** A face turned a little to the right, centred on (62, 50). */
function Face({ skin, beard, old }: { skin: string; beard?: boolean; old?: boolean }) {
  const dark = shade(skin, 0.74);
  return (
    <g>
      <rect x={55} y={62} width={13} height={14} rx={4} fill={dark} />
      <ellipse cx={62} cy={50} rx={13.5} ry={16} fill={skin} />
      <path d="M49 44 C 48 56 52 64 58 66 C 52 62 50 54 51 44 Z" fill={dark} opacity={0.55} />
      <ellipse cx={49.5} cy={52} rx={3} ry={4.4} fill={dark} />
      <path d="M58 48 q 2.4 -1.6 4.6 0 M 67 48 q 2.2 -1.6 4.2 0" stroke="#21110A" strokeWidth={1.7} fill="none" strokeLinecap="round" />
      <path d="M71 50 q 3.4 5 0.6 8" stroke={dark} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      {beard ? (
        <path d="M63 59 c -5 -2 -10 0 -12 -3 c 0 4 5 7 12 5 c 7 2 12 -1 13 -5 c -2 3 -7 1 -13 3 Z" fill={old ? '#E9E4DA' : '#24140E'} />
      ) : (
        <path d="M60 61 q 4 2.4 8 0" stroke="#5A1E14" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      )}
      {old ? <path d="M56 42 q 3 -1 6 0 M 66 42 q 3 -1 5 0" stroke="#E9E4DA" strokeWidth={1.4} fill="none" /> : null}
    </g>
  );
}

/** An arm hanging from (px, py), `dir` -1 left or 1 right; it rotates about the shoulder to cheer. */
function Arm({ px, py, dir, sleeve, skin, bangles, side, children }: {
  px: number; py: number; dir: -1 | 1; sleeve: string; skin: string; bangles?: boolean; side: 'l' | 'r'; children?: React.ReactNode;
}) {
  const ex = px + dir * 5;
  const hx = px + dir * 7;
  return (
    <g className={`pkx-arm pkx-arm-${side}`} style={{ transformOrigin: `${px}px ${py}px` }}>
      <path d={`M${px} ${py} C ${px + dir * 4} ${py + 22} ${ex} ${py + 40} ${hx} ${py + 60}`} stroke={sleeve} strokeWidth={12} strokeLinecap="round" fill="none" />
      <path d={`M${ex + dir * 0.5} ${py + 40} C ${hx} ${py + 50} ${hx} ${py + 56} ${hx} ${py + 62}`} stroke={skin} strokeWidth={9} strokeLinecap="round" fill="none" />
      {bangles ? [0, 1, 2, 3].map(i => (
        <path key={i} d={`M${hx - 5} ${py + 52 + i * 2.6} q 5 2.4 10 0`} stroke={i === 2 ? '#C8281E' : '#F6EEDC'} strokeWidth={1.8} fill="none" />
      )) : null}
      <ellipse cx={hx} cy={py + 66} rx={5.4} ry={6.2} fill={skin} />
      {children}
    </g>
  );
}

function Man({ f, old }: { f: Fig; old?: boolean }) {
  const kurta = f.b;
  const dhoti = old ? '#EFE8DA' : '#F6F0E2';
  return (
    <g>
      {/* dhoti and juttis */}
      <path d="M42 166 C 40 210 38 252 41 288 L 57 289 L 60 222 L 64 289 L 80 288 C 83 252 81 210 79 166 Z" fill={dhoti} />
      <path d="M60 176 L 60 222 M 50 196 Q 47 240 49 284 M 71 196 Q 74 240 72 284" stroke="#C9BCA0" strokeWidth={1.2} fill="none" />
      <path d="M41 287 C 38 293 44 297 56 296 L 58 289 Z M 64 289 L 66 296 C 78 297 84 293 80 287 Z" fill="#7A1A2C" />
      <path d="M44 291 h 10 M 68 291 h 10" stroke="#E9B44C" strokeWidth={1.2} />
      {/* kurta */}
      <path d="M38 82 C 33 112 33 152 35 198 L 85 198 C 87 152 87 112 82 82 C 72 75 48 75 38 82 Z" fill={kurta} />
      <path d="M38 82 C 33 112 33 152 35 198 L 85 198 C 87 152 87 112 82 82 C 72 75 48 75 38 82 Z" fill="url(#pkx-shade)" />
      <path d="M60 80 L 60 130" stroke={shade(kurta, 0.8)} strokeWidth={1.2} />
      {old ? (
        // A brown shawl over one shoulder.
        <path d="M36 84 C 50 92 66 120 86 176 L 86 196 C 70 150 52 116 34 102 Z" fill="#7A4A2A" />
      ) : (
        <path d="M35 158 L 85 158 L 85 168 L 35 168 Z" fill={f.a} opacity={0.9} />
      )}
      {/* arms */}
      <Arm px={40} py={90} dir={-1} sleeve={kurta} skin={f.skin} side="l" />
      <Arm px={80} py={90} dir={1} sleeve={kurta} skin={f.skin} side="r">
        {old ? <path d="M87 156 L 98 296" stroke="#6E4520" strokeWidth={4} strokeLinecap="round" /> : null}
      </Arm>
      <Face skin={f.skin} beard old={old} />
      {/* the safa, its tail down the back */}
      <path d="M46 40 C 34 54 30 78 33 108 C 38 98 41 76 49 50 Z" fill={f.a} />
      {!old ? <path d="M46 40 C 34 54 30 78 33 108 C 38 98 41 76 49 50 Z" fill="url(#pkx-leheriya)" /> : null}
      <path d="M44 46 C 39 25 53 14 64 14 C 79 14 89 25 83 46 C 72 39 53 39 44 46 Z" fill={f.a} />
      {!old ? <path d="M44 46 C 39 25 53 14 64 14 C 79 14 89 25 83 46 C 72 39 53 39 44 46 Z" fill="url(#pkx-leheriya)" /> : null}
      <path d="M43 46 C 52 37 74 37 84 46 C 83 51 44 51 43 46 Z" fill={shade(f.a, 0.78)} />
      <path d="M48 30 C 58 23 72 23 82 32" stroke={shade(f.a, 0.7)} strokeWidth={2} fill="none" opacity={0.7} />
      <path d="M52 22 C 60 18 70 18 78 24" stroke="#FFF1C8" strokeWidth={1.4} fill="none" opacity={0.55} />
    </g>
  );
}

function Woman({ f, basket }: { f: Fig; basket?: boolean }) {
  const ghagra = f.b;
  const odhni = f.a;
  return (
    <g>
      {/* ghagra, with its printed hem */}
      <path d="M41 148 C 31 196 21 248 16 288 Q 62 300 106 288 C 100 248 90 196 81 148 Z" fill={ghagra} />
      {[30, 44, 58, 72, 88].map((x, i) => (
        <path key={x} d={`M${61 + (x - 61) * 0.28} 156 Q ${x + (i % 2 ? 4 : -4)} 220 ${x + (x - 61) * 0.3} 290`} stroke={shade(ghagra, 0.7)} strokeWidth={1.4} fill="none" opacity={0.6} />
      ))}
      <path d="M18 274 Q 62 286 104 274 L 106 288 Q 62 300 16 288 Z" fill="url(#pkx-hem)" />
      <path d="M41 148 C 31 196 21 248 16 288 Q 62 300 106 288 C 100 248 90 196 81 148 Z" fill="url(#pkx-shade)" />
      <path d="M40 290 C 38 296 46 298 54 296 L 54 290 Z M 70 290 L 70 296 C 78 298 86 296 84 290 Z" fill={f.skin} />
      {/* choli */}
      <path d="M43 84 C 41 108 41 128 42 150 L 80 150 C 81 128 81 108 79 84 C 70 78 52 78 43 84 Z" fill={shade(odhni, 0.62)} />
      <path d="M43 138 L 80 138 L 80 150 L 42 150 Z" fill={f.skin} />
      {/* odhni: over the head, the shoulders and down the back */}
      <path d="M62 26 C 42 26 34 42 34 62 C 32 90 28 132 26 182 L 40 186 C 42 142 46 106 50 82 L 76 82 C 82 104 88 120 94 134 L 103 128 C 97 100 91 70 89 52 C 87 36 78 26 62 26 Z" fill={odhni} />
      <path d="M62 26 C 42 26 34 42 34 62 C 32 90 28 132 26 182 L 40 186 C 42 142 46 106 50 82 L 76 82 C 82 104 88 120 94 134 L 103 128 C 97 100 91 70 89 52 C 87 36 78 26 62 26 Z" fill="url(#pkx-dots)" />
      <path d="M26 182 L 40 186 M 94 134 L 103 128" stroke="#E9B44C" strokeWidth={3} />
      <Arm px={44} py={92} dir={-1} sleeve={shade(odhni, 0.62)} skin={f.skin} bangles side="l" />
      {basket ? (
        // The free arm up, steadying the basket on her head.
        <g>
          <path d="M80 90 C 92 70 92 46 86 26" stroke={shade(odhni, 0.62)} strokeWidth={11} strokeLinecap="round" fill="none" />
          <ellipse cx={86} cy={22} rx={5} ry={6} fill={f.skin} />
        </g>
      ) : (
        <Arm px={78} py={92} dir={1} sleeve={shade(odhni, 0.62)} skin={f.skin} bangles side="r" />
      )}
      <Face skin={f.skin} />
      {/* her jewellery: bindi, nath, jhumka */}
      <circle cx={65} cy={41} r={1.9} fill="#C8281E" />
      <circle cx={70} cy={58} r={3.6} stroke="#E9B44C" strokeWidth={1.3} fill="none" />
      <circle cx={49.5} cy={59} r={2.2} fill="#E9B44C" />
      {/* the drape across the front */}
      <path d="M78 86 C 66 104 56 124 46 150 L 54 156 C 64 132 76 112 88 98 Z" fill={odhni} />
      <path d="M78 86 C 66 104 56 124 46 150 L 54 156 C 64 132 76 112 88 98 Z" fill="url(#pkx-dots)" opacity={0.8} />
      <path d="M46 150 L 54 156" stroke="#E9B44C" strokeWidth={2.6} />
      {/* the edge of the odhni framing the face */}
      <path d="M46 62 C 44 42 52 32 62 32 C 74 32 80 42 80 52" stroke="#E9B44C" strokeWidth={2.4} fill="none" />
      {basket ? (
        <g>
          <path d="M44 22 C 46 10 80 10 84 22 C 82 30 46 30 44 22 Z" fill="url(#pkx-weave)" />
          <path d="M44 22 C 46 30 82 30 84 22" stroke="#5A3418" strokeWidth={1.4} fill="none" />
          {[[50, 13], [57, 9], [64, 8], [71, 9], [78, 13], [54, 17], [62, 15], [70, 16], [76, 18]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={4.6} fill={i % 3 === 1 ? '#E2572A' : MARIGOLD} />
          ))}
        </g>
      ) : null}
    </g>
  );
}

function Kid({ f }: { f: Fig }) {
  return (
    <g className="pkx-hop">
      <path d="M46 188 L 46 250 L 58 250 L 60 206 L 62 250 L 74 250 L 74 188 Z" fill={f.b} />
      <path d="M48 250 L 47 288 M 72 250 L 73 288" stroke={f.skin} strokeWidth={9} strokeLinecap="round" />
      <path d="M40 288 C 40 294 50 296 54 292 Z M 66 292 C 70 296 80 294 80 288 Z" fill="#3A2216" />
      <path d="M40 84 C 34 120 36 160 40 196 L 80 196 C 84 160 86 120 80 84 C 70 77 50 77 40 84 Z" fill={f.a} />
      <path d="M40 84 C 34 120 36 160 40 196 L 80 196 C 84 160 86 120 80 84 C 70 77 50 77 40 84 Z" fill="url(#pkx-shade)" />
      <Arm px={42} py={92} dir={-1} sleeve={f.a} skin={f.skin} side="l" />
      <Arm px={78} py={92} dir={1} sleeve={f.a} skin={f.skin} side="r">
        {/* a paper pinwheel on a stick */}
        <path d="M85 158 L 92 96" stroke="#7A4A2A" strokeWidth={2.4} strokeLinecap="round" />
        <g className="pkx-spin">
          <path d="M92 96 L 92 80 L 102 92 Z" fill={RANI} />
          <path d="M92 96 L 108 96 L 96 106 Z" fill={MARIGOLD} />
          <path d="M92 96 L 92 112 L 82 100 Z" fill={TURQUOISE} />
          <path d="M92 96 L 76 96 L 88 86 Z" fill="#FFF3D6" />
          <circle cx={92} cy={96} r={2} fill="#5A3418" />
        </g>
      </Arm>
      <Face skin={f.skin} />
      <path d="M48 46 C 46 30 56 24 64 24 C 74 24 80 32 78 44 C 72 36 56 36 48 46 Z" fill="#1E120C" />
    </g>
  );
}

function Figure({ f }: { f: Fig }) {
  const s = f.s ?? 1;
  const w = 120 * s;
  const h = 300 * s;
  return (
    <svg x={f.x} y={300 - h - (f.dy ?? 0)} width={w} height={h} viewBox="0 0 120 300" overflow="visible">
      <ellipse cx={60} cy={296} rx={34} ry={5} fill="#3A1A10" opacity={0.24} />
      <g className="pkx-body" style={{ animationDelay: `${f.delay ?? 0}s` }}>
        {f.kind === 'safa' ? <Man f={f} /> : null}
        {f.kind === 'elder' ? <Man f={f} old /> : null}
        {f.kind === 'odhni' ? <Woman f={f} /> : null}
        {f.kind === 'basket' ? <Woman f={f} basket /> : null}
        {f.kind === 'kid' ? <Kid f={f} /> : null}
      </g>
    </svg>
  );
}

/**
 * One group of the crowd, drawn facing right, filling its box (width:height =
 * def.w:300). `cheerKey` > 0 restarts the cheer each time it changes.
 */
export function CrowdGroup({ def, cheerKey, arrived }: { def: CrowdGroupDef; cheerKey: number; arrived: boolean }) {
  // Further back is a little hazier, as the evening dust and light lie between.
  const haze = def.depth === 0 ? 0 : def.depth === 1 ? 0.14 : 0.24;
  return (
    <div className={arrived ? 'pkx-arrive' : undefined} style={{ width: '100%', height: '100%', opacity: arrived ? 1 : 0 }}>
      <svg key={cheerKey} className={cheerKey > 0 ? 'pkx-cheer' : undefined} viewBox={`0 0 ${def.w} 300`} width="100%" height="100%"
        style={{ overflow: 'visible', filter: haze ? `saturate(${1 - haze * 0.8}) brightness(${1 - haze * 0.25})` : undefined }} aria-hidden="true">
        {def.figs.map((f, i) => <Figure key={i} f={f} />)}
      </svg>
    </div>
  );
}
