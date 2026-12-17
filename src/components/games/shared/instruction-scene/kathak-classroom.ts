/**
 * kathak-classroom — Kathak Chakkar Level 1's room: a Kathak classroom in
 * Lucknow on a winter morning, the room the player sees in the activity
 * (`kathak-stage.tsx`'s `classroom`, the brief's section 9), built around the
 * demonstrator.
 *
 * Soft ivory-gold morning light falls through a carved sandstone jaali in a
 * cusped Lucknow arch at the top left, in faint shafts, and lays the
 * lattice's star pattern on the floor. A marigold toran with mango leaves
 * sags across the top of the wall. The floor is dark polished wood. The
 * teacher sits cross-legged by the tabla on her left (the reader's right), a
 * maroon shawl over one shoulder; three classmates in practice clothes, their
 * dupattas over their shoulders, sit on a durrie on her right, watching. A
 * plain wooden chair stands within her reach, outside the circle she turns
 * in.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as every room in this kit: no family film has a shot of
 * an empty Kathak classroom to cut a plate from. Canvas textures and a few
 * primitives only; nothing is fetched.
 *
 * ── IN THE STAGE, SO IT TILTS WITH HER ──
 *
 * Everything stands in the world's stage group, whose local space is the
 * untilted world with the floor at `floorY`. The far wall stays well inside
 * the camera's far plane (4 x camZ), or it would be clipped silently.
 *
 * ── NOTHING OVER HER ──
 *
 * The teacher, the tabla, the classmates and the chair stand back and to the
 * sides; nothing stands between her and the reader, so the room never hides
 * a foot, a step or the painted circle. Their heads and hands carry names
 * (`KATHAK_PIVOTS`) the prop layer moves: the teacher's hands play while the
 * tabla plays, the teacher nods when a lamp lights, the classmates nod too.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import { KATHAK } from '@/lib/kathak/kathak-palette';

/**
 * The chair, in metres, in HER frame at the start (her left +X, anterior +Z,
 * floor y = 0): a plain wooden chair at her right side, a little behind, its
 * backrest toward her at hip height, the seat beyond it, away from her.
 * Outside the one-metre circle and within her reach.
 */
export const KATHAK_CHAIR = Object.freeze({
  /** Centre of the backrest's top rail. */
  x: -0.62,
  z: -0.2,
  top: 0.9,
  /** Half the backrest's width, along Z. */
  halfWidth: 0.21,
  /** The seat runs this far beyond the backrest, away from her (−X). */
  depth: 0.42,
  seatY: 0.45,
});

/** Where the teacher sits and the tabla stands, metres in her frame (the reader's right, back). */
export const KATHAK_TEACHER = Object.freeze({ x: 0.92, z: -1.35 });
/** The three classmates, metres in her frame (the reader's left, back), each facing her. */
export const KATHAK_CLASSMATES = Object.freeze([
  Object.freeze({ x: -0.98, z: -1.25, shirt: KATHAK.teal, dupatta: KATHAK.rose }),
  Object.freeze({ x: -1.32, z: -1.62, shirt: KATHAK.vermilion, dupatta: KATHAK.marigold }),
  Object.freeze({ x: -0.72, z: -1.85, shirt: '#3a3f7a', dupatta: KATHAK.lampGold }),
]);

/** Named parts the prop layer moves. */
export const KATHAK_PIVOTS = Object.freeze({
  teacherHead: 'kathak-teacher-head',
  teacherHandL: 'kathak-teacher-hand-l',
  teacherHandR: 'kathak-teacher-hand-r',
  dayan: 'kathak-tabla-dayan',
  bayan: 'kathak-tabla-bayan',
  classmateHead: (i: number): string => `kathak-classmate-head-${i}`,
});

const BACK_Z = -2.35;
const WALL_W = 7.4;
const WALL_H = 4.2;

export function rand(i: number): number {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

export function canvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  return g ? { c, g } : null;
}

