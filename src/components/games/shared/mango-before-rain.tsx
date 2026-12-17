'use client';

/**
 * mango-before-rain.tsx — Level 3's orchard, Before the Rain: the last
 * afternoon of the mango season in Grandfather's orchard in Ratnagiri, with
 * the monsoon rolling in from the Arabian Sea. Above the video, below the
 * canvas; not mirrored; never interactive.
 *
 * Only the edges are painted. The middle of the screen, where the player
 * jumps and squats, stays clear (the hanging mango itself is drawn on the
 * canvas, exactly above their head):
 *
 *   top left   the monsoon: towering cumulonimbus, lit cream on their tops
 *              by the last of the sun and slate-dark underneath, with grey
 *              veils of rain hanging over the sea far off and a glow of
 *              lightning deep inside now and then. A line of cattle egrets
 *              flies ahead of the storm.
 *   top right  the old Alphonso tree itself, its trunk down the right edge,
 *              with the eight ripe mangoes still on it. The low sun breaks
 *              through behind it.
 *   left       the laterite wall, the troop huddled on it: one monkey holds
 *              a big teak leaf over its head; another looks up at the sky.
 *   right      Grandfather with his picking pole and the straw-lined basket.
 *   all        wind: leaves torn off and blown across, the tree tossing,
 *              dragonflies (the monsoon's messengers) darting low.
 *
 * The storm follows the harvest, never the clock (mango-storm.ts): each
 * mango that comes off the tree leaves one fewer hanging, the clouds roll a
 * little closer, the light cools and the wind rises. They set the mood, not
 * the pace. At the ending the first drops fall: soft rain sweeps across the
 * orchard and Grandfather opens his big black umbrella.
 *
 * It answers the round like Levels 1 and 2: a mango dropping into the basket,
 * a golden glow (and the clouds parting for a moment) with Grandfather's
 * raised hand for a steady landing, a monkey dashing in on a stumble.
 *
 * Pure SVG and CSS, drawn once; only cheap transforms and opacity animate.
 * The lightning is a soft glow inside the clouds, never a flash across the
 * screen. Every motion stops under prefers-reduced-motion.
 */
import React from 'react';
import {
  CaptionCard, FarTrees, Fruit, Grandfather, LEAF_D, Macaque, MonkeyThief, ORCHARD_CSS, OrchardDefs, Basket,
  WallScene, WhorlView, buildCanopy, fruitBunch, rand, useMoment,
  type FruitSpec, type MangoOrchardProps,
} from './mango-orchard';
import { mangoesPicked } from '@/lib/mango-season/mango-storm';
import { BARK, BARK_LIGHT, LEAF, LEAF_LIGHT } from '@/lib/mango-season/mango-palette';

// ---------------------------------------------------------------------------
// The storm clouds (built once)
// ---------------------------------------------------------------------------

interface Puff { x: number; y: number; r: number }

/** One cumulonimbus tower: where it stands, how wide and how tall. */
interface Tower { seed: number; cx: number; base: number; w: number; h: number; n: number }

/** Puffs heaped into a tower over a flat base (deterministic). */
function cloudTower({ seed, cx, base, w, h, n }: Tower): Puff[] {
  const r = rand(seed);
  const out: Puff[] = [];
  for (let i = 0; i < n; i++) {
    const v = Math.pow(r(), 0.85);
    // Narrower toward the top, like a cumulus tower.
    const spread = w * (1 - v * 0.6);
    out.push({ x: cx + (r() - 0.5) * spread, y: base - 8 - v * h, r: h * (0.13 + r() * 0.1) * (1 - v * 0.3) + 6 });
  }
  return out;
}

const FAR_TOWERS: Tower[] = [
  { seed: 3, cx: 110, base: 186, w: 200, h: 150, n: 46 },
  { seed: 9, cx: 320, base: 176, w: 250, h: 196, n: 56 },
  { seed: 14, cx: 520, base: 184, w: 190, h: 128, n: 40 },
];
const MAIN_TOWERS: Tower[] = [
  { seed: 21, cx: 70, base: 222, w: 220, h: 118, n: 44 },
  { seed: 27, cx: 250, base: 216, w: 250, h: 146, n: 52 },
  { seed: 33, cx: 440, base: 224, w: 230, h: 104, n: 42 },
];
const FAR_BANK = FAR_TOWERS.flatMap(cloudTower);
const MAIN_BANK = MAIN_TOWERS.flatMap(cloudTower);

/** Veils of rain hanging under the far clouds, over the sea. */
const VIRGA: { x: number; w: number; h: number; o: number }[] = [
  { x: 86, w: 52, h: 76, o: 0.55 }, { x: 150, w: 30, h: 56, o: 0.35 }, { x: 292, w: 66, h: 88, o: 0.5 }, { x: 376, w: 30, h: 62, o: 0.32 },
];

/** Wind-torn scud racing low ahead of the storm. */
const SCUD: { x: number; y: number; rx: number; ry: number; o: number }[] = [
  { x: 60, y: 236, rx: 90, ry: 9, o: 0.75 }, { x: 210, y: 242, rx: 120, ry: 8, o: 0.6 }, { x: 330, y: 232, rx: 70, ry: 7, o: 0.7 },
  { x: 470, y: 240, rx: 110, ry: 9, o: 0.55 }, { x: 140, y: 250, rx: 60, ry: 5, o: 0.45 },
];

