/**
 * shikara-lake-paint — the canvas painters behind `shikara-lake-room.ts`: the
 * sky and the rising sun, the three hazes of the Zabarwan hills, the ripples
 * and glints of the water, the lotus, the willow and chinar on the banks, the
 * moored houseboat with its carved eaves, the ghat, the far shikaras, and the
 * boat's own cloth and wood (planks, grain, canopy lining, fringe, the gilt
 * name board, the marigold garland).
 *
 * Level 2's open lake (`shikara-open-lake.tsx` in the game) has its own: the
 * clear morning sky with the sun already up, the cumulus that drift over it,
 * Hari Parbat and its fort over the greener Zabarwan, the choppy water and its
 * whitecaps, the wind-blown spray, Char Chinari's four chinars, the reeds, the
 * mooring pole and its red pennant, a blown chinar leaf, and the rainbow.
 *
 * Level 3's floating market (`shikara-floating-market.tsx`) has the blue-hour
 * sky and its sunrise, the stars and old moon, the Pir Panjal's snow, the old
 * city and its wooden shrine, the far market's lights, the vegetable and
 * flower sellers' boats, the mooring post and its lantern, willow fronds, the
 * crowd's boats, and every lantern's halo and reflection.
 *
 * Everything is DRAWN (canvas 2D, nothing fetched) in the activity's own
 * palette (`src/lib/shikara/shikara-palette.ts`), the way the playing screen's
 * `shikara-boat.tsx` / `shikara-backdrop.tsx` draw the same place in SVG, so the
 * demonstration and the game are one lake.
 *
 * Painters take a 2D context and a size and know nothing of three.js beyond
 * `makeTexture`; each leaves what is not paint transparent, so a plane carrying
 * it is a cut-out standing in the water.
 */

import * as THREE from 'three';

import {
  CANOPY_RED, CANOPY_RED_DEEP, CARVED_GOLD, CHINAR, DAWN_APRICOT, DAWN_GOLD, DAWN_INDIGO, DAWN_ROSE, DAWN_VIOLET,
  FRINGE_GOLD, HILL_FAR, HILL_MID, HILL_NEAR, LAKE_SHEEN, LOTUS_DEEP, LOTUS_LEAF, LOTUS_LEAF_DEEP, LOTUS_PINK,
  MARIGOLD, MIST, ROSE, WALNUT, WALNUT_DEEP, WALNUT_LIGHT, WILLOW,
} from '@/lib/shikara/shikara-palette';

/** Deterministic noise in [0, 1). */
export function rand(i: number): number {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

export interface Paper {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
}

/** A canvas and its 2D context, or null where there is no document (server render, tests). */
export function makeCanvas(w: number, h: number): Paper | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d');
  return g ? { c, g } : null;
}

export function makeTexture(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

/** A painter run on a fresh canvas, its texture made, or null without a document. */
export function paintTexture(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false): THREE.CanvasTexture | null {
  const k = makeCanvas(w, h);
  if (!k) return null;
  paint(k.g, w, h);
  return makeTexture(k.c, repeat);
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** `hex` rgba string. */
export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Blend two `#rrggbb` colours, `t` 0..1 from `a` to `b`. */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexRgb(a);
  const [br, bg, bb] = hexRgb(b);
  const k = Math.max(0, Math.min(1, t));
  const h = (x: number): string => Math.round(x).toString(16).padStart(2, '0');
  return `#${h(ar + (br - ar) * k)}${h(ag + (bg - ag) * k)}${h(ab + (bb - ab) * k)}`;
}

/** 0..1 smooth ramp between `a` and `b` (either order). */
export function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// ───────────────────────────── the sky and the sun ─────────────────────────────

/** Sky colours from the zenith to the horizon, deep dawn and the same sky once the sun is up. */
const SKY_POS = [0, 0.5, 0.82, 1] as const;
const SKY_DAWN = [DAWN_INDIGO, DAWN_VIOLET, DAWN_ROSE, DAWN_APRICOT] as const;
const SKY_UP = ['#34447F', '#8B76A7', '#F2A9A0', DAWN_GOLD] as const;

/** Where the sun's gap in the hills sits across the frame (0..1). */
export const SUN_U = 0.62;
/** The sun's disc radius as a fraction of the frame's height. */
export const SUN_R = 0.04;

/** The colour of the sky at the horizon, `p` 0 (before sunrise) to 1 (the sun up). */
export function horizonSky(p: number): string {
  return mix(SKY_DAWN[3], SKY_UP[3], p);
}

/** The water where it meets the horizon: the horizon's colour, steeped in the lake's sheen. */
export function farWater(p: number): string {
  return mix(mix('#B49AB0', '#E9B79C', p), LAKE_SHEEN, 0.18);
}

export function skyColour(p: number, at: number): string {
  let i = 0;
  while (i < SKY_POS.length - 2 && at > SKY_POS[i + 1]) i += 1;
  const k = (at - SKY_POS[i]) / (SKY_POS[i + 1] - SKY_POS[i]);
  return mix(mix(SKY_DAWN[i], SKY_UP[i], p), mix(SKY_DAWN[i + 1], SKY_UP[i + 1], p), k);
}

/** The Zabarwan hills: height above the horizon, as a fraction of the frame's height, of layer 0 (far) to 2 (near) at `u` across. */
export function hillHeight(layer: 0 | 1 | 2, u: number): number {
  const gap = Math.exp(-(((u - SUN_U) / (layer === 0 ? 0.1 : 0.14)) ** 2));
  if (layer === 0) {
    const h = 0.13 + 0.045 * Math.sin(u * 5.1 + 0.4) + 0.028 * Math.sin(u * 11.3 + 1.2) + 0.012 * Math.sin(u * 27 + 2) + (rand(Math.floor(u * 90)) - 0.5) * 0.006;
    return h * (1 - 0.62 * gap);
  }
  if (layer === 1) {
    const h = 0.075 + 0.03 * Math.sin(u * 7.3 + 2.1) + 0.018 * Math.sin(u * 17 + 0.3) + (rand(Math.floor(u * 70) + 40) - 0.5) * 0.006;
    return h * (1 - 0.85 * gap);
  }
  const h = 0.04 + 0.022 * Math.sin(u * 9.1 + 4.0) + 0.012 * Math.sin(u * 23 + 1) + (rand(Math.floor(u * 60) + 90) - 0.5) * 0.005;
  return h * (1 - 0.9 * gap);
}

/** The ridge line the sun rises behind, as a fraction of the height above the horizon. */
export const SUN_RIDGE = Math.max(hillHeight(0, SUN_U), hillHeight(1, SUN_U), hillHeight(2, SUN_U)) + 0.012;

/** The sun's centre, in pixels, for a frame of height `h` with the horizon at `yH`, `p` 0..1 through the rise. */
export function sunCentre(w: number, h: number, yH: number, p: number): { x: number; y: number } {
  const yRidge = yH - SUN_RIDGE * h;
  const from = yRidge + SUN_R * h * 1.15;
  const to = yRidge - SUN_R * h * 2.1;
  return { x: SUN_U * w, y: from + (to - from) * p };
}

/**
 * The sky for a frame of `w` x `h` pixels with the horizon at `yH`: the dawn
 * gradient (indigo, violet, rose, apricot at the hills) turning gold as the
 * sun climbs, the sun's glow and disc behind the hills (the hills are a
 * separate plane painted over this one), and, below the horizon, the water's
 * far colour so no seam shows where the lake's far edge meets it.
 */
export function paintSky(g: CanvasRenderingContext2D, w: number, h: number, yH: number, p: number): void {
  const grad = g.createLinearGradient(0, 0, 0, yH);
  for (const at of [0, 0.3, 0.55, 0.75, 0.9, 1]) grad.addColorStop(at, skyColour(p, at));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.fillStyle = farWater(p);
  g.fillRect(0, yH - 1, w, h - yH + 1);

  const sun = sunCentre(w, h, yH, p);
  const r = SUN_R * h;
  // The glow: wide and warm along the horizon, stronger as the sun nears.
  const glowK = 0.35 + 0.65 * smooth(0, 0.6, p);
  const halo = g.createRadialGradient(sun.x, sun.y, r * 0.5, sun.x, sun.y, h * 0.55);
  halo.addColorStop(0, `rgba(255,214,150,${0.55 * glowK})`);
  halo.addColorStop(0.35, `rgba(255,170,130,${0.26 * glowK})`);
  halo.addColorStop(1, 'rgba(255,170,130,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, yH);
  g.save();
  g.translate(sun.x, yH);
  g.scale(3.2, 1);
  const band = g.createRadialGradient(0, 0, 1, 0, 0, h * 0.2);
  band.addColorStop(0, `rgba(255,214,150,${0.5 * glowK})`);
  band.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = band;
  g.fillRect(-w, -h * 0.2, w * 2, h * 0.2);
  g.restore();
  // The disc.
  const disc = g.createRadialGradient(sun.x, sun.y, r * 0.1, sun.x, sun.y, r);
  disc.addColorStop(0, mix('#FFE9B8', '#FFFBE6', p));
  disc.addColorStop(0.7, mix('#FFC27A', '#FFE29A', p));
  disc.addColorStop(1, mix('#FF9D6A', '#FFD27A', p));
  g.fillStyle = disc;
  g.beginPath();
  g.arc(sun.x, sun.y, r, 0, Math.PI * 2);
  g.fill();
  // A few long streaks of cloud, lit from below as the sun nears.
  g.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const y = yH * (0.2 + rand(i + 3) * 0.55);
    const x = w * (0.04 + rand(i + 9) * 0.8);
    const len = w * (0.12 + rand(i + 14) * 0.2);
    g.strokeStyle = `rgba(255,${180 + Math.round(rand(i) * 40)},${150 + Math.round(rand(i + 2) * 30)},${0.1 + 0.16 * glowK})`;
    g.lineWidth = Math.max(1.5, h * (0.004 + rand(i + 5) * 0.006));
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len * 0.5, y - h * 0.006, x + len, y + h * 0.002);
    g.stroke();
  }
}

/**
 * The hills and the far shore for a frame of `w` x `h` with the horizon at
 * `yH`: the Zabarwan range in three hazes (far lilac, mid, near blue-dark), a
 * saddle in them where the sun rises, the low far shore of willows and
 * a few roofs standing on the water's far edge, pale birds, and a band of
 * morning mist along the horizon that blends the water's edge into all of it.
 * Transparent above the hills: the sky plane shows through.
 */
export function paintHills(g: CanvasRenderingContext2D, w: number, h: number, yH: number): void {
  g.clearRect(0, 0, w, h);
  const layers: { hex: string; mistA: number; rim: string }[] = [
    { hex: HILL_FAR, mistA: 0.34, rim: 'rgba(255,214,170,0.5)' },
    { hex: HILL_MID, mistA: 0.3, rim: 'rgba(255,200,170,0.28)' },
    { hex: HILL_NEAR, mistA: 0.24, rim: 'rgba(255,190,160,0.18)' },
  ];
  const step = Math.max(2, w / 160);
  layers.forEach((layer, k) => {
    const ridge = (x: number): number => yH - hillHeight(k as 0 | 1 | 2, x / w) * h;
    const top = yH - h * 0.2;
    const fill = g.createLinearGradient(0, top, 0, yH);
    fill.addColorStop(0, layer.hex);
    fill.addColorStop(1, mix(layer.hex, MIST, 0.55));
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0, yH + 2);
    for (let x = 0; x <= w + step; x += step) g.lineTo(x, ridge(x));
    g.lineTo(w, yH + 2);
    g.closePath();
    g.fill();
    // The sunward rim light along the ridge.
    g.strokeStyle = layer.rim;
    g.lineWidth = Math.max(1, h * 0.002);
    g.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      if (x === 0) g.moveTo(x, ridge(x) + 1); else g.lineTo(x, ridge(x) + 1);
    }
    g.stroke();
    // Gullies on the far hills, and a dusting of snow high on the far range.
    if (k === 0) {
      for (let i = 0; i < 26; i += 1) {
        const x = rand(i * 3 + 1) * w;
        const y0 = ridge(x) + h * 0.004;
        g.strokeStyle = 'rgba(60,60,100,0.12)';
        g.lineWidth = Math.max(1, h * 0.003);
        g.beginPath();
        g.moveTo(x, y0);
        g.lineTo(x + (rand(i * 3 + 2) - 0.5) * w * 0.03, y0 + h * (0.02 + rand(i * 3 + 3) * 0.04));
        g.stroke();
      }
      g.fillStyle = 'rgba(255,240,235,0.32)';
      for (let i = 0; i < 9; i += 1) {
        const x = (0.05 + rand(i + 60) * 0.55) * w;
        g.beginPath();
        g.ellipse(x, ridge(x) + h * 0.006, w * (0.012 + rand(i + 4) * 0.016), h * 0.004, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    // The mist the hills stand in, thicker toward their feet.
    const m = g.createLinearGradient(0, yH - h * (0.14 - k * 0.03), 0, yH);
    m.addColorStop(0, rgba(MIST, 0));
    m.addColorStop(1, rgba(MIST, layer.mistA + k * 0.1));
    g.fillStyle = m;
    g.fillRect(0, yH - h * (0.14 - k * 0.03), w, h * (0.14 - k * 0.03) + 2);
  });

  // The far shore: a low band of willows and tree-tops, a few roofs and a minaret-small mosque dome.
  const shoreTop = h * 0.03;
  const shore = (x: number): number => yH - shoreTop * (0.5 + 0.5 * Math.sin(x / w * 23 + 1) * 0.5 + (rand(Math.floor(x / (w / 150))) - 0.5) * 0.8);
  g.fillStyle = mix(HILL_NEAR, WILLOW, 0.38);
  g.beginPath();
  g.moveTo(0, yH + 2);
  for (let x = 0; x <= w + step; x += step) g.lineTo(x, shore(x));
  g.lineTo(w, yH + 2);
  g.closePath();
  g.fill();
  for (let i = 0; i < 34; i += 1) {
    const x = rand(i * 5 + 11) * w;
    const r = h * (0.006 + rand(i * 5 + 12) * 0.01);
    g.fillStyle = mix(mix(HILL_NEAR, WILLOW, 0.4), '#8E9A8A', rand(i + 3) * 0.4);
    g.beginPath();
    g.ellipse(x, shore(x) - r * 0.3, r * 1.3, r, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 6; i += 1) {
    const x = (0.08 + rand(i + 70) * 0.84) * w;
    const bw = h * (0.012 + rand(i + 71) * 0.01);
    const base = shore(x) + h * 0.004;
    g.fillStyle = '#C9B7A8';
    g.fillRect(x, base - bw * 0.7, bw, bw * 0.7);
    g.fillStyle = '#7A4E48';
    g.beginPath();
    g.moveTo(x - 1, base - bw * 0.7);
    g.lineTo(x + bw * 0.5, base - bw * 1.2);
    g.lineTo(x + bw + 1, base - bw * 0.7);
    g.fill();
  }
  // The shore's mist, and the horizon's: one band that takes the water's edge into the picture.
  const edge = g.createLinearGradient(0, yH - h * 0.07, 0, yH + 1);
  edge.addColorStop(0, rgba(MIST, 0));
  edge.addColorStop(0.7, rgba(MIST, 0.5));
  edge.addColorStop(1, rgba(mix(MIST, '#F2C9B0', 0.4), 0.95));
  g.fillStyle = edge;
  g.fillRect(0, yH - h * 0.07, w, h * 0.07 + 1);

  // Pale birds going over, high and small.
  g.strokeStyle = 'rgba(255,246,236,0.8)';
  g.lineWidth = Math.max(1, h * 0.003);
  g.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const x = w * (0.16 + rand(i + 20) * 0.3);
    const y = yH - h * (0.24 + rand(i + 21) * 0.08);
    const s = h * (0.008 + rand(i + 22) * 0.006);
    g.beginPath();
    g.moveTo(x - s, y - s * 0.3);
    g.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y);
    g.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - s * 0.3);
    g.stroke();
  }
}

// ───────────────────────────── the water ─────────────────────────────