export function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A cusped (many-lobed) Lucknow arch: the path of its opening, springing at `y0`. */
export function cuspedArch(g: CanvasRenderingContext2D, cx: number, y0: number, halfW: number, rise: number, bottom: number): void {
  const lobes = 7;
  g.beginPath();
  g.moveTo(cx - halfW, bottom);
  g.lineTo(cx - halfW, y0);
  // The lobes run along a pointed arch from the left springing to the apex and down.
  const pt = (u: number): [number, number] => {
    // u 0..1 across; a two-centred pointed arch.
    const s = u < 0.5 ? u * 2 : (1 - u) * 2;
    const x = cx - halfW + u * 2 * halfW;
    const y = y0 - rise * Math.sin((s * Math.PI) / 2) ** 0.8;
    return [x, y];
  };
  for (let i = 0; i < lobes; i += 1) {
    const [x0, yA] = pt(i / lobes);
    const [x1, yB] = pt((i + 1) / lobes);
    const mx = (x0 + x1) / 2;
    const my = (yA + yB) / 2;
    const bulge = halfW * 0.16;
    // Each lobe bulges toward the opening's centre line, below the arch line.
    g.quadraticCurveTo(mx, my + bulge * 0.15 - bulge, x1, yB);
  }
  g.lineTo(cx + halfW, bottom);
  g.closePath();
}

/** The jaali: an eight-pointed star lattice, drawn as dark stone with lit holes. */
function jaali(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cell: number): void {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  const glow = g.createRadialGradient(x + w * 0.4, y + h * 0.35, 4, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.8);
  glow.addColorStop(0, '#fff6dc');
  glow.addColorStop(0.6, '#ffe2a6');
  glow.addColorStop(1, '#f0c27a');
  g.fillStyle = glow;
  g.fillRect(x, y, w, h);
  g.strokeStyle = '#b98f62';
  g.lineWidth = cell * 0.22;
  g.lineJoin = 'round';
  for (let cy = y - cell; cy < y + h + cell; cy += cell) {
    for (let cx = x - cell; cx < x + w + cell; cx += cell) {
      const r = cell * 0.42;
      g.beginPath();
      for (let k = 0; k < 16; k += 1) {
        const a = (k / 16) * Math.PI * 2 + Math.PI / 8;
        const rr = k % 2 === 0 ? r : r * 0.62;
        const px = cx + cell / 2 + Math.cos(a) * rr;
        const py = cy + cell / 2 + Math.sin(a) * rr;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, cell * 0.12, 0, Math.PI * 2);
      g.fillStyle = '#b98f62';
      g.fill();
    }
  }
  g.restore();
}

