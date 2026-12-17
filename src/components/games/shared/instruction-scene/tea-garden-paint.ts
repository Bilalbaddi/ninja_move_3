/**
 * tea-garden-paint — the canvases the Tea Garden demonstration room
 * (`tea-garden-room.ts`) is drawn with: the game's own painted Darjeeling
 * (`src/lib/tea-garden/tea-paint.ts`) laid onto the room's far sheets, and the
 * small tiles and sprites its 3D garden is textured with (glossy tea leaves,
 * red-brown Darjeeling earth, the worn path, the dry-stone terrace wall, the
 * flush, ferns, silver oaks, the plucker, the toy train, the flags, mist).
 * Level 2's steep terrace (`roomTerrace`, `paintRoomTerrace*`, the kite) and
 * Level 3's ridge (`roomRidge`, `paintRoomRidge*`, the griffon, the darchor
 * streamers) are laid out the same way from the game's own painters.
 *
 * Every painter is seeded, so a layout always paints the same garden, and
 * every one is guarded: no document (server render, tests) or no 2D context
 * gives null, and the room draws plain colours instead.
 */

import * as THREE from 'three';

import {
  clumpSprite, fern, gardenGeo, paintLand, paintPeaks, paintSky, rand, silverOak, type GardenGeo, type Paper as TeaPaper, type Pt,
} from '@/lib/tea-garden/tea-paint';
import { paintTerraceLand, paintTerraceSky, terraceGeo, type TerraceGeo } from '@/lib/tea-garden/tea-terrace-paint';
import { paintRidgeLand, paintRidgePeaks, paintRidgeSky, ridgeGeo, type RidgeGeo } from '@/lib/tea-garden/tea-ridge-paint';
import type { ScreenRig } from '@/lib/tea-garden/tea-rig';
import {
  EARTH, EARTH_DARK, FLUSH, FLUSH_BRIGHT, MARIGOLD, MIST, SHAWL_RED, STONE, TEA, TEA_DEEP, TEA_LIGHT, TEA_SHADOW, TERRACOTTA,
} from '@/lib/tea-garden/tea-palette';

// ───────────────────────────── helpers ─────────────────────────────

export interface Sheet {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
}

/** A canvas and its 2D context, or null where there is none. */
export function sheet(w: number, h: number): Sheet | null {
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const g = c.getContext('2d');
    return g ? { c, g } : null;
  } catch {
    return null;
  }
}

/** A colour texture of a canvas; `wrap` repeats it along x, y or both. */
export function canvasTexture(c: HTMLCanvasElement, wrap: 'none' | 'x' | 'y' | 'both' = 'none'): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (wrap === 'x' || wrap === 'both') t.wrapS = THREE.RepeatWrapping;
  if (wrap === 'y' || wrap === 'both') t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A tile or sprite: painted once on a fresh canvas, its texture made; null without a canvas or if painting fails. */
export function painted(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void, wrap: 'none' | 'x' | 'y' | 'both' = 'none'): THREE.CanvasTexture | null {
  const s = sheet(w, h);
  if (!s) return null;
  try {
    paint(s.g, w, h);
  } catch {
    return null;
  }
  return canvasTexture(s.c, wrap);
}

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mix two `#RRGGBB` colours. */
export function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexRgb(a);
  const [br, bg, bb] = hexRgb(b);
  const k = Math.max(0, Math.min(1, t));
  const h = (x: number): string => Math.round(x).toString(16).padStart(2, '0');
  return `#${h(ar + (br - ar) * k)}${h(ag + (bg - ag) * k)}${h(ab + (bb - ab) * k)}`;
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/** 0..1 smooth ramp between `a` and `b`. */
export function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Darjeeling's red-brown earth: the estate's earth warmed toward terracotta. */
export const SOIL = mixHex(EARTH, TERRACOTTA, 0.22);
export const SOIL_DARK = mixHex(EARTH_DARK, '#4A2A1C', 0.3);
export const SOIL_LIGHT = mixHex(SOIL, '#C9A27E', 0.35);
/** The haze the far garden fades into: the game's mist, a little greener. */
export const HAZE = mixHex(MIST, '#B9CBBE', 0.3);

/** Draw `draw` at (x, y) and at its wrapped copies across a `w` x `h` tile that are near enough to show. */
function wrapped(w: number, h: number, x: number, y: number, r: number, wrapX: boolean, wrapY: boolean, draw: (x: number, y: number) => void): void {
  const xs = wrapX ? [-w, 0, w] : [0];
  const ys = wrapY ? [-h, 0, h] : [0];
  for (const ox of xs) {
    for (const oy of ys) {
      const px = x + ox;
      const py = y + oy;
      if (px < -r || px > w + r || py < -r || py > h + r) continue;
      draw(px, py);
    }
  }
}

/** A pointed leaf along +x, centred on the origin. */
function leafPath(g: CanvasRenderingContext2D, len: number, wid: number): void {
  g.beginPath();
  g.moveTo(-len, 0);
  g.quadraticCurveTo(-len * 0.1, -wid * 2, len, 0);
  g.quadraticCurveTo(-len * 0.1, wid * 2, -len, 0);
  g.closePath();
}

// ───────────────────────────── tiles ─────────────────────────────

/**
 * A tile of clipped tea: thousands of small glossy leaves, the deep ones dark
 * in the crevices, the outer ones bright with a gloss along one side. Painted
 * in near-greys (a touch of green) so the bush's vertex colours give the hue:
 * deep shade under the bush, the yellow-green flush on the table. Tiles both
 * ways.
 */