/** A tile of calm water: soft rings, long pale streaks and darker dimples, near-white so a gradient can colour it. */
export function paintWaterTile(g: CanvasRenderingContext2D, size: number): void {
  g.fillStyle = '#E6EEF0';
  g.fillRect(0, 0, size, size);
  const wrap = (x: number, y: number, draw: (px: number, py: number) => void): void => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(x + dx, y + dy);
  };
  for (let i = 0; i < 26; i += 1) {
    const x = rand(i * 3 + 1) * size;
    const y = rand(i * 3 + 2) * size;
    const r = size * (0.06 + rand(i * 3 + 3) * 0.12);
    wrap(x, y, (px, py) => {
      const grd = g.createRadialGradient(px, py, r * 0.6, px, py, r);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.7, 'rgba(255,255,255,0.18)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.save();
      g.translate(px, py);
      g.scale(1, 0.34);
      g.translate(-px, -py);
      g.fillRect(px - r, py - r, r * 2, r * 2);
      g.restore();
    });
  }
  g.lineCap = 'round';
  for (let i = 0; i < 300; i += 1) {
    const x = rand(i * 4 + 1) * size;
    const y = rand(i * 4 + 2) * size;
    const len = size * (0.03 + rand(i * 4 + 3) * 0.1);
    const light = rand(i * 4 + 4) > 0.45;
    g.strokeStyle = light ? 'rgba(255,255,255,0.5)' : 'rgba(80,110,130,0.2)';
    g.lineWidth = 1 + rand(i + 7) * 1.6;
    wrap(x, y, (px, py) => {
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + len, py + (rand(i + 9) - 0.5) * 2);
      g.stroke();
    });
  }
}

/** The glitter laid under the sun: short gold dashes, thickest down the middle of a column. */
export function paintGlints(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round';
  for (let i = 0; i < 260; i += 1) {
    const u = (rand(i * 3 + 1) + rand(i * 3 + 2)) / 2;
    const env = Math.exp(-(((u - 0.5) / 0.22) ** 2));
    const x = u * w;
    const y = rand(i * 3 + 3) * h;
    const len = w * (0.02 + rand(i + 5) * 0.07);
    g.strokeStyle = `rgba(255,236,190,${(0.25 + rand(i + 8) * 0.6) * env})`;
    g.lineWidth = 1 + rand(i + 11) * 1.8;
    g.beginPath();
    g.moveTo(x - len / 2, y);
    g.lineTo(x + len / 2, y);
    g.stroke();
  }
}