/** The back wall: limewash over a sandstone dado, a painted frieze, the jaali arch and a niche. */
function wallTexture(): THREE.CanvasTexture | null {
  const W = 2048;
  const H = Math.round((2048 * WALL_H) / WALL_W);
  const k = canvas(W, H);
  if (!k) return null;
  const { c, g } = k;
  const px = W / WALL_W; // px per metre
  const yOf = (m: number): number => H - m * px; // metres above the floor to canvas y
  const xOf = (m: number): number => W / 2 + m * px; // metres right of the reader's centre

  // Limewash, warm and a little uneven.
  const lw = g.createLinearGradient(0, 0, 0, H);
  lw.addColorStop(0, '#e9d3b2');
  lw.addColorStop(0.55, '#f1e1c6');
  lw.addColorStop(1, '#ead6b6');
  g.fillStyle = lw;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i += 1) {
    g.fillStyle = `rgba(${150 + rand(i) * 40},${110 + rand(i + 3) * 30},${70},${0.025 + rand(i + 7) * 0.03})`;
    const r = 6 + rand(i + 11) * 40;
    g.beginPath();
    g.arc(rand(i + 13) * W, rand(i + 17) * H, r, 0, Math.PI * 2);
    g.fill();
  }
  // Morning light from the top left, warm, fading toward the right.
  const sun = g.createRadialGradient(xOf(-1.8), yOf(2.6), 20, xOf(-1.2), yOf(2.0), W * 0.55);
  sun.addColorStop(0, 'rgba(255,240,200,0.55)');
  sun.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, W, H);

  // Sandstone dado with carved panels.
  const dadoTop = yOf(0.95);
  g.fillStyle = KATHAK.sandstone;
  g.fillRect(0, dadoTop, W, H - dadoTop);
  g.fillStyle = '#c99d74';
  g.fillRect(0, dadoTop, W, 10);
  g.fillStyle = '#e8c9a4';
  g.fillRect(0, dadoTop + 10, W, 4);
  for (let x = 30; x < W; x += 210) {
    g.strokeStyle = 'rgba(120,80,45,0.35)';
    g.lineWidth = 4;
    g.strokeRect(x, dadoTop + 40, 160, H - dadoTop - 70);
    g.strokeStyle = 'rgba(255,240,215,0.4)';
    g.lineWidth = 2;
    g.strokeRect(x + 4, dadoTop + 44, 160, H - dadoTop - 70);
    // A carved lotus medallion.
    const mx = x + 80;
    const my = dadoTop + 40 + (H - dadoTop - 70) / 2;
    for (let p = 0; p < 8; p += 1) {
      const a = (p / 8) * Math.PI * 2;
      g.fillStyle = 'rgba(150,100,60,0.28)';
      g.beginPath();
      g.ellipse(mx + Math.cos(a) * 18, my + Math.sin(a) * 18, 15, 7, a, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Skirting: dark polished wood.
  g.fillStyle = '#4a2c18';
  g.fillRect(0, yOf(0.1), W, H - yOf(0.1));

  // The painted frieze under the ceiling: maroon band, teal vine, marigold dots.
  const fTop = yOf(3.35);
  g.fillStyle = KATHAK.maroon;
  g.fillRect(0, fTop, W, 46);
  g.fillStyle = KATHAK.brass;
  g.fillRect(0, fTop - 6, W, 6);
  g.fillRect(0, fTop + 46, W, 6);
  g.strokeStyle = KATHAK.teal;
  g.lineWidth = 4;
  g.beginPath();
  for (let x = 0; x <= W; x += 8) g.lineTo(x, fTop + 23 + Math.sin(x / 34) * 11);
  g.stroke();
  for (let x = 17; x < W; x += 68) {
    g.fillStyle = KATHAK.marigold;
    g.beginPath();
    g.arc(x, fTop + 23 + Math.sin(x / 34) * 11, 6, 0, Math.PI * 2);
    g.fill();
  }
  // Ceiling beams above.
  g.fillStyle = '#5a361d';
  g.fillRect(0, 0, W, fTop - 6);
  for (let x = 0; x < W; x += 120) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(x, 0, 8, fTop - 6);
  }

  // The jaali arch at the top left.
  const acx = xOf(-1.75);
  const aHalf = 0.62 * px;
  const spring = yOf(2.25);
  const bottom = yOf(1.0);
  const rise = 0.55 * px;
  // Its sandstone surround.
  g.save();
  g.fillStyle = '#cfa478';
  cuspedArch(g, acx, spring, aHalf + 26, rise + 26, bottom + 10);
  g.fill();
  g.fillStyle = '#e6c49b';
  cuspedArch(g, acx, spring, aHalf + 12, rise + 12, bottom + 4);
  g.fill();
  cuspedArch(g, acx, spring, aHalf, rise, bottom);
  g.clip();
  jaali(g, acx - aHalf, spring - rise - 10, aHalf * 2, bottom - (spring - rise) + 10, 46);
  g.restore();
  // A sill.
  g.fillStyle = '#b98f62';
  g.fillRect(acx - aHalf - 40, bottom, aHalf * 2 + 80, 16);

  // The niche at the right: a brass diya and marigolds on its shelf.
  const ncx = xOf(1.85);
  const nHalf = 0.34 * px;
  g.save();
  g.fillStyle = '#cfa478';
  cuspedArch(g, ncx, yOf(1.95), nHalf + 18, 0.32 * px + 18, yOf(1.12) + 8);
  g.fill();
  cuspedArch(g, ncx, yOf(1.95), nHalf, 0.32 * px, yOf(1.12));
  const nd = g.createLinearGradient(0, yOf(2.3), 0, yOf(1.1));
  nd.addColorStop(0, '#7a5434');
  nd.addColorStop(1, '#a37a52');
  g.fillStyle = nd;
  g.fill();
  g.restore();
  const shelf = yOf(1.12);
  g.fillStyle = KATHAK.brass;
  g.beginPath();
  g.ellipse(ncx, shelf - 10, 30, 10, 0, 0, Math.PI * 2);
  g.fill();
  const fl = g.createRadialGradient(ncx, shelf - 34, 2, ncx, shelf - 34, 60);
  fl.addColorStop(0, 'rgba(255,236,170,0.95)');
  fl.addColorStop(0.25, 'rgba(255,190,90,0.55)');
  fl.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = fl;
  g.fillRect(ncx - 60, shelf - 94, 120, 120);
  g.fillStyle = '#fff2c4';
  g.beginPath();
  g.ellipse(ncx, shelf - 26, 5, 12, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 9; i += 1) {
    g.fillStyle = i % 3 === 0 ? KATHAK.vermilion : KATHAK.marigold;
    g.beginPath();
    g.arc(ncx - 70 + i * 17, shelf - 8 - (i % 2) * 6, 9, 0, Math.PI * 2);
    g.fill();
  }
  // A pair of ghungroo strands hanging on a peg beside the niche.
  const gx = ncx + nHalf + 70;
  g.fillStyle = '#6b3a20';
  g.fillRect(gx - 6, yOf(1.85), 12, 12);
  for (let s = 0; s < 2; s += 1) {
    g.strokeStyle = KATHAK.maroon;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(gx, yOf(1.84));
    g.lineTo(gx - 12 + s * 24, yOf(1.5));
    g.stroke();
    for (let b = 0; b < 9; b += 1) {
      const u = b / 8;
      g.fillStyle = KATHAK.lampGold;
      g.beginPath();
      g.arc(gx + (-12 + s * 24) * u, yOf(1.84) + (yOf(1.5) - yOf(1.84)) * u, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
  return texture(c);
}

/** Dark polished wooden boards, with the window's sheen. */
export function floorTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  const boardW = 64;
  for (let x = 0; x < 512; x += boardW) {
    const base = 0.85 + rand(x) * 0.25;
    g.fillStyle = `rgb(${Math.round(118 * base)},${Math.round(72 * base)},${Math.round(40 * base)})`;
    g.fillRect(x, 0, boardW, 512);
    for (let i = 0; i < 26; i += 1) {
      g.strokeStyle = `rgba(60,30,12,${0.08 + rand(x + i) * 0.1})`;
      g.lineWidth = 1 + rand(x * 3 + i);
      g.beginPath();
      const gx = x + rand(x + i * 7) * boardW;
      g.moveTo(gx, 0);
      g.bezierCurveTo(gx + 6, 170, gx - 6, 340, gx + 3, 512);
      g.stroke();
    }
    g.fillStyle = 'rgba(30,14,6,0.55)';
    g.fillRect(x, 0, 2, 512);
    const joint = rand(x + 99) * 512;
    g.fillRect(x, joint, boardW, 2);
  }
  return texture(c);
}

/** The window's star pattern laid on the floor by the low sun: a soft light decal. */
function floorLightTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 512, 512);
  const cell = 64;
  for (let y = 0; y < 512; y += cell) {
    for (let x = 0; x < 512; x += cell) {
      const cx = x + cell / 2;
      const cy = y + cell / 2;
      const d = Math.hypot(cx - 256, cy - 256) / 256;
      const a = Math.max(0, 1 - d) * 0.55;
      g.fillStyle = `rgba(255,232,180,${a})`;
      g.beginPath();
      for (let s = 0; s < 16; s += 1) {
        const ang = (s / 16) * Math.PI * 2;
        const r = s % 2 === 0 ? cell * 0.4 : cell * 0.25;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (s === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
    }
  }
  return texture(c);
}

/** One faint shaft of morning light, brightest where it leaves the window. */
export function shaftTexture(): THREE.CanvasTexture | null {
  const k = canvas(64, 256);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,240,205,0.5)');
  grad.addColorStop(1, 'rgba(255,240,205,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);
  const side = g.createLinearGradient(0, 0, 64, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.3, 'rgba(0,0,0,0)');
  side.addColorStop(0.7, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = side;
  g.fillRect(0, 0, 64, 256);
  return texture(c);
}

/** The toran: marigolds and mango leaves on a sagging string, transparent. */
function toranTexture(): THREE.CanvasTexture | null {
  const k = canvas(2048, 256);
  if (!k) return null;
  const { c, g } = k;
  const sag = (x: number): number => 40 + Math.sin((x / 2048) * Math.PI) * 70;
  g.strokeStyle = '#7a5a2a';
  g.lineWidth = 4;
  g.beginPath();
  for (let x = 0; x <= 2048; x += 16) g.lineTo(x, sag(x));
  g.stroke();
  for (let x = 20; x < 2048; x += 54) {
    const y = sag(x);
    // A mango leaf hanging, then a marigold ball.
    g.fillStyle = rand(x) > 0.5 ? '#2f6b2f' : '#3f8a3a';
    g.beginPath();
    g.ellipse(x + 27, y + 40, 9, 32, 0.08, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(200,230,170,0.5)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x + 27, y + 10);
    g.lineTo(x + 27, y + 70);
    g.stroke();
    for (const [dy, col] of [[0, KATHAK.marigold], [26, '#f6b13c']] as const) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y + dy + 6, 16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(200,90,10,0.45)';
      for (let p = 0; p < 7; p += 1) {
        const a = (p / 7) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * 8, y + dy + 6 + Math.sin(a) * 8, 4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  return texture(c);
}

/** A woven cotton durrie, stripes in the room's colours. */
export function durrieTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 256);
  if (!k) return null;
  const { c, g } = k;
  const bands = [KATHAK.indigo, KATHAK.ivory, KATHAK.vermilion, KATHAK.ivory, KATHAK.teal, KATHAK.ivory];
  for (let y = 0; y < 256; y += 16) {
    g.fillStyle = bands[(y / 16) % bands.length];
    g.fillRect(0, y, 256, 16);
  }
  g.fillStyle = 'rgba(0,0,0,0.08)';
  for (let x = 0; x < 256; x += 4) g.fillRect(x, 0, 1, 256);
  return texture(c);
}

export const std = (color: THREE.ColorRepresentation, roughness = 0.85): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ fog: false, color, roughness, metalness: 0 });
export const box = (w: number, h: number, d: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
export const cap = (r: number, len: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m);

/** The chair (`KATHAK_CHAIR`), in her frame: backrest toward her, seat beyond it. */
export function buildChair(): THREE.Group {
  const C = KATHAK_CHAIR;
  const chair = new THREE.Group();
  const wood = std(0x8a5a32, 0.7);
  const dark = std(0x5e3a1e, 0.75);
  const post = 0.034;
  const xBack = C.x;
  const xFar = C.x - C.depth;
  for (const sz of [-1, 1]) {
    const back = box(post, C.top, post, dark);
    back.position.set(xBack, C.top / 2, C.z + sz * C.halfWidth);
    chair.add(back);
    const far = box(post, C.seatY, post, dark);
    far.position.set(xFar, C.seatY / 2, C.z + sz * C.halfWidth);
    chair.add(far);
    const rung = box(C.depth, 0.022, 0.02, wood);
    rung.position.set((xBack + xFar) / 2, 0.16, C.z + sz * C.halfWidth);
    chair.add(rung);
  }
  const rail = box(0.03, 0.05, 2 * C.halfWidth + post, wood);
  rail.position.set(xBack, C.top - 0.025, C.z);
  chair.add(rail);
  const slat = box(0.018, 0.04, 2 * C.halfWidth, wood);
  slat.position.set(xBack, 0.7, C.z);
  chair.add(slat);
  const seat = box(C.depth + post, 0.035, 2 * C.halfWidth + post, std(0xb88a52, 0.8));
  seat.position.set((xBack + xFar) / 2, C.seatY, C.z);
  chair.add(seat);
  return chair;
}

/**
 * A figure sitting cross-legged on the floor, built facing +Z: kurta, crossed
 * legs, a dupatta or shawl over the left shoulder, hair in a bun. The head
 * and hands are named for the prop layer.
 */
export function seatedFigure(opts: {
  shirt: THREE.ColorRepresentation; legs: THREE.ColorRepresentation; drape: THREE.ColorRepresentation;
  skin: THREE.ColorRepresentation; scale: number; headName?: string; handNames?: [string, string];
  handsForward?: number;
}): THREE.Group {
  const g = new THREE.Group();
  const shirt = std(opts.shirt, 0.9);
  const legs = std(opts.legs, 0.9);
  const skin = std(opts.skin, 0.7);
  const drape = std(opts.drape, 0.95);
  const hair = std(0x1b1418, 0.6);
  // Crossed legs: two shins crossing in front, knees out.
  for (const sx of [-1, 1]) {
    const thigh = cap(0.062, 0.24, legs);
    thigh.rotation.set(Math.PI / 2, 0, 0);
    thigh.rotation.y = sx * 0.95;
    thigh.position.set(sx * 0.15, 0.08, 0.1);
    g.add(thigh);
    const shin = cap(0.05, 0.26, legs);
    shin.rotation.z = Math.PI / 2;
    shin.rotation.y = sx * 0.28;
    shin.position.set(0, 0.07 + (sx > 0 ? 0.035 : 0), 0.2);
    g.add(shin);
  }
  // Kurta: a flared lower part on the floor, the torso above.
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 0.2, 18), shirt);
  skirt.position.set(0, 0.16, 0.0);
  g.add(skirt);
  const torso = cap(0.125, 0.28, shirt);
  torso.position.set(0, 0.45, 0);
  torso.scale.set(1, 1, 0.8);
  g.add(torso);
  const neck = cap(0.04, 0.05, skin);
  neck.position.set(0, 0.68, 0.005);
  g.add(neck);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0);
  if (opts.headName) headGroup.name = opts.headName;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 14), skin);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.set(0, 0.07, 0.01);
  headGroup.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.096, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  hairCap.position.set(0, 0.085, -0.004);
  hairCap.rotation.x = -0.25;
  headGroup.add(hairCap);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), hair);
  bun.position.set(0, 0.07, -0.1);
  headGroup.add(bun);
  g.add(headGroup);
  // The dupatta (or shawl) over the left shoulder, across the chest, and hanging behind.
  const sash = box(0.1, 0.42, 0.02, drape);
  sash.position.set(0.02, 0.48, 0.1);
  sash.rotation.set(0.12, 0, 0.62);
  g.add(sash);
  const hang = box(0.12, 0.46, 0.02, drape);
  hang.position.set(0.12, 0.42, -0.1);
  hang.rotation.set(-0.12, 0, 0.1);
  g.add(hang);
  const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), drape);
  shoulderPad.position.set(0.13, 0.6, 0);
  g.add(shoulderPad);
  // Arms: upper arms down, forearms forward, hands named.
  const fwd = opts.handsForward ?? 0.18;
  for (const sx of [-1, 1]) {
    const upper = cap(0.04, 0.2, shirt);
    upper.position.set(sx * 0.16, 0.5, 0.02);
    upper.rotation.z = sx * 0.12;
    g.add(upper);
    const fore = cap(0.034, 0.18, skin);
    fore.rotation.x = Math.PI / 2 - 0.35;
    fore.position.set(sx * 0.15, 0.37, 0.02 + fwd * 0.6);
    g.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), skin);
    hand.position.set(sx * 0.14, 0.33, 0.04 + fwd);
    if (opts.handNames) hand.name = sx < 0 ? opts.handNames[1] : opts.handNames[0];
    g.add(hand);
  }
  g.scale.setScalar(opts.scale);
  return g;
}