export function paintLeafTile(g: CanvasRenderingContext2D, S: number): void {
  g.fillStyle = '#262C25';
  g.fillRect(0, 0, S, S);
  const r = rand(9001);
  const N = Math.round(2600 * (S / 512) * (S / 512));
  const k = S / 512;
  for (let i = 0; i < N; i += 1) {
    const d = i / N;
    const x = r() * S;
    const y = r() * S;
    const len = (9 + r() * 9) * k;
    const wid = len * (0.34 + r() * 0.12);
    const rot = r() * Math.PI * 2;
    const lum = Math.max(0.2, Math.min(1, 0.36 + 0.58 * d + (r() - 0.5) * 0.2));
    const fill = `rgb(${Math.round(lum * 232)}, ${Math.round(lum * 248)}, ${Math.round(lum * 220)})`;
    const gloss = 0.12 + 0.3 * d * r();
    wrapped(S, S, x, y, len * 1.2, true, true, (px, py) => {
      g.save();
      g.translate(px, py);
      g.rotate(rot);
      // The leaf's shadow on the leaves under it.
      if (d > 0.25) {
        g.save();
        g.translate(1.6 * k, 2.4 * k);
        leafPath(g, len, wid);
        g.fillStyle = 'rgba(8, 14, 8, 0.28)';
        g.fill();
        g.restore();
      }
      leafPath(g, len, wid);
      g.fillStyle = fill;
      g.fill();
      // Midrib and the gloss along its upper half.
      g.strokeStyle = 'rgba(20, 30, 18, 0.28)';
      g.lineWidth = Math.max(0.6, 0.8 * k);
      g.beginPath();
      g.moveTo(-len * 0.85, 0);
      g.lineTo(len * 0.85, 0);
      g.stroke();
      g.fillStyle = `rgba(255, 255, 248, ${gloss})`;
      g.beginPath();
      g.ellipse(-len * 0.12, -wid * 0.42, len * 0.55, wid * 0.32, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
  }
}

/** A tile of Darjeeling's red-brown earth between the rows: blotches, clods, pebbles, a few dry leaves. Tiles both ways. */
export function paintEarthTile(g: CanvasRenderingContext2D, S: number): void {
  g.fillStyle = SOIL;
  g.fillRect(0, 0, S, S);
  const r = rand(4411);
  const k = S / 512;
  for (let i = 0; i < 220; i += 1) {
    const x = r() * S;
    const y = r() * S;
    const rr = (6 + r() * 38) * k;
    const dark = r() < 0.55;
    const a = 0.05 + r() * 0.1;
    wrapped(S, S, x, y, rr, true, true, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, rgba(dark ? SOIL_DARK : SOIL_LIGHT, a));
      gr.addColorStop(1, rgba(dark ? SOIL_DARK : SOIL_LIGHT, 0));
      g.fillStyle = gr;
      g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    });
  }
  // Clods and pebbles, lit from above.
  for (let i = 0; i < 420; i += 1) {
    const x = r() * S;
    const y = r() * S;
    const rr = (1.2 + r() * r() * 4.5) * k;
    const stone = r() < 0.35;
    const base = stone ? mixHex(STONE, '#8F8574', r()) : mixHex(SOIL_DARK, SOIL_LIGHT, r());
    wrapped(S, S, x, y, rr * 2, true, true, (px, py) => {
      g.fillStyle = 'rgba(30, 16, 8, 0.35)';
      g.beginPath();
      g.ellipse(px + rr * 0.3, py + rr * 0.45, rr * 1.1, rr * 0.8, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = base;
      g.beginPath();
      g.ellipse(px, py, rr, rr * 0.78, r() * 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 240, 220, 0.25)';
      g.beginPath();
      g.ellipse(px - rr * 0.25, py - rr * 0.3, rr * 0.45, rr * 0.3, 0, 0, Math.PI * 2);
      g.fill();
    });
  }
  // Dry fallen tea leaves.
  for (let i = 0; i < 26; i += 1) {
    const x = r() * S;
    const y = r() * S;
    const len = (6 + r() * 5) * k;
    const rot = r() * Math.PI * 2;
    const col = r() < 0.5 ? '#6E5A2E' : r() < 0.5 ? '#4E5A2A' : '#8A6A38';
    wrapped(S, S, x, y, len, true, true, (px, py) => {
      g.save();
      g.translate(px, py);
      g.rotate(rot);
      leafPath(g, len, len * 0.38);
      g.fillStyle = col;
      g.fill();
      g.restore();
    });
  }
  grainOver(g, S, S, 14, 77);
}

/** A fine noise over a tile (±`amp` in each channel), so nothing reads as flat paint. */
function grainOver(g: CanvasRenderingContext2D, w: number, h: number, amp: number, seed: number): void {
  try {
    const img = g.getImageData(0, 0, w, h);
    const r = rand(seed);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (r() - 0.5) * 2 * amp;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    g.putImageData(img, 0, 0);
  } catch {
    // Grain is decoration only.
  }
}

/**
 * The path she stands on, `w` across (`halfWidth` metres either side of the
 * middle out of `edge`, feathered beyond) and `h` along (tiles along its
 * length): packed earth worn paler down the middle by the pluckers' feet,
 * pebbles, a few fallen leaves, its edges fading into the earth under the
 * bushes.
 */
export function paintPathTile(g: CanvasRenderingContext2D, w: number, h: number, halfWidth: number, edge: number): void {
  const r = rand(2207);
  const k = w / 192;
  g.fillStyle = mixHex(SOIL, SOIL_LIGHT, 0.35);
  g.fillRect(0, 0, w, h);
  // Worn paler down the middle.
  const worn = g.createLinearGradient(0, 0, w, 0);
  worn.addColorStop(0, 'rgba(232, 200, 160, 0)');
  worn.addColorStop(0.5, 'rgba(232, 200, 160, 0.3)');
  worn.addColorStop(1, 'rgba(232, 200, 160, 0)');
  g.fillStyle = worn;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    const x = r() * w;
    const y = r() * h;
    const rr = (4 + r() * 22) * k;
    const dark = r() < 0.5;
    const a = 0.06 + r() * 0.1;
    wrapped(w, h, x, y, rr, false, true, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, rgba(dark ? SOIL_DARK : '#D8B48C', a));
      gr.addColorStop(1, rgba(dark ? SOIL_DARK : '#D8B48C', 0));
      g.fillStyle = gr;
      g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    });
  }
  // Old footprints pressed into it, along the middle.
  for (let i = 0; i < 10; i += 1) {
    const x = w / 2 + (r() - 0.5) * w * 0.3;
    const y = r() * h;
    wrapped(w, h, x, y, 20 * k, false, true, (px, py) => {
      g.fillStyle = 'rgba(70, 40, 22, 0.1)';
      g.beginPath();
      g.ellipse(px, py, 7 * k, 17 * k, (r() - 0.5) * 0.4, 0, Math.PI * 2);
      g.fill();
    });
  }
  // Pebbles, thicker toward the edges.
  for (let i = 0; i < 160; i += 1) {
    const side = r() < 0.5 ? -1 : 1;
    const x = w / 2 + side * Math.pow(r(), 0.6) * w * 0.5;
    const y = r() * h;
    const rr = (1.2 + r() * r() * 4) * k;
    const base = mixHex(STONE, '#7E7262', r());
    wrapped(w, h, x, y, rr * 2, false, true, (px, py) => {
      g.fillStyle = 'rgba(30, 16, 8, 0.35)';
      g.beginPath();
      g.ellipse(px + rr * 0.3, py + rr * 0.4, rr, rr * 0.75, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = base;
      g.beginPath();
      g.ellipse(px, py, rr, rr * 0.75, 0, 0, Math.PI * 2);
      g.fill();
    });
  }
  // Leaves dropped from the baskets: a few fresh, most dried.
  for (let i = 0; i < 16; i += 1) {
    const x = w / 2 + (r() - 0.5) * w * 0.75;
    const y = r() * h;
    const len = (7 + r() * 5) * k;
    const rot = r() * Math.PI * 2;
    const col = r() < 0.3 ? TEA : r() < 0.5 ? '#7A6232' : '#5E5A2C';
    wrapped(w, h, x, y, len, false, true, (px, py) => {
      g.save();
      g.translate(px, py);
      g.rotate(rot);
      leafPath(g, len, len * 0.36);
      g.fillStyle = col;
      g.fill();
      g.restore();
    });
  }
  grainOver(g, w, h, 12, 91);
  // The soft edges: the path fades out into the earth under the bushes.
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const a = 0.5 - halfWidth / (2 * edge);
  const fade = g.createLinearGradient(0, 0, w, 0);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(Math.max(0.01, a), 'rgba(0, 0, 0, 1)');
  fade.addColorStop(Math.min(0.99, 1 - a), 'rgba(0, 0, 0, 1)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** A dry-stone terrace wall: courses of grey stone, dark joints, moss and a fern or two. Tiles along x. */
export function paintWallTile(g: CanvasRenderingContext2D, w: number, h: number): void {
  const r = rand(6161);
  g.fillStyle = '#3E3A31';
  g.fillRect(0, 0, w, h);
  let y = -6;
  while (y < h) {
    const ch = 26 + r() * 30;
    let x = -r() * 60;
    while (x < w) {
      const sw = 44 + r() * 70;
      const base = mixHex(STONE, r() < 0.5 ? '#8E8676' : '#C9C0AE', r() * 0.7);
      const pts: [number, number][] = [
        [x + 3 + r() * 4, y + 2 + r() * 4], [x + sw * 0.5, y + 1 + r() * 3], [x + sw - 3 - r() * 4, y + 3 + r() * 4],
        [x + sw - 1 - r() * 3, y + ch * 0.55], [x + sw - 4 - r() * 4, y + ch - 2 - r() * 3], [x + sw * 0.5, y + ch - r() * 3],
        [x + 3 + r() * 4, y + ch - 3 - r() * 3], [x + 1 + r() * 3, y + ch * 0.5],
      ];
      wrapped(w, h, 0, 0, w, true, false, (ox) => {
        g.beginPath();
        pts.forEach(([px, py], i) => (i ? g.lineTo(px + ox, py) : g.moveTo(px + ox, py)));
        g.closePath();
        const gr = g.createLinearGradient(0, y, 0, y + ch);
        gr.addColorStop(0, mixHex(base, '#FFFFFF', 0.18));
        gr.addColorStop(1, mixHex(base, '#2E2A22', 0.35));
        g.fillStyle = gr;
        g.fill();
      });
      x += sw + 2 + r() * 4;
    }
    y += ch + 2;
  }
  // Moss and lichen in the joints and over the top course.
  for (let i = 0; i < 70; i += 1) {
    const x = r() * w;
    const yy = r() < 0.5 ? r() * h * 0.3 : r() * h;
    const rr = 4 + r() * 16;
    wrapped(w, h, x, yy, rr, true, false, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, rgba(r() < 0.6 ? TEA_DEEP : '#7C8A4A', 0.55));
      gr.addColorStop(1, rgba(TEA_DEEP, 0));
      g.fillStyle = gr;
      g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    });
  }
  // Shade under the lip of earth at the top.
  const lip = g.createLinearGradient(0, 0, 0, h * 0.25);
  lip.addColorStop(0, 'rgba(20, 14, 8, 0.55)');
  lip.addColorStop(1, 'rgba(20, 14, 8, 0)');
  g.fillStyle = lip;
  g.fillRect(0, 0, w, h * 0.25);
  grainOver(g, w, h, 10, 61);
}