/** A gentle wake: two long pale lines opening from the stern, a stir between them. Apex at the bottom (near the stern). */
export function paintWake(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k += 1) {
      g.strokeStyle = `rgba(255,255,255,${0.5 - k * 0.14})`;
      g.lineWidth = 3 - k * 0.7;
      g.beginPath();
      for (let i = 0; i <= 40; i += 1) {
        const t = i / 40;
        const y = h - t * h;
        const x = w / 2 + s * (w * (0.05 + 0.4 * t ** 0.9 + k * 0.03)) + Math.sin(t * 14 + k * 2) * w * 0.008;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  const stir = g.createRadialGradient(w / 2, h * 0.94, 2, w / 2, h * 0.94, w * 0.2);
  stir.addColorStop(0, 'rgba(255,255,255,0.45)');
  stir.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = stir;
  g.fillRect(0, h * 0.7, w, h * 0.3);
  // Fade with distance.
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.5, 'rgba(0,0,0,0.6)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}

/** A ramp from opaque to clear across the canvas's height: the foam hugging the hull. */
export function paintFoam(g: CanvasRenderingContext2D, w: number, h: number): void {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
}

/** A drift of low mist: a soft horizontal blob. */
export function paintMistPuff(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 7; i += 1) {
    const cx = w * (0.2 + rand(i + 1) * 0.6);
    const cy = h * (0.45 + (rand(i + 2) - 0.5) * 0.3);
    const rx = w * (0.18 + rand(i + 3) * 0.16);
    const ry = h * (0.28 + rand(i + 4) * 0.2);
    g.save();
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    grd.addColorStop(0, 'rgba(255,255,255,0.7)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

// ───────────────────────────── lotus ─────────────────────────────

/** A lotus leaf lying on the water, seen from above: its notch cut out, veins fanning from the middle. */
export function paintLotusPad(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.46;
  const grd = g.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
  grd.addColorStop(0, '#6FA05C');
  grd.addColorStop(0.6, LOTUS_LEAF);
  grd.addColorStop(1, LOTUS_LEAF_DEEP);
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(cx, cy);
  g.arc(cx, cy, r, 0.22, Math.PI * 2 - 0.22);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(190,225,160,0.45)';
  g.lineWidth = Math.max(1, w * 0.012);
  for (let a = 0.7; a < Math.PI * 2 - 0.4; a += 0.62) {
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    g.stroke();
  }
  g.strokeStyle = 'rgba(20,60,32,0.6)';
  g.lineWidth = Math.max(1, w * 0.018);
  g.beginPath();
  g.arc(cx, cy, r - 1, 0.22, Math.PI * 2 - 0.22);
  g.stroke();
  // A bead of dew.
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.beginPath();
  g.ellipse(cx - r * 0.3, cy - r * 0.15, r * 0.14, r * 0.07, -0.4, 0, Math.PI * 2);
  g.fill();
}

/** A pink lotus on its stem, seen from the front, the stem's foot at the bottom. */
export function paintLotusFlower(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const cx = w / 2;
  g.strokeStyle = LOTUS_LEAF_DEEP;
  g.lineWidth = w * 0.05;
  g.beginPath();
  g.moveTo(cx, h);
  g.quadraticCurveTo(cx + w * 0.04, h * 0.7, cx, h * 0.55);
  g.stroke();
  const petal = (angle: number, len: number, fill: string, edge: string): void => {
    g.save();
    g.translate(cx, h * 0.55);
    g.rotate(angle);
    g.fillStyle = fill;
    g.strokeStyle = edge;
    g.lineWidth = Math.max(1, w * 0.012);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-w * 0.2, -len * 0.35, -w * 0.12, -len * 0.9, 0, -len);
    g.bezierCurveTo(w * 0.12, -len * 0.9, w * 0.2, -len * 0.35, 0, 0);
    g.fill();
    g.stroke();
    g.restore();
  };
  for (const a of [-1.15, 1.15, -0.72, 0.72]) petal(a, h * 0.38, LOTUS_PINK, LOTUS_DEEP);
  for (const a of [-0.34, 0.34]) petal(a, h * 0.46, '#FAB3C8', LOTUS_DEEP);
  petal(0, h * 0.5, '#FFD6E2', LOTUS_DEEP);
  g.fillStyle = '#F7D36A';
  g.beginPath();
  g.ellipse(cx, h * 0.56, w * 0.07, h * 0.03, 0, 0, Math.PI * 2);
  g.fill();
}

// ───────────────────────────── the banks ─────────────────────────────

/** The bank a tree or a house stands on: a little mound of earth with reeds, painted along the bottom `band` pixels of a cut-out. */
function bank(g: CanvasRenderingContext2D, w: number, base: number, band: number, seed: number): void {
  const earth = g.createLinearGradient(0, base - band, 0, base);
  earth.addColorStop(0, '#5E6B45');
  earth.addColorStop(1, '#2F3A2C');
  g.fillStyle = earth;
  g.beginPath();
  g.moveTo(w * 0.02, base);
  g.quadraticCurveTo(w * 0.1, base - band * 1.1, w * 0.3, base - band * 0.85);
  g.quadraticCurveTo(w * 0.5, base - band * 1.15, w * 0.7, base - band * 0.85);
  g.quadraticCurveTo(w * 0.9, base - band * 1.1, w * 0.98, base);
  g.closePath();
  g.fill();
  g.lineCap = 'round';
  for (let i = 0; i < 34; i += 1) {
    const x = w * (0.04 + rand(seed + i) * 0.92);
    const y = base - band * (0.15 + rand(seed + i + 40) * 0.5);
    const len = band * (0.7 + rand(seed + i + 80) * 1.1);
    g.strokeStyle = mix('#3E5A34', '#8DA56A', rand(seed + i + 120));
    g.lineWidth = Math.max(1, w * 0.005);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + (rand(seed + i + 160) - 0.5) * len * 0.5, y - len * 0.6, x + (rand(seed + i + 200) - 0.5) * len * 0.8, y - len);
    g.stroke();
  }
}

/** A weeping willow on its bank: a leaning trunk and a crown whose long strands hang to the water. */
export function paintWillow(g: CanvasRenderingContext2D, w: number, h: number, seed = 0): void {
  g.clearRect(0, 0, w, h);
  const base = h * 0.96;
  bank(g, w, base, h * 0.08, seed + 5);
  const lean = (rand(seed + 1) - 0.5) * w * 0.1;
  g.strokeStyle = '#3B3128';
  g.lineCap = 'round';
  g.lineWidth = w * 0.06;
  g.beginPath();
  g.moveTo(w * 0.5, base - h * 0.04);
  g.quadraticCurveTo(w * 0.5 + lean * 0.4, h * 0.6, w * 0.5 + lean, h * 0.34);
  g.stroke();
  g.lineWidth = w * 0.03;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(w * 0.5 + lean, h * 0.38);
    g.quadraticCurveTo(w * 0.5 + lean + s * w * 0.12, h * 0.24, w * 0.5 + lean + s * w * 0.28, h * 0.22);
    g.stroke();
  }
  // The crown's body, then the strands.
  const blob = (x: number, y: number, r: number, col: string): void => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
    g.fill();
  };
  const cx = w * 0.5 + lean;
  for (let i = 0; i < 16; i += 1) {
    blob(cx + (rand(seed + i) - 0.5) * w * 0.62, h * (0.2 + rand(seed + i + 30) * 0.12), w * (0.1 + rand(seed + i + 60) * 0.08), mix(WILLOW, '#9DBB6E', rand(seed + i + 90) * 0.6));
  }
  for (let i = 0; i < 110; i += 1) {
    const x0 = cx + (rand(seed + i * 3 + 1) - 0.5) * w * 0.8;
    const y0 = h * (0.2 + rand(seed + i * 3 + 2) * 0.12);
    const len = h * (0.34 + rand(seed + i * 3 + 3) * 0.34);
    const sway = (rand(seed + i + 300) - 0.5) * w * 0.06;
    g.strokeStyle = mix(mix(WILLOW, '#2D4A2C', rand(seed + i + 400) * 0.6), '#B2CC86', rand(seed + i + 500) * 0.4);
    g.globalAlpha = 0.55 + rand(seed + i + 600) * 0.4;
    g.lineWidth = Math.max(1, w * 0.008 + rand(seed + i) * 1.4);
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + sway, y0 + len * 0.55, x0 + sway * 1.4, Math.min(base - h * 0.05, y0 + len));
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** A chinar: a great round crown of broad, many-fingered leaves on a thick grey trunk. */
export function paintChinar(g: CanvasRenderingContext2D, w: number, h: number, seed = 0): void {
  g.clearRect(0, 0, w, h);
  const base = h * 0.96;
  bank(g, w, base, h * 0.07, seed + 9);
  const trunk = g.createLinearGradient(w * 0.4, 0, w * 0.6, 0);
  trunk.addColorStop(0, '#5A5048');
  trunk.addColorStop(1, '#2E2824');
  g.fillStyle = trunk;
  g.beginPath();
  g.moveTo(w * 0.44, base - h * 0.03);
  g.quadraticCurveTo(w * 0.46, h * 0.6, w * 0.4, h * 0.4);
  g.lineTo(w * 0.6, h * 0.4);
  g.quadraticCurveTo(w * 0.54, h * 0.6, w * 0.57, base - h * 0.03);
  g.closePath();
  g.fill();
  const lobes: [number, number, number][] = [];
  for (let i = 0; i < 20; i += 1) {
    const a = rand(seed + i) * Math.PI * 2;
    const d = Math.sqrt(rand(seed + i + 30));
    lobes.push([w * 0.5 + Math.cos(a) * d * w * 0.3, h * 0.3 + Math.sin(a) * d * h * 0.2, w * (0.11 + rand(seed + i + 60) * 0.07)]);
  }
  lobes.forEach(([x, y, r], i) => {
    g.fillStyle = mix(mix(CHINAR, '#25421F', rand(seed + i + 100) * 0.7), '#7A9A4E', 0.22 * rand(seed + i + 140));
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  });
  // Leaf-fingers along the crown's edge and a warm lit side.
  for (let i = 0; i < 160; i += 1) {
    const a = rand(seed + i * 2 + 1) * Math.PI * 2;
    const d = 0.55 + rand(seed + i * 2 + 2) * 0.5;
    const x = w * 0.5 + Math.cos(a) * d * w * 0.3;
    const y = h * 0.3 + Math.sin(a) * d * h * 0.2;
    const lit = Math.cos(a - 5.3) > 0.2;
    g.fillStyle = lit ? mix('#6C8C42', '#C9A04A', rand(seed + i) * 0.5) : mix(CHINAR, '#1F3A1B', rand(seed + i) * 0.7);
    g.beginPath();
    g.arc(x, y, w * (0.012 + rand(seed + i + 3) * 0.02), 0, Math.PI * 2);
    g.fill();
  }
}

/** A moored houseboat seen from the water: walnut hull, panelled cabin with lit lattice windows, carved eaves, a pitched roof and a flag. Waterline at 0.9 h. */
export function paintHouseboat(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const wl = h * 0.9;
  // Hull.
  g.fillStyle = WALNUT_DEEP;
  g.beginPath();
  g.moveTo(w * 0.02, wl - h * 0.1);
  g.lineTo(w * 0.98, wl - h * 0.1);
  g.quadraticCurveTo(w * 0.96, wl, w * 0.9, wl);
  g.lineTo(w * 0.1, wl);
  g.quadraticCurveTo(w * 0.04, wl, w * 0.02, wl - h * 0.1);
  g.fill();
  g.fillStyle = CARVED_GOLD;
  g.fillRect(w * 0.025, wl - h * 0.1, w * 0.95, h * 0.012);
  g.fillRect(w * 0.04, wl - h * 0.045, w * 0.92, h * 0.007);
  // Cabin walls: panelled walnut.
  const cx0 = w * 0.07;
  const cx1 = w * 0.93;
  const cy0 = h * 0.34;
  const cy1 = wl - h * 0.1;
  const wall = g.createLinearGradient(0, cy0, 0, cy1);
  wall.addColorStop(0, WALNUT_LIGHT);
  wall.addColorStop(1, WALNUT);
  g.fillStyle = wall;
  g.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
  g.strokeStyle = 'rgba(30,16,10,0.4)';
  g.lineWidth = 1;
  for (let x = cx0; x < cx1; x += w * 0.018) {
    g.beginPath();
    g.moveTo(x, cy0);
    g.lineTo(x, cy1);
    g.stroke();
  }
  // Windows: arched, a lit amber glow behind a dark lattice, a curtain tied back.
  const nWin = 7;
  const ww = (cx1 - cx0) / (nWin * 1.5 + 0.5);
  for (let i = 0; i < nWin; i += 1) {
    const x = cx0 + ww * 0.5 + i * ww * 1.5;
    const y = cy0 + h * 0.07;
    const wh = (cy1 - cy0) * 0.62;
    g.fillStyle = i === 3 ? '#8A5A36' : '#F4C26B';
    g.beginPath();
    g.moveTo(x, y + wh);
    g.lineTo(x, y + ww * 0.5);
    g.arc(x + ww / 2, y + ww * 0.5, ww / 2, Math.PI, 0);
    g.lineTo(x + ww, y + wh);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(46,26,18,0.85)';
    g.lineWidth = Math.max(1, ww * 0.06);
    for (let k = 1; k < 4; k += 1) {
      g.beginPath();
      g.moveTo(x + (ww * k) / 4, y + ww * 0.2);
      g.lineTo(x + (ww * k) / 4, y + wh);
      g.stroke();
    }
    for (let k = 1; k < 4; k += 1) {
      g.beginPath();
      g.moveTo(x, y + ww * 0.5 + ((wh - ww * 0.5) * k) / 4);
      g.lineTo(x + ww, y + ww * 0.5 + ((wh - ww * 0.5) * k) / 4);
      g.stroke();
    }
    g.strokeStyle = CARVED_GOLD;
    g.lineWidth = Math.max(1, ww * 0.08);
    g.beginPath();
    g.moveTo(x, y + wh);
    g.lineTo(x, y + ww * 0.5);
    g.arc(x + ww / 2, y + ww * 0.5, ww / 2, Math.PI, 0);
    g.lineTo(x + ww, y + wh);
    g.stroke();
  }
  // Carved eaves: a fascia board with a fretwork of lobes hanging from it.
  const ey = cy0 - h * 0.02;
  g.fillStyle = '#E0BE82';
  g.fillRect(cx0 - w * 0.03, ey, cx1 - cx0 + w * 0.06, h * 0.035);
  g.fillStyle = '#C99A52';
  const lobe = w * 0.016;
  for (let x = cx0 - w * 0.03; x < cx1 + w * 0.03; x += lobe * 2) {
    g.beginPath();
    g.moveTo(x, ey + h * 0.035);
    g.quadraticCurveTo(x + lobe, ey + h * 0.035 + lobe * 1.7, x + lobe * 2, ey + h * 0.035);
    g.fill();
  }
  g.fillStyle = CARVED_GOLD;
  for (let x = cx0; x < cx1; x += lobe * 4) {
    g.beginPath();
    g.arc(x + lobe, ey + h * 0.018, lobe * 0.35, 0, Math.PI * 2);
    g.fill();
  }
  // The pitched roof, and a chimney with its thread of smoke.
  g.fillStyle = '#4F5F48';
  g.beginPath();
  g.moveTo(cx0 - w * 0.04, ey);
  g.lineTo(cx0 + w * 0.06, h * 0.12);
  g.lineTo(cx1 - w * 0.06, h * 0.12);
  g.lineTo(cx1 + w * 0.04, ey);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(20,30,20,0.35)';
  for (let x = cx0; x < cx1; x += w * 0.03) {
    g.beginPath();
    g.moveTo(x, ey);
    g.lineTo(x + (x - w / 2) * 0.1, h * 0.12);
    g.stroke();
  }
  g.fillStyle = '#6B4636';
  g.fillRect(w * 0.7, h * 0.03, w * 0.025, h * 0.1);
  g.strokeStyle = 'rgba(235,235,245,0.45)';
  g.lineWidth = Math.max(1, w * 0.006);
  g.beginPath();
  g.moveTo(w * 0.7125, h * 0.03);
  g.bezierCurveTo(w * 0.69, h * 0.0, w * 0.74, -h * 0.02, w * 0.72, -h * 0.05);
  g.stroke();
  // A little flag on the bow.
  g.strokeStyle = WALNUT_DEEP;
  g.lineWidth = w * 0.004;
  g.beginPath();
  g.moveTo(w * 0.965, wl - h * 0.1);
  g.lineTo(w * 0.965, h * 0.18);
  g.stroke();
  g.fillStyle = CANOPY_RED;
  g.beginPath();
  g.moveTo(w * 0.965, h * 0.18);
  g.lineTo(w * 0.915, h * 0.21);
  g.lineTo(w * 0.965, h * 0.24);
  g.fill();
  // Its reflection: a dark smudge on the water below.
  const refl = g.createLinearGradient(0, wl, 0, h);
  refl.addColorStop(0, 'rgba(30,22,40,0.5)');
  refl.addColorStop(1, 'rgba(30,22,40,0)');
  g.fillStyle = refl;
  g.fillRect(w * 0.06, wl, w * 0.88, h - wl);
}

/** A wooden ghat: a platform on piles and steps going down into the water. Waterline at 0.88 h. */
export function paintGhat(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const wl = h * 0.88;
  bank(g, w, wl + h * 0.02, h * 0.16, 17);
  // The stone retaining wall and the platform on top.
  g.fillStyle = '#6A6058';
  g.fillRect(w * 0.02, h * 0.42, w * 0.96, h * 0.1);
  g.strokeStyle = 'rgba(30,26,22,0.4)';
  g.lineWidth = 1;
  for (let i = 0; i < 12; i += 1) {
    g.beginPath();
    g.moveTo(w * 0.02 + i * w * 0.08, h * 0.42);
    g.lineTo(w * 0.02 + i * w * 0.08, h * 0.52);
    g.stroke();
  }
  g.fillStyle = WALNUT_LIGHT;
  g.fillRect(0, h * 0.38, w, h * 0.05);
  g.fillStyle = WALNUT_DEEP;
  g.fillRect(0, h * 0.425, w, h * 0.012);
  // Steps: narrower and lower toward the water.
  for (let i = 0; i < 6; i += 1) {
    const top = h * 0.52 + i * h * 0.06;
    const inset = i * w * 0.045;
    g.fillStyle = i % 2 ? '#B58E5E' : WALNUT_LIGHT;
    g.fillRect(w * 0.18 + inset, top, w * 0.64 - inset * 2, h * 0.034);
    g.fillStyle = 'rgba(30,18,10,0.55)';
    g.fillRect(w * 0.18 + inset, top + h * 0.034, w * 0.64 - inset * 2, h * 0.026);
  }
  // Piles standing in the water, a mooring post and its rope.
  for (const x of [0.06, 0.2, 0.8, 0.94]) {
    g.fillStyle = WALNUT_DEEP;
    g.fillRect(w * x - w * 0.012, h * 0.44, w * 0.024, wl - h * 0.44);
  }
  g.fillStyle = WALNUT;
  g.fillRect(w * 0.88, h * 0.26, w * 0.03, h * 0.16);
  g.fillStyle = CARVED_GOLD;
  g.beginPath();
  g.arc(w * 0.895, h * 0.26, w * 0.02, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#C9B48A';
  g.lineWidth = Math.max(1.5, w * 0.006);
  g.beginPath();
  g.moveTo(w * 0.895, h * 0.33);
  g.quadraticCurveTo(w * 0.7, h * 0.5, w * 0.62, wl - h * 0.02);
  g.stroke();
  // A clay pot and a marigold string.
  g.fillStyle = '#B5593A';
  g.beginPath();
  g.ellipse(w * 0.1, h * 0.33, w * 0.03, h * 0.05, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = MARIGOLD;
  for (let i = 0; i < 9; i += 1) {
    g.beginPath();
    g.arc(w * (0.28 + i * 0.05), h * (0.37 + Math.sin(i / 8 * Math.PI) * 0.03), w * 0.012, 0, Math.PI * 2);
    g.fill();
  }
}

/** A shikara far off: a low walnut hull, a red canopy, a boatman standing at the stern. */
export function paintFarShikara(g: CanvasRenderingContext2D, w: number, h: number, flip: boolean): void {
  g.clearRect(0, 0, w, h);
  g.save();
  if (flip) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  const wl = h * 0.8;
  g.fillStyle = WALNUT_DEEP;
  g.beginPath();
  g.moveTo(w * 0.04, wl - h * 0.22);
  g.quadraticCurveTo(w * 0.1, wl - h * 0.04, w * 0.2, wl);
  g.lineTo(w * 0.8, wl);
  g.quadraticCurveTo(w * 0.92, wl - h * 0.05, w * 0.97, wl - h * 0.12);
  g.lineTo(w * 0.8, wl - h * 0.1);
  g.lineTo(w * 0.2, wl - h * 0.1);
  g.closePath();
  g.fill();
  g.fillStyle = CARVED_GOLD;
  g.fillRect(w * 0.2, wl - h * 0.1, w * 0.6, h * 0.025);
  // Canopy.
  g.fillStyle = CANOPY_RED;
  g.beginPath();
  g.moveTo(w * 0.26, wl - h * 0.1);
  g.lineTo(w * 0.28, wl - h * 0.42);
  g.lineTo(w * 0.7, wl - h * 0.46);
  g.lineTo(w * 0.72, wl - h * 0.1);
  g.closePath();
  g.fill();
  g.fillStyle = FRINGE_GOLD;
  g.fillRect(w * 0.27, wl - h * 0.46, w * 0.44, h * 0.04);
  g.fillStyle = 'rgba(255,214,150,0.5)';
  g.fillRect(w * 0.34, wl - h * 0.35, w * 0.28, h * 0.2);
  // The boatman at the stern with his paddle.
  g.fillStyle = '#2B2F4A';
  g.fillRect(w * 0.82, wl - h * 0.5, w * 0.035, h * 0.4);
  g.fillStyle = '#B98A6A';
  g.beginPath();
  g.arc(w * 0.8375, wl - h * 0.56, w * 0.026, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = WALNUT_LIGHT;
  g.lineWidth = Math.max(1, w * 0.012);
  g.beginPath();
  g.moveTo(w * 0.9, wl - h * 0.5);
  g.lineTo(w * 0.8, wl + h * 0.12);
  g.stroke();
  g.restore();
  // The reflection under it.
  const refl = g.createLinearGradient(0, wl, 0, h);
  refl.addColorStop(0, 'rgba(40,24,40,0.45)');
  refl.addColorStop(1, 'rgba(40,24,40,0)');
  g.fillStyle = refl;
  g.fillRect(w * 0.1, wl, w * 0.8, h - wl);
}

// ───────────────────────────── the boat's own cloth and wood ─────────────────────────────

/** Floorboards: five planks across, seams, butt joints, grain, nail heads. Planks run up the canvas. */
export function paintPlanks(g: CanvasRenderingContext2D, w: number, h: number): void {
  const n = 5;
  const pw = w / n;
  for (let i = 0; i < n; i += 1) {
    g.fillStyle = mix(WALNUT_LIGHT, WALNUT, 0.15 + rand(i + 1) * 0.5);
    g.fillRect(i * pw, 0, pw, h);
    // Butt joints at their own places.
    const joint = h * (0.15 + rand(i + 20) * 0.7);
    g.fillStyle = mix(WALNUT_LIGHT, WALNUT, 0.1 + rand(i + 31) * 0.5);
    g.fillRect(i * pw, 0, pw, joint);
    g.fillStyle = 'rgba(25,12,8,0.7)';
    g.fillRect(i * pw, joint - 1, pw, 3);
    for (let k = 0; k < 26; k += 1) {
      const x = i * pw + rand(i * 50 + k) * pw;
      g.strokeStyle = rand(i * 50 + k + 9) > 0.5 ? 'rgba(40,20,12,0.22)' : 'rgba(255,220,170,0.12)';
      g.lineWidth = 1 + rand(k) * 1.5;
      g.beginPath();
      g.moveTo(x, rand(k + i) * h * 0.2);
      g.lineTo(x + (rand(k + 3) - 0.5) * 6, h * (0.6 + rand(k + 7) * 0.4));
      g.stroke();
    }
    g.fillStyle = 'rgba(20,10,6,0.55)';
    for (const y of [joint - h * 0.03, joint + h * 0.03]) {
      g.beginPath();
      g.arc(i * pw + pw * 0.2, y, 2, 0, Math.PI * 2);
      g.arc(i * pw + pw * 0.8, y, 2, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(15,7,4,0.85)';
    g.fillRect(i * pw - 1.5, 0, 3, h);
  }
}

/** A near-white wood grain for a mesh whose colour comes from elsewhere: long streaks along the canvas's width. */
export function paintGrain(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#F2EEEA';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    const y = rand(i * 2 + 1) * h;
    g.strokeStyle = rand(i * 2 + 2) > 0.4 ? 'rgba(90,60,40,0.18)' : 'rgba(255,255,255,0.4)';
    g.lineWidth = 0.6 + rand(i + 4) * 2;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + (rand(i + 5) - 0.5) * 8, w * 0.7, y + (rand(i + 6) - 0.5) * 8, w, y + (rand(i + 7) - 0.5) * 6);
    g.stroke();
  }
}

/** The underside of the canopy's roof: deep red cloth, a gold border, fine gold stripes. Across = x, up the canvas = z. */
export function paintRoofLining(g: CanvasRenderingContext2D, w: number, h: number): void {
  const grd = g.createLinearGradient(0, 0, w, 0);
  grd.addColorStop(0, CANOPY_RED_DEEP);
  grd.addColorStop(0.5, CANOPY_RED);
  grd.addColorStop(1, CANOPY_RED_DEEP);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = rgba(CARVED_GOLD, 0.7);
  g.lineWidth = Math.max(1, w * 0.008);
  for (let i = 1; i < 9; i += 1) {
    g.beginPath();
    g.moveTo((w * i) / 9, 0);
    g.lineTo((w * i) / 9, h);
    g.stroke();
  }
  g.strokeStyle = CARVED_GOLD;
  g.lineWidth = w * 0.03;
  g.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
  g.fillStyle = rgba(FRINGE_GOLD, 0.8);
  for (let y = h * 0.08; y < h; y += h * 0.14) {
    for (let x = w * 0.14; x < w; x += w * 0.2) {
      g.beginPath();
      g.arc(x, y, w * 0.012, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** The canopy's front valance: a red band with gold work above a fringe of gold tassels. Transparent below the tassels. */
export function paintValance(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const band = h * 0.62;
  const grd = g.createLinearGradient(0, 0, 0, band);
  grd.addColorStop(0, CANOPY_RED);
  grd.addColorStop(1, CANOPY_RED_DEEP);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, band);
  g.fillStyle = CARVED_GOLD;
  g.fillRect(0, 0, w, h * 0.07);
  g.fillRect(0, band - h * 0.07, w, h * 0.07);
  g.fillStyle = FRINGE_GOLD;
  for (let x = w * 0.01; x < w; x += w * 0.04) {
    g.beginPath();
    g.moveTo(x, band * 0.22);
    g.lineTo(x + w * 0.012, band * 0.5);
    g.lineTo(x, band * 0.78);
    g.lineTo(x - w * 0.012, band * 0.5);
    g.closePath();
    g.fill();
  }
  // Tassels.
  g.lineCap = 'round';
  for (let x = w * 0.004; x < w; x += w * 0.012) {
    const len = (h - band) * (0.7 + rand(Math.floor(x)) * 0.3);
    g.strokeStyle = rand(Math.floor(x) + 3) > 0.5 ? FRINGE_GOLD : CARVED_GOLD;
    g.lineWidth = Math.max(1.5, w * 0.003);
    g.beginPath();
    g.moveTo(x, band);
    g.lineTo(x, band + len);
    g.stroke();
    g.fillStyle = FRINGE_GOLD;
    g.beginPath();
    g.arc(x, band + len, w * 0.0035, 0, Math.PI * 2);
    g.fill();
  }
}

/** The gilt name board of the boat: "GUL-E-DAL" in gold on dark red, a lotus either side. */
export function paintNameBoard(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = CANOPY_RED_DEEP;
  g.fillRect(0, 0, w, h);
  const edge = g.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, 'rgba(255,214,150,0.22)');
  edge.addColorStop(0.5, 'rgba(255,214,150,0)');
  edge.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = CARVED_GOLD;
  g.lineWidth = h * 0.07;
  g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
  g.lineWidth = h * 0.025;
  g.strokeRect(h * 0.16, h * 0.16, w - h * 0.32, h * 0.68);
  g.fillStyle = FRINGE_GOLD;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${Math.round(h * 0.5)}px Georgia, 'Times New Roman', serif`;
  const word = 'GUL-E-DAL';
  const gap = h * 0.06;
  const widths = word.split('').map((ch) => g.measureText(ch).width + gap);
  let x = w / 2 - widths.reduce((a, b) => a + b, 0) / 2 + gap / 2;
  word.split('').forEach((ch, i) => {
    g.fillText(ch, x + widths[i] / 2 - gap / 2, h * 0.53);
    x += widths[i];
  });
  for (const s of [-1, 1]) {
    const cx = w / 2 + s * (w * 0.5 - h * 0.55);
    for (const a of [-0.7, 0, 0.7]) {
      g.save();
      g.translate(cx, h * 0.55);
      g.rotate(a);
      g.beginPath();
      g.ellipse(0, -h * 0.13, h * 0.055, h * 0.17, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
}

/** A string of marigolds and roses, tiled along a garland. */
export function paintGarland(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#F29A12';
  g.fillRect(0, 0, w, h);
  const n = 8;
  for (let i = 0; i < n * 2; i += 1) {
    const x = ((i + 0.5) * w) / (n * 2);
    const y = h * (0.28 + (i % 2) * 0.44);
    const rose = i % 7 === 3;
    g.fillStyle = rose ? ROSE : mix(MARIGOLD, '#FFD06A', rand(i + 1) * 0.5);
    g.beginPath();
    g.arc(x, y, h * 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rose ? '#8E1C33' : '#D9800F';
    g.beginPath();
    g.arc(x, y, h * 0.13, 0, Math.PI * 2);
    g.fill();
  }
}

// ───────────────────────────── the open lake (Level 2) ─────────────────────────────

/** Where the sun stands in the open lake's sky, across the frame (0..1): high on the left, the glitter under it. */
export const OPEN_SUN_U = 0.22;
/** The open lake's sky from the zenith to the horizon: a clear, wind-swept morning blue (the game's `skol-sky`). */
const OPEN_SKY_POS = [0, 0.38, 0.66, 0.86, 1] as const;
const OPEN_SKY = ['#2C6BA6', '#5D9DD0', '#A9D2EC', '#E4F0F2', '#F4EEDC'] as const;
/** The open water where it meets the horizon, pale with the sky in it. */
export const OPEN_FAR_WATER = '#9CC6D8';

/** A round blob that stays round on screen on a canvas stretched `sx` across (screen px across per screen px up, per canvas px). */
function roundBlob(g: CanvasRenderingContext2D, x: number, y: number, r: number, sx: number, fill: string | CanvasGradient): void {
  g.save();
  g.translate(x, y);
  g.scale(1 / sx, 1);
  g.fillStyle = fill;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * The open lake's sky for a frame of `w` x `h` with the horizon at `yH`: a
 * clear blue morning going pale at the hills, the sun already high on the
 * left with its glow and a few faint rays, wind-combed cirrus, and below the
 * horizon the far water's colour so no seam shows. Painted once per resize:
 * nothing in it changes with the clip.
 */
export function paintOpenSky(g: CanvasRenderingContext2D, w: number, h: number, yH: number, sx = 1): void {
  const grad = g.createLinearGradient(0, 0, 0, yH);
  OPEN_SKY_POS.forEach((at, i) => grad.addColorStop(at, OPEN_SKY[i]));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.fillStyle = OPEN_FAR_WATER;
  g.fillRect(0, yH - 1, w, h - yH + 1);

  const r = Math.max(4, Math.min(h * 0.032, yH * 0.09));
  // The glow, wide and soft, and a few rays falling toward the water.
  g.save();
  g.translate(OPEN_SUN_U * w, yH * 0.24);
  g.scale(1 / sx, 1);
  const halo = g.createRadialGradient(0, 0, r * 0.4, 0, 0, h * 0.5);
  halo.addColorStop(0, 'rgba(255,251,234,0.85)');
  halo.addColorStop(0.12, 'rgba(255,240,194,0.42)');
  halo.addColorStop(0.45, 'rgba(255,230,176,0.12)');
  halo.addColorStop(1, 'rgba(255,230,176,0)');
  g.fillStyle = halo;
  g.fillRect(-h, -h, h * 2, h * 2);
  for (let i = 0; i < 5; i += 1) {
    const a = (-0.5 + i * 0.27) * 0.55;
    const len = yH * 1.2;
    const spread = r * (1.1 + i * 0.25);
    const ray = g.createLinearGradient(0, 0, Math.sin(a) * len, Math.cos(a) * len);
    ray.addColorStop(0, `rgba(255,246,218,${0.12 + (i % 2) * 0.05})`);
    ray.addColorStop(1, 'rgba(255,246,218,0)');
    g.fillStyle = ray;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.sin(a) * len - spread, Math.cos(a) * len);
    g.lineTo(Math.sin(a) * len + spread, Math.cos(a) * len);
    g.closePath();
    g.fill();
  }
  const disc = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  disc.addColorStop(0, '#FFFFFF');
  disc.addColorStop(0.6, '#FFF8DC');
  disc.addColorStop(1, 'rgba(255,236,170,0.9)');
  g.fillStyle = disc;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // High cirrus, combed by the wind.
  g.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const y = yH * (0.1 + i * 0.13 + rand(i + 31) * 0.05);
    g.strokeStyle = `rgba(255,255,255,${0.2 - i * 0.03})`;
    g.lineWidth = Math.max(1.5, h * (0.006 - i * 0.001));
    g.beginPath();
    g.moveTo(-w * 0.05, y + h * 0.006);
    g.bezierCurveTo(w * 0.3, y - h * 0.01, w * 0.6, y + h * 0.016, w * 1.05, y - h * 0.002);
    g.stroke();
  }
}

/**
 * The cumulus for the open lake's sky, on their own transparent sheet (a
 * frame of `w` x `h`, horizon at `yH`) that slides across with the free clock:
 * flat grey undersides, sunlit tops, each drawn again a frame's width either
 * side so the sheet tiles across without a seam.
 */
export function paintCumulus(g: CanvasRenderingContext2D, w: number, h: number, yH: number, sx = 1): void {
  g.clearRect(0, 0, w, h);
  const wide = w * sx;
  const clouds = [
    { u: 0.08, base: 0.7, cw: 0.3, seed: 5 },
    { u: 0.47, base: 0.5, cw: 0.36, seed: 9 },
    { u: 0.8, base: 0.76, cw: 0.24, seed: 13 },
  ];
  for (const c of clouds) {
    const cwV = Math.min(c.cw * wide, h * 0.42);
    const chV = cwV * 0.36;
    const baseY = yH * c.base;
    const puffs: { x: number; y: number; r: number }[] = [];
    const n = 9;
    for (let i = 0; i < n; i += 1) {
      const u = i / (n - 1);
      const hump = Math.sin(u * Math.PI);
      const rad = chV * 0.32 * (0.55 + hump * 0.75) * (0.85 + rand(c.seed * 17 + i) * 0.3);
      puffs.push({ x: (-0.5 + u) * cwV + (rand(c.seed * 19 + i) - 0.5) * cwV * 0.05, y: baseY - rad * 0.55 - hump * chV * 0.28, r: rad });
    }
    for (let i = 0; i < 4; i += 1) {
      const u = 0.25 + rand(c.seed * 23 + i) * 0.5;
      puffs.push({ x: (-0.5 + u) * cwV, y: baseY - chV * (0.62 + rand(c.seed * 29 + i) * 0.18), r: chV * (0.2 + rand(c.seed * 31 + i) * 0.12) });
    }
    for (const dx of [-w, 0, w]) {
      const cx = c.u * w + dx;
      g.save();
      // The flat bottom.
      g.beginPath();
      g.rect(cx - cwV / sx, 0, (cwV * 2) / sx, baseY + chV * 0.04);
      g.clip();
      for (const p of puffs) roundBlob(g, cx + (p.x + p.r * 0.08) / sx, p.y + p.r * 0.14, p.r, sx, 'rgba(160,174,198,0.85)');
      for (const p of puffs) {
        g.save();
        g.translate(cx + p.x / sx, p.y);
        g.scale(1 / sx, 1);
        const lit = g.createRadialGradient(-p.r * 0.2, -p.r * 0.3, p.r * 0.1, 0, 0, p.r * 0.94);
        lit.addColorStop(0, '#FFFFFF');
        lit.addColorStop(0.6, '#F6F8FB');
        lit.addColorStop(1, '#DCE5EF');
        g.fillStyle = lit;
        g.beginPath();
        g.arc(0, 0, p.r * 0.94, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.restore();
    }
  }
}

/** The ranges behind the open lake: height above the horizon as a fraction of the frame's height, layer 0 (the far snow) or 1 (the green Zabarwan). */
function openRidge(layer: 0 | 1, u: number): number {
  if (layer === 0) return 0.06 + 0.02 * Math.sin(u * 6.3 + 0.9) + 0.012 * Math.sin(u * 15 + 2.2) + (rand(Math.floor(u * 90) + 7) - 0.5) * 0.004;
  return 0.042 + 0.018 * Math.sin(u * 4.7 + 2.4) + 0.01 * Math.sin(u * 13 + 0.6) + (rand(Math.floor(u * 70) + 50) - 0.5) * 0.004;
}

/** Hari Parbat's default place across the frame (0..1), and its half-width and height as fractions of the frame's height. */
export const HARI_PARBAT = Object.freeze({ u: 0.75, halfWidth: 0.085, height: 0.064 });

/**
 * The open lake's far side for a frame of `w` x `h` with the horizon at `yH`
 * (`sx` keeps round things round on a canvas that is not the frame's shape):
 * a faint snow range far off, the Zabarwan hills green-blue in the clear
 * morning, Hari Parbat on the right (at `fort.u` across, `fort.halfWidth` of
 * the height either side) with the Mughal fort's walls, bastions and a domed
 * pavilion along its crest, the far shore of poplars and willows, a thin haze
 * at the water's edge, and a skein of geese. Transparent above.
 */
export function paintOpenHills(
  g: CanvasRenderingContext2D, w: number, h: number, yH: number, sx = 1,
  fort: { u: number; halfWidth: number } = HARI_PARBAT,
): void {
  g.clearRect(0, 0, w, h);
  const step = Math.max(2, w / 160);
  const range = (layer: 0 | 1, top: string, foot: string): void => {
    const grad = g.createLinearGradient(0, yH - h * 0.1, 0, yH);
    grad.addColorStop(0, top);
    grad.addColorStop(1, foot);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, yH + 2);
    for (let x = 0; x <= w + step; x += step) g.lineTo(x, yH - openRidge(layer, x / w) * h);
    g.lineTo(w, yH + 2);
    g.closePath();
    g.fill();
  };
  // The snow range, far and faint, its tops white in the clear wind.
  range(0, '#C9D7E6', '#A9BED4');
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 14; i += 1) {
    const x = (0.03 + rand(i + 140) * 0.94) * w;
    const y = yH - openRidge(0, x / w) * h;
    const s = h * (0.006 + rand(i + 141) * 0.006);
    g.beginPath();
    g.moveTo(x - (s * 1.6) / sx, y + s * 1.1);
    g.lineTo(x, y);
    g.lineTo(x + (s * 1.4) / sx, y + s);
    g.closePath();
    g.fill();
  }
  const haze = g.createLinearGradient(0, yH - h * 0.1, 0, yH);
  haze.addColorStop(0, 'rgba(232,242,246,0)');
  haze.addColorStop(1, 'rgba(232,242,246,0.55)');
  g.fillStyle = haze;
  g.fillRect(0, yH - h * 0.1, w, h * 0.1);
  // The Zabarwan, green in the morning, a lighter rim along the ridge, gullies down it.
  range(1, '#5E8A7E', '#4A7670');
  g.strokeStyle = 'rgba(200,226,200,0.35)';
  g.lineWidth = Math.max(1, h * 0.002);
  g.beginPath();
  for (let x = 0; x <= w + step; x += step) {
    const y = yH - openRidge(1, x / w) * h + 1;
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  for (let i = 0; i < 22; i += 1) {
    const x = rand(i * 3 + 61) * w;
    const y0 = yH - openRidge(1, x / w) * h + h * 0.004;
    g.strokeStyle = 'rgba(30,60,60,0.14)';
    g.lineWidth = Math.max(1, h * 0.003);
    g.beginPath();
    g.moveTo(x, y0);
    g.lineTo(x + ((rand(i * 3 + 62) - 0.5) * w * 0.03) / sx, y0 + h * (0.012 + rand(i * 3 + 63) * 0.02));
    g.stroke();
  }

  // Hari Parbat: a rounded hill, its slopes dotted with trees, the fort's walls along its crest.
  const fx = fort.u * w;
  const fw = (fort.halfWidth * h) / sx;
  const fTop = yH - HARI_PARBAT.height * h;
  const hill = g.createLinearGradient(fx - fw, 0, fx + fw, 0);
  hill.addColorStop(0, '#7C9A74');
  hill.addColorStop(0.55, '#5C7E62');
  hill.addColorStop(1, '#456556');
  g.fillStyle = hill;
  g.beginPath();
  g.moveTo(fx - fw, yH + 2);
  g.bezierCurveTo(fx - fw * 0.55, yH - h * 0.008, fx - fw * 0.35, fTop, fx, fTop);
  g.bezierCurveTo(fx + fw * 0.35, fTop, fx + fw * 0.6, yH - h * 0.01, fx + fw, yH + 2);
  g.closePath();
  g.fill();
  for (let i = 0; i < 26; i += 1) {
    const u = rand(i + 170) * 2 - 1;
    const x = fx + u * fw * 0.8;
    const yTop = fTop + (yH - fTop) * Math.pow(Math.abs(u), 1.6);
    const y = yTop + (yH - yTop) * (0.2 + rand(i + 171) * 0.7);
    roundBlob(g, x, y, h * (0.0025 + rand(i + 172) * 0.002), sx, rand(i + 173) > 0.5 ? '#3F6248' : '#4E7452');
  }
  const k = h * 0.001;
  const wallY = fTop + 2 * k;
  const wx = fw * 0.37;
  g.fillStyle = '#B9A27E';
  g.fillRect(fx - wx, wallY, wx * 2, 5 * k);
  g.fillStyle = '#7E6A4E';
  g.fillRect(fx - wx, wallY + 3.5 * k, wx * 2, 1.6 * k);
  g.fillStyle = '#B9A27E';
  for (let j = 0; j < 12; j += 1) {
    const mx = fx - wx + (j * wx * 2) / 11;
    g.fillRect(mx - (0.9 * k) / sx, wallY - 1.6 * k, (1.8 * k) / sx, 1.8 * k);
  }
  for (const s of [-1, 1]) {
    const bx = fx + s * wx;
    g.fillStyle = '#C7B08A';
    g.fillRect(bx - (3.2 * k) / sx, wallY - 5 * k, (6.4 * k) / sx, 10 * k);
    g.fillStyle = '#9C8664';
    g.fillRect(bx - (3.2 * k) / sx, wallY - 5 * k, (2.2 * k) / sx, 10 * k);
  }
  g.fillStyle = '#CDB892';
  g.fillRect(fx - (6 * k) / sx, wallY - 7 * k, (12 * k) / sx, 8 * k);
  g.fillStyle = '#E1CFA6';
  g.beginPath();
  g.ellipse(fx, wallY - 7 * k, (4.2 * k) / sx, 4.4 * k, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#5E4C36';
  g.fillRect(fx - (1.4 * k) / sx, wallY - 3 * k, (2.8 * k) / sx, 4 * k);

  // The far shore: poplars and willows, small with distance, a dark line where it meets the water.
  let x = -10;
  let i = 0;
  while (x < w + 10) {
    if (rand(i * 2 + 300) < 0.5) {
      const th = h * (0.008 + rand(i * 2 + 301) * 0.01);
      g.fillStyle = '#4A6E77';
      g.beginPath();
      g.ellipse(x, yH - th / 2 + 1, (1.4 * k) / sx, th / 2, 0, 0, Math.PI * 2);
      g.fill();
      x += (h * (0.004 + rand(i + 302) * 0.006)) / sx;
    } else {
      const rr = h * (0.004 + rand(i * 2 + 303) * 0.005);
      g.fillStyle = '#557A80';
      g.beginPath();
      g.ellipse(x, yH - rr * 0.55, rr / sx, rr * 0.6, 0, 0, Math.PI * 2);
      g.fill();
      x += (rr * 1.5) / sx;
    }
    i += 1;
  }
  g.fillStyle = '#3E5E66';
  g.fillRect(0, yH - h * 0.0012, w, h * 0.0026);
  // A thin haze where the far water meets the shore: the wind has blown the dawn mist away.
  const edge = g.createLinearGradient(0, yH - h * 0.03, 0, yH + 1);
  edge.addColorStop(0, 'rgba(226,240,244,0)');
  edge.addColorStop(1, 'rgba(226,240,244,0.5)');
  g.fillStyle = edge;
  g.fillRect(0, yH - h * 0.03, w, h * 0.03 + 1);

  // Geese, a loose line flying across the wind.
  g.strokeStyle = 'rgba(58,74,94,0.75)';
  g.lineWidth = Math.max(1, h * 0.0022);
  g.lineCap = 'round';
  for (let j = 0; j < 5; j += 1) {
    const gx = w * 0.4 + (j * h * 0.012) / sx;
    const gy = yH - h * (0.085 + Math.abs(j - 2) * 0.006);
    const s = h * 0.006;
    g.beginPath();
    g.moveTo(gx - s / sx, gy);
    g.quadraticCurveTo(gx - (s * 0.5) / sx, gy - s * 0.55, gx, gy);
    g.quadraticCurveTo(gx + (s * 0.5) / sx, gy - s * 0.55, gx + s / sx, gy);
    g.stroke();
  }
}

/**
 * A tile of open, wind-roughened water: many short, sharp crests and the dark
 * troughs behind them over long soft swells, near-white so the water's
 * gradient colours it (the whitecaps are their own sheet, so they can calm).
 */
export function paintChopTile(g: CanvasRenderingContext2D, size: number): void {
  g.fillStyle = '#E4ECEF';
  g.fillRect(0, 0, size, size);
  const wrap = (x: number, y: number, draw: (px: number, py: number) => void): void => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(x + dx, y + dy);
  };
  g.lineCap = 'round';
  // Swells: long soft dark bands across the tile.
  for (let i = 0; i < 7; i += 1) {
    const y = ((i + rand(i + 900) * 0.6) * size) / 7;
    g.strokeStyle = 'rgba(50,80,110,0.12)';
    g.lineWidth = size * 0.035;
    wrap(0, y, (px, py) => {
      g.beginPath();
      g.moveTo(px - size * 0.1, py);
      g.bezierCurveTo(px + size * 0.3, py - size * 0.03, px + size * 0.6, py + size * 0.03, px + size * 1.1, py);
      g.stroke();
    });
  }
  // Short crests: a dark trough under a bright lip, many and sharp.
  for (let i = 0; i < 560; i += 1) {
    const x = rand(i * 4 + 901) * size;
    const y = rand(i * 4 + 902) * size;
    const len = size * (0.018 + rand(i * 4 + 903) * 0.045);
    const lift = len * (0.18 + rand(i * 4 + 904) * 0.2);
    const dark = rand(i + 905) > 0.42;
    g.strokeStyle = dark ? 'rgba(30,62,92,0.34)' : 'rgba(255,255,255,0.7)';
    g.lineWidth = dark ? 1.2 + rand(i + 906) * 1.6 : 1 + rand(i + 907) * 1.2;
    wrap(x, y, (px, py) => {
      g.beginPath();
      g.moveTo(px - len / 2, py);
      g.quadraticCurveTo(px, py + (dark ? lift : -lift), px + len / 2, py);
      g.stroke();
    });
  }
}

/** Whitecaps: small breaking crests and flecks of foam, white on clear, laid over the chop and faded as the wind drops. */
export function paintWhitecaps(g: CanvasRenderingContext2D, size: number): void {
  g.clearRect(0, 0, size, size);
  const wrap = (x: number, y: number, draw: (px: number, py: number) => void): void => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(x + dx, y + dy);
  };
  g.lineCap = 'round';
  for (let i = 0; i < 46; i += 1) {
    const x = rand(i * 5 + 1201) * size;
    const y = rand(i * 5 + 1202) * size;
    const len = size * (0.04 + rand(i * 5 + 1203) * 0.06);
    const lip = 2.5 + rand(i + 1204) * 2;
    wrap(x, y, (px, py) => {
      // The breaking lip, and the foam it leaves trailing down-wind.
      g.strokeStyle = 'rgba(255,255,255,0.95)';
      g.lineWidth = lip;
      g.beginPath();
      g.moveTo(px - len / 2, py + len * 0.03);
      g.quadraticCurveTo(px - len * 0.1, py - len * 0.14, px + len / 2, py);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.4)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(px - len * 0.4, py + len * 0.12);
      g.lineTo(px - len * 1.1, py + len * 0.16);
      g.stroke();
    });
  }
  g.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 140; i += 1) {
    const x = rand(i * 3 + 1301) * size;
    const y = rand(i * 3 + 1302) * size;
    const r = 0.8 + rand(i * 3 + 1303) * 1.6;
    wrap(x, y, (px, py) => {
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    });
  }
}

/** A thin drift of wind-blown spray: long, low wisps and a scatter of droplets, white on clear. */
export function paintSprayDrift(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 6; i += 1) {
    const cx = w * (0.2 + rand(i + 1401) * 0.6);
    const cy = h * (0.55 + (rand(i + 1402) - 0.5) * 0.3);
    const rx = w * (0.16 + rand(i + 1403) * 0.16);
    const ry = h * (0.16 + rand(i + 1404) * 0.14);
    g.save();
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.2)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 18; i += 1) {
    const x = w * (0.1 + rand(i + 1410) * 0.7);
    const y = h * (0.35 + rand(i + 1411) * 0.4);
    g.strokeStyle = `rgba(255,255,255,${0.2 + rand(i + 1412) * 0.25})`;
    g.lineWidth = 1 + rand(i + 1413);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w * (0.08 + rand(i + 1414) * 0.14), y - h * 0.04);
    g.stroke();
  }
  for (let i = 0; i < 70; i += 1) {
    const u = (rand(i + 1420) + rand(i + 1421)) / 2;
    g.fillStyle = `rgba(255,255,255,${0.35 + rand(i + 1423) * 0.5})`;
    g.beginPath();
    g.arc(u * w, h * (0.25 + rand(i + 1422) * 0.6), 0.7 + rand(i + 1424) * 1.6, 0, Math.PI * 2);
    g.fill();
  }
}

/**
 * The rainbow for a frame of `w` x `h` with the horizon at `yH`: seven soft
 * bands in a low, wide arc standing on the far water to the right of the
 * middle (`u` across; the sun is high, so the bow is low), the sky a little
 * brighter inside it, its feet dissolving into the spray at the horizon.
 * Round on screen whatever the canvas's shape (`sx`). Its own sheet; the room
 * fades it in.
 */
export function paintRainbow(g: CanvasRenderingContext2D, w: number, h: number, yH: number, sx = 1, u = 0.68): void {
  g.clearRect(0, 0, w, h);
  // Its top `rise` above the horizon, `half` either side of `u` where it meets the water; the centre lies below the horizon.
  const rise = Math.min(yH * 0.42, h * 0.11);
  const half = Math.min(w * sx * 0.32, h * 0.42);
  const R = (rise * rise + half * half) / (2 * rise);
  const cx = w * u;
  const cy = yH - rise + R;
  const bw = Math.max(1.5, Math.min(R * 0.025, rise * 0.065));
  g.save();
  g.translate(cx, cy);
  g.scale(1 / sx, 1);
  // The brighter sky just inside the bow.
  const inner = R - 7 * bw;
  const inside = g.createRadialGradient(0, 0, Math.max(0, inner - rise * 0.8), 0, 0, inner);
  inside.addColorStop(0, 'rgba(255,255,255,0)');
  inside.addColorStop(0.9, 'rgba(255,255,255,0.14)');
  inside.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = inside;
  g.beginPath();
  g.arc(0, 0, inner, Math.PI, 0);
  g.fill();
  ['#FF5C5C', '#FF9A3C', '#FFE55C', '#7EE07A', '#5CB8FF', '#7C7CFF', '#B57CFF'].forEach((c, j) => {
    const r = R - j * bw;
    g.strokeStyle = rgba(c, 0.32);
    g.lineWidth = bw * 2.2;
    g.beginPath();
    g.arc(0, 0, r, Math.PI, 0);
    g.stroke();
    g.strokeStyle = rgba(c, 0.5);
    g.lineWidth = bw * 1.1;
    g.beginPath();
    g.arc(0, 0, r, Math.PI, 0);
    g.stroke();
  });
  g.restore();
  // The feet dissolve into the spray over the water.
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createLinearGradient(0, yH - rise, 0, yH + h * 0.004);
  fade.addColorStop(0, 'rgba(0,0,0,0.9)');
  fade.addColorStop(0.35, 'rgba(0,0,0,1)');
  fade.addColorStop(0.8, 'rgba(0,0,0,0.5)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}

/** One chinar of Char Chinari: a dark trunk and a lobed crown with sunlit tops, its foot at (`x`, `base`). */
function islandChinar(g: CanvasRenderingContext2D, x: number, base: number, th: number, r: number, seed: number): void {
  g.fillStyle = '#3A2E24';
  g.beginPath();
  g.moveTo(x - r * 0.1, base);
  g.lineTo(x - r * 0.07, base - th + r * 0.4);
  g.lineTo(x + r * 0.07, base - th + r * 0.4);
  g.lineTo(x + r * 0.1, base);
  g.closePath();
  g.fill();
  const lobes: [number, number, number][] = [];
  for (let q = 0; q < 7; q += 1) {
    lobes.push([x + (rand(seed + q) - 0.5) * r * 1.4, base - th + (rand(seed + q + 20) - 0.7) * r, r * (0.55 + rand(seed + q + 40) * 0.35)]);
  }
  lobes.forEach(([lx, ly, lr], q) => {
    g.fillStyle = q % 3 === 0 ? '#3E6B3C' : '#2F5A33';
    g.beginPath();
    g.arc(lx, ly, lr, 0, Math.PI * 2);
    g.fill();
  });
  g.fillStyle = 'rgba(127,164,83,0.75)';
  lobes.slice(0, 4).forEach(([lx, ly, lr]) => {
    g.beginPath();
    g.arc(lx - lr * 0.3, ly - lr * 0.3, lr * 0.5, 0, Math.PI * 2);
    g.fill();
  });
}

/** Char Chinari, the island of the four chinars, out on the open water: its low bank and stone edge, the four great trees, their broken reflection. Waterline at 0.84 h. */
export function paintCharChinari(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const wl = h * 0.84;
  const trees = [0.2, 0.4, 0.6, 0.8].map((u, j) => ({ x: u * w, th: h * (0.56 + rand(j + 1501) * 0.12), r: w * (0.1 + rand(j + 1502) * 0.025), seed: 1510 + j * 50 }));
  // The broken reflection: the crowns' dark shapes under the water, cut by the chop.
  g.fillStyle = 'rgba(47,90,58,0.28)';
  for (const t of trees) {
    g.beginPath();
    g.ellipse(t.x, wl + (t.th - t.r * 0.4) * 0.35, t.r * 0.9, t.r * 0.35, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.globalCompositeOperation = 'destination-out';
  g.strokeStyle = 'rgba(0,0,0,0.9)';
  g.lineWidth = Math.max(1, h * 0.01);
  for (let y = wl + h * 0.02; y < h; y += h * 0.028) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y + h * 0.004);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  // The bank, the stone edge round it.
  g.fillStyle = '#4F5B3A';
  g.beginPath();
  g.ellipse(w * 0.5, wl - h * 0.012, w * 0.4, h * 0.05, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#A49A84';
  g.fillRect(w * 0.1, wl - h * 0.02, w * 0.8, h * 0.024);
  g.fillStyle = 'rgba(60,50,40,0.5)';
  g.fillRect(w * 0.1, wl + h * 0.002, w * 0.8, h * 0.006);
  for (const t of trees) islandChinar(g, t.x, wl - h * 0.02, t.th, t.r, t.seed);
}

/** Reeds and bulrushes standing in the water, every blade leaning toward the canvas's left (down-wind); a darker patch of water at their feet. Waterline at 0.95 h. */
export function paintReeds(g: CanvasRenderingContext2D, w: number, h: number, seed = 0): void {
  g.clearRect(0, 0, w, h);
  const base = h * 0.95;
  g.save();
  g.translate(w * 0.5, base);
  g.scale(1, 0.12);
  const shade = g.createRadialGradient(0, 0, 1, 0, 0, w * 0.5);
  shade.addColorStop(0, 'rgba(23,62,76,0.5)');
  shade.addColorStop(1, 'rgba(23,62,76,0)');
  g.fillStyle = shade;
  g.fillRect(-w * 0.5, -w * 0.5, w, w);
  g.restore();
  const blade = (i: number, back: boolean): void => {
    const bx = w * (0.08 + 0.84 * Math.pow(rand(seed + i * 7 + 1), 0.9));
    const bh = h * (0.45 + rand(seed + i * 7 + 2) * 0.5);
    const lean = w * (0.03 + rand(seed + i * 7 + 3) * 0.08);
    const bw = w * (0.006 + rand(seed + i * 7 + 4) * 0.008);
    const tone = rand(seed + i * 7 + 5);
    g.fillStyle = tone < 0.3 ? '#9FB65A' : tone < 0.65 ? '#6E8F3E' : '#4D6B2E';
    g.globalAlpha = back ? 0.75 : 1;
    g.beginPath();
    g.moveTo(bx - bw, base);
    g.bezierCurveTo(bx - bw * 0.6, base - bh * 0.45, bx - lean * 0.35, base - bh * 0.8, bx - lean, base - bh);
    g.bezierCurveTo(bx - lean * 0.3 + bw * 0.5, base - bh * 0.78, bx + bw * 0.4, base - bh * 0.42, bx + bw, base);
    g.closePath();
    g.fill();
    if (rand(seed + i * 7 + 6) < 0.3) {
      // A bulrush head on its stalk.
      g.save();
      g.translate(bx - lean * 0.62, base - bh * 0.86);
      g.rotate(-0.25 - rand(seed + i) * 0.2);
      g.fillStyle = back ? '#5A3A1E' : '#6A4424';
      g.beginPath();
      g.ellipse(0, 0, w * 0.011, h * 0.045, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  };
  for (let i = 0; i < 30; i += 1) blade(i, true);
  for (let i = 30; i < 56; i += 1) blade(i, false);
  g.globalAlpha = 1;
}

/** A weathered mooring pole, rope wound round it, its foot in the water (waterline at 0.96 h). */
export function paintMooringPole(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const wl = h * 0.96;
  const pole = g.createLinearGradient(w * 0.2, 0, w * 0.8, 0);
  pole.addColorStop(0, '#3A2A1C');
  pole.addColorStop(0.45, '#8A6E4E');
  pole.addColorStop(1, '#3A2A1C');
  g.fillStyle = pole;
  g.fillRect(w * 0.2, h * 0.01, w * 0.6, wl - h * 0.01);
  g.fillStyle = '#8A7458';
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.012, w * 0.3, h * 0.005, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#C9A86A';
  g.lineWidth = Math.max(1, h * 0.006);
  for (const v of [0.42, 0.45, 0.48]) {
    g.beginPath();
    g.moveTo(w * 0.18, h * v);
    g.lineTo(w * 0.82, h * v + h * 0.008);
    g.stroke();
  }
  const refl = g.createLinearGradient(0, wl, 0, h);
  refl.addColorStop(0, 'rgba(40,30,24,0.5)');
  refl.addColorStop(1, 'rgba(40,30,24,0)');
  g.fillStyle = refl;
  g.fillRect(w * 0.2, wl, w * 0.6, h - wl);
}

/** The red pennant's cloth: dark at the pole (the canvas's right), bright in the middle, a gold stripe along it. */
export function paintPennant(g: CanvasRenderingContext2D, w: number, h: number): void {
  const grd = g.createLinearGradient(w, 0, 0, 0);
  grd.addColorStop(0, '#8E1424');
  grd.addColorStop(0.6, '#C8283A');
  grd.addColorStop(1, '#A11B2C');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.fillStyle = rgba(FRINGE_GOLD, 0.9);
  g.fillRect(0, h * 0.44, w, h * 0.12);
}

/** A chinar leaf, five-fingered, seen flat, its stem at the bottom: green, or orange (`autumn`). */
export function paintChinarLeaf(g: CanvasRenderingContext2D, w: number, h: number, autumn = false): void {
  g.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h * 0.58;
  const r = w * 0.44;
  const fingers = [-1.45, -0.75, 0, 0.75, 1.45];
  g.fillStyle = autumn ? '#D98A2B' : '#6E9A44';
  for (const a of fingers) {
    const len = r * (a === 0 ? 1 : Math.abs(a) < 1 ? 0.88 : 0.64);
    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    g.beginPath();
    g.moveTo(-len * 0.3, 0);
    g.quadraticCurveTo(-len * 0.32, -len * 0.6, 0, -len);
    g.quadraticCurveTo(len * 0.32, -len * 0.6, len * 0.3, 0);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.beginPath();
  g.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = autumn ? '#8A4A16' : '#2F5A2E';
  g.lineWidth = Math.max(1, w * 0.03);
  g.beginPath();
  g.moveTo(cx, h * 0.98);
  g.lineTo(cx, cy);
  for (const a of fingers) {
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.sin(a) * r * 0.7, cy - Math.cos(a) * r * 0.7);
  }
  g.stroke();
}

// ───────────────────────────── Level 3: the floating market ─────────────────────────────
//
// The game's `shikara-floating-market.tsx`: the last blue light before
// sunrise, the Pir Panjal's snow catching the alpenglow over the dark
// Zabarwan, the old city and its tiered wooden shrine on the far shore, the
// market's boats each with a lantern, and at the end the sun coming up from
// behind the hills. Its colours are the game's own.

/** Where the sun comes up over the hills behind the market, across the frame (0..1): to her left, on the reader's right. */
export const MARKET_SUN_U = 0.77;
/** The sun's disc radius as a fraction of the frame's height. */
const MARKET_SUN_R = 0.026;
/** The wooden shrine on the far shore, across the frame (0..1): on the reader's left, between the canopy's left post and her. */
export const MARKET_SHRINE_U = 0.33;
/** The thin old moon, high on the reader's right. */
const MARKET_MOON = Object.freeze({ u: 0.86, v: 0.05 });
/** The blue hour (the game's `skfm-sky`) and the same sky with the sun up, zenith to horizon. */
const MARKET_SKY_POS = [0, 0.3, 0.55, 0.74, 0.88, 1] as const;
const MARKET_SKY_BLUE = ['#0E1330', '#1C2654', '#36427A', '#6E6496', '#B88496', '#E7A08A'] as const;
const MARKET_SKY_GOLD = ['#2A4680', '#4B74AE', '#93AACB', '#E8BCA2', '#F9CB90', '#FFDDA6'] as const;

/** The market's water where it meets the horizon: lilac before sunrise, gold after. */
export function marketFarWater(p: number): string {
  return mix('#6E6896', '#EBC4A0', p);
}

/** The ranges behind the market: height above the horizon as a fraction of the frame's height, layer 0 (the Pir Panjal's snow) or 1 (the dark Zabarwan). Low behind her, a saddle where the sun comes up. */
export function marketRidge(layer: 0 | 1, u: number): number {
  const behindHer = Math.exp(-(((u - 0.5) / 0.13) ** 2));
  const atSun = Math.exp(-(((u - MARKET_SUN_U) / 0.06) ** 2));
  if (layer === 0) {
    const h = 0.082 + 0.02 * Math.sin(u * 5.3 + 0.6) + 0.036 * Math.pow(1 - Math.abs(Math.sin(u * 8.6 + 0.3)), 3)
      + 0.012 * Math.pow(1 - Math.abs(Math.sin(u * 23 + 1.1)), 2) + (rand(Math.floor(u * 120) + 7) - 0.5) * 0.004;
    return h * (1 - 0.32 * behindHer) * (1 - 0.3 * atSun);
  }
  const h = 0.034 + 0.014 * Math.sin(u * 6.1 + 2.0) + 0.008 * Math.sin(u * 15.3 + 0.7) + (rand(Math.floor(u * 80) + 31) - 0.5) * 0.004;
  return h * (1 - 0.45 * behindHer) * (1 - 0.4 * atSun);
}

/** The sun's centre, in pixels, for a frame of height `h` with the horizon at `yH`, `p` 0 (hidden behind the hills) to 1 (clear of them). */
export function marketSunCentre(w: number, h: number, yH: number, p: number): { x: number; y: number } {
  const ridge = yH - Math.max(marketRidge(0, MARKET_SUN_U), marketRidge(1, MARKET_SUN_U)) * h;
  const r = MARKET_SUN_R * h;
  return { x: MARKET_SUN_U * w, y: ridge + r * 1.2 - r * 3.1 * p };
}

/**
 * The market's sky for a frame of `w` x `h` with the horizon at `yH`, `p` 0
 * (the last blue light) to 1 (the sun up): deep indigo overhead warming to rose
 * and apricot at the hills (the last stars and the moon are a sheet of their
 * own, `paintMarketNight`, sharp at any size), the dawn's glow over the place the sun will come up and the disc
 * climbing there (the hills are a plane painted over this one, so it comes up
 * from behind them), and below the horizon the far water's colour.
 */
export function paintMarketSky(g: CanvasRenderingContext2D, w: number, h: number, yH: number, p: number, sx = 1): void {
  const grad = g.createLinearGradient(0, 0, 0, yH);
  MARKET_SKY_POS.forEach((at, i) => grad.addColorStop(at, mix(MARKET_SKY_BLUE[i], MARKET_SKY_GOLD[i], p)));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.fillStyle = marketFarWater(p);
  g.fillRect(0, yH - 1, w, h - yH + 1);

  // The dawn's glow over the place the sun comes up, wide along the horizon, stronger as it nears.
  const sun = marketSunCentre(w, h, yH, p);
  const r = MARKET_SUN_R * h;
  const glowK = 0.5 + 0.5 * smooth(0, 0.8, p);
  g.save();
  g.translate(sun.x, yH - h * 0.01);
  g.scale(1 / sx, 1);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.42);
  glow.addColorStop(0, `rgba(255,201,142,${(0.6 * glowK).toFixed(3)})`);
  glow.addColorStop(0.25, `rgba(242,160,138,${(0.32 * glowK).toFixed(3)})`);
  glow.addColorStop(0.6, `rgba(176,122,158,${(0.1 * glowK).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(176,122,158,0)');
  g.fillStyle = glow;
  g.fillRect(-h, -h, h * 2, h * 2);
  g.scale(4, 1);
  const band = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.12);
  band.addColorStop(0, `rgba(255,214,160,${(0.45 * glowK).toFixed(3)})`);
  band.addColorStop(1, 'rgba(255,214,160,0)');
  g.fillStyle = band;
  g.fillRect(-h, -h * 0.2, h * 2, h * 0.4);
  g.restore();

  // The disc, climbing from behind the ridge.
  if (p > 0.001) {
    g.save();
    g.translate(sun.x, sun.y);
    g.scale(1 / sx, 1);
    const corona = g.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.6);
    corona.addColorStop(0, `rgba(255,233,168,${(0.7 * p).toFixed(3)})`);
    corona.addColorStop(1, 'rgba(255,192,96,0)');
    g.fillStyle = corona;
    g.fillRect(-r * 3, -r * 3, r * 6, r * 6);
    const disc = g.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    disc.addColorStop(0, '#FFFDF0');
    disc.addColorStop(0.6, '#FFF3C4');
    disc.addColorStop(1, '#FFD27A');
    g.fillStyle = disc;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // A few long streaks of cloud low in the sky, lit from below: rose before the sun, gold after.
  g.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    const y = yH * (0.5 + rand(i + 41) * 0.36);
    const x = w * (0.02 + rand(i + 43) * 0.8);
    const len = w * (0.14 + rand(i + 47) * 0.22);
    g.strokeStyle = p < 0.5
      ? `rgba(240,${150 + Math.round(rand(i) * 30)},${150 + Math.round(rand(i + 2) * 20)},${(0.18 + 0.1 * p).toFixed(3)})`
      : `rgba(255,${200 + Math.round(rand(i) * 30)},${140 + Math.round(rand(i + 2) * 30)},${(0.2 + 0.12 * p).toFixed(3)})`;
    g.lineWidth = Math.max(1.5, h * (0.003 + rand(i + 5) * 0.004));
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len * 0.5, y - h * 0.005, x + len, y + h * 0.002);
    g.stroke();
  }
}

/**
 * The last stars and a thin old moon for a sheet laid over the market's sky
 * (`w` x `h`, the horizon at `yH`, a canvas pixel `sx` times wider on screen
 * than tall): painted once per resize at full strength, faded by its material
 * as it gets light. Transparent elsewhere.
 */
export function paintMarketNight(g: CanvasRenderingContext2D, w: number, h: number, yH: number, sx = 1): void {
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 52; i += 1) {
    const y = rand(i * 3 + 501) * yH * 0.62;
    const a = (0.3 + rand(i + 77) * 0.65) * (1 - y / (yH * 0.8));
    if (a <= 0.03) continue;
    roundBlob(g, rand(i * 3 + 500) * w, y, Math.max(0.7, h * (0.0008 + rand(i * 3 + 502) * 0.0012)), sx, `rgba(244,240,255,${a.toFixed(3)})`);
  }
  g.save();
  g.translate(MARKET_MOON.u * w, MARKET_MOON.v * h);
  g.scale(1 / sx, 1);
  const k = h * 0.0024;
  const mh = g.createRadialGradient(0, 0, 0, 0, 0, 16 * k);
  mh.addColorStop(0, 'rgba(255,246,220,0.35)');
  mh.addColorStop(1, 'rgba(255,246,220,0)');
  g.fillStyle = mh;
  g.fillRect(-16 * k, -16 * k, 32 * k, 32 * k);
  g.scale(k, k);
  g.fillStyle = 'rgba(251,243,218,0.95)';
  g.fill(new Path2D('M -1.2 -6.4 A 6.5 6.5 0 1 0 -1.2 6.4 A 5.2 5.2 0 1 1 -1.2 -6.4 Z'));
  g.restore();
}

/** The old city on the far shore and the far market on the water before it, laid out once for a sheet; the hills and the lights both draw from it. */
interface MarketShore {
  houses: { x: number; w: number; h: number; roof: number }[];
  poplars: { x: number; h: number }[];
  windows: { x: number; y: number; w: number; h: number }[];
  boats: { x: number; s: number; dir: 1 | -1; lamp: boolean; tone: number }[];
  /** Up-pixels per game unit (the game's portrait view box is 844 tall). */
  k: number;
}

function marketShore(w: number, h: number, yH: number, sx: number): MarketShore {
  const k = h / 900;
  const houses: MarketShore['houses'] = [];
  const poplars: MarketShore['poplars'] = [];
  const windows: MarketShore['windows'] = [];
  let x = -10;
  let i = 0;
  while (x < w + 10) {
    const pick = rand(i * 7 + 900);
    if (pick < 0.62) {
      const hw = ((10 + rand(i * 7 + 901) * 12) * k) / sx;
      const hh = (8 + rand(i * 7 + 902) * 9) * k;
      houses.push({ x, w: hw, h: hh, roof: (4 + rand(i * 7 + 903) * 4) * k });
      if (rand(i * 7 + 904) < 0.42) windows.push({ x: x + hw * (0.25 + rand(i * 7 + 905) * 0.4), y: yH - hh * (0.45 + rand(i * 7 + 906) * 0.3), w: (1.8 * k) / sx, h: 2.2 * k });
      x += hw + ((1 + rand(i * 7 + 907) * 4) * k) / sx;
    } else {
      poplars.push({ x, h: (12 + rand(i * 7 + 908) * 12) * k });
      x += ((4 + rand(i * 7 + 909) * 4) * k) / sx;
    }
    i += 1;
  }
  const boats: MarketShore['boats'] = [];
  const n = Math.round(10 + 8 * Math.min(2, (w / sx) / h));
  for (let j = 0; j < n; j += 1) {
    boats.push({
      x: ((j + 0.2 + rand(j * 5 + 950) * 0.6) / n) * w,
      s: k * (0.55 + rand(j * 5 + 951) * 0.35),
      dir: rand(j * 5 + 952) < 0.5 ? 1 : -1,
      lamp: rand(j * 5 + 953) < 0.66,
      tone: rand(j * 5 + 954),
    });
  }
  return { houses, poplars, windows, boats, k };
}

/** The wooden shrine's lit windows, relative to its foot, in game units: three arched windows in the hall. */
const SHRINE_WINDOWS = [-6, 0, 6] as const;

/**
 * The hills and the far shore behind the market for a frame of `w` x `h` with
 * the horizon at `yH`: the Pir Panjal far off (its snow is a sheet of its own,
 * `paintMarketSnow`, so it can catch the light), the Zabarwan dark in front, a
 * pale haze between, the old city along the shore with its poplars and the
 * tiered roof and spire of the wooden shrine at `shrineU`, the far market's
 * boats on the water's far edge, and mist lying along it. The windows and the
 * lanterns are dark here: their light is `paintMarketLights`. Transparent above
 * the hills.
 */
export function paintMarketHills(g: CanvasRenderingContext2D, w: number, h: number, yH: number, sx = 1, shrineU = MARKET_SHRINE_U): void {
  g.clearRect(0, 0, w, h);
  const step = Math.max(2, w / 220);
  const fillRidge = (layer: 0 | 1, top: string, foot: string): void => {
    const fill = g.createLinearGradient(0, yH - h * 0.16, 0, yH);
    fill.addColorStop(0, top);
    fill.addColorStop(1, foot);
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0, yH + 2);
    for (let x = 0; x <= w + step; x += step) g.lineTo(x, yH - marketRidge(layer, x / w) * h);
    g.lineTo(w, yH + 2);
    g.closePath();
    g.fill();
  };
  // The Pir Panjal, and the warm haze at its feet.
  fillRidge(0, '#8A86B2', '#5E5E8E');
  const haze = g.createLinearGradient(0, yH - h * 0.1, 0, yH);
  haze.addColorStop(0, 'rgba(233,176,168,0)');
  haze.addColorStop(1, 'rgba(233,176,168,0.5)');
  g.fillStyle = haze;
  g.fillRect(0, yH - h * 0.1, w, h * 0.1);
  // The Zabarwan, dark against the glow, a faint warm rim toward the sun.
  fillRidge(1, '#363B6A', '#252A50');
  g.strokeStyle = 'rgba(255,196,160,0.22)';
  g.lineWidth = Math.max(1, h * 0.0016);
  g.beginPath();
  for (let x = 0; x <= w + step; x += step) {
    const y = yH - marketRidge(1, x / w) * h + 1;
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  // The old city along the far shore: gabled wooden houses and poplars.
  const shore = marketShore(w, h, yH, sx);
  const { k } = shore;
  g.fillStyle = '#171B33';
  for (const p of shore.poplars) {
    g.beginPath();
    g.ellipse(p.x + (1.5 * k) / sx, yH - p.h / 2, (1.6 * k) / sx, p.h / 2, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (const s of shore.houses) {
    g.fillStyle = '#1A1E3A';
    g.fillRect(s.x, yH - s.h, s.w, s.h + 2);
    g.fillStyle = '#22274A';
    g.beginPath();
    g.moveTo(s.x - (1.2 * k) / sx, yH - s.h);
    g.lineTo(s.x + s.w / 2, yH - s.h - s.roof);
    g.lineTo(s.x + s.w + (1.2 * k) / sx, yH - s.h);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(93,91,134,0.6)';
    g.lineWidth = Math.max(1, 0.6 * k);
    g.beginPath();
    g.moveTo(s.x + s.w / 2, yH - s.h - s.roof);
    g.lineTo(s.x + s.w + (1.2 * k) / sx, yH - s.h);
    g.stroke();
  }
  for (const win of shore.windows) {
    g.fillStyle = '#3A2E30';
    g.fillRect(win.x, win.y, win.w, win.h);
  }

  // The wooden shrine: a square hall under three tiers of pyramid roof, a tall spire, a gilt finial.
  g.save();
  g.translate(shrineU * w, yH);
  g.scale(1 / sx, 1);
  const ss = h / 760;
  g.scale(ss, ss);
  g.fillStyle = '#191C36';
  g.fillRect(-11, -22, 22, 23);
  for (let t = 0; t < 3; t += 1) {
    const tw = 30 - t * 8;
    const ty = -(22 + t * 9);
    g.fillStyle = t % 2 ? '#20244A' : '#1B1F3E';
    g.beginPath();
    g.moveTo(-tw / 2, ty + 2);
    g.lineTo(0, ty - 6);
    g.lineTo(tw / 2, ty + 2);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(110,104,150,0.6)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(0, ty - 6);
    g.lineTo(tw / 2, ty + 2);
    g.stroke();
    if (t < 2) {
      g.fillStyle = '#171A33';
      g.fillRect(-tw * 0.3, ty + 2, tw * 0.6, 7);
    }
  }
  g.fillStyle = '#1B1F3E';
  g.beginPath();
  g.moveTo(-1.6, -46);
  g.lineTo(0, -66);
  g.lineTo(1.6, -46);
  g.closePath();
  g.fill();
  g.fillStyle = '#E9C46A';
  g.beginPath();
  g.arc(0, -67, 1.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3A2E30';
  for (const dx of SHRINE_WINDOWS) g.fillRect(dx - 1.4, -15, 2.8, 5);
  g.restore();

  // The shore's edge.
  g.fillStyle = '#14182E';
  g.fillRect(0, yH - 1, w, 3);

  // The far market: a crowd of small boats on the water's far edge, each with its cargo and its seller, many with a lantern pole.
  const greens = ['#2D4A2E', '#3A5A2C', '#5A3A1E', '#6A2A1E'];
  for (const b of shore.boats) {
    g.save();
    g.translate(b.x, yH + 0.5);
    g.scale((b.s * b.dir) / sx, b.s);
    g.fillStyle = greens[Math.floor(b.tone * 4)];
    g.beginPath();
    g.ellipse(-2, -1.6, 6, 2.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = b.tone < 0.4 ? '#C2560E' : '#8A2A22';
    g.beginPath();
    g.arc(3.5, -1.4, 1.9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1B1626';
    g.fill(new Path2D('M-11 0 C -11.4 -5.6, -9.4 -8.4, -7.6 -8.6 C -5.8 -8.4, -4.4 -5.6, -4.6 0 Z'));
    g.fillStyle = '#211A28';
    g.beginPath();
    g.arc(-7.8, -10.2, 1.9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#120E1A';
    g.fill(new Path2D('M-15 -0.6 C -9 2.4, 9 2.4, 15 -2.4 L 14.4 0 C 8 3.6, -8 3.6, -14.4 1 Z'));
    if (b.lamp) {
      g.strokeStyle = '#2A2230';
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(8, -1);
      g.lineTo(8, -9);
      g.stroke();
    }
    g.restore();
  }

  // Mist lying along the far water, taking the shore into it.
  const edge = g.createLinearGradient(0, yH - h * 0.03, 0, yH + 1);
  edge.addColorStop(0, 'rgba(217,212,238,0)');
  edge.addColorStop(1, 'rgba(217,212,238,0.42)');
  g.fillStyle = edge;
  g.fillRect(0, yH - h * 0.03, w, h * 0.03 + 1);
}

/**
 * The Pir Panjal's snow for a sheet laid over `paintMarketHills`: white, its
 * shaded faces a little greyer, so the sheet's tint can turn it from the
 * alpenglow's pink to the first sun's gold. Transparent elsewhere.
 */
export function paintMarketSnow(g: CanvasRenderingContext2D, w: number, h: number, yH: number): void {
  g.clearRect(0, 0, w, h);
  const step = Math.max(2, w / 260);
  const ridge = (x: number): number => yH - marketRidge(0, x / w) * h;
  const line = (x: number): number => yH - h * (0.1 + 0.008 * Math.sin((x / w) * 37 + 1.3) + 0.005 * Math.abs(Math.sin((x / w) * 91)));
  g.fillStyle = '#FFFFFF';
  g.beginPath();
  g.moveTo(0, ridge(0));
  for (let x = 0; x <= w + step; x += step) g.lineTo(x, ridge(x));
  for (let x = w + step; x >= 0; x -= step) g.lineTo(x, Math.max(ridge(x), line(x)));
  g.closePath();
  g.fill();
  // The snow greys toward its foot, and gullies run down it.
  g.save();
  g.clip();
  const foot = g.createLinearGradient(0, yH - h * 0.16, 0, yH - h * 0.09);
  foot.addColorStop(0, 'rgba(170,160,205,0)');
  foot.addColorStop(1, 'rgba(170,160,205,0.6)');
  g.fillStyle = foot;
  g.fillRect(0, yH - h * 0.16, w, h * 0.07);
  g.strokeStyle = 'rgba(150,140,190,0.6)';
  g.lineWidth = Math.max(1, h * 0.0015);
  for (let i = 0; i < 40; i += 1) {
    const x = rand(i * 3 + 61) * w;
    g.beginPath();
    g.moveTo(x, ridge(x) + 2);
    g.lineTo(x + (rand(i * 3 + 62) - 0.5) * w * 0.02, ridge(x) + h * (0.01 + rand(i * 3 + 63) * 0.02));
    g.stroke();
  }
  g.restore();
}

/**
 * The market's lights for a sheet laid over the hills, added to them: the old
 * city's lit windows, the shrine's, and the far boats' lanterns, each with a
 * small warm glow. Faded by its material as the sun comes up.
 */
export function paintMarketLights(g: CanvasRenderingContext2D, w: number, h: number, yH: number, sx = 1, shrineU = MARKET_SHRINE_U): void {
  g.clearRect(0, 0, w, h);
  const shore = marketShore(w, h, yH, sx);
  const dot = (x: number, y: number, r: number, a: number): void => {
    g.save();
    g.translate(x, y);
    g.scale(1 / sx, 1);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, r);
    grd.addColorStop(0, `rgba(255,232,176,${a})`);
    grd.addColorStop(0.35, `rgba(255,180,90,${a * 0.4})`);
    grd.addColorStop(1, 'rgba(255,180,90,0)');
    g.fillStyle = grd;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  };
  for (const win of shore.windows) {
    g.fillStyle = 'rgba(255,196,107,0.9)';
    g.fillRect(win.x, win.y, win.w, win.h);
    dot(win.x + win.w / 2, win.y + win.h / 2, 5 * shore.k, 0.35);
  }
  const ss = h / 760;
  for (const dx of SHRINE_WINDOWS) {
    const x = shrineU * w + (dx * ss) / sx;
    g.fillStyle = 'rgba(247,182,90,0.85)';
    g.fillRect(x - (1.4 * ss) / sx, yH - 15 * ss, (2.8 * ss) / sx, 5 * ss);
    dot(x, yH - 12.5 * ss, 5 * ss, 0.3);
  }
  for (const b of shore.boats) {
    if (!b.lamp) continue;
    const x = b.x + (8 * b.s * b.dir) / sx;
    const y = yH + 0.5 - 8.2 * b.s;
    dot(x, y, 7 * b.s, 0.95);
    g.fillStyle = '#FFD27A';
    g.fillRect(x - (0.9 * b.s) / sx, y - 1.2 * b.s, (1.8 * b.s) / sx, 2.4 * b.s);
  }
}

/** A hurricane lantern's still parts, in the game's units (about 23 tall, the glass's middle near the origin): the hook, the cap, the frame, the lit glass and its flame. */
function lanternBody(g: CanvasRenderingContext2D): void {
  g.lineWidth = 0.9;
  g.strokeStyle = '#3A2E22';
  g.beginPath();
  g.moveTo(0, -14);
  g.lineTo(0, -10);
  g.stroke();
  g.strokeStyle = '#5A4630';
  g.stroke(new Path2D('M-3.2 -10.4 C -3.2 -13, 3.2 -13, 3.2 -10.4'));
  g.fillStyle = '#6E5636';
  g.fill(new Path2D('M-4.4 -8.4 L 4.4 -8.4 L 3.2 -10.4 L -3.2 -10.4 Z'));
  g.fill(new Path2D('M-4.6 6.4 L 4.6 6.4 L 3.6 9 L -3.6 9 Z'));
  const glass = g.createRadialGradient(0, 0, 0, 0, 0, 7.4);
  glass.addColorStop(0, '#FFF4C8');
  glass.addColorStop(0.45, '#FFC45A');
  glass.addColorStop(1, '#E0782A');
  g.fillStyle = glass;
  g.beginPath();
  g.ellipse(0, -1, 4.2, 7.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#FFFBE8';
  g.fill(new Path2D('M0 -4.6 C 2 -1.6, 1.8 2, 0 2.6 C -1.8 2, -2 -1.6, 0 -4.6 Z'));
  g.strokeStyle = '#4A3A26';
  g.lineWidth = 0.8;
  g.stroke(new Path2D('M-4.6 -8.4 L -4.6 6.4 M 4.6 -8.4 L 4.6 6.4'));
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.ellipse(-1.6, -3, 0.9, 3.6, 0, 0, Math.PI * 2);
  g.fill();
}

/** A seller's walnut hull side on in the game's units, its bow at the origin on the deck line, running back to -240, a carved band in `band`. */
function sellerHull(g: CanvasRenderingContext2D, band: string): void {
  const hull = g.createLinearGradient(0, -20, 0, 30);
  hull.addColorStop(0, '#5A3826');
  hull.addColorStop(0.5, '#3A2216');
  hull.addColorStop(1, '#1C100C');
  g.fillStyle = hull;
  g.fill(new Path2D('M-240 0 L -2 0 C 4 -6, 8 -14, 10 -20 L 14 -19 C 12 -8, 8 4, 2 10 C -40 30, -180 30, -240 22 Z'));
  g.lineWidth = 1.4;
  g.strokeStyle = 'rgba(201,154,74,0.8)';
  g.stroke(new Path2D('M-240 2 L -4 2 C 2 -4, 6 -12, 9 -18'));
  g.lineWidth = 3;
  g.strokeStyle = band;
  g.stroke(new Path2D('M-240 8 L -6 8 C 0 6, 4 2, 6 -2'));
  g.lineWidth = 1.2;
  g.strokeStyle = 'rgba(255,196,107,0.3)';
  g.stroke(new Path2D('M-240 20 C -180 28, -40 28, 2 10'));
}

/**
 * The vegetable seller's shikara drawn up on her right (the reader's left):
 * its canvas size, the game unit in canvas pixels, and where its bow tip sits
 * on the deck line. The bow points to the canvas's right, toward her.
 */
export const MARKET_VEG_BOAT = Object.freeze({ w: 512, h: 384, unit: 1.95, bowX: 494, deckY: 314 });
/** Where the vegetable boat's lantern glass and its waterline are, as fractions of its canvas (u across from the left, v down from the top). */
export const MARKET_VEG_LANTERN = Object.freeze({
  u: (MARKET_VEG_BOAT.bowX - 14 * MARKET_VEG_BOAT.unit) / MARKET_VEG_BOAT.w,
  v: (MARKET_VEG_BOAT.deckY - 130 * MARKET_VEG_BOAT.unit) / MARKET_VEG_BOAT.h,
  waterline: (MARKET_VEG_BOAT.deckY + 14 * MARKET_VEG_BOAT.unit) / MARKET_VEG_BOAT.h,
});

/** The vegetable seller's boat: the seller in a pheran at the stern, a brass samovar, lotus-stem bundles, haakh greens, pumpkins, a basket of apples, turnips, and a hurricane lantern on a bamboo pole over the bow (the game's `VegBoatStatic`). */
export function paintVegBoat(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const { unit, bowX, deckY } = MARKET_VEG_BOAT;
  g.save();
  g.scale(w / MARKET_VEG_BOAT.w, h / MARKET_VEG_BOAT.h);
  g.translate(bowX, deckY);
  g.scale(unit, unit);
  g.lineCap = 'round';
  // The seller at the stern, in a brown pheran and a wool cap, the paddle across the knees.
  const pheran = g.createLinearGradient(-182, 0, -118, 0);
  pheran.addColorStop(0, '#2E2420');
  pheran.addColorStop(0.6, '#5A4434');
  pheran.addColorStop(1, '#8A6644');
  g.fillStyle = pheran;
  g.fill(new Path2D('M-178 6 C -182 -30, -170 -54, -150 -58 C -130 -54, -118 -30, -122 6 Z'));
  g.lineWidth = 1.2;
  g.strokeStyle = 'rgba(138,106,78,0.7)';
  g.stroke(new Path2D('M-168 -30 C -160 -24, -142 -24, -132 -30'));
  g.fillStyle = '#B98A68';
  g.beginPath();
  g.ellipse(-150, -70, 9.5, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3E3448';
  g.fill(new Path2D('M-160 -74 C -160 -88, -140 -88, -140 -74 Z'));
  g.fillStyle = '#4A3A30';
  g.fill(new Path2D('M-159 -61 C -155 -54, -145 -54, -141 -61 C -144 -58, -156 -58, -159 -61 Z'));
  g.lineWidth = 3.2;
  g.strokeStyle = '#6E4A2C';
  g.beginPath();
  g.moveTo(-174, -10);
  g.lineTo(-106, -26);
  g.stroke();
  g.fillStyle = '#5A3A22';
  g.fill(new Path2D('M-106 -26 C -98 -32, -88 -30, -86 -24 C -90 -18, -100 -18, -106 -26 Z'));
  // A brass samovar for the morning's tea, a wisp of steam off it.
  g.save();
  g.translate(-128, -6);
  g.fillStyle = '#7A5420';
  g.fill(new Path2D('M-7 0 L 7 0 L 5 -4 L -5 -4 Z'));
  const brass = g.createLinearGradient(-10, 0, 10, 0);
  brass.addColorStop(0, '#7A5420');
  brass.addColorStop(0.55, '#E3B25A');
  brass.addColorStop(1, '#9A6A26');
  g.fillStyle = brass;
  g.fill(new Path2D('M-8 -4 C -10 -16, -6 -24, 0 -24 C 6 -24, 10 -16, 8 -4 Z'));
  g.fillStyle = '#B88A3A';
  g.fill(new Path2D('M-3 -24 L -2 -30 L 2 -30 L 3 -24 Z'));
  g.lineWidth = 1.4;
  g.strokeStyle = '#B88A3A';
  g.beginPath();
  g.moveTo(8, -10);
  g.lineTo(12, -9);
  g.stroke();
  g.fillStyle = 'rgba(255,240,192,0.45)';
  g.beginPath();
  g.ellipse(-3, -16, 1.4, 4, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.3)';
  g.lineWidth = 2.2;
  g.stroke(new Path2D('M0 -31 C -4 -38, 4 -42, 0 -50 C -3 -55, 2 -58, 1 -62'));
  g.restore();
  // Lotus-stem (nadru) bundles, tied with red cord.
  [-118, -104, -90].forEach((nx, j) => {
    g.save();
    g.translate(nx, -4 - j * 2);
    g.rotate(((-14 + j * 8) * Math.PI) / 180);
    for (let q = 0; q < 7; q += 1) {
      g.fillStyle = q % 2 ? '#D9C79A' : '#C7B184';
      g.fillRect(-26, -6 + q * 1.7, 52, 1.6);
    }
    g.fillStyle = '#B2263A';
    g.fillRect(-8, -6.6, 3, 13.2);
    g.fillRect(10, -6.6, 3, 13.2);
    g.restore();
  });
  // Haakh greens, heaped.
  for (const [hx, hy, hr] of [[-74, -14, 15], [-58, -20, 13], [-44, -12, 14], [-66, -6, 12]] as const) {
    g.fillStyle = '#1E3A20';
    g.beginPath();
    g.ellipse(hx, hy + hr * 0.3, hr, hr * 0.62, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2E5A2E';
    g.beginPath();
    g.ellipse(hx - hr * 0.2, hy, hr * 0.9, hr * 0.58, 0, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = '#5E8A44';
    g.beginPath();
    g.moveTo(hx - hr * 0.7, hy);
    g.bezierCurveTo(hx - hr * 0.3, hy - hr * 0.5, hx + hr * 0.3, hy - hr * 0.5, hx + hr * 0.6, hy);
    g.stroke();
  }
  // Pumpkins.
  for (const [px, py, pr] of [[-30, -8, 8.5], [-18, -4, 7]] as const) {
    const pg = g.createRadialGradient(px - pr * 0.3, py - pr * 0.35, 0, px, py, pr * 1.3);
    pg.addColorStop(0, '#FFB45A');
    pg.addColorStop(1, '#B04A0E');
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(px, py, pr * 1.15, pr, 0, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 0.8;
    g.strokeStyle = 'rgba(138,58,14,0.7)';
    for (const f of [-0.45, 0, 0.45]) {
      g.beginPath();
      g.moveTo(px + f * pr, py - pr * 0.95);
      g.bezierCurveTo(px + f * pr * 1.4, py - pr * 0.3, px + f * pr * 1.4, py + pr * 0.3, px + f * pr, py + pr * 0.95);
      g.stroke();
    }
  }
  // A willow basket of red apples.
  g.save();
  g.translate(-96, -8);
  const wick = g.createLinearGradient(0, -6, 0, 8);
  wick.addColorStop(0, '#C99A5A');
  wick.addColorStop(1, '#7A5226');
  g.fillStyle = wick;
  g.fill(new Path2D('M-12 -6 L 12 -6 L 9 8 L -9 8 Z'));
  for (const [ax, ay, j] of [[-6, -8, 0], [0, -10, 1], [6, -8, 2], [-3, -12, 3], [3, -12, 4]] as const) {
    g.fillStyle = j % 2 ? '#B32A2A' : '#D23C30';
    g.beginPath();
    g.arc(ax, ay, 3.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // Turnips.
  for (const [tx, ty, j] of [[-10, -6, 0], [-4, -3, 1], [-14, -2, 2]] as const) {
    g.save();
    g.translate(tx, ty);
    g.rotate(((-30 + j * 25) * Math.PI) / 180);
    g.fillStyle = j === 1 ? '#F2EEE6' : '#E9D9F0';
    g.fill(new Path2D('M0 -4 C 3 -4, 4 0, 0 6 C -4 0, -3 -4, 0 -4 Z'));
    g.lineWidth = 1.1;
    g.strokeStyle = '#4E8A3A';
    g.stroke(new Path2D('M0 -4 C -1 -9, -3 -11, -4 -12 M 0 -4 C 1 -9, 3 -11, 4 -12'));
    g.restore();
  }
  sellerHull(g, '#7A1C26');
  // The bamboo pole at the bow, the lantern's arm, and the lantern on its cord.
  const bamboo = g.createLinearGradient(-27.5, 0, -24.5, 0);
  bamboo.addColorStop(0, '#6E5A32');
  bamboo.addColorStop(0.5, '#B89A5A');
  bamboo.addColorStop(1, '#6E5A32');
  g.strokeStyle = bamboo;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-26, 2);
  g.lineTo(-26, -152);
  g.moveTo(-26, -148);
  g.lineTo(-12, -148);
  g.stroke();
  g.strokeStyle = '#5A4A2A';
  g.lineWidth = 1.2;
  for (const y of [-40, -80, -120]) {
    g.beginPath();
    g.moveTo(-27.6, y);
    g.lineTo(-24.4, y);
    g.stroke();
  }
  g.strokeStyle = '#2E2418';
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(-14, -148);
  g.lineTo(-14, -143);
  g.stroke();
  g.translate(-14, -129);
  lanternBody(g);
  g.restore();
}

/** The flower seller's boat on her left (the reader's right): canvas size, unit, bow tip on the deck line. The bow points to the canvas's left, toward her. */
export const MARKET_FLOWER_BOAT = Object.freeze({ w: 512, h: 160, unit: 1.95, bowX: 30, deckY: 88 });
/** The flower boat's waterline, as a fraction of its canvas's height. */
export const MARKET_FLOWER_WATERLINE = (MARKET_FLOWER_BOAT.deckY + 14 * MARKET_FLOWER_BOAT.unit) / MARKET_FLOWER_BOAT.h;

/** The flower seller's boat heaped with marigolds, roses and lotus on beds of leaves, garlands hung over its side (the game's `FlowerBoatStatic`). */
export function paintFlowerBoat(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const { unit, bowX, deckY } = MARKET_FLOWER_BOAT;
  g.save();
  g.scale(w / MARKET_FLOWER_BOAT.w, h / MARKET_FLOWER_BOAT.h);
  g.translate(bowX, deckY);
  g.scale(unit, unit);
  g.fillStyle = '#22401F';
  g.beginPath();
  g.ellipse(100, -4, 90, 12, 0, 0, Math.PI * 2);
  g.fill();
  const heap = Array.from({ length: 52 }, (_, i) => ({
    x: 16 + rand(i * 4 + 4141) * 180,
    y: -4 - rand(i * 4 + 4142) * 18,
    r: 3.2 + rand(i * 4 + 4143) * 3,
    c: rand(i * 4 + 4144),
  })).sort((a, b) => a.y - b.y);
  for (const f of heap) {
    g.fillStyle = 'rgba(42,10,10,0.3)';
    g.beginPath();
    g.arc(f.x, f.y + 1, f.r, 0, Math.PI * 2);
    g.fill();
    let fill: string | CanvasGradient = '#F2D35A';
    if (f.c < 0.55 || f.c >= 0.8) {
      const rg = g.createRadialGradient(f.x - f.r * 0.3, f.y - f.r * 0.35, 0, f.x, f.y, f.r * 1.2);
      if (f.c < 0.55) {
        rg.addColorStop(0, '#FFD35A');
        rg.addColorStop(0.6, '#F7A41D');
        rg.addColorStop(1, '#B4560E');
      } else {
        rg.addColorStop(0, '#F2687E');
        rg.addColorStop(0.6, '#C42A48');
        rg.addColorStop(1, '#6E0E22');
      }
      fill = rg;
    }
    g.fillStyle = fill;
    g.beginPath();
    g.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.beginPath();
    g.arc(f.x - f.r * 0.3, f.y - f.r * 0.3, f.r * 0.32, 0, Math.PI * 2);
    g.fill();
  }
  // A few lotus standing up out of the heap.
  for (const [lx, ly] of [[48, -24], [104, -26], [160, -22]] as const) {
    g.save();
    g.translate(lx, ly);
    for (const a of [-50, -20, 20, 50]) {
      g.save();
      g.rotate((a * Math.PI) / 180);
      g.fillStyle = '#F29BB4';
      g.beginPath();
      g.ellipse(0, -6, 3.6, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.fillStyle = '#FFD3E0';
    g.beginPath();
    g.ellipse(0, -7, 3.2, 8.4, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // The hull (its bow toward her: mirrored), and marigold garlands hung over its side.
  g.save();
  g.scale(-1, 1);
  sellerHull(g, '#1E6F73');
  g.restore();
  g.lineWidth = 4;
  g.setLineDash([3.2, 0.8]);
  g.strokeStyle = MARIGOLD;
  for (const gx of [30, 70, 112, 160, 204]) {
    g.beginPath();
    g.moveTo(gx, 0);
    g.bezierCurveTo(gx + 6, 16, gx + 22, 16, gx + 28, 0);
    g.stroke();
  }
  g.setLineDash([]);
  g.restore();
}

/** The weathered mooring post at the reader's right: canvas size, the game unit in pixels, the post's middle and its top; its lantern hangs from a bracket on the post's left. */
export const MARKET_POST = Object.freeze({ w: 96, h: 512, unit: 1.8, x: 72, topY: 22, waterline: 0.94 });
/** Where the post's lantern glass is, as fractions of its canvas. */
export const MARKET_POST_LANTERN = Object.freeze({
  u: (MARKET_POST.x - 26 * MARKET_POST.unit) / MARKET_POST.w,
  v: (MARKET_POST.topY + 42 * MARKET_POST.unit) / MARKET_POST.h,
});

/** The mooring post: weathered timber, rope bound round it, a bracket and a hurricane lantern on its chain (the game's `PostStatic`). */
export function paintMarketPost(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const { unit: k, x, topY } = MARKET_POST;
  g.save();
  g.scale(w / MARKET_POST.w, h / MARKET_POST.h);
  const wood = g.createLinearGradient(x - 5 * k, 0, x + 5 * k, 0);
  wood.addColorStop(0, '#2A2018');
  wood.addColorStop(0.45, '#6A5440');
  wood.addColorStop(1, '#2A2018');
  g.fillStyle = wood;
  g.fillRect(x - 5 * k, topY, 10 * k, MARKET_POST.h - topY);
  g.fillStyle = '#6E5A44';
  g.beginPath();
  g.ellipse(x, topY, 5 * k, 1.8 * k, 0, 0, Math.PI * 2);
  g.fill();
  // Weathering streaks, and rope bound round it low down.
  g.strokeStyle = 'rgba(30,22,16,0.5)';
  g.lineWidth = 1;
  for (let i = 0; i < 6; i += 1) {
    const sx = x - 4 * k + rand(i + 300) * 8 * k;
    g.beginPath();
    g.moveTo(sx, topY + 10 + rand(i + 301) * 60);
    g.lineTo(sx + (rand(i + 302) - 0.5) * 3, topY + 120 + rand(i + 303) * 300);
    g.stroke();
  }
  const ropeY = MARKET_POST.h * 0.66;
  g.strokeStyle = '#A88A5A';
  g.lineWidth = 1.6 * k;
  for (let i = 0; i < 4; i += 1) {
    g.beginPath();
    g.moveTo(x - 5.2 * k, ropeY + i * 3 * k);
    g.lineTo(x + 5.2 * k, ropeY + i * 3 * k + 3 * k);
    g.stroke();
  }
  // The bracket, and the lantern on its chain.
  const lx = x - 26 * k;
  g.strokeStyle = '#2E2620';
  g.lineWidth = 2 * k;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, topY + 18 * k);
  g.lineTo(lx, topY + 18 * k);
  g.moveTo(x, topY + 30 * k);
  g.lineTo(x - 14 * k, topY + 18 * k);
  g.stroke();
  g.lineWidth = 0.9 * k;
  g.beginPath();
  g.moveTo(lx, topY + 18 * k);
  g.lineTo(lx, topY + 29 * k);
  g.stroke();
  g.translate(lx, topY + 43 * k);
  g.scale(k, k);
  lanternBody(g);
  g.restore();
}

/** Willow fronds hanging from above the frame's edge: long, thin, dark, a branch along the top (the game's `willowFronds`). Transparent between them. */
export function paintWillowFronds(g: CanvasRenderingContext2D, w: number, h: number, seed = 23): void {
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round';
  g.strokeStyle = '#2A2420';
  g.lineWidth = Math.max(2, w * 0.03);
  g.beginPath();
  g.moveTo(w * 1.02, h * 0.012);
  g.quadraticCurveTo(w * 0.6, h * 0.03, w * 0.08, h * 0.004);
  g.stroke();
  const k = w / 120;
  for (let i = 0; i < 44; i += 1) {
    const x = w * (0.06 + 0.94 * Math.pow(rand(seed + i * 5), 0.8));
    const len = h * (0.45 + rand(seed + i * 5 + 1) * 0.55);
    const sway = (6 + rand(seed + i * 5 + 2) * 14) * k;
    const c = rand(seed + i * 5 + 3);
    g.strokeStyle = c < 0.4 ? '#2A4A3E' : c < 0.75 ? '#3A5E4C' : '#557A5E';
    g.lineWidth = (1.2 + rand(seed + i * 5 + 4) * 1.4) * k;
    g.setLineDash([2.4 * k, 1 * k]);
    g.beginPath();
    g.moveTo(x, h * 0.012);
    g.bezierCurveTo(x - sway * 0.3, len * 0.35, x - sway, len * 0.7, x - sway * 0.8, len);
    g.stroke();
  }
  g.setLineDash([]);
}

/** A seller's boat in the crowd, side on: canvas size, the game unit in pixels, its middle and deck line; its bow toward the canvas's right unless flipped. */
export const MARKET_CROWD_BOAT = Object.freeze({ w: 256, h: 128, unit: 7.2, cx: 128, deckY: 100, waterline: 0.89 });
/** Where a crowd boat's lantern glass is, as fractions of its canvas (mirror `u` for a flipped boat). */
export const MARKET_CROWD_LANTERN = Object.freeze({
  u: (MARKET_CROWD_BOAT.cx + 9 * MARKET_CROWD_BOAT.unit) / MARKET_CROWD_BOAT.w,
  v: (MARKET_CROWD_BOAT.deckY - 10.8 * MARKET_CROWD_BOAT.unit) / MARKET_CROWD_BOAT.h,
});

/** A seller's boat out in the crowd: a walnut hull with its ends swept up, its cargo heaped, the seller in a pheran at the stern, and (with `lamp`) a lantern on a short pole at the bow. */
export function paintCrowdBoat(g: CanvasRenderingContext2D, w: number, h: number, seed: number, flip: boolean, lamp: boolean): void {
  g.clearRect(0, 0, w, h);
  const { unit, cx, deckY } = MARKET_CROWD_BOAT;
  g.save();
  g.scale(w / MARKET_CROWD_BOAT.w, h / MARKET_CROWD_BOAT.h);
  g.translate(cx, deckY);
  g.scale(flip ? -unit : unit, unit);
  const tone = rand(seed);
  // Cargo: greens, a heap of marigolds or of pumpkins, a crate.
  const greens = ['#2D4A2E', '#3A5A2C', '#5A3A1E', '#6A2A1E'];
  g.fillStyle = greens[Math.floor(tone * 4)];
  g.beginPath();
  g.ellipse(-1, -1.8, 6.5, 2.8, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 6; i += 1) {
    g.fillStyle = tone < 0.45 ? (i % 2 ? '#F7A41D' : '#FFC93A') : (i % 2 ? '#C2560E' : '#E07A2A');
    g.beginPath();
    g.arc(-4 + i * 1.6 + rand(seed + i) * 0.6, -2.6 - rand(seed + i + 9) * 1.4, 1.1 + rand(seed + i + 3) * 0.5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#8A6A3A';
  g.fillRect(3.4, -3.6, 3.2, 2.8);
  // The seller in a pheran at the stern, a cap, the paddle.
  g.fillStyle = tone < 0.5 ? '#4A3A2E' : '#3A3448';
  g.fill(new Path2D('M-12 0 C -12.4 -6, -10.4 -9, -8.4 -9.2 C -6.4 -9, -5 -6, -5.2 0 Z'));
  g.fillStyle = '#B98A68';
  g.beginPath();
  g.arc(-8.6, -10.8, 1.9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2E2838';
  g.beginPath();
  g.arc(-8.6, -11.6, 1.8, Math.PI, 0);
  g.fill();
  g.strokeStyle = '#6E4A2C';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(-11, -4);
  g.lineTo(-2.5, 1.5);
  g.stroke();
  // The hull, ends swept up, a gold line along it.
  const hull = g.createLinearGradient(0, -3, 0, 3.6);
  hull.addColorStop(0, '#5A3826');
  hull.addColorStop(1, '#1C100C');
  g.fillStyle = hull;
  g.fill(new Path2D('M-15.5 -2 C -9 1.6, 9 1.6, 15.5 -3 L 14.8 0 C 8 3.6, -8 3.6, -14.8 1 Z'));
  g.strokeStyle = 'rgba(201,154,74,0.8)';
  g.lineWidth = 0.35;
  g.stroke(new Path2D('M-14.8 -1.2 C -9 2, 9 2, 14.8 -2.2'));
  if (lamp) {
    g.strokeStyle = '#6E5A32';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(9, 0.6);
    g.lineTo(9, -13.4);
    g.stroke();
    g.save();
    g.translate(9, -10.8);
    g.scale(0.17, 0.17);
    lanternBody(g);
    g.restore();
  }
  g.restore();
}

/** A lantern's light: a warm round halo, brightest in the middle, clear at the edge (added over the scene). */
export function paintLanternHalo(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const r = Math.min(w, h) / 2;
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
  grd.addColorStop(0, 'rgba(255,240,200,1)');
  grd.addColorStop(0.08, 'rgba(255,226,160,0.85)');
  grd.addColorStop(0.22, 'rgba(255,180,90,0.38)');
  grd.addColorStop(0.5, 'rgba(242,138,58,0.1)');
  grd.addColorStop(1, 'rgba(242,138,58,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
}

/** A lantern's long broken reflection, to lie on the water: short warm dashes stacked down the canvas, brightest at the top (under the lantern) and narrowing toward the bottom. */
export function paintLanternStreak(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const n = 14;
  for (let i = 0; i < n; i += 1) {
    const t = i / n;
    const y = h * (0.02 + t * 0.94);
    const half = w * (0.42 - 0.26 * t) * (0.75 + rand(i + 700) * 0.5);
    const a = 0.85 * (1 - t) ** 1.4;
    const grd = g.createLinearGradient(w / 2 - half, 0, w / 2 + half, 0);
    grd.addColorStop(0, 'rgba(255,196,107,0)');
    grd.addColorStop(0.5, `rgba(255,214,140,${a.toFixed(3)})`);
    grd.addColorStop(1, 'rgba(255,196,107,0)');
    g.fillStyle = grd;
    g.fillRect(w / 2 - half + (rand(i + 710) - 0.5) * w * 0.12, y, half * 2, h * (0.022 + rand(i + 720) * 0.02));
  }
}