/** The tabla pair: the small wooden dayan and the larger brass bayan, each on its cushion ring. */
export function tablaPair(): THREE.Group {
  const g = new THREE.Group();
  const ring = std(0x6e1f2a, 0.95);
  const syahi = std(0x141012, 0.5);
  const skin = std(0xe8d6b0, 0.8);
  // Dayan (right-hand drum): tall, narrow, wood, with leather straps.
  const dayan = new THREE.Group();
  dayan.name = KATHAK_PIVOTS.dayan;
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.25, 20), std(0x7a4422, 0.6));
  shell.position.y = 0.155;
  dayan.add(shell);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 24), skin);
  top.position.y = 0.285;
  dayan.add(top);
  const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 20), syahi);
  spot.position.y = 0.288;
  dayan.add(spot);
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const strap = box(0.008, 0.24, 0.004, std(0xc9a97a, 0.9));
    strap.position.set(Math.cos(a) * 0.075, 0.16, Math.sin(a) * 0.075);
    strap.rotation.y = -a;
    dayan.add(strap);
  }
  const ringD = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 20), ring);
  ringD.rotation.x = Math.PI / 2;
  ringD.position.y = 0.02;
  dayan.add(ringD);
  dayan.position.set(-0.11, 0, 0);
  g.add(dayan);
  // Bayan (left-hand drum): a wide brass bowl.
  const bayan = new THREE.Group();
  bayan.name = KATHAK_PIVOTS.bayan;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    new THREE.MeshStandardMaterial({ fog: false, color: KATHAK.brass, roughness: 0.35, metalness: 0.75 }));
  bowl.rotation.x = Math.PI;
  bowl.position.y = 0.16;
  bayan.add(bowl);
  const btop = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 24), skin);
  btop.position.y = 0.165;
  bayan.add(btop);
  const bspot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 20), syahi);
  bspot.position.set(0.025, 0.168, 0);
  bayan.add(bspot);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 8, 20), ring);
  ringB.rotation.x = Math.PI / 2;
  ringB.position.y = 0.02;
  bayan.add(ringB);
  bayan.position.set(0.14, 0, 0.01);
  g.add(bayan);
  return g;
}