function Bank({ puffs, towers, fill, lit, shade }: { puffs: Puff[]; towers: Tower[]; fill: string; lit: string; shade: string }) {
  return (
    <>
      <g filter="url(#br-billow)">
        {puffs.map((p, i) => <circle key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={p.r.toFixed(1)} fill={fill} />)}
      </g>
      {/* Light on the sunward shoulders, shadow in the folds and under the base. */}
      <g filter="url(#br-haze-big)">
        {towers.map((t, i) => (
          <g key={i}>
            <ellipse cx={t.cx - t.w * 0.18} cy={t.base - t.h * 0.3} rx={t.w * 0.26} ry={t.h * 0.22} fill={shade} opacity={0.55} />
            <ellipse cx={t.cx + t.w * 0.14} cy={t.base - t.h * 0.78} rx={t.w * 0.2} ry={t.h * 0.16} fill={lit} opacity={0.6} />
            <ellipse cx={t.cx + t.w * 0.26} cy={t.base - t.h * 0.5} rx={t.w * 0.1} ry={t.h * 0.2} fill={lit} opacity={0.32} />
          </g>
        ))}
        <ellipse cx={300} cy={towers[0].base} rx={330} ry={16} fill="#2A3044" opacity={0.75} />
      </g>
    </>
  );
}