/** Grass and moss along the terrace's lip, on a clear ground. Tiles along x. */
export function paintFringeTile(g: CanvasRenderingContext2D, w: number, h: number): void {
  const r = rand(3131);
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round';
  for (let i = 0; i < 260; i += 1) {
    const x = r() * w;
    const len = h * (0.35 + r() * 0.6);
    const lean = (r() - 0.5) * len * 0.8;
    const col = r() < 0.4 ? TEA_DEEP : r() < 0.6 ? TEA : r() < 0.85 ? '#6C8A3E' : '#A89A5A';
    wrapped(w, h, x, 0, len, true, false, (px) => {
      g.strokeStyle = col;
      g.lineWidth = 1.2 + r() * 1.6;
      g.beginPath();
      g.moveTo(px, h);
      g.quadraticCurveTo(px + lean * 0.3, h - len * 0.6, px + lean, h - len);
      g.stroke();
    });
  }
}

/** Mist: soft puffs along a band that fades out at its top and bottom. Tiles along x. */
export function paintMistTile(g: CanvasRenderingContext2D, w: number, h: number, seed: number, puffs: number): void {
  const r = rand(seed);
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < puffs; i += 1) {
    const x = r() * w;
    const y = h * (0.35 + r() * 0.35);
    const rx = w * (0.06 + r() * 0.12);
    const ry = h * (0.18 + r() * 0.2);
    const a = 0.25 + r() * 0.35;
    wrapped(w, h, x, y, rx, true, false, (px) => {
      g.save();
      g.translate(px, y);
      g.scale(rx, ry);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      gr.addColorStop(0, `rgba(255, 255, 255, ${a})`);
      gr.addColorStop(0.6, `rgba(255, 255, 255, ${a * 0.45})`);
      gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = gr;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    });
  }
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(0.3, 'rgba(0, 0, 0, 1)');
  fade.addColorStop(0.75, 'rgba(0, 0, 0, 1)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  g.restore();
}

// ───────────────────────────── sprites ─────────────────────────────

/** The flush: a shoot of two leaves and a bud on its stalk, base at the bottom middle. */
export function paintFlushSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const bx = w / 2;
  g.strokeStyle = '#6FA048';
  g.lineWidth = w * 0.045;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(bx, h);
  g.quadraticCurveTo(bx + w * 0.04, h * 0.55, bx - w * 0.02, h * 0.16);
  g.stroke();
  const leaf = (x: number, y: number, len: number, rot: number, col: string): void => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.translate(len, 0);
    leafPath(g, len, len * 0.42);
    g.fillStyle = col;
    g.fill();
    g.strokeStyle = 'rgba(60, 90, 30, 0.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-len * 0.8, 0);
    g.lineTo(len * 0.8, 0);
    g.stroke();
    g.restore();
  };
  leaf(bx, h * 0.62, w * 0.22, -2.5, FLUSH);
  leaf(bx, h * 0.45, w * 0.2, -0.55, mixHex(FLUSH, TEA_LIGHT, 0.3));
  // The bud, silvery at its tip.
  g.fillStyle = FLUSH_BRIGHT;
  g.beginPath();
  g.ellipse(bx - w * 0.02, h * 0.14, w * 0.05, h * 0.12, 0.1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255, 255, 240, 0.6)';
  g.beginPath();
  g.ellipse(bx - w * 0.03, h * 0.09, w * 0.02, h * 0.05, 0.1, 0, Math.PI * 2);
  g.fill();
}

/** A clump of ferns growing out of the wall, its root at the bottom middle (the game's own fern fronds). */
export function paintFernSprite(g: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  g.clearRect(0, 0, w, h);
  const bx = w / 2;
  const by = h * 0.97;
  const len = Math.min(w, h) * 0.46;
  const fronds: [number, boolean, number][] = [
    [-0.25, false, 0.92], [-0.75, false, 1], [-1.2, false, 0.86], [0.25, true, 0.9], [0.75, true, 1], [1.2, true, 0.84],
  ];
  fronds.forEach(([a, flip, s], i) => fern(g, bx, by, len * s, a, flip, seed + i * 3));
}

/**
 * A silver oak (Grevillea robusta) on a card, its root at the bottom middle:
 * a straight pale trunk the height of the card, thicker than the game's far
 * oaks so it reads at the room's scale, and the game's own feathery crown.
 */