export interface KathakClassroomRoom {
  update(seconds: number): void;
  resize(width: number, height: number): void;
  /**
   * Stand the room in her frame.
   *
   * @param origin Stage point on the floor at her holder's origin, unshifted.
   * @param heading Her heading about the vertical, radians (the view's yaw).
   * @param metre World units per metre of her 1.70 m body.
   */
  setBody(origin: THREE.Vector3, heading: number, metre: number): void;
}

/**
 * Build the classroom into `stage`.
 *
 * @param floorFraction The setting's `floor`: how far below the container's
 *        centre the floor sits, as a fraction of its height.
 * @param bodyFraction The setting's `bodyHeight`: her height as a fraction of
 *        the container's, which sets the room's scale.
 */
export function buildKathakClassroomRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  floorFraction: number,
  bodyFraction: number,
): KathakClassroomRoom {
  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const floorTex = floorTexture();
  if (floorTex) floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  const floor = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: floorTex ?? undefined, color: floorTex ? 0xffffff : 0x6b4026, roughness: 0.45, metalness: 0.05,
  }));
  floor.renderOrder = -3;
  stage.add(floor);

  const wallTex = wallTexture();
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    fog: false, map: wallTex ?? undefined, color: wallTex ? 0xf2e6d6 : 0xead6b6,
  }));
  wall.renderOrder = -4;
  stage.add(wall);

  const lightTex = floorLightTexture();
  const floorLight = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: lightTex ?? undefined, transparent: true, opacity: lightTex ? 0.75 : 0, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending,
  }));
  floorLight.renderOrder = -2;
  stage.add(floorLight);

  const shaftTex = shaftTexture();
  const shafts: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: shaftTex ?? undefined, transparent: true, opacity: shaftTex ? 0.26 - i * 0.05 : 0, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    m.renderOrder = 5;
    stage.add(m);
    shafts.push(m);
  }

  const toranTex = toranTexture();
  const toran = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: toranTex ?? undefined, transparent: true, opacity: toranTex ? 1 : 0, depthWrite: false, fog: false,
  }));
  toran.renderOrder = -1;
  stage.add(toran);

  const durrieTex = durrieTexture();
  const durrieMat = new THREE.MeshStandardMaterial({ fog: false, map: durrieTex ?? undefined, color: durrieTex ? 0xffffff : 0x8a6a4a, roughness: 1 });
  const durrieL = new THREE.Mesh(flat(), durrieMat);
  const durrieR = new THREE.Mesh(flat(), durrieMat);
  stage.add(durrieL, durrieR);

  const teacher = seatedFigure({
    shirt: KATHAK.ivory, legs: KATHAK.ivory, drape: KATHAK.maroon, skin: 0xa86e48, scale: 1,
    headName: KATHAK_PIVOTS.teacherHead, handNames: [KATHAK_PIVOTS.teacherHandL, KATHAK_PIVOTS.teacherHandR], handsForward: 0.24,
  });
  // A thin lamp-gold rim on the teacher's shawl edge.
  const tabla = tablaPair();
  const teacherGroup = new THREE.Group();
  teacherGroup.add(teacher);
  tabla.position.set(0, 0, 0.34);
  teacherGroup.add(tabla);
  stage.add(teacherGroup);

  const classmates = KATHAK_CLASSMATES.map((m, i) => {
    const f = seatedFigure({
      shirt: m.shirt, legs: i === 1 ? KATHAK.ivory : KATHAK.indigo, drape: m.dupatta, skin: [0xb07a52, 0xc28a60, 0x9a6440][i],
      scale: 0.92 - i * 0.03, headName: KATHAK_PIVOTS.classmateHead(i), handsForward: 0.12,
    });
    stage.add(f);
    return f;
  });

  const chair = buildChair();
  chair.visible = false;
  stage.add(chair);

  // Soft contact shadows under her, the chair and the people.
  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(30,14,6,0.55)');
    grad.addColorStop(1, 'rgba(30,14,6,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadowOf = (): THREE.Mesh => {
    const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined, transparent: true, opacity: shadowTex ? 0.7 : 0, depthWrite: false, fog: false,
    }));
    m.renderOrder = 0;
    stage.add(m);
    return m;
  };
  const chairShadow = shadowOf();
  const teacherShadow = shadowOf();
  const classShadows = KATHAK_CLASSMATES.map(() => shadowOf());

  let floorY = 0;
  let placed: { origin: THREE.Vector3; heading: number; metre: number } | null = null;

  /** Her frame (metres, left +X, anterior +Z) to stage space. */
  const her = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 => {
    if (!placed) return into.set(0, floorY, 0);
    const { origin, heading, metre } = placed;
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    return into.set(origin.x + (x * c + z * s) * metre, floorY + y * metre, origin.z + (-x * s + z * c) * metre);
  };
  const lay = (m: THREE.Object3D, x: number, z: number, w: number, d: number, lift = 0.002): void => {
    if (!placed) return;
    her(x, lift, z, m.position);
    m.rotation.set(0, placed.heading, 0);
    m.scale.set(w * placed.metre, 1, d * placed.metre);
  };
  /** A figure at (x, z), turned to face her circle. */
  const seat = (o: THREE.Object3D, x: number, z: number): void => {
    if (!placed) return;
    her(x, 0, z, o.position);
    const toward = Math.atan2(0 - x, KATHAK_RIG_ANKLE_Z - z);
    o.rotation.set(0, placed.heading + toward, 0);
    o.scale.setScalar(placed.metre);
  };

  const layOut = (): void => {
    if (!placed) return;
    const { heading, metre } = placed;
    chair.visible = true;
    her(0, 0, 0, chair.position);
    chair.rotation.set(0, heading, 0);
    chair.scale.setScalar(metre);
    lay(chairShadow, KATHAK_CHAIR.x - KATHAK_CHAIR.depth / 2, KATHAK_CHAIR.z, 0.8, 0.7);

    her(0, WALL_H / 2, BACK_Z, wall.position);
    wall.rotation.set(0, heading, 0);
    wall.scale.set(WALL_W * metre, WALL_H * metre, 1);
    her(0, 2.42, BACK_Z + 0.06, toran.position);
    toran.rotation.set(0, heading, 0);
    toran.scale.set(WALL_W * 0.86 * metre, 0.62 * metre, 1);

    // The window's light: shafts from the jaali (top left of the wall) down across the floor
    // in front of the reader's left, and the star pattern where they land, clear of her circle.
    lay(floorLight, -1.25, -0.55, 1.5, 1.2, 0.003);
    for (let i = 0; i < shafts.length; i += 1) {
      const s = shafts[i];
      const from = her(-1.75 + i * 0.28, 1.8, BACK_Z + 0.05);
      const to = her(-1.15 + i * 0.32, 0, -0.45 + i * 0.1);
      s.position.copy(from).add(to).multiplyScalar(0.5);
      // The plane's height runs along the shaft, its face toward the reader.
      const yAxis = from.clone().sub(to);
      const len = yAxis.length();
      yAxis.normalize();
      const xAxis = new THREE.Vector3().crossVectors(yAxis, new THREE.Vector3(0, 0, 1)).normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
      s.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
      s.scale.set(0.34 * metre, len, 1);
    }

    seat(teacherGroup, KATHAK_TEACHER.x, KATHAK_TEACHER.z);
    lay(durrieR, KATHAK_TEACHER.x, KATHAK_TEACHER.z + 0.12, 0.95, 0.75, 0.004);
    lay(teacherShadow, KATHAK_TEACHER.x, KATHAK_TEACHER.z + 0.05, 0.9, 0.7);
    KATHAK_CLASSMATES.forEach((m, i) => {
      seat(classmates[i], m.x, m.z);
      lay(classShadows[i], m.x, m.z + 0.04, 0.7, 0.55);
    });
    lay(durrieL, -1.02, -1.55, 1.2, 1.15, 0.004);
    void metre;
  };

  const fit = (width: number, height: number): void => {
    floorY = -height * floorFraction;
    const metre = (height * bodyFraction) / 1.7;
    // The boards, from under the reader to the far wall.
    const depth = height * 3;
    const backZ = BACK_Z * metre;
    floor.position.set(0, floorY, backZ + depth / 2);
    floor.scale.set(width * 8, 1, depth);
    if (floorTex) floorTex.repeat.set((width * 8) / (metre * 1.0), depth / (metre * 1.0));
    layOut();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      // The toran sways very slowly (8-second cycle, 1.5 degrees); the window light breathes.
      toran.rotation.z = Math.sin((seconds / 8) * Math.PI * 2) * THREE.MathUtils.degToRad(1.5);
      for (let i = 0; i < shafts.length; i += 1) {
        const m = shafts[i].material as THREE.MeshBasicMaterial;
        m.opacity = (0.26 - i * 0.05) * (0.85 + 0.15 * Math.sin(seconds * 0.4 + i));
      }
    },
    resize(width: number, height: number): void {
      fit(width, height);
    },
    setBody(origin: THREE.Vector3, heading: number, metre: number): void {
      placed = { origin: origin.clone(), heading, metre };
      layOut();
    },
  };
}

/** The circle's centre depth, metres: the ankles' depth in her start pose. */
const KATHAK_RIG_ANKLE_Z = 0.1134;