/** The monsoon bank over the sea. `near` 0..1 is how close it has come. */
function StormClouds({ near, lightning }: { near: number; lightning: boolean }) {
  // Each layer is its own picture, so its drift is a cheap composited move;
  // the billowing filter is drawn once, not every frame.
  return (
    <div className="br-clouds" style={{ transform: `translateX(calc((${near.toFixed(3)} - 1) * var(--br-roll))) scale(${(0.94 + near * 0.12).toFixed(3)})` }}>
      <div className="br-cloud-layer br-drift-a">
        <svg viewBox="0 0 600 260" preserveAspectRatio="xMinYMin meet" aria-hidden="true">
          <defs>
            <linearGradient id="br-far-fill" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="190">
              <stop offset="0" stopColor="#F7E9D6" />
              <stop offset="0.35" stopColor="#C4C0C4" />
              <stop offset="0.75" stopColor="#8D93A6" />
              <stop offset="1" stopColor="#636A80" />
            </linearGradient>
            <linearGradient id="br-main-fill" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="230">
              <stop offset="0" stopColor="#EEDDC6" />
              <stop offset="0.28" stopColor="#A9A6AE" />
              <stop offset="0.66" stopColor="#626A80" />
              <stop offset="1" stopColor="#363C52" />
            </linearGradient>
            <linearGradient id="br-overcast" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#6E748A" stopOpacity={0.97} />
              <stop offset="0.55" stopColor="#848898" stopOpacity={0.95} />
              <stop offset="0.8" stopColor="#9A9CA6" stopOpacity={0.7} />
              <stop offset="1" stopColor="#B4B0AC" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="br-virga" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5A6276" stopOpacity={0.9} />
              <stop offset="1" stopColor="#5A6276" stopOpacity={0} />
            </linearGradient>
            <radialGradient id="br-flash" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#F4F2FF" stopOpacity={0.9} />
              <stop offset="0.4" stopColor="#C8CCF4" stopOpacity={0.4} />
              <stop offset="1" stopColor="#9AA0D8" stopOpacity={0} />
            </radialGradient>
            <filter id="br-billow" x="-15%" y="-25%" width="130%" height="150%">
              <feTurbulence type="fractalNoise" baseFrequency="0.016 0.022" numOctaves="3" seed="7" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="30" xChannelSelector="R" yChannelSelector="G" result="billow" />
              <feGaussianBlur in="billow" stdDeviation="1.8" />
            </filter>
            <filter id="br-haze-big" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11" /></filter>
            <filter id="br-haze" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
          </defs>
          {/* The overcast the towers stand in, thinning toward the sun. */}
          <rect x={-90} y={-110} width={720} height={276} fill="url(#br-overcast)" filter="url(#br-haze-big)" />
          <g opacity={0.92}>
            <g filter="url(#br-haze)">
              {VIRGA.map((v, i) => (
                <path key={i} d={`M${v.x} 178 L ${v.x + v.w} 178 L ${v.x + v.w - 16} ${178 + v.h} L ${v.x - 20} ${178 + v.h} Z`} fill="url(#br-virga)" opacity={v.o} />
              ))}
            </g>
            <Bank puffs={FAR_BANK} towers={FAR_TOWERS} fill="url(#br-far-fill)" lit="#FFF1DC" shade="#6A7088" />
          </g>
        </svg>
      </div>

      {lightning && (
        <div className="br-cloud-layer br-drift-a">
          <svg viewBox="0 0 600 260" preserveAspectRatio="xMinYMin meet" aria-hidden="true">
            <ellipse className="br-lightning" style={{ animationDelay: '-3.4s' }} cx={320} cy={110} rx={120} ry={70} fill="url(#br-flash)" />
          </svg>
        </div>
      )}

      <div className="br-cloud-layer br-drift-b">
        <svg viewBox="0 0 600 260" preserveAspectRatio="xMinYMin meet" aria-hidden="true">
          <Bank puffs={MAIN_BANK} towers={MAIN_TOWERS} fill="url(#br-main-fill)" lit="#F8E6CC" shade="#3E445A" />
        </svg>
      </div>

      {lightning && (
        <div className="br-cloud-layer br-drift-b">
          <svg viewBox="0 0 600 260" preserveAspectRatio="xMinYMin meet" aria-hidden="true">
            <g className="br-lightning br-lightning-b">
              <ellipse cx={160} cy={176} rx={96} ry={52} fill="url(#br-flash)" />
              {/* A thin fork far off, under the cloud base: seen only in the glow. */}
              <path d="M168 206 L 160 222 L 172 224 L 156 248 L 166 250 L 154 268" stroke="rgba(240, 240, 255, 0.8)" strokeWidth={1.3} fill="none" strokeLinejoin="round" />
            </g>
          </svg>
        </div>
      )}

      <div className="br-cloud-layer br-drift-c">
        <svg viewBox="0 0 600 260" preserveAspectRatio="xMinYMin meet" aria-hidden="true">
          <g filter="url(#br-haze)">
            {SCUD.map((s, i) => <ellipse key={i} cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} fill="#454B60" opacity={s.o} />)}
          </g>
        </svg>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The tree (built once): the canopy without its fruit, and the eight to clear
// ---------------------------------------------------------------------------

const TREE = buildCanopy(53, false);
/** A second, deeper mass of foliage behind, so the old tree reads full. */
const TREE_DEEP = buildCanopy(71, false);

/** The eight ripe mangoes still on the tree, in the order they come off. */
const HARVEST: FruitSpec[] = (() => {
  const r = rand(808);
  const fruit = [
    ...fruitBunch(r, 214, 92, 3, 1.65),
    ...fruitBunch(r, 118, 90, 2, 1.55),
    ...fruitBunch(r, 330, 96, 2, 1.5),
    ...fruitBunch(r, 40, 92, 1, 1.6),
  ];
  return fruit.map(f => ({ ...f, ripe: true, rot: f.rot * 0.6 }));
})();

/** A few green ones that stay for another week. */
const UNRIPE: FruitSpec[] = (() => {
  const r = rand(77);
  return [...fruitBunch(r, 262, 108, 2, 0.95), ...fruitBunch(r, 168, 70, 1, 0.9)].map(f => ({ ...f, ripe: false }));
})();

function HarvestTree({ left, wind }: { left: number; wind: number }) {
  // The first mango gathered is HARVEST[0]; the ones still hanging are the last `left`.
  const gone = HARVEST.length - left;
  return (
    <svg className="br-tree" viewBox="-20 -20 440 200" aria-hidden="true">
      <defs>
        <radialGradient id="br-ripe-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFD86A" stopOpacity={0.6} />
          <stop offset="1" stopColor="#FFD86A" stopOpacity={0} />
        </radialGradient>
        <filter id="br-deep-leaf">
          <feColorMatrix type="matrix" values="0.55 0 0 0 0.01  0 0.6 0 0 0.02  0 0 0.7 0 0.04  0 0 0 1 0" />
          <feGaussianBlur stdDeviation="0.9" />
        </filter>
      </defs>
      <g className="br-tree-gust" style={{ '--br-gust': `${(0.5 + wind * 1.7).toFixed(2)}deg` } as React.CSSProperties}>
        <g transform="translate(24 -16) scale(1.06)" filter="url(#br-deep-leaf)">
          {TREE_DEEP.front.map((w, i) => <WhorlView key={`d${i}`} w={w} />)}
        </g>
        <g opacity={0.9} filter="url(#mo-right-soft)">{TREE.back.map((w, i) => <WhorlView key={`b${i}`} w={w} />)}</g>
        {TREE.branches.map((b, i) => (
          <g key={i}>
            <path d={b.d} stroke={BARK} strokeWidth={b.w} fill="none" strokeLinecap="round" />
            <path d={b.d} stroke={BARK_LIGHT} strokeWidth={b.w * 0.28} fill="none" strokeLinecap="round" opacity={0.55} transform="translate(0 -2)" />
          </g>
        ))}
        {UNRIPE.map((f, i) => <Fruit key={`u${i}`} f={f} />)}
        <g>{TREE.front.map((w, i) => <WhorlView key={`f${i}`} w={w} />)}</g>
        {/* The ripe ones hang below the leaves, in plain sight. */}
        {HARVEST.map((f, i) => {
          const off = i < gone;
          return (
            <g key={`h${i}`} className={off ? 'br-fruit br-gone' : 'br-fruit'} style={{ transformOrigin: `${f.x}px ${f.y}px` }} data-harvest={off ? 'picked' : 'hanging'}>
              <circle className="br-ripe-glow" cx={f.x} cy={f.y} r={19 * f.s} fill="url(#br-ripe-glow)" style={{ animationDelay: `${-i * 0.7}s` }} />
              <Fruit f={f} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** The trunk of the old tree, down the right edge into the earth. */
function Trunk() {
  return (
    <svg className="br-trunk" viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="br-bark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2E1E12" />
          <stop offset="0.35" stopColor={BARK} />
          <stop offset="0.62" stopColor={BARK_LIGHT} />
          <stop offset="1" stopColor="#3E2A1A" />
        </linearGradient>
      </defs>
      <path d="M38 0 C 30 220, 46 420, 30 640 C 24 760, 14 880, 0 1000 L 100 1000 L 100 0 Z" fill="url(#br-bark)" />
      <path d="M52 40 C 46 240, 60 430, 48 620 M 72 120 C 70 300, 80 520, 70 760" stroke="rgba(30, 18, 10, 0.45)" strokeWidth={3} fill="none" />
      <path d="M44 0 C 38 200, 50 400, 38 620" stroke="rgba(255, 220, 170, 0.18)" strokeWidth={4} fill="none" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Animals
// ---------------------------------------------------------------------------

/** A macaque sheltering under a big teak leaf, held over its head. */
function LeafShelterMacaque() {
  return (
    <g>
      <Macaque dir={1} look={-6} />
      {/* The arm up to the stem. */}
      <path d="M12 -40 C 22 -56, 22 -76, 16 -92" stroke="#7A6448" strokeWidth={5} fill="none" strokeLinecap="round" />
      <g transform="translate(14 -96) rotate(-8)">
        <path d="M0 6 L 2 -4" stroke="#6E5A2A" strokeWidth={2.4} strokeLinecap="round" />
        <path d="M-46 0 C -40 -26, 40 -30, 50 2 C 30 -6, 14 -2, 2 -6 C -10 -2, -28 -8, -46 0 Z" fill="#5E8A3A" />
        <path d="M-46 0 C -40 -26, 40 -30, 50 2" stroke="#3E6A28" strokeWidth={1.6} fill="none" />
        <path d="M2 -6 C 2 -14, 0 -20, -2 -26 M 2 -10 L 26 -18 M 2 -10 L -22 -18 M 2 -6 L 38 -8 M 2 -6 L -34 -8" stroke="rgba(214, 232, 160, 0.6)" strokeWidth={1.1} fill="none" />
      </g>
    </g>
  );
}

function Troop({ storm }: { storm: number }) {
  return (
    <>
      <g className="mo-monkey-idle mo-late" style={{ transformOrigin: '150px 122px' }}>
        <g transform="translate(150 122) scale(1.05)"><LeafShelterMacaque /></g>
      </g>
      {storm >= 0.5 && (
        <g className="br-arrive">
          <g className="mo-monkey-idle" style={{ transformOrigin: '270px 126px' }}>
            {/* Looking up at the sky. */}
            <g transform="translate(270 126) scale(0.9)"><Macaque dir={-1} look={-34} /></g>
          </g>
        </g>
      )}
    </>
  );
}

/** A cattle egret in flight, facing +x. */
function Egret() {
  return (
    <g>
      <path d="M-9 0 C -4 -2.4, 6 -2.6, 12 -0.6 C 6 1.6, -4 1.8, -9 0 Z" fill="#FBFAF4" />
      <path d="M12 -0.6 L 16 -1.2" stroke="#E7B54A" strokeWidth={1.3} strokeLinecap="round" />
      <path d="M-9 0 L -15 1.4" stroke="#3A3A3A" strokeWidth={1} strokeLinecap="round" />
      <g className="br-flap">
        <path d="M-2 -1 C -6 -12, 2 -16, 6 -15 C 4 -10, 3 -5, 2 -1 Z" fill="#F4F2EA" />
      </g>
    </g>
  );
}

const EGRETS: [number, number, number][] = [[0, 0, 1], [-26, 10, 0.9], [-50, 20, 0.85], [-22, -12, 0.8], [-62, 4, 0.75]];

function Egrets() {
  return (
    <div className="br-egrets" aria-hidden="true">
      <svg viewBox="-80 -30 110 60" width="100%" height="100%" style={{ overflow: 'visible' }}>
        {EGRETS.map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <g className="br-bob" style={{ animationDelay: `${-i * 0.37}s` }}><Egret /></g>
          </g>
        ))}
      </svg>
    </div>
  );
}

function Dragonfly({ className }: { className: string }) {
  return (
    <div className={`br-dfly ${className}`} aria-hidden="true">
      <svg viewBox="-20 -14 40 28" width="100%" height="100%">
        <g className="br-dfly-wings">
          <ellipse cx={-7} cy={-5} rx={9} ry={2.6} fill="rgba(220, 236, 255, 0.55)" transform="rotate(-18 -7 -5)" />
          <ellipse cx={7} cy={-5} rx={9} ry={2.6} fill="rgba(220, 236, 255, 0.55)" transform="rotate(18 7 -5)" />
          <ellipse cx={-6} cy={1} rx={8} ry={2.2} fill="rgba(220, 236, 255, 0.45)" transform="rotate(14 -6 1)" />
          <ellipse cx={6} cy={1} rx={8} ry={2.2} fill="rgba(220, 236, 255, 0.45)" transform="rotate(-14 6 1)" />
        </g>
        <path d="M0 -6 L 0 13" stroke="#B8452E" strokeWidth={2} strokeLinecap="round" />
        <circle cx={0} cy={-7} r={2.4} fill="#7A2A1A" />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grandfather, the basket and the umbrella
// ---------------------------------------------------------------------------

/** Grandfather's big black umbrella, open, its crook handle at (0, 0). */
function Umbrella() {
  // A long-handled black chhatri: the crook in his hand at (0, 0), the shaft
  // resting on his shoulder, the canopy over his cap.
  const n = 8;
  const half = 104;
  const rimY = -196;
  const top = rimY - 58;
  const pts = Array.from({ length: n + 1 }, (_, i) => -half + (2 * half * i) / n);
  const scallops = pts.slice(1).map((x, i) => `Q ${((pts[i] + x) / 2).toFixed(1)} ${rimY - 11} ${x.toFixed(1)} ${rimY}`).join(' ');
  return (
    <g>
      <defs>
        <radialGradient id="br-brolly" cx="0.42" cy="0.15" r="0.9">
          <stop offset="0" stopColor="#4E4E5A" />
          <stop offset="0.45" stopColor="#1E1E26" />
          <stop offset="1" stopColor="#0C0C12" />
        </radialGradient>
      </defs>
      {/* The shaft and the cane crook. */}
      <path d={`M0 ${top + 14} L 0 -4`} stroke="#2A2A2A" strokeWidth={3.4} strokeLinecap="round" />
      <path d="M0 -6 C 0 10, 16 12, 16 -2" stroke="#7A4A22" strokeWidth={5.5} fill="none" strokeLinecap="round" />
      {/* The canopy. */}
      <path d={`M${-half} ${rimY} ${scallops} C ${half - 8} ${top - 12}, ${-half + 8} ${top - 12}, ${-half} ${rimY} Z`} fill="url(#br-brolly)" />
      {pts.slice(1, -1).map((x, i) => (
        <path key={i} d={`M0 ${top} Q ${(x * 0.55).toFixed(1)} ${top + 10} ${x.toFixed(1)} ${rimY}`} stroke="rgba(255, 255, 255, 0.12)" strokeWidth={1.2} fill="none" />
      ))}
      <path d={`M${-half + 16} ${rimY - 22} C -44 ${top - 4}, 32 ${top - 8}, 66 ${top + 12}`} stroke="rgba(255, 255, 255, 0.16)" strokeWidth={3} fill="none" strokeLinecap="round" />
      <path d={`M0 ${top - 2} L 0 ${top - 12}`} stroke="#2A2A2A" strokeWidth={2.6} strokeLinecap="round" />
      {/* Rain running off the rim. */}
      {pts.map((x, i) => (
        <path key={`d${i}`} className="br-runoff" style={{ animationDelay: `${-i * 0.23}s` }} d={`M${x.toFixed(1)} ${rimY + 2} L ${x.toFixed(1)} ${rimY + 16}`} stroke="rgba(214, 228, 245, 0.75)" strokeWidth={1.4} strokeLinecap="round" />
      ))}
    </g>
  );
}

function GrandfatherScene({ cheering, basket, dropKey, raining }: { cheering: boolean; basket: number; dropKey: number; raining: boolean }) {
  return (
    <svg className="mo-gf br-gf" viewBox="0 0 320 520" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
      <path d="M0 466 Q 160 448, 320 458 L 320 520 L 0 520 Z" fill="url(#mo-earth-fade-l)" />
      {/* Leaves the wind has brought down. */}
      <path d="M40 486 l 30 -8 l -26 12 z M 250 494 l 24 -10 l -18 14 z M 160 502 l 22 -4 l -20 8 z M 90 498 l 18 -8 l -14 10 z" fill="#B88A4A" opacity={0.8} />
      <path d="M210 506 l 26 -6 l -24 10 z" fill={LEAF} opacity={0.85} />
      {raining && <ellipse className="br-wet" cx={170} cy={500} rx={150} ry={16} fill="rgba(40, 24, 18, 0.45)" />}
      <g transform="translate(236 484)">
        <Grandfather cheering={cheering} />
        {raining && (
          <g transform="translate(32 -104) rotate(-3)">
            <g className="br-brolly-open"><Umbrella /></g>
          </g>
        )}
      </g>
      <g transform="translate(104 506) scale(1.3)"><Basket count={basket} dropKey={dropKey} /></g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Styles (on top of the shared orchard styles)
// ---------------------------------------------------------------------------

/** A tile of rain streaks at random (deterministic), as an SVG data URI. */
function rainTile(seed: number, size: number, n: number, len: number, alpha: number): string {
  const r = rand(seed);
  let lines = '';
  for (let i = 0; i < n; i++) {
    const x = (r() * size).toFixed(1);
    const y = (r() * size).toFixed(1);
    const l = (len * (0.6 + r() * 0.8)).toFixed(1);
    lines += `<path d="M${x} ${y} l 0 ${l}" stroke="rgba(222,232,248,${(alpha * (0.5 + r() * 0.5)).toFixed(2)})" stroke-width="1.1" stroke-linecap="round"/>`;
    // Streaks that run off the bottom continue at the top, so the tile repeats seamlessly.
    lines += `<path d="M${x} ${(Number(y) - size).toFixed(1)} l 0 ${l}" stroke="rgba(222,232,248,${(alpha * 0.75).toFixed(2)})" stroke-width="1.1" stroke-linecap="round"/>`;
  }
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${lines}</svg>`)}")`;
}

const RAIN_NEAR = rainTile(501, 220, 26, 30, 0.55);
const RAIN_FAR = rainTile(733, 150, 30, 16, 0.4);

const BR_CSS = `
.br-root { --br-roll: 30vw; }
.br-grade { position: absolute; inset: 0; mix-blend-mode: soft-light; transition: opacity 3s ease;
  background: linear-gradient(110deg, rgba(64, 78, 118, 0.62) 0%, rgba(140, 146, 150, 0.26) 46%, rgba(255, 212, 136, 0.56) 100%); }
.br-gloom { position: absolute; inset: 0; transition: opacity 4s ease;
  background:
    radial-gradient(ellipse 80% 50% at 8% 26%, rgba(26, 32, 52, 0.36), rgba(26, 32, 52, 0) 72%),
    radial-gradient(ellipse 80% 74% at 50% 54%, rgba(0, 0, 0, 0) 56%, rgba(14, 18, 28, 0.24) 82%, rgba(10, 12, 20, 0.5) 100%); }
.br-warm { position: absolute; inset: 0;
  background:
    linear-gradient(to top, rgba(120, 58, 30, 0.2), rgba(120, 58, 30, 0) 22%),
    radial-gradient(ellipse 80% 74% at 50% 54%, rgba(0, 0, 0, 0) 58%, rgba(20, 22, 14, 0.18) 84%, rgba(12, 14, 8, 0.4) 100%); }
.br-sky { position: absolute; left: 0; right: 0; top: 0; height: 36vh;
  background:
    linear-gradient(100deg, rgba(58, 66, 92, 0.62) 0%, rgba(120, 128, 146, 0.42) 40%, rgba(236, 206, 150, 0.4) 78%, rgba(255, 226, 168, 0.5) 100%);
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 45%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 0%, #000 45%, transparent 100%); }
.br-sun { position: absolute; right: -14vmax; top: -16vmax; width: 50vmax; height: 50vmax; border-radius: 50%; mix-blend-mode: screen; transition: opacity 4s ease;
  background: radial-gradient(circle, rgba(255, 236, 190, 0.95) 0%, rgba(255, 200, 120, 0.46) 24%, rgba(255, 170, 90, 0.12) 48%, rgba(255, 170, 90, 0) 66%); }
.br-rays { position: absolute; right: 0; top: 0; width: 84vw; height: 92vh; mix-blend-mode: screen; transform-origin: 100% 0; transition: opacity 4s ease; }
.br-rays-inner { position: absolute; inset: 0; animation: mo-rays 9s ease-in-out infinite; }
.br-ray { position: absolute; right: 0; top: 0; height: 7vh; width: 120%; transform-origin: 100% 0;
  background: linear-gradient(to left, rgba(255, 220, 160, 0.24), rgba(255, 220, 160, 0) 80%); filter: blur(8px); }
.br-sunbreak { position: absolute; inset: 0; mix-blend-mode: screen; animation: br-sunbreak 1800ms ease-out 1 forwards;
  background: radial-gradient(ellipse 70% 60% at 88% 4%, rgba(255, 226, 150, 0.55), rgba(255, 226, 150, 0) 70%); }
.br-clouds { position: absolute; left: -6vw; top: calc(-4vh + env(safe-area-inset-top, 0px)); width: clamp(560px, 74vw, 1300px);
  transform-origin: 0 0; transition: transform 5s cubic-bezier(.4,.1,.3,1); }
.br-clouds::before { content: ''; display: block; padding-top: 43.33%; }
.br-cloud-layer { position: absolute; inset: 0; }
.br-cloud-layer svg { width: 100%; height: 100%; overflow: visible; display: block; }
.br-drift-a { animation: br-drift 38s ease-in-out infinite alternate; will-change: transform; }
.br-drift-b { animation: br-drift 26s ease-in-out infinite alternate-reverse; will-change: transform; }
.br-drift-c { animation: br-scud 14s ease-in-out infinite alternate; will-change: transform; }
.br-lightning { opacity: 0; animation: br-lightning 11s linear infinite; }
.br-lightning-b { animation-duration: 15s; animation-delay: -7s; }
.br-tree { position: absolute; right: -2vw; top: calc(-2vh + env(safe-area-inset-top, 0px)); width: clamp(330px, 50vw, 820px); height: auto; overflow: visible;
  transform: scaleX(-1); filter: drop-shadow(0 16px 20px rgba(10, 16, 6, 0.45)); }
.br-tree-gust { transform-origin: -10px -10px; animation: br-gust 4.6s ease-in-out infinite; }
.br-trunk { position: absolute; right: 0; top: 0; bottom: 0; width: clamp(34px, 5vw, 80px); height: 100%;
  filter: drop-shadow(-8px 0 14px rgba(10, 8, 4, 0.4)); }
.br-fruit { transition: opacity 900ms ease, transform 900ms cubic-bezier(.5,0,.7,.4); }
.br-gone { opacity: 0; transform: translateY(-16px) scale(0.35); }
.br-ripe-glow { animation: br-ripe 3.2s ease-in-out infinite; }
.br-gust-leaf { position: absolute; left: -6vw; width: 22px; height: 10px; opacity: 0; animation: br-blow 9s linear infinite; }
.br-gust-leaf svg { width: 100%; height: 100%; overflow: visible; }
.br-egrets { position: absolute; left: 0; top: 0; width: clamp(110px, 16vw, 200px); height: clamp(60px, 9vw, 110px); opacity: 0; animation: br-egrets 30s linear infinite; }
.br-flap { transform-origin: 2px -1px; animation: br-flap 900ms ease-in-out infinite alternate; }
.br-bob { animation: br-bob 1.8s ease-in-out infinite; }
.br-dfly { position: absolute; width: 30px; height: 22px; }
.br-dfly-wings { animation: br-buzz 70ms linear infinite alternate; transform-origin: 0 -2px; }
.br-dfly-a { animation: br-dart-a 13s ease-in-out infinite; }
.br-dfly-b { animation: br-dart-b 17s ease-in-out infinite; }
.br-arrive { animation: br-arrive 900ms cubic-bezier(.2,.8,.2,1) 1 both; }
.br-rain { position: absolute; inset: -20vh -20vw; opacity: 0; animation: br-rain-in 2600ms ease-out 1 forwards; pointer-events: none; }
.br-rain-sheet { position: absolute; inset: 0; transform: rotate(14deg); }
.br-rain-layer { position: absolute; left: 0; right: 0; top: -100%; height: 300%;
  background-image: ${RAIN_NEAR}; background-size: 220px 220px; animation: br-fall 560ms linear infinite; }
.br-rain-layer.br-far { opacity: 0.6; background-image: ${RAIN_FAR}; background-size: 150px 150px; animation-name: br-fall-far; animation-duration: 820ms; }
.br-ripple { position: absolute; bottom: calc(2vh + env(safe-area-inset-bottom, 0px)); width: 34px; height: 8px; border-radius: 50%;
  border: 1.4px solid rgba(220, 232, 246, 0.6); opacity: 0; animation: br-ripple 1.3s ease-out infinite; }
.br-mist { position: absolute; left: 0; right: 0; bottom: 0; height: 22vh; opacity: 0; animation: br-rain-in 3200ms ease-out 1 forwards;
  background: linear-gradient(to top, rgba(200, 210, 220, 0.3), rgba(200, 210, 220, 0) 100%); }
.br-wet { animation: br-rain-in 3s ease-out 1 both; }
.br-brolly-open { transform-origin: 0 -230px; animation: br-brolly 700ms cubic-bezier(.2,.9,.3,1.2) 1 both; }
.br-runoff { opacity: 0; animation: br-runoff 900ms linear infinite; }
.br-root .mo-far { filter: saturate(0.7) brightness(0.86) sepia(0.06) hue-rotate(-8deg); }
@keyframes br-drift { from { transform: translateX(-10px); } to { transform: translateX(14px); } }
@keyframes br-scud { from { transform: translateX(-18px); } to { transform: translateX(26px); } }
@keyframes br-lightning { 0%, 88%, 100% { opacity: 0; } 89% { opacity: 0.55; } 90% { opacity: 0.08; } 91.5% { opacity: 0.38; } 94% { opacity: 0; } }
@keyframes br-gust { 0%, 100% { transform: rotate(0deg); } 30% { transform: rotate(var(--br-gust, 1deg)); } 55% { transform: rotate(calc(var(--br-gust, 1deg) * -0.4)); } 75% { transform: rotate(calc(var(--br-gust, 1deg) * 0.6)); } }
@keyframes br-ripe { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
@keyframes br-sunbreak { 0% { opacity: 0; } 25% { opacity: 1; } 100% { opacity: 0; } }
@keyframes br-blow {
  0% { transform: translate(0, 0) rotate(0); opacity: 0; }
  8% { opacity: 0.9; }
  50% { transform: translate(60vw, 6vh) rotate(380deg); }
  92% { opacity: 0.85; }
  100% { transform: translate(118vw, -4vh) rotate(760deg); opacity: 0; } }
@keyframes br-egrets {
  0% { transform: translate(-22vw, 24vh); opacity: 0; }
  4% { opacity: 1; }
  38% { transform: translate(40vw, -6vh); opacity: 1; }
  42%, 100% { transform: translate(46vw, -12vh); opacity: 0; } }
@keyframes br-flap { from { transform: scaleY(1); } to { transform: scaleY(-0.55); } }
@keyframes br-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
@keyframes br-buzz { from { transform: scaleY(1); } to { transform: scaleY(0.4); } }
@keyframes br-dart-a { 0%, 100% { left: 6vw; top: 52vh; } 18% { left: 14vw; top: 48vh; } 22% { left: 14vw; top: 48vh; } 40% { left: 4vw; top: 58vh; } 62% { left: 18vw; top: 54vh; } 66% { left: 18vw; top: 54vh; } 84% { left: 10vw; top: 46vh; } }
@keyframes br-dart-b { 0%, 100% { right: 30vw; top: 62vh; } 20% { right: 22vw; top: 57vh; } 26% { right: 22vw; top: 57vh; } 48% { right: 34vw; top: 66vh; } 70% { right: 26vw; top: 60vh; } 76% { right: 26vw; top: 60vh; } }
@keyframes br-arrive { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: translateY(0); } }
@keyframes br-rain-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes br-fall { from { transform: translateY(0); } to { transform: translateY(220px); } }
@keyframes br-fall-far { from { transform: translateY(0); } to { transform: translateY(150px); } }
@keyframes br-ripple { 0% { transform: scale(0.2); opacity: 0.9; } 100% { transform: scale(1.6); opacity: 0; } }
@keyframes br-brolly { 0% { transform: scale(0.15, 0.6); opacity: 0; } 60% { opacity: 1; } 100% { transform: scale(1, 1); opacity: 1; } }
@keyframes br-runoff { 0% { opacity: 0; transform: translateY(0); } 30% { opacity: 0.9; } 100% { opacity: 0; transform: translateY(20px); } }
@media (max-aspect-ratio: 1/1) {
  .br-root { --br-roll: 46vw; }
  .br-clouds { width: 150vw; left: -34vw; top: calc(-1vh + env(safe-area-inset-top, 0px)); }
  /* Lower than at the other levels, so the ripe mangoes hang clear of the signboard and the basket badge. */
  .br-tree { width: 80vw; right: -14vw; top: calc(5vh + env(safe-area-inset-top, 0px)); }
  .br-trunk { width: 9vw; }
  .br-rays { width: 110vw; height: 64vh; }
  .br-egrets { width: 26vw; height: 15vw; }
  .mo-wall { width: 46vw; }
  .mo-gf { width: 42vw; }
}
@media (prefers-reduced-motion: reduce) {
  .br-drift-a, .br-drift-b, .br-drift-c, .br-lightning, .br-tree-gust, .br-ripe-glow, .br-gust-leaf, .br-egrets, .br-flap, .br-bob,
  .br-dfly, .br-dfly-wings, .br-dfly-a, .br-dfly-b, .br-rain-layer, .br-ripple, .br-runoff, .br-rays-inner { animation: none; }
  .br-gust-leaf, .br-egrets, .br-dfly, .br-lightning, .br-ripple, .br-runoff { display: none; }
  .br-arrive, .br-rain, .br-mist, .br-wet, .br-brolly-open, .br-sunbreak { animation-duration: 1ms; }
  .br-clouds, .br-fruit, .br-grade, .br-gloom, .br-sun, .br-rays { transition: none; }
}
`;

const BLOWN = Array.from({ length: 6 }, (_, i) => {
  const r = rand(930 + i);
  const colors = [LEAF_LIGHT, '#C9874A', LEAF, '#B88A4A'];
  return { top: 16 + r() * 54, delay: -r() * 9, dur: 6.5 + r() * 5, color: colors[i % colors.length], size: 0.8 + r() * 0.6 };
});

const RIPPLES = [
  { left: '6vw', delay: '-0.2s' }, { left: '19vw', delay: '-0.9s' }, { left: '31vw', delay: '-0.5s' },
  { left: '62vw', delay: '-1.1s' }, { left: '74vw', delay: '-0.3s' }, { left: '88vw', delay: '-0.7s' },
];

// ---------------------------------------------------------------------------
// The scene
// ---------------------------------------------------------------------------

export default function MangoBeforeRain({
  scene, caption, allGolden, ending, basket, snatchKey, snatchFrom, goldenKey, basketKey, held,
  mango = 1, total = 8, stage = 'intro',
}: MangoOrchardProps): React.ReactElement {
  const golden = useMoment(goldenKey, 1400);
  const snatching = useMoment(snatchKey, 1700);
  const raining = ending;
  // A hand raised in blessing for a golden landing; at the ending it holds the umbrella.
  const cheering = golden && !ending;

  // The storm follows the harvest: how many of the tree's eight are off it.
  const picked = mangoesPicked(stage, mango, total);
  const storm = total > 0 ? picked / total : 0;
  const left = Math.max(0, Math.min(HARVEST.length, Math.round(HARVEST.length * (1 - storm))));
  const sunLeft = raining ? 0.12 : 1 - storm * 0.6;

  return (
    <div className={`mo-root br-root${golden ? ' mo-nod' : ''}`} aria-hidden="true" data-testid="mango-orchard" data-scene={scene}
      data-storm={storm.toFixed(2)} data-left={left} data-rain={raining ? '1' : '0'} style={{ opacity: held ? 0.6 : 1 }}>
      <style dangerouslySetInnerHTML={{ __html: ORCHARD_CSS + BR_CSS }} />
      <OrchardDefs />
      <div className="br-grade" style={{ opacity: 0.75 + storm * 0.25 }} />
      <div className="br-warm" />
      <div className="br-sky" />
      <div className="br-sun" style={{ opacity: sunLeft }} />
      <div className="br-rays" style={{ opacity: sunLeft }}>
        <div className="br-rays-inner">
          {[-16, -26, -36, -47].map((deg, i) => (
            <div key={i} className="br-ray" style={{ transform: `rotate(${deg}deg)`, opacity: [0.9, 0.6, 0.75, 0.45][i] }} />
          ))}
        </div>
      </div>

      <FarTrees side="left" />
      <FarTrees side="right" />

      <StormClouds near={raining ? 1.08 : 0.15 + storm * 0.85} lightning={storm >= 0.25 && !raining} />
      <div className="br-gloom" style={{ opacity: raining ? 1 : 0.2 + storm * 0.7 }} />
      {!raining && <Egrets />}

      {BLOWN.map((b, i) => (
        <div key={i} className="br-gust-leaf" style={{ top: `${b.top}%`, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, width: 22 * b.size, height: 10 * b.size }}>
          <svg viewBox="0 -12 100 24" aria-hidden="true"><path d={LEAF_D} fill={b.color} /></svg>
        </div>
      ))}
      <Dragonfly className="br-dfly-a" />
      {!raining && <Dragonfly className="br-dfly-b" />}

      <Trunk />
      <HarvestTree left={left} wind={raining ? 1 : storm} />

      <WallScene sitting={snatching ? 1 : 2}>
        <Troop storm={storm} />
      </WallScene>
      <GrandfatherScene cheering={cheering} basket={basket} dropKey={basketKey} raining={raining} />

      {raining && (
        <>
          <div className="br-rain" data-testid="mango-rain">
            <div className="br-rain-sheet">
              <div className="br-rain-layer br-far" />
              <div className="br-rain-layer" />
            </div>
          </div>
          <div className="br-mist" />
          {RIPPLES.map((r, i) => <span key={i} className="br-ripple" style={{ left: r.left, animationDelay: r.delay }} />)}
        </>
      )}

      {snatching && <MonkeyThief key={`thief-${snatchKey}`} from={snatchFrom} />}
      {golden && <div key={`glow-${goldenKey}`} className="mo-golden-glow" />}
      {golden && !raining && <div key={`break-${goldenKey}`} className="br-sunbreak" />}
      {snatching && <div key={`tint-${snatchKey}`} className="mo-snatch-tint" />}

      <div className="mo-grain" />

      {caption && <CaptionCard key={caption.line} caption={caption} golden={ending && allGolden} />}
    </div>
  );
}