export function paintOakSprite(g: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  g.clearRect(0, 0, w, h);
  const x = w / 2;
  const base = h - 2;
  const top = h * 0.04;
  const crown = w * 0.23;
  const hh = base - top;
  // The trunk: the game's bend, tapering, ridged bark lit from the left.
  const at = (u: number): [number, number] => {
    const p0 = [x, base];
    const p1 = [x + crown * 0.15, base - hh * 0.4];
    const p2 = [x - crown * 0.12, base - hh * 0.7];
    const p3 = [x + crown * 0.05, top];
    const v = 1 - u;
    return [
      v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0],
      v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1],
    ];
  };
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= 24; i += 1) {
    const u = i / 24;
    const [px, py] = at(u);
    const half = crown * (0.15 - 0.11 * u);
    left.push([px - half, py]);
    right.push([px + half, py]);
  }
  g.beginPath();
  left.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
  for (let i = right.length - 1; i >= 0; i -= 1) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
  const bark = g.createLinearGradient(x - crown * 0.15, 0, x + crown * 0.15, 0);
  bark.addColorStop(0, '#8C7E70');
  bark.addColorStop(0.45, '#A99C8C');
  bark.addColorStop(1, '#4A3E36');
  g.fillStyle = bark;
  g.fill();
  const r = rand(seed * 5 + 1);
  g.strokeStyle = 'rgba(50, 40, 32, 0.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 40; i += 1) {
    const u = r() * 0.9;
    const [px, py] = at(u);
    const half = crown * (0.15 - 0.11 * u);
    const ox = (r() - 0.5) * half * 1.4;
    g.beginPath();
    g.moveTo(px + ox, py);
    g.lineTo(px + ox + (r() - 0.5) * 2, py - 6 - r() * 14);
    g.stroke();
  }
  silverOak(g, x, base, top, crown, seed, 0);
}

/** Figure units to the plucker card's pixels. */
export const PLUCKER_SPRITE = Object.freeze({ w: 128, h: 224, ox: 44, oy: 214, scale: 2.6 });
export const PLUCKER_ARM_SPRITE = Object.freeze({ w: 64, h: 40, ox: 56, oy: 10, scale: 2.6 });

function svgPath(g: CanvasRenderingContext2D, d: string, fill: string | null, stroke?: string, width?: number): void {
  if (typeof Path2D === 'undefined') return;
  const p = new Path2D(d);
  if (fill) {
    g.fillStyle = fill;
    g.fill(p);
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width ?? 1;
    g.stroke(p);
  }
}

/**
 * The plucker of the game's backdrop (`tea-backdrop.tsx`, `Plucker`), side
 * on, facing -x: headscarf, red shawl, the doko on her back on its forehead
 * strap, heaped with leaves. Her plucking arm is its own sprite (it swings).
 * Figure units, y up negative, her feet at the origin.
 */
export function paintPluckerSprite(g: CanvasRenderingContext2D): void {
  const S = PLUCKER_SPRITE;
  g.clearRect(0, 0, S.w, S.h);
  g.save();
  g.translate(S.ox, S.oy);
  g.scale(S.scale, S.scale);
  // The doko: a conical woven bamboo basket.
  svgPath(g, 'M6 -46 L 26 -46 L 19 -8 L 12 -8 Z', '#C49A55');
  if (typeof Path2D !== 'undefined') {
    g.save();
    g.clip(new Path2D('M6 -46 L 26 -46 L 19 -8 L 12 -8 Z'));
    g.strokeStyle = 'rgba(122, 82, 38, 0.7)';
    g.lineWidth = 0.7;
    for (let i = -60; i < 40; i += 2.4) {
      g.beginPath();
      g.moveTo(i, -50);
      g.lineTo(i + 46, -4);
      g.stroke();
      g.beginPath();
      g.moveTo(i + 46, -50);
      g.lineTo(i, -4);
      g.stroke();
    }
    g.restore();
  }
  g.fillStyle = '#A47A3A';
  g.strokeStyle = '#6E4E22';
  g.lineWidth = 0.7;
  g.beginPath();
  g.ellipse(16, -46, 10.4, 2.6, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = TEA_LIGHT;
  g.beginPath();
  g.ellipse(14, -48, 5, 2.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = FLUSH;
  g.beginPath();
  g.ellipse(19, -48.4, 4.4, 2, 0, 0, Math.PI * 2);
  g.fill();
  svgPath(g, 'M-1 -63 Q 8 -60 9 -46', null, '#7A4E2A', 1.4);
  // Skirt, sash, shawl.
  svgPath(g, 'M-6 -30 L 9 -30 L 12 -4 L -9 -4 Z', '#2E3A5A');
  svgPath(g, 'M-7 -10 L 11 -10', null, '#C9A64A', 1.4);
  svgPath(g, 'M-6 -52 C -8 -44, -8 -36, -6 -30 L 9 -30 C 10 -38, 9 -46, 7 -52 Z', SHAWL_RED);
  svgPath(g, 'M-6 -52 C -2 -44, 4 -40, 9 -34', null, 'rgba(242, 197, 90, 0.85)', 1.2);
  // Head and headscarf.
  g.fillStyle = '#9A6A4A';
  g.beginPath();
  g.arc(-1, -58, 5.6, 0, Math.PI * 2);
  g.fill();
  svgPath(g, 'M-6.8 -59 C -6 -66, 5 -67, 5.4 -58 C 4 -54, 2 -52, 1 -51 L 3 -58 Z', MARIGOLD);
  g.fillStyle = '#2A1A14';
  g.beginPath();
  g.arc(-5.2, -57.6, 0.7, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Her plucking arm, from the shoulder (the sprite's pivot) reaching down and forward (-x). */
export function paintPluckerArmSprite(g: CanvasRenderingContext2D): void {
  const S = PLUCKER_ARM_SPRITE;
  g.clearRect(0, 0, S.w, S.h);
  g.save();
  g.translate(S.ox, S.oy);
  g.scale(S.scale, S.scale);
  g.lineCap = 'round';
  svgPath(g, 'M0 0 Q -8 4 -15 8', null, '#9A6A4A', 2.6);
  svgPath(g, 'M0 0 Q -5 2 -8 4', null, SHAWL_RED, 3.2);
  g.fillStyle = '#9A6A4A';
  g.beginPath();
  g.arc(-15.5, 8, 1.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** The toy train sprite: a blue engine and two coaches (the game's `ToyTrain`), engine leading toward +x. */
export const TRAIN_SPRITE = Object.freeze({ w: 128, h: 40, ox: 108, oy: 32, scale: 2.4 });

export function paintTrainSprite(g: CanvasRenderingContext2D): void {
  const S = TRAIN_SPRITE;
  g.clearRect(0, 0, S.w, S.h);
  g.save();
  g.translate(S.ox, S.oy);
  g.scale(S.scale, S.scale);
  for (const cx of [0, 15]) {
    g.save();
    g.translate(-cx - 16, 0);
    g.fillStyle = '#2F5D8C';
    g.fillRect(-6.5, -6, 13, 5.4);
    g.fillStyle = '#E7E0CF';
    g.fillRect(-6.5, -6.6, 13, 1.4);
    g.fillStyle = '#F7E3A0';
    for (const wx of [-4, -1, 2]) g.fillRect(wx, -4.6, 1.8, 1.6);
    g.fillStyle = '#222';
    for (const wx of [-4, 4]) {
      g.beginPath();
      g.arc(wx, -0.4, 1, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  g.fillStyle = '#1F4F7E';
  g.fillRect(-7, -6.4, 12, 5.8);
  g.fillStyle = '#1A426A';
  g.fillRect(3, -9, 4.6, 8.4);
  g.fillStyle = '#2A2A2A';
  g.fillRect(-5.6, -9.8, 2.2, 3.6);
  g.fillStyle = '#222';
  for (const wx of [-3, 2]) {
    g.beginPath();
    g.arc(wx, -0.3, 1.3, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** A soft round puff of white (the train's smoke). */
export function paintPuffSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(250, 250, 246, 1)');
  gr.addColorStop(0.55, 'rgba(246, 246, 243, 0.7)');
  gr.addColorStop(1, 'rgba(246, 246, 243, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
}

/** A prayer flag: white cloth printed with lines of prayer, coloured by the instance; its top edge at the top. */
export function paintFlagSprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(70, 60, 40, 0.45)';
  g.lineWidth = Math.max(1, w * 0.04);
  for (const [y, l] of [[0.3, 0.52], [0.45, 0.52], [0.6, 0.52], [0.75, 0.36]] as const) {
    g.beginPath();
    g.moveTo(w * 0.24, h * y);
    g.lineTo(w * (0.24 + l), h * y);
    g.stroke();
  }
  g.fillStyle = 'rgba(0, 0, 0, 0.12)';
  g.fillRect(0, h * 0.92, w, h * 0.08);
}

/** A butterfly seen from above, wings open: a common grass yellow. */
export function paintButterflySprite(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  for (const s of [-1, 1]) {
    g.fillStyle = '#F4D24A';
    g.beginPath();
    g.ellipse(cx + s * w * 0.2, cy - h * 0.1, w * 0.2, h * 0.32, s * 0.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#EDBE3A';
    g.beginPath();
    g.ellipse(cx + s * w * 0.15, cy + h * 0.2, w * 0.13, h * 0.2, -s * 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3A2A18';
    g.beginPath();
    g.ellipse(cx + s * w * 0.33, cy - h * 0.3, w * 0.06, h * 0.08, s * 0.5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#2A2016';
  g.fillRect(cx - w * 0.015, cy - h * 0.32, w * 0.03, h * 0.62);
}

// ───────────────────────────── the far sheets ─────────────────────────────

/** A sheet sized to the frame (`W` x `H` CSS pixels, painted at `scale` canvas pixels each), as the game's painters expect. */
export function framePaper(s: Sheet, W: number, H: number, scale: number): TeaPaper {
  s.c.width = Math.max(1, Math.round(W * scale));
  s.c.height = Math.max(1, Math.round(H * scale));
  s.g.setTransform(scale, 0, 0, scale, 0, 0);
  s.g.clearRect(0, 0, W, H);
  return { ctx: s.g, dpr: scale };
}

/**
 * The game's garden laid out for the room's frame (`gardenGeo`), with its
 * "bell" round the player taken away: in the room the real body stands in
 * front of the painting, so nothing is wiped out of it.
 */
export function roomGarden(rig: ScreenRig): GardenGeo {
  return { ...gardenGeo(rig), clear: [], core: [] };
}

/** The game's morning sky; below where it ends, the valley's haze, so the sheet fills the frame. */
export function paintRoomSky(p: TeaPaper, g: GardenGeo): void {
  paintSky(p, g);
  const { ctx } = p;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  const under = ctx.createLinearGradient(0, 0, 0, g.H);
  under.addColorStop(0, '#C3DAE2');
  under.addColorStop(Math.max(0.01, Math.min(0.98, g.horizonY / g.H)), '#F2E9D2');
  under.addColorStop(1, '#E2E9E2');
  ctx.fillStyle = under;
  ctx.fillRect(0, 0, g.W, g.H);
  ctx.restore();
}

/** Kanchenjunga, as the game paints it after a clean level. */
export function paintRoomPeaks(p: TeaPaper, g: GardenGeo): void {
  paintPeaks(p, g);
}

/** The bank of cloud that hides the snows (the game's `tgb-bank`), on a frame-sized sheet. */
export function paintRoomBank(p: TeaPaper, g: GardenGeo): void {
  const { ctx } = p;
  const { peak, k } = g;
  const left = peak.x - peak.spread * 1.4;
  const top = peak.y - 24 * k;
  const w = peak.spread * 2.8;
  const h = Math.max(40, peak.baseY - peak.y + 30 * k);
  const blob = (fx: number, fy: number, rx: number, ry: number, a: number, rgb: string): void => {
    ctx.save();
    ctx.translate(left + fx * w, top + fy * h);
    ctx.scale(rx * w, ry * h);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgba(${rgb}, ${a})`);
    gr.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  blob(0.3, 0.62, 0.42, 0.55, 0.96, '255, 255, 255');
  blob(0.68, 0.56, 0.4, 0.6, 0.95, '255, 255, 255');
  blob(0.5, 0.78, 0.6, 0.45, 0.98, '246, 248, 250');
  // A little more over the summits, so not a rock shows before the cloud goes.
  blob(0.5, 0.45, 0.34, 0.5, 0.9, '250, 251, 252');
  blob(0.15, 0.7, 0.25, 0.4, 0.85, '246, 248, 250');
  blob(0.86, 0.68, 0.22, 0.4, 0.85, '246, 248, 250');
}

/**
 * The land: the game's far ranges, valley mist, terraced hills, silver oaks,
 * bungalow, gompa, train road and flag pole, with nothing wiped out of it; the
 * string the prayer flags hang on (the flags are the room's, so they move);
 * and below `seamY` (where the 3D rows' far end lands) the hill goes into the
 * mist, so the painted terraces and the 3D rows meet in the same haze.
 */
export function paintRoomLand(p: TeaPaper, g: GardenGeo, seamY: number): void {
  paintLand(p, g);
  flagString(p.ctx, g);
  seamHaze(p.ctx, g, seamY);
}

/** The string the prayer flags hang on, from the oak to the pole. */
function flagString(ctx: CanvasRenderingContext2D, g: GardenGeo): void {
  const { flagsA: a, flagsB: b, flagSag: sag, k } = g;
  ctx.save();
  ctx.strokeStyle = 'rgba(94, 76, 58, 0.85)';
  ctx.lineWidth = 0.9 * k;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 2 * sag, b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

/** Below `seamY` (where the 3D rows' far end lands) the painted land goes into the haze. */
function seamHaze(ctx: CanvasRenderingContext2D, g: GardenGeo, seamY: number): void {
  const { W, H } = g;
  const from = Math.max(0, seamY - H * 0.12);
  const seam = ctx.createLinearGradient(0, from, 0, Math.min(H, seamY + H * 0.08));
  seam.addColorStop(0, rgba(HAZE, 0));
  seam.addColorStop(0.6, rgba(HAZE, 0.5));
  seam.addColorStop(1, rgba(HAZE, 0.78));
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = seam;
  ctx.fillRect(0, from, W, H - from);
  ctx.restore();
}

/** The flags along the string, in order from the oak to the pole: where each hangs (its top), and its size. */
export function flagLayout(g: GardenGeo): { x: number; y: number; w: number; h: number }[] {
  const { flagsA: a, flagsB: b, flagSag: sag, k } = g;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(6, Math.round(len / (16 * k)));
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    const u = (i + 0.7) / (n + 0.4);
    out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u + sag * 4 * u * (1 - u), w: 10 * k, h: 13 * k });
  }
  return out;
}

// ───────────────────────────── Level 2: the steep terrace ─────────────────────────────

/** Figure units to the kite card's pixels; the head at the card's top, its pivot the body's middle. */
export const KITE_SPRITE = Object.freeze({ w: 72, h: 32, ox: 36, oy: 10, scale: 2 });

/** A black kite seen from above (the game's `Kite`, `tea-terrace-backdrop.tsx`): long angled wings, the forked tail, head up. */
export function paintKiteSprite(g: CanvasRenderingContext2D): void {
  const S = KITE_SPRITE;
  g.clearRect(0, 0, S.w, S.h);
  g.save();
  g.translate(S.ox, S.oy);
  g.scale(S.scale, S.scale);
  svgPath(g, 'M0 0 C -5 -2, -11 -2, -17 1 C -12 1, -7 2, -3 3 Z M0 0 C 5 -2, 11 -2, 17 1 C 12 1, 7 2, 3 3 Z', '#2B2520');
  // The paler band along the wings' undersides catches the light from the valley.
  svgPath(g, 'M-3 1.6 C -7 1, -11 0.6, -14 0.9 M3 1.6 C 7 1, 11 0.6, 14 0.9', null, 'rgba(120, 98, 76, 0.55)', 0.7);
  svgPath(g, 'M-1.6 -1.5 C -1 -3, 1 -3, 1.6 -1.5 L 1.2 4 L 2.4 8 L 0 6.6 L -2.4 8 L -1.2 4 Z', '#3A2F26');
  svgPath(g, 'M-15 0.6 L -17 1 M 15 0.6 L 17 1', null, '#1A1612', 0.6);
  g.restore();
}

/**
 * The Steep Terrace (Level 2) laid out for the room's frame (`terraceGeo`),
 * with its bell round the player taken away, as `roomGarden`. `pole` moves
 * the prayer-flag pole (and the string's end) to where the room's terrace edge
 * ends on screen, so it stands on the lip and not in the air over the drop.
 */
export function roomTerrace(rig: ScreenRig, pole?: { x: number; bottom: number }): TerraceGeo {
  const g = terraceGeo(rig);
  const out: TerraceGeo = { ...g, clear: [], core: [] };
  if (pole) {
    out.pole = { ...g.pole, x: pole.x, bottom: pole.bottom };
    out.flagsB = { x: pole.x, y: g.pole.top + g.H * 0.008 };
  }
  return out;
}

/** The terrace's high, clear sky; below where it ends, the valley's haze, so the sheet fills the frame. */
export function paintRoomTerraceSky(p: TeaPaper, g: TerraceGeo): void {
  paintTerraceSky(p, g);
  const { ctx } = p;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  const under = ctx.createLinearGradient(0, 0, 0, g.H);
  under.addColorStop(0, '#A9CBE2');
  under.addColorStop(Math.max(0.01, Math.min(0.98, g.horizonY / g.H)), '#F4EBD6');
  under.addColorStop(1, '#DDE7E6');
  ctx.fillStyle = under;
  ctx.fillRect(0, 0, g.W, g.H);
  ctx.restore();
}

/**
 * Past the terrace's lip: the part of the frame beyond `lip` (the room's
 * stone edge on screen, from its far end down and out of the frame) shows the
 * ground falling away (the game's `paintDrop`): a shadow under the edge, the
 * steep slope below with rows of tea small and blue in the haze, stepping
 * down, and mist rising up out of it. Its far top melts into the painted
 * valley, so the river and the sea of cloud still show above it.
 */
function paintRoomDrop(p: TeaPaper, g: TerraceGeo, lip: readonly Pt[]): void {
  const { ctx } = p;
  const { W, H, k } = g;
  if (lip.length < 2) return;
  const top = lip[0].y;
  const soft = H * 0.04;
  const from = top - soft;
  const left = Math.min(...lip.map((q) => q.x)) - 20;
  const last = lip[lip.length - 1];
  const span = Math.max(1, H - from);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lip[0].x, from);
  for (const q of lip) ctx.lineTo(q.x, q.y);
  ctx.lineTo(last.x, H + 40);
  ctx.lineTo(W + 40, H + 40);
  ctx.lineTo(W + 40, from);
  ctx.closePath();
  ctx.clip();
  // The air below: clear at the far top (the valley shows), paling with mist, deepening to the valley's blue-green.
  const air = ctx.createLinearGradient(0, from, 0, H);
  air.addColorStop(0, 'rgba(206, 222, 226, 0)');
  air.addColorStop(Math.min(0.4, (soft * 2.2) / span), 'rgba(196, 216, 220, 0.62)');
  air.addColorStop(Math.min(0.7, (soft * 2.2) / span + 0.3), 'rgba(150, 184, 186, 0.9)');
  air.addColorStop(1, 'rgba(70, 108, 104, 0.96)');
  ctx.fillStyle = air;
  ctx.fillRect(left, from, W - left + 60, H - from + 40);
  // The slope under the edge, falling away: shadowed along the lip, lighter out over the valley.
  const r = rand(4040);
  const sprite = clumpSprite(3);
  const dist = (x: number, y: number): number => {
    // How far right of the lip a point is, at its height (the lip's x there).
    let lx = lip[0].x;
    for (let i = 0; i < lip.length - 1; i += 1) {
      const a = lip[i];
      const b = lip[i + 1];
      if (y >= a.y && y <= b.y) {
        lx = a.x + (b.x - a.x) * ((y - a.y) / Math.max(1e-6, b.y - a.y));
        break;
      }
      if (y > b.y) lx = b.x;
    }
    return x - lx;
  };
  // Rows of tea far below, stepping down the slope away from the edge, small and hazy.
  for (let i = 0; i < 10; i += 1) {
    const y0 = top + (i + 0.6) * span * 0.075 + i * i * 0.5 * k;
    const ch = (2.6 + i * 1.0) * k;
    const cw = ch * 1.5;
    const tilt = 0.22 + i * 0.02;
    if (sprite) {
      for (let x = left + r() * cw; x <= W + 20; x += cw * 0.8) {
        const y = y0 + (x - left) * tilt * 0.35;
        const d = dist(x, y);
        if (d < cw * 0.3) continue;
        ctx.globalAlpha = Math.min(0.85, 0.35 + i * 0.05) * smooth(0, W * 0.04, d);
        ctx.drawImage(sprite, x - cw / 2, y - ch * 0.6, cw, ch);
      }
    }
    ctx.globalAlpha = 1;
  }
  // The shadow the edge throws on the slope just under it.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(28, 52, 44, 0.42)';
  ctx.lineWidth = Math.max(6, W * 0.035);
  ctx.beginPath();
  ctx.moveTo(lip[0].x, lip[0].y);
  for (const q of lip.slice(1)) ctx.lineTo(q.x, q.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(28, 52, 44, 0.2)';
  ctx.lineWidth = Math.max(12, W * 0.08);
  ctx.stroke();
  // Mist rising up out of the drop: thick under the edge's far end, thinning down the frame.
  const m = ctx.createLinearGradient(0, from, 0, H);
  m.addColorStop(0, 'rgba(244, 248, 246, 0)');
  m.addColorStop(Math.min(0.3, (soft * 2.5) / span), 'rgba(244, 248, 246, 0.6)');
  m.addColorStop(Math.min(0.75, (soft * 2.5) / span + 0.3), 'rgba(244, 248, 246, 0.22)');
  m.addColorStop(1, 'rgba(244, 248, 246, 0)');
  ctx.fillStyle = m;
  ctx.fillRect(left, from, W - left + 60, H - from + 40);
  ctx.restore();
}

/**
 * The terrace's land (`paintTerraceLand`: the far ranges, the hill town on
 * the ridge across the valley, the gorge with its sea of cloud and the river,
 * the steep terraced hillside uphill, the pole and the great oak) with nothing
 * wiped out of it; the string the prayer flags hang on; the same haze below
 * `seamY` as the lower slope; and, past `lip` (the room's terrace edge on
 * screen), the drop.
 */
export function paintRoomTerraceLand(p: TeaPaper, g: TerraceGeo, seamY: number, lip: readonly Pt[] | null): void {
  paintTerraceLand(p, g);
  flagString(p.ctx, g);
  seamHaze(p.ctx, g, seamY);
  if (lip) paintRoomDrop(p, g, lip);
}

// ───────────────────────────── Level 3: the ridge ─────────────────────────────

/** Figure units to the griffon card's pixels; its pivot the body's middle, the head up the card. */
export const GRIFFON_SPRITE = Object.freeze({ w: 144, h: 40, ox: 72, oy: 18, scale: 2 });

/**
 * A Himalayan griffon seen from below (the game's `Griffon`,
 * `tea-ridge-backdrop.tsx`): long broad wings with splayed fingers, pale
 * coverts along their leading edge, the pale ruff, a short dark tail.
 */
export function paintGriffonSprite(g: CanvasRenderingContext2D): void {
  const S = GRIFFON_SPRITE;
  g.clearRect(0, 0, S.w, S.h);
  g.save();
  g.translate(S.ox, S.oy);
  g.scale(S.scale, S.scale);
  svgPath(g, 'M0 0 C -8 -3, -18 -4, -28 -2 L -31 -3.4 L -30 -1.4 L -33 -2.2 L -31.4 0 L -33.6 0.6 L -30.6 1.6 C -22 3, -10 4, 0 4 Z', '#3A2E26');
  svgPath(g, 'M0 0 C 8 -3, 18 -4, 28 -2 L 31 -3.4 L 30 -1.4 L 33 -2.2 L 31.4 0 L 33.6 0.6 L 30.6 1.6 C 22 3, 10 4, 0 4 Z', '#3A2E26');
  svgPath(g, 'M-2 0.4 C -9 -1.6, -17 -2.2, -24 -1 C -17 0.4, -9 1.2, -2 1.8 Z', '#C9B08A');
  svgPath(g, 'M2 0.4 C 9 -1.6, 17 -2.2, 24 -1 C 17 0.4, 9 1.2, 2 1.8 Z', '#C9B08A');
  svgPath(g, 'M-2.4 -2 C -2 -5, 2 -5, 2.4 -2 L 2.2 5 L 3.2 8.6 L 0 7.8 L -3.2 8.6 L -2.2 5 Z', '#8C7454');
  g.fillStyle = '#EDE1C8';
  g.beginPath();
  g.arc(0, -4.4, 1.9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#B9A07A';
  g.beginPath();
  g.arc(0, -6.2, 1.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * The Ridge (Level 3) laid out for the room's frame (`ridgeGeo`), with its
 * bell round the player taken away, as `roomGarden`: the sky, the snows, the
 * sea of cloud, the far spur and its monastery, the knoll with its dhupi
 * cedars, chorten and darchor, the ridge running off into the cloud.
 */
export function roomRidge(rig: ScreenRig): RidgeGeo {
  return { ...ridgeGeo(rig), clear: [], core: [] };
}

/** The ridge's high, deep sky, the low sun and the cloud towers; below where it ends, the haze over the cloud, so the sheet fills the frame. */
export function paintRoomRidgeSky(p: TeaPaper, g: RidgeGeo): void {
  paintRidgeSky(p, g);
  const { ctx } = p;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  const under = ctx.createLinearGradient(0, 0, 0, g.H);
  under.addColorStop(0, '#5C97CC');
  under.addColorStop(Math.max(0.01, Math.min(0.98, g.horizonY / g.H)), '#EDE6D4');
  under.addColorStop(1, '#DCE4EA');
  ctx.fillStyle = under;
  ctx.fillRect(0, 0, g.W, g.H);
  ctx.restore();
}

/** Kanchenjunga from the ridge, nearer and modelled in the low sun, as the game paints it after a clean level. */
export function paintRoomRidgePeaks(p: TeaPaper, g: RidgeGeo): void {
  paintRidgePeaks(p, g);
}

/** A point on screen (CSS px) and how many px a metre spans there. */
export type ScaledPt = Pt & { s: number };

/**
 * Where the room's ridge stands on screen, for the drop painted round it: its
 * top and front face as one closed outline (the ground falls away everywhere
 * outside it), the edges it falls away from, and rows of tea on the slopes
 * below those edges, all projected from the room's own 3D layout.
 */
export interface RoomRidgeEdge {
  /** The ridge top and its stone face, a closed outline (screen px). */
  rim: Pt[];
  /** Where the drop starts: the ridge's far end, px from the top. */
  top: number;
  /** The face's foot, px from the top: below it the fall in front, the rows far below. */
  foot: number;
  /** The two lips and the face's foot, each a polyline. */
  edges: ScaledPt[][];
  /** Rows of tea on the slopes falling away below the edges; `u` 0 just under the edge, 1 deepest. */
  rows: { pts: ScaledPt[]; u: number }[];
}

/** A soft round dab of `rgb`, full at the middle, gone at the rim. */
function dabSprite(rgb: string): HTMLCanvasElement | null {
  const s = sheet(64, 64);
  if (!s) return null;
  const gr = s.g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${rgb}, 1)`);
  gr.addColorStop(0.5, `rgba(${rgb}, 0.55)`);
  gr.addColorStop(1, `rgba(${rgb}, 0)`);
  s.g.fillStyle = gr;
  s.g.fillRect(0, 0, 64, 64);
  return s.c;
}

/** Walk a polyline, calling `at` every `step(s)` px along it (the step set by the local scale). */
function along(pts: readonly ScaledPt[], step: (s: number) => number, at: (x: number, y: number, s: number) => void): void {
  if (pts.length < 2) return;
  let i = 0;
  let t = 0;
  let guard = 0;
  while (i < pts.length - 1 && guard < 4000) {
    guard += 1;
    const a = pts[i];
    const b = pts[i + 1];
    const s = a.s + (b.s - a.s) * t;
    at(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, s);
    // Move on by the step, across segment ends as needed.
    let d = Math.max(1, step(s));
    while (i < pts.length - 1) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const len = Math.max(1e-6, Math.hypot(p1.x - p0.x, p1.y - p0.y));
      const left = (1 - t) * len;
      if (d <= left) {
        t += d / len;
        break;
      }
      d -= left;
      i += 1;
      t = 0;
    }
  }
}

/**
 * Round the room's ridge (everything outside `e.rim`, below its far end) the
 * ground falls away on both sides and in front (the game's ledge and front
 * drop, `paintFrontDrop`, carried round the ridge): the steep slope dark under
 * each edge, rows of tea stepping down it small and hazy, the air paling into
 * the sea of cloud that fills the valleys and deepening to the valley's
 * blue-green far below the face, mist rising out of it all. Its far top melts
 * into the painted cloud sea, so the knoll and the far islands still stand
 * out of it.
 */
function paintRoomRidgeDrop(p: TeaPaper, g: RidgeGeo, e: RoomRidgeEdge): void {
  const { ctx } = p;
  const { W, H, k } = g;
  if (e.rim.length < 3) return;
  const soft = H * 0.035;
  const from = e.top - soft;
  const span = Math.max(1, H - from);
  // Toward the ridge's far end everything fades out, so nothing ends on a hard line there.
  const fade = (y: number): number => smooth(from, e.top + H * 0.1, y);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-40, from - H * 0.1, W + 80, H - from + H * 0.1 + 40);
  ctx.moveTo(e.rim[0].x, e.rim[0].y);
  for (const q of e.rim.slice(1)) ctx.lineTo(q.x, q.y);
  ctx.closePath();
  ctx.clip('evenodd');
  // The air: clear at the far top (the cloud sea shows), paling with cloud, deepening far below the face.
  const air = ctx.createLinearGradient(0, from, 0, H);
  const a1 = Math.min(0.35, (soft * 2) / span);
  air.addColorStop(0, 'rgba(236, 240, 244, 0)');
  air.addColorStop(a1, 'rgba(232, 238, 242, 0.2)');
  air.addColorStop(Math.min(0.72, a1 + 0.36), 'rgba(196, 212, 220, 0.5)');
  air.addColorStop(1, 'rgba(104, 136, 132, 0.9)');
  ctx.fillStyle = air;
  ctx.fillRect(-40, from, W + 80, H - from + 40);
  // The slope falling away under every edge: dark green, softening out into the air.
  const slope = dabSprite('34, 74, 52');
  const shadow = dabSprite('18, 36, 30');
  if (slope && shadow) {
    for (const edge of e.edges) {
      along(edge, (s) => s * 0.22, (x, y, s) => {
        const r = s * 1.3;
        ctx.globalAlpha = 0.26 * fade(y);
        ctx.drawImage(slope, x - r, y - r * 0.7, r * 2, r * 2);
      });
      along(edge, (s) => s * 0.08, (x, y, s) => {
        const r = s * 0.24;
        ctx.globalAlpha = 0.42 * fade(y);
        ctx.drawImage(shadow, x - r, y - r * 0.6, r * 2, r * 2);
      });
    }
    ctx.globalAlpha = 1;
  }
  // Rows of tea stepping down the slopes, smaller, paler and lost in the cloud the deeper they go.
  const sprite = clumpSprite(3);
  if (sprite) {
    const r = rand(3131);
    for (const row of e.rows) {
      const alpha = 0.82 - 0.62 * row.u;
      along(row.pts, (s) => s * 0.42, (x, y, s) => {
        const ch = s * 0.36 * (0.9 + 0.2 * r());
        const cw = ch * 1.6;
        ctx.globalAlpha = alpha * (0.85 + 0.15 * r()) * fade(y);
        ctx.drawImage(sprite, x - cw / 2, y - ch * 0.7, cw, ch);
      });
    }
    // Below the face, the terraces far below, curving round the hill, small and hazy (the game's front drop).
    const deep = H - e.foot;
    if (deep > 4) {
      for (let i = 0; i < 8; i += 1) {
        const u = (i + 0.5) / 8;
        const y0 = e.foot + deep * u;
        const ch = (2.2 + u * 4) * k;
        const cw = ch * 1.5;
        const wav = r() * 6;
        ctx.globalAlpha = 0.3 + u * 0.4;
        for (let x = -10 + r() * cw; x <= W + 10; x += cw * 0.82) {
          const y = y0 + Math.sin(x / (60 * k) + wav) * deep * 0.05;
          ctx.drawImage(sprite, x - cw / 2, y - ch * 0.6, cw, ch);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  // The cloud rising up out of the valleys: thick near the far top, a veil lower down.
  const m = ctx.createLinearGradient(0, from, 0, H);
  m.addColorStop(0, 'rgba(246, 248, 248, 0)');
  m.addColorStop(Math.min(0.3, (soft * 2.6) / span), 'rgba(246, 248, 248, 0.4)');
  m.addColorStop(Math.min(0.75, (soft * 2.6) / span + 0.32), 'rgba(246, 248, 248, 0.14)');
  m.addColorStop(1, 'rgba(246, 248, 248, 0)');
  ctx.fillStyle = m;
  ctx.fillRect(-40, from, W + 80, H - from + 40);
  ctx.restore();
}

/** The darchor's poles: tall white masts by the chorten, a gold finial on each (their cloth is the room's, so it streams). */
function darchorPoles(ctx: CanvasRenderingContext2D, g: RidgeGeo): void {
  const { k } = g;
  ctx.save();
  ctx.lineCap = 'round';
  for (const d of g.darchor) {
    ctx.strokeStyle = '#E8E2D2';
    ctx.lineWidth = 1.8 * k;
    ctx.beginPath();
    ctx.moveTo(d.x, d.base);
    ctx.lineTo(d.x + 1.2 * k, d.top);
    ctx.stroke();
    ctx.fillStyle = '#D9A83A';
    ctx.beginPath();
    ctx.arc(d.x + 1.2 * k, d.top - 1.6 * k, 1.8 * k, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** One strip of a darchor's cloth: where it is tied on (px), its length and width, which pole and which strip down it. */
export interface DarchorStrip {
  x: number;
  y: number;
  len: number;
  w: number;
  pole: number;
  strip: number;
}

/** The darchor's cloth (the game's `Darchor`): six long strips down each pole, streaming off it in the wind. */
export function darchorStrips(g: RidgeGeo): DarchorStrip[] {
  const { k } = g;
  const out: DarchorStrip[] = [];
  g.darchor.forEach((d, i) => {
    const h = d.base - d.top;
    for (let j = 0; j < 6; j += 1) {
      const y = d.top + 3 * k + j * h * 0.085;
      const lean = (d.base - y) / Math.max(1, h);
      out.push({ x: d.x + 1.2 * k * lean, y, len: h * (0.46 - j * 0.03), w: h * 0.07, pole: i, strip: j });
    }
  });
  return out;
}

/**
 * The ridge's land (`paintRidgeLand`: the far ranges sinking into the sea of
 * cloud, the far spur and its monastery, the knoll with its cedars and
 * chorten, the ridge running off into the cloud, the far islands, the near
 * bank of cloud) with nothing wiped out of it; the darchor's poles; the
 * string the prayer flags hang on; the same haze below `seamY` as the other
 * looks; and, round `edge` (the room's ridge on screen), the drop.
 */
export function paintRoomRidgeLand(p: TeaPaper, g: RidgeGeo, seamY: number, edge: RoomRidgeEdge | null): void {
  paintRidgeLand(p, g);
  darchorPoles(p.ctx, g);
  flagString(p.ctx, g);
  seamHaze(p.ctx, g, seamY);
  if (edge) paintRoomRidgeDrop(p, g, edge);
}

/** Colours the 3D garden takes, from the game's palette. */
export const BUSH_COLOURS = Object.freeze({ shadow: TEA_SHADOW, deep: TEA_DEEP, tea: TEA, light: TEA_LIGHT, flush: FLUSH, bright: FLUSH_BRIGHT });
