/**
 * mango-orchard-room — Mango Season Level 1's room: Grandfather's Alphonso
 * orchard in Ratnagiri, in May, a few days before the monsoon, the orchard the
 * player sees in the activity (`shared/mango-orchard.tsx`, the brief's story),
 * built around the demonstrator.
 *
 * Warm late-afternoon haze under a heavy pre-monsoon sky. Red laterite earth
 * underfoot, scattered with dry leaves and dappled with the shade of the
 * canopy. Behind her, at the reader's left, a red laterite compound wall with
 * two bonnet macaques sitting on it, one eating a stolen mango. The old
 * Alphonso tree stands behind the wall's end; its low limb reaches over her
 * head, and its canopy (long glossy leaves in drooping whorls, a flush of
 * copper-red new leaves, ripe fruit hanging in twos and threes) fills the top
 * of the frame. At the reader's right Grandfather stands in his white kurta
 * and cap, a red gamcha on his shoulder, holding the long bamboo picking pole.
 * In the far haze, more mango trees and a coconut palm.
 *
 * Level 2's variant, `'heavy-bough'` (`shared/mango-heavy-bough.tsx` in the
 * activity): a fresh morning a few days before the monsoon. The best branch
 * sweeps in from its own trunk off the reader's right, sagging under ripe
 * fruit in twos and threes, a forked bamboo prop under its heaviest part; it
 * ends over her head, where the glowing mango hangs. A macaque sits on it and
 * a parakeet pecks at the fruit; another macaque creeps along it toward her
 * (`MANGO_PIVOTS.creeper`), and more of the troop arrive on the wall
 * (`MANGO_PIVOTS.troop`), both moved by the prop layer.
 *
 * Level 3's variant, `'before-rain'` (`shared/mango-before-rain.tsx` in the
 * activity): the last afternoon of the season, Level 1's low limb over her
 * head, the eight ripe mangoes still on the tree (`MANGO_PIVOTS.treeFruit`),
 * and the monsoon rolling in from the sea at the reader's left: a bank of
 * slate cloud lit cream on its tops, grey veils of rain hanging under it, a
 * soft glow of lightning deep inside (`MANGO_PIVOTS.storm`). Cattle egrets fly
 * ahead of it; the troop huddles on the wall, one under a teak leaf, one
 * looking up at the sky; the tree tosses in the rising wind. Grandfather
 * carries his big black umbrella, furled (`MANGO_PIVOTS.umbrella`). The storm
 * follows the harvest, never the clock (`mango-storm.ts`): the prop layer
 * sets how far it has come, and opens the umbrella when the rain arrives.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as every room in this kit: no family film has a shot of
 * an empty orchard to cut a plate from. Canvas textures and a few primitives
 * only; nothing is fetched.
 *
 * ── IN THE STAGE, SO IT TILTS WITH HER ──
 *
 * Everything stands in the world's stage group, whose local space is the
 * untilted world with the floor at `floorY`. The painted distance stays well
 * inside the camera's far plane (4 x camZ), or it would be clipped silently.
 *
 * ── NOTHING OVER HER ──
 *
 * The wall, the trunk and Grandfather stand back and to the sides; the limb
 * and the canopy are above the highest point of her jump and behind the
 * mango she reaches for. Grandfather's raised arm, his head and the monkeys'
 * heads carry names (`MANGO_PIVOTS`) the prop layer moves.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import { box, canvas, cap, rand, std, texture } from './kathak-classroom';
import {
  BAMBOO, BAMBOO_DARK, BARK, COTTON, LATERITE, LATERITE_DARK, LATERITE_LIGHT, LEAF, LEAF_COPPER,
  LEAF_DEEP, LEAF_LIGHT, MANGO_SAFFRON,
} from '@/lib/mango-season/mango-palette';

/** Where things stand, metres in HER frame at the start (her left +X, anterior +Z, floor 0). */
export const MANGO_ORCHARD = Object.freeze({
  /** Grandfather, at her left (the reader's right), a little behind, facing her. */
  grandfather: Object.freeze({ x: 0.8, z: -0.9 }),
  /** The compound wall, behind her at the reader's left. */
  wall: Object.freeze({ x0: -3.8, x1: -0.62, z: -1.85, height: 1.18, thick: 0.3 }),
  /** The two macaques on the wall. */
  monkeys: Object.freeze([Object.freeze({ x: -1.32, eating: true }), Object.freeze({ x: -0.95, eating: false })]),
  /** The tree's trunk foot, behind the wall's end. */
  trunk: Object.freeze({ x: -0.48, z: -2.15 }),
  /** The low limb ends over her head, here (the mango's twig hangs from its tip). */
  limbTip: Object.freeze({ x: 0.22, y: 2.62, z: 0.02 }),
});

/** Named parts the prop layer moves. */
export const MANGO_PIVOTS = Object.freeze({
  gfHead: 'mango-gf-head',
  /** Grandfather's free (right) arm, hinged at the shoulder; raised for a golden mango. */
  gfArm: 'mango-gf-arm',
  monkeyHead: (i: number): string => `mango-monkey-head-${i}`,
  /** Level 2: the macaque creeping along the heavy bough, and its head. */
  creeper: 'mango-creeper',
  creeperHead: 'mango-creeper-head',
  /** Level 2: the troop arriving on the wall, one by one. */
  troop: (i: number): string => `mango-troop-${i}`,
  troopHead: (i: number): string => `mango-troop-head-${i}`,
  /**
   * Level 3: the monsoon bank. The prop layer writes `userData.progress`
   * (0 far out at sea .. 1 overhead), `userData.flash` (lightning glow, 0..1)
   * and `userData.part` (the clouds parting for a golden landing, 0..1); the
   * room lays the bank, the light and the wind out from them.
   */
  storm: 'mango-storm',
  /** Level 3: the eight ripe mangoes still on the tree, in the order they come off. */
  treeFruit: (i: number): string => `mango-tree-fruit-${i}`,
  /** Level 3: Grandfather's umbrella, in his free hand, and its canopy (furled or open). */
  umbrella: 'mango-gf-umbrella',
  umbrellaCanopy: 'mango-gf-umbrella-canopy',
});

/**
 * Which orchard: Level 1's low branches on a warm, heavy afternoon, Level 2's
 * heavy bough on a fresh morning (`shared/mango-heavy-bough.tsx`), or Level
 * 3's last afternoon with the monsoon rolling in (`shared/mango-before-rain.tsx`).
 */
export type MangoOrchardVariant = 'low-branches' | 'heavy-bough' | 'before-rain';

/**
 * Level 3: the eight ripe mangoes still on the tree, her frame, metres (where
 * each hangs, under the low limb and the canopy's lower clumps, clear of the
 * cue card over her head and of Grandfather's pole), in the order they come
 * off. Each hangs on its own stalk.
 */
export const MANGO_TREE_FRUIT = Object.freeze([
  Object.freeze({ x: -0.42, y: 2.56, z: -0.62 }),
  Object.freeze({ x: 0.62, y: 2.58, z: -0.5 }),
  Object.freeze({ x: -0.95, y: 2.62, z: -1.0 }),
  Object.freeze({ x: 1.05, y: 2.66, z: -1.25 }),
  Object.freeze({ x: -0.68, y: 2.7, z: -1.45 }),
  Object.freeze({ x: 0.36, y: 2.72, z: -1.15 }),
  Object.freeze({ x: -1.28, y: 2.74, z: -1.55 }),
  Object.freeze({ x: 1.36, y: 2.78, z: -1.7 }),
]);

/** The monsoon bank's plane: 14 m wide; its leading edge 2.8 m right of its centre; its slide, far at sea .. overhead. */
const STORM_W = 14;
const STORM_EDGE = 2.8;
const STORM_SLIDE = Object.freeze({ from: -4.3, to: 1.4 });

/**
 * Level 2's heavy bough, her frame, metres: from its own trunk off the
 * reader's right, high, sagging under its fruit over Grandfather's head (a
 * forked bamboo prop under the heaviest part), and ending at the low tip over
 * her head where the glowing mango's twig hangs (`MANGO_ORCHARD.limbTip`).
 */
export const MANGO_BOUGH_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(2.5, 3.0, -2.2),
  new THREE.Vector3(1.75, 2.7, -1.62),
  new THREE.Vector3(1.15, 2.42, -1.18),
  // Behind Grandfather's picking pole (31 cm clear of it), sagging lowest here.
  new THREE.Vector3(0.62, 2.36, -0.78),
  new THREE.Vector3(0.36, 2.47, -0.28),
  new THREE.Vector3(MANGO_ORCHARD.limbTip.x, MANGO_ORCHARD.limbTip.y, MANGO_ORCHARD.limbTip.z),
  new THREE.Vector3(-0.06, 2.72, 0.1),
]);
/** The heavy bough's radius at its trunk end and at its tip. */
export const MANGO_BOUGH_RADIUS = Object.freeze({ r0: 0.15, r1: 0.026 });
/** Where along the bough the bamboo prop holds it up, and the hanging fruit's radius. */
const MANGO_BOUGH_PROP_U = 0.45;
const MANGO_FRUIT_R = 0.062;
/** The top of the heavy bough at u (where a monkey's feet go), her frame, metres. */
export function mangoBoughTop(u: number, into: THREE.Vector3): THREE.Vector3 {
  const r = MANGO_BOUGH_RADIUS.r0 * (1 - u) + MANGO_BOUGH_RADIUS.r1 * u;
  return into.copy(MANGO_BOUGH_CURVE.getPointAt(Math.max(0, Math.min(1, u)))).add(new THREE.Vector3(0, r * 0.85, 0));
}
/** The creeping macaque's path along the bough (u along the curve): from its first perch toward the mango over her head. */
export const MANGO_CREEP = Object.freeze({ from: 0.4, to: 0.62 });
/** The troop arriving on the wall (Level 2): x along the wall, scale, and whether it only peeks over the coping. */
export const MANGO_TROOP = Object.freeze([
  Object.freeze({ x: -0.7, scale: 1.0, peek: false, baby: true }),
  Object.freeze({ x: -1.56, scale: 0.82, peek: false, baby: false }),
  Object.freeze({ x: -1.14, scale: 1.0, peek: true, baby: false }),
]);

const BACK_Z = -2.7;
const BACK_W = 10;
const BACK_H = 5.2;

// ── Textures ───────────────────────────────────────────────────────────

/** A mango leaf: long, narrow, pointed, drawn along +x from (x, y). */
function leaf(g: CanvasRenderingContext2D, x: number, y: number, len: number, angle: number, color: string, vein = true): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const w = len * 0.16;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(len * 0.25, -w, len * 0.7, -w * 0.9, len, 0);
  g.bezierCurveTo(len * 0.7, w * 0.9, len * 0.25, w, 0, 0);
  g.fillStyle = color;
  g.fill();
  if (vein) {
    g.strokeStyle = 'rgba(230,240,200,0.28)';
    g.lineWidth = Math.max(1, len * 0.012);
    g.beginPath();
    g.moveTo(len * 0.02, 0);
    g.quadraticCurveTo(len * 0.5, -w * 0.08, len * 0.96, 0);
    g.stroke();
  }
  g.restore();
}

/** An Alphonso, saffron with a red-orange blush on the sun side, a green shoulder. */
function fruit(g: CanvasRenderingContext2D, x: number, y: number, r: number, tilt: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  const body = g.createRadialGradient(-r * 0.35, -r * 0.3, r * 0.1, 0, 0, r * 1.2);
  body.addColorStop(0, '#FFD27A');
  body.addColorStop(0.55, MANGO_SAFFRON);
  body.addColorStop(1, '#C9741C');
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, 0, r * 0.82, r, 0, 0, Math.PI * 2);
  g.fill();
  const blush = g.createRadialGradient(r * 0.35, -r * 0.1, 0, r * 0.35, -r * 0.1, r * 0.8);
  blush.addColorStop(0, 'rgba(232,98,44,0.75)');
  blush.addColorStop(1, 'rgba(232,98,44,0)');
  g.fillStyle = blush;
  g.fill();
  g.fillStyle = 'rgba(120,150,50,0.35)';
  g.beginPath();
  g.ellipse(0, -r * 0.75, r * 0.4, r * 0.25, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** The far distance: a heavy pre-monsoon sky over warm haze, orchard rows, a palm, the earth. */
function backdropTexture(morning = false): THREE.CanvasTexture | null {
  const W = 2048;
  const H = Math.round((W * BACK_H) / BACK_W);
  const k = canvas(W, H);
  if (!k) return null;
  const { c, g } = k;
  const px = W / BACK_W;
  const yOf = (m: number): number => H - (m + 0.2) * px; // metres above her floor (the plane's foot is 0.2 m below it)
  const xOf = (m: number): number => W / 2 + m * px;
  const horizon = yOf(1.05);

  // Sky: slate cloud above, warm haze toward the horizon. In the morning
  // (Level 2), a fresher, paler sky, the monsoon still a few days off.
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, morning ? '#7f97ab' : '#5a6274');
  sky.addColorStop(0.35, morning ? '#b9c6c8' : '#8a8a8e');
  sky.addColorStop(0.7, morning ? '#efdcb4' : '#e8c79a');
  sky.addColorStop(1, morning ? '#f8e4bd' : '#f6d7a0');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, horizon + 4);
  // The sun behind the haze, at the reader's right: low in the afternoon, higher and brighter in the morning.
  const sunY = yOf(morning ? 3.0 : 2.2);
  const sun = g.createRadialGradient(xOf(2.6), sunY, 10, xOf(2.6), sunY, W * 0.42);
  sun.addColorStop(0, morning ? 'rgba(255,246,214,0.9)' : 'rgba(255,236,190,0.75)');
  sun.addColorStop(0.3, 'rgba(255,214,150,0.35)');
  sun.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, W, horizon);
  // Heavy clouds: soft overlapping masses, darker at their bellies (light and broken in the morning).
  for (let i = 0; i < 70; i += 1) {
    const cx = rand(i + 3) * W;
    const cy = horizon * (0.05 + rand(i + 9) * 0.5);
    const r = 60 + rand(i + 17) * 170;
    const grd = g.createRadialGradient(cx, cy - r * 0.2, r * 0.1, cx, cy, r);
    const dark = morning ? 0.78 + rand(i + 31) * 0.2 : 0.45 + rand(i + 31) * 0.3;
    grd.addColorStop(0, `rgba(${Math.round(150 * dark + 60)},${Math.round(150 * dark + 58)},${Math.round(160 * dark + 60)},${morning ? 0.38 : 0.55})`);
    grd.addColorStop(1, 'rgba(120,120,135,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(cx, cy, r * 1.6, r * 0.7, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Far hills in blue haze.
  g.fillStyle = 'rgba(150,140,140,0.55)';
  g.beginPath();
  g.moveTo(0, horizon);
  for (let x = 0; x <= W; x += 32) {
    g.lineTo(x, horizon - 40 - 30 * Math.sin(x / 260) - 20 * Math.sin(x / 97 + 1.3));
  }
  g.lineTo(W, horizon);
  g.closePath();
  g.fill();
  // Rows of mango trees in the haze: dark rounded crowns, paler the further they are.
  for (let row = 0; row < 3; row += 1) {
    const base = horizon + row * 22;
    const fade = 0.55 - row * 0.15;
    for (let i = 0; i < 26; i += 1) {
      const cx = (i / 25) * W + (rand(row * 40 + i) - 0.5) * 90;
      const r = 48 + rand(row * 50 + i) * 40 + row * 10;
      const tone = 40 + row * 12;
      g.fillStyle = `rgba(${tone + 20},${tone + 50},${tone + 20},${1 - fade})`;
      for (let b = 0; b < 5; b += 1) {
        g.beginPath();
        g.ellipse(cx + (rand(i * 9 + b + row) - 0.5) * r, base - r * 0.6 - rand(i + b * 3) * r * 0.4, r * 0.62, r * 0.48, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = `rgba(70,50,35,${1 - fade})`;
      g.fillRect(cx - 4, base - r * 0.3, 8, r * 0.3);
    }
    // Haze over the row.
    g.fillStyle = `rgba(246,215,160,${fade * 0.55})`;
    g.fillRect(0, base - 140, W, 140);
  }
  // A coconut palm at the reader's right, leaning, in the near haze.
  g.save();
  const pBase = [xOf(3.3), yOf(0.6)];
  const pTop = [xOf(2.85), yOf(4.0)];
  g.strokeStyle = '#6e5a46';
  g.lineWidth = 16;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(pBase[0], pBase[1]);
  g.quadraticCurveTo(xOf(3.25), yOf(2.4), pTop[0], pTop[1]);
  g.stroke();
  for (let i = 0; i < 11; i += 1) {
    const a = -Math.PI / 2 + (i / 10 - 0.5) * 3.6;
    const len = 210 + rand(i + 77) * 70;
    g.strokeStyle = '#3f5a33';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(pTop[0], pTop[1]);
    const ex = pTop[0] + Math.cos(a) * len;
    const ey = pTop[1] + Math.sin(a) * len * 0.55 + len * 0.35;
    g.quadraticCurveTo(pTop[0] + Math.cos(a) * len * 0.5, pTop[1] + Math.sin(a) * len * 0.5 - 30, ex, ey);
    g.stroke();
    for (let f = 0; f < 22; f += 1) {
      const u = f / 22;
      const fx = pTop[0] + (ex - pTop[0]) * u;
      const fy = pTop[1] + (ey - pTop[1]) * u - Math.sin(u * Math.PI) * 30;
      g.strokeStyle = 'rgba(70,100,55,0.9)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(fx + 30 * Math.cos(a + 1.2), fy + 34);
      g.moveTo(fx, fy);
      g.lineTo(fx + 30 * Math.cos(a - 1.2), fy + 34);
      g.stroke();
    }
  }
  g.fillStyle = '#7a5a2a';
  for (let i = 0; i < 4; i += 1) {
    g.beginPath();
    g.arc(pTop[0] + (i - 1.5) * 14, pTop[1] + 12, 11, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // Earth in front of the horizon, matching the ground's own laterite.
  const earth = g.createLinearGradient(0, horizon, 0, H);
  earth.addColorStop(0, '#c08a5c');
  earth.addColorStop(0.5, '#a5603a');
  earth.addColorStop(1, '#8e4a2c');
  g.fillStyle = earth;
  g.fillRect(0, horizon, W, H - horizon);
  // A last veil of warm haze where earth meets sky.
  const veil = g.createLinearGradient(0, horizon - 120, 0, horizon + 80);
  veil.addColorStop(0, 'rgba(246,215,160,0)');
  veil.addColorStop(0.6, 'rgba(246,215,160,0.55)');
  veil.addColorStop(1, 'rgba(246,215,160,0)');
  g.fillStyle = veil;
  g.fillRect(0, horizon - 120, W, 200);
  return texture(c);
}

/**
 * Level 3's monsoon bank, painted on its own transparent sheet so it can roll
 * in over the far distance: slate-dark cloud from the sea at the reader's left,
 * its leading edge heaped into towers whose tops catch the low sun (cream) and
 * whose bellies hang dark, grey veils of rain under it down to the horizon.
 * Right of the leading edge the sheet is clear.
 */
function stormTexture(): THREE.CanvasTexture | null {
  const W = 2048;
  const H = Math.round((W * BACK_H) / STORM_W);
  const k = canvas(W, H);
  if (!k) return null;
  const { c, g } = k;
  const px = W / STORM_W;
  const yOf = (m: number): number => H - (m + 0.2) * px;
  const edge = W / 2 + STORM_EDGE * px;
  const horizon = yOf(1.05);
  const base = yOf(1.75);

  // The overcast body: slate above, a little lighter toward its ragged base.
  const body = g.createLinearGradient(0, 0, 0, base);
  body.addColorStop(0, '#2c3340');
  body.addColorStop(0.55, '#3f4655');
  body.addColorStop(1, '#5a5f6b');
  g.fillStyle = body;
  g.fillRect(0, 0, edge - 0.9 * px, base);
  // Rain veils under the body: soft slanted grey curtains down to the sea.
  for (let i = 0; i < 26; i += 1) {
    const x = rand(i + 1200) * (edge - 1.6 * px);
    const w = (0.25 + rand(i + 1201) * 0.7) * px;
    const veil = g.createLinearGradient(0, base - 10, 0, horizon + 6);
    const a = 0.22 + rand(i + 1202) * 0.25;
    veil.addColorStop(0, `rgba(78,84,98,${a})`);
    veil.addColorStop(1, 'rgba(110,114,124,0)');
    g.fillStyle = veil;
    g.beginPath();
    g.moveTo(x, base - 10);
    g.lineTo(x + w, base - 10);
    g.lineTo(x + w - 0.35 * px, horizon + 6);
    g.lineTo(x - 0.35 * px, horizon + 6);
    g.closePath();
    g.fill();
  }
  // Fine streaks of falling rain inside the veils.
  g.strokeStyle = 'rgba(150,156,170,0.18)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 420; i += 1) {
    const x = rand(i + 1300) * (edge - 1.4 * px);
    const y = base + rand(i + 1301) * (horizon - base);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 6, y + 26);
    g.stroke();
  }
  // The ragged belly: overlapping dark masses along the base, so it never ends in a ruled line.
  for (let i = 0; i < 90; i += 1) {
    const x = rand(i + 1400) * (edge - 0.4 * px);
    const r = (0.18 + rand(i + 1401) * 0.3) * px;
    const y = base - r * 0.2 + rand(i + 1402) * r * 0.4;
    const grd = g.createRadialGradient(x, y, r * 0.15, x, y, r);
    grd.addColorStop(0, 'rgba(70,74,86,0.85)');
    grd.addColorStop(1, 'rgba(70,74,86,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, r * 1.8, r * 0.7, 0, 0, Math.PI * 2);
    g.fill();
  }
  // The towers at the leading edge: heaped soft masses, darkest low, lit cream on top and on the sun's side (the reader's right).
  const towers = [
    { cx: edge - 1.3 * px, top: yOf(3.9), w: 1.9 * px },
    { cx: edge - 3.1 * px, top: yOf(4.4), w: 2.4 * px },
    { cx: edge - 5.0 * px, top: yOf(3.6), w: 2.0 * px },
    { cx: edge - 7.2 * px, top: yOf(4.2), w: 2.6 * px },
  ];
  towers.forEach((tw, ti) => {
    for (let i = 0; i < 70; i += 1) {
      const v = Math.pow(rand(ti * 100 + i + 1500), 0.8);
      const y = base - v * (base - tw.top);
      const spread = tw.w * (1 - v * 0.55);
      const x = tw.cx + (rand(ti * 100 + i + 1501) - 0.5) * spread;
      const r = (0.28 + rand(ti * 100 + i + 1502) * 0.3) * px * (1 - v * 0.35);
      // Shade: dark low in the tower, paler toward its top.
      const s = Math.round(58 + v * 70);
      const grd = g.createRadialGradient(x, y, r * 0.1, x, y, r);
      grd.addColorStop(0, `rgba(${s},${s + 4},${s + 14},0.9)`);
      grd.addColorStop(0.7, `rgba(${s},${s + 4},${s + 14},0.55)`);
      grd.addColorStop(1, `rgba(${s},${s + 4},${s + 14},0)`);
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // The sunlit rim: warm cream on the upper right of the top masses.
    for (let i = 0; i < 26; i += 1) {
      const v = 0.55 + rand(ti * 100 + i + 1600) * 0.45;
      const y = base - v * (base - tw.top);
      const spread = tw.w * (1 - v * 0.55);
      const x = tw.cx + (rand(ti * 100 + i + 1601) - 0.3) * spread * 0.8;
      const r = (0.16 + rand(ti * 100 + i + 1602) * 0.18) * px;
      const grd = g.createRadialGradient(x + r * 0.35, y - r * 0.35, 0, x + r * 0.35, y - r * 0.35, r);
      grd.addColorStop(0, 'rgba(244,226,190,0.55)');
      grd.addColorStop(1, 'rgba(244,226,190,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x + r * 0.35, y - r * 0.35, r, 0, Math.PI * 2);
      g.fill();
    }
  });
  // A dark band over the far sea under the storm, where the rain is heaviest.
  const sea = g.createLinearGradient(0, horizon - 0.3 * px, 0, horizon + 4);
  sea.addColorStop(0, 'rgba(60,66,80,0)');
  sea.addColorStop(1, 'rgba(60,66,80,0.5)');
  g.fillStyle = sea;
  g.fillRect(0, horizon - 0.3 * px, edge - 1.2 * px, 0.3 * px + 4);
  // Feather the leading edge so the bank never ends in a ruled line.
  g.globalCompositeOperation = 'destination-in';
  const mask = g.createLinearGradient(edge - 1.4 * px, 0, edge + 0.3 * px, 0);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = mask;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  // Nothing below the horizon: the near earth and the far trees stay the backdrop's.
  g.clearRect(0, horizon + 6, W, H);
  return texture(c);
}

/** A big teak leaf (Level 3's monkey holds one over its head against the rain): broad, olive, pale-veined. */
function teakLeafTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 256);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#5f7a2e';
  g.beginPath();
  g.moveTo(128, 10);
  g.bezierCurveTo(250, 60, 240, 200, 128, 246);
  g.bezierCurveTo(16, 200, 6, 60, 128, 10);
  g.fill();
  g.fillStyle = 'rgba(140,160,70,0.35)';
  g.beginPath();
  g.ellipse(100, 110, 60, 80, 0.2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(214,220,160,0.75)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(128, 14);
  g.lineTo(128, 244);
  g.stroke();
  g.lineWidth = 2;
  for (let i = 1; i < 8; i += 1) {
    const y = 20 + i * 28;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(128, y);
      g.quadraticCurveTo(128 + sx * 50, y - 6, 128 + sx * 95, y - 26);
      g.stroke();
    }
  }
  return texture(c);
}

/** A cattle egret's wing seen from the side, root at the bottom, tip at the top: white, swept back, a soft grey edge. */
function egretWingTexture(): THREE.CanvasTexture | null {
  const k = canvas(64, 128);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 64, 128);
  g.fillStyle = '#f4f2ea';
  g.strokeStyle = 'rgba(150,150,150,0.6)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(8, 126);
  g.quadraticCurveTo(10, 60, 2, 4);
  g.quadraticCurveTo(40, 50, 60, 126);
  g.closePath();
  g.fill();
  g.stroke();
  return texture(c);
}

/** Red laterite earth: grainy, pebbled, with fallen dry mango leaves. Tiles. */
function earthTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = '#a55a36';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i += 1) {
    const v = rand(i);
    g.fillStyle = v < 0.5
      ? `rgba(120,52,28,${0.15 + rand(i + 1) * 0.2})`
      : `rgba(205,135,92,${0.12 + rand(i + 2) * 0.2})`;
    const r = 1 + rand(i + 3) * 3.5;
    g.beginPath();
    g.arc(rand(i + 4) * 512, rand(i + 5) * 512, r, 0, Math.PI * 2);
    g.fill();
  }
  // Pebbles.
  for (let i = 0; i < 40; i += 1) {
    g.fillStyle = `rgba(${150 + rand(i + 50) * 50},${95 + rand(i + 51) * 40},${70},0.85)`;
    g.beginPath();
    g.ellipse(rand(i + 52) * 512, rand(i + 53) * 512, 3 + rand(i + 54) * 5, 2 + rand(i + 55) * 3, rand(i + 56) * 3, 0, Math.PI * 2);
    g.fill();
  }
  // Dry leaves.
  for (let i = 0; i < 9; i += 1) {
    const col = ['#8a5a2a', '#b07a3a', '#6e4a22', '#c9a050'][i % 4];
    leaf(g, rand(i + 70) * 512, rand(i + 71) * 512, 36 + rand(i + 72) * 26, rand(i + 73) * Math.PI * 2, col);
  }
  return texture(c);
}

/** Dappled canopy shade with warm light between: a soft decal over the earth around her. */
function dappleTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 768);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 1024, 768);
  for (let i = 0; i < 60; i += 1) {
    const x = rand(i + 200) * 1024;
    const y = rand(i + 201) * 768;
    const r = 40 + rand(i + 202) * 110;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(40,18,8,0.42)');
    grd.addColorStop(1, 'rgba(40,18,8,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, r * 1.4, r, rand(i) * 3, 0, Math.PI * 2);
    g.fill();
  }
  // Fade out at the edges so the decal has no border.
  g.globalCompositeOperation = 'destination-in';
  const edge = g.createRadialGradient(512, 384, 200, 512, 384, 520);
  edge.addColorStop(0, 'rgba(0,0,0,1)');
  edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 1024, 768);
  g.globalCompositeOperation = 'source-over';
  return texture(c);
}

/** Laterite blocks: big porous red blocks, darker mortar, pitted. */
function lateriteTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 384);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = LATERITE_DARK;
  g.fillRect(0, 0, 1024, 384);
  const bh = 96;
  const bw = 200;
  for (let row = 0; row < 4; row += 1) {
    const off = row % 2 === 0 ? 0 : bw / 2;
    for (let x = -bw; x < 1024 + bw; x += bw) {
      const tone = 0.85 + rand(row * 31 + x) * 0.3;
      g.fillStyle = `rgb(${Math.round(156 * tone)},${Math.round(74 * tone)},${Math.round(46 * tone)})`;
      g.fillRect(x + off + 4, row * bh + 4, bw - 8, bh - 8);
      for (let p = 0; p < 40; p += 1) {
        g.fillStyle = `rgba(70,28,14,${0.25 + rand(p + x + row) * 0.35})`;
        g.beginPath();
        g.arc(x + off + 8 + rand(p * 3 + x) * (bw - 16), row * bh + 8 + rand(p * 5 + row) * (bh - 16), 1 + rand(p + 9) * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = `rgba(210,130,90,${0.15})`;
      g.fillRect(x + off + 4, row * bh + 4, bw - 8, 6);
    }
  }
  return texture(c);
}

/** Bark: dark, deeply furrowed. */
function barkTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 512);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = BARK;
  g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 70; i += 1) {
    g.strokeStyle = i % 3 === 0 ? `rgba(122,86,56,${0.5})` : 'rgba(30,20,12,0.55)';
    g.lineWidth = 2 + rand(i) * 5;
    const x = rand(i + 5) * 256;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (rand(i + 6) - 0.5) * 40, 170, x + (rand(i + 7) - 0.5) * 40, 340, x + (rand(i + 8) - 0.5) * 30, 512);
    g.stroke();
  }
  return texture(c);
}

/**
 * A clump of the canopy: long glossy leaves in drooping whorls, a flush of
 * copper-red new leaves, and (some clumps) ripe fruit hanging in twos and
 * threes. Transparent around it.
 */
function clumpTexture(seed: number, withFruit: boolean): THREE.CanvasTexture | null {
  const k = canvas(512, 384);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 512, 384);
  const cols = [LEAF_DEEP, LEAF, LEAF_LIGHT, LEAF_DEEP, LEAF];
  // Whorls: each a fan of drooping leaves from a twig end.
  for (let w = 0; w < 9; w += 1) {
    const cx = 70 + rand(seed + w) * 372;
    const cy = 70 + rand(seed + w + 40) * 170;
    const n = 7 + Math.floor(rand(seed + w + 80) * 5);
    const copper = rand(seed + w + 120) < 0.18;
    for (let i = 0; i < n; i += 1) {
      const a = Math.PI * 0.15 + (i / n) * Math.PI * 0.7 + (rand(seed + w * 13 + i) - 0.5) * 0.4;
      const len = 90 + rand(seed + w * 7 + i) * 70;
      leaf(g, cx, cy, len, a, copper ? (i % 2 ? LEAF_COPPER : '#c46a3e') : cols[(i + w) % cols.length]);
    }
  }
  if (withFruit) {
    for (let f = 0; f < 2; f += 1) {
      const fx = 140 + rand(seed + f + 200) * 230;
      const fy = 250 + rand(seed + f + 210) * 50;
      g.strokeStyle = '#4C5A24';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(fx, fy - 70);
      g.lineTo(fx + 8, fy - 22);
      g.stroke();
      const count = 2 + Math.floor(rand(seed + f + 220) * 2);
      for (let m = 0; m < count; m += 1) fruit(g, fx + (m - (count - 1) / 2) * 30, fy + m * 6, 22, (m - 1) * 0.2);
    }
  }
  return texture(c);
}

// ── Figures ────────────────────────────────────────────────────────────

/**
 * Grandfather, built facing +Z, feet at y 0: a white cotton kurta to the
 * knee over white pyjama, a white cap, a grey moustache, a red gamcha over his
 * left shoulder, his left hand on the long bamboo picking pole (a small hooked
 * net at its top), his right arm hanging free, hinged at the shoulder
 * (`MANGO_PIVOTS.gfArm`), raised for a golden mango.
 */
function grandfather(withUmbrella = false): THREE.Group {
  const g = new THREE.Group();
  const cotton = std(COTTON, 0.92);
  const skin = std(0x8a5a3a, 0.7);
  const red = std(0xb2262a, 0.9);
  const grey = std(0xd9d6cf, 0.9);
  for (const sx of [-1, 1]) {
    const leg = cap(0.055, 0.42, cotton);
    leg.position.set(sx * 0.085, 0.29, 0);
    g.add(leg);
    const foot = box(0.085, 0.04, 0.2, std(0x5a3a22, 0.8));
    foot.position.set(sx * 0.09, 0.02, 0.05);
    g.add(foot);
  }
  const kurta = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, 0.78, 24), cotton);
  kurta.position.y = 0.86;
  kurta.scale.set(1, 1, 0.78);
  g.add(kurta);
  const chest = cap(0.16, 0.22, cotton);
  chest.position.y = 1.22;
  chest.scale.set(1.05, 1, 0.78);
  g.add(chest);
  // Buttons down the placket.
  for (let i = 0; i < 4; i += 1) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), std(0xb8a888, 0.5));
    b.position.set(0, 1.36 - i * 0.07, 0.128);
    g.add(b);
  }
  // The gamcha over the left shoulder, hanging front and back.
  const gam = box(0.1, 0.5, 0.02, red);
  gam.position.set(0.12, 1.2, 0.13);
  gam.rotation.z = 0.08;
  g.add(gam);
  const gamBack = box(0.1, 0.4, 0.02, red);
  gamBack.position.set(0.12, 1.25, -0.12);
  g.add(gamBack);
  const gamTop = box(0.12, 0.03, 0.27, red);
  gamTop.position.set(0.13, 1.44, 0);
  g.add(gamTop);
  const neck = cap(0.045, 0.05, skin);
  neck.position.y = 1.5;
  g.add(neck);
  const headGroup = new THREE.Group();
  headGroup.name = MANGO_PIVOTS.gfHead;
  headGroup.position.set(0, 1.54, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.098, 20, 16), skin);
  head.scale.set(0.92, 1.08, 1);
  head.position.y = 0.08;
  headGroup.add(head);
  // White hair at the temples, the cap, the moustache, the ears.
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.3), grey);
  hair.position.y = 0.075;
  hair.scale.set(0.95, 1, 1);
  headGroup.add(hair);
  const capM = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.097, 0.07, 20), cotton);
  capM.position.set(0, 0.17, -0.005);
  capM.scale.set(1, 1, 1.12);
  headGroup.add(capM);
  const crease = box(0.006, 0.02, 0.2, std(0xd8d2c2, 0.9));
  crease.position.set(0, 0.21, -0.005);
  headGroup.add(crease);
  const stache = cap(0.012, 0.06, grey);
  stache.rotation.z = Math.PI / 2;
  stache.position.set(0, 0.045, 0.09);
  headGroup.add(stache);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skin);
    ear.position.set(sx * 0.09, 0.08, 0);
    ear.scale.set(0.5, 1, 0.8);
    headGroup.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), std(0x1a1210, 0.4));
    eye.position.set(sx * 0.032, 0.1, 0.088);
    headGroup.add(eye);
  }
  g.add(headGroup);
  // Left arm: down to the pole, the hand round it.
  const upperL = cap(0.042, 0.25, cotton);
  upperL.position.set(0.205, 1.24, 0.02);
  upperL.rotation.z = 0.12;
  g.add(upperL);
  const foreL = cap(0.036, 0.2, cotton);
  foreL.position.set(0.24, 1.0, 0.09);
  foreL.rotation.x = -0.55;
  g.add(foreL);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skin);
  handL.position.set(0.25, 0.92, 0.18);
  g.add(handL);
  // The bamboo pole, standing on the ground in front of his left foot, a hooked net at its top.
  const bamboo = std(BAMBOO, 0.6);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 3.05, 10), bamboo);
  pole.position.set(0.25, 1.52, 0.19);
  g.add(pole);
  for (let i = 1; i < 9; i += 1) {
    const node = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 10), std(BAMBOO_DARK, 0.6));
    node.position.set(0.25, i * 0.34, 0.19);
    g.add(node);
  }
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.007, 6, 20), std(BAMBOO_DARK, 0.6));
  hoop.position.set(0.25, 3.0, 0.27);
  hoop.rotation.x = Math.PI / 2.4;
  g.add(hoop);
  const net = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 12, 1, true), new THREE.MeshStandardMaterial({
    fog: false, color: 0xe8dcc0, roughness: 1, transparent: true, opacity: 0.75, side: THREE.DoubleSide,
  }));
  net.position.set(0.25, 2.93, 0.27);
  net.rotation.x = Math.PI;
  g.add(net);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 6, 12, Math.PI), std(0x6a6a6a, 0.4));
  hook.position.set(0.25, 3.08, 0.19);
  g.add(hook);
  // Right arm: hinged at the shoulder, hanging; the prop layer raises it.
  const armR = new THREE.Group();
  armR.name = MANGO_PIVOTS.gfArm;
  armR.position.set(-0.205, 1.37, 0);
  const upperR = cap(0.042, 0.25, cotton);
  upperR.position.set(0, -0.15, 0);
  armR.add(upperR);
  const foreR = cap(0.036, 0.22, cotton);
  foreR.position.set(0, -0.4, 0.02);
  armR.add(foreR);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skin);
  handR.position.set(0, -0.56, 0.03);
  armR.add(handR);
  if (withUmbrella) {
    // Level 3: the furled umbrella hanging from his hand, tip down.
    const u = umbrella();
    u.position.set(0, -0.56, 0.05);
    u.rotation.x = Math.PI;
    armR.add(u);
  }
  armR.rotation.z = -0.1;
  g.add(armR);
  return g;
}

/**
 * Grandfather's big black umbrella (Level 3), built with its grip at the
 * origin and its tip toward +Y; the canopy (`MANGO_PIVOTS.umbrellaCanopy`)
 * hangs from the tip, furled tight round the shaft until the prop layer opens
 * it. Carried furled, hanging from his free hand.
 */
function umbrella(): THREE.Group {
  const g = new THREE.Group();
  g.name = MANGO_PIVOTS.umbrella;
  const cane = std(0x5a3a22, 0.6);
  const SHAFT = 0.88;
  // The crook of the cane handle, below the grip.
  const crook = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 6, 14, Math.PI), cane);
  crook.position.set(0.045, -0.02, 0);
  crook.rotation.z = Math.PI;
  g.add(crook);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), cane);
  grip.position.y = 0.04;
  g.add(grip);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, SHAFT, 6), std(0x9a9a9a, 0.35));
  shaft.position.y = SHAFT / 2;
  g.add(shaft);
  const ferrule = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.06, 6), std(0x9a9a9a, 0.35));
  ferrule.position.y = SHAFT + 0.03;
  g.add(ferrule);
  // The canopy: a shallow cone from the tip down, eight ribs, its origin at the tip.
  const canopy = new THREE.Group();
  canopy.name = MANGO_PIVOTS.umbrellaCanopy;
  canopy.position.y = SHAFT;
  const coneGeo = new THREE.ConeGeometry(0.56, 0.24, 16, 1, true);
  coneGeo.translate(0, -0.12, 0);
  canopy.add(new THREE.Mesh(coneGeo, new THREE.MeshStandardMaterial({ fog: false, color: 0x1c1c20, roughness: 0.75, side: THREE.DoubleSide })));
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const tipPt = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), std(0xb8b8b8, 0.4));
    tipPt.position.set(Math.cos(a) * 0.56, -0.24, Math.sin(a) * 0.56);
    canopy.add(tipPt);
  }
  // Furled: tight round the shaft, down most of its length.
  canopy.scale.set(0.07, 2.9, 0.07);
  g.add(canopy);
  return g;
}

/** A bonnet macaque sitting on the wall, built facing +Z on y 0: grey-brown fur, pale face, the cap of hair, the tail down the wall. */
function macaque(eating: boolean, headName: string): THREE.Group {
  const g = new THREE.Group();
  const fur = std(0x8a7860, 0.95);
  const furDark = std(0x6e5e48, 0.95);
  const face = std(0xd9a68a, 0.8);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), fur);
  body.scale.set(0.95, 1.25, 0.9);
  body.position.set(0, 0.16, 0);
  g.add(body);
  for (const sx of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), fur);
    thigh.position.set(sx * 0.08, 0.06, 0.08);
    thigh.scale.set(1, 0.8, 1.3);
    g.add(thigh);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), face);
    foot.position.set(sx * 0.08, 0.02, 0.16);
    foot.scale.set(1, 0.6, 1.3);
    g.add(foot);
  }
  const headGroup = new THREE.Group();
  headGroup.name = headName;
  headGroup.position.set(0, 0.34, 0.02);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), fur);
  headGroup.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), face);
  muzzle.position.set(0, -0.015, 0.055);
  muzzle.scale.set(1, 0.85, 0.8);
  headGroup.add(muzzle);
  const brow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), face);
  brow.position.set(0, 0.02, 0.045);
  brow.scale.set(1.15, 0.6, 0.5);
  headGroup.add(brow);
  // The bonnet: a whorl of hair parted on the crown.
  const bonnet = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), furDark);
  bonnet.position.set(0, 0.04, -0.01);
  bonnet.scale.set(1.25, 0.9, 1.15);
  headGroup.add(bonnet);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), face);
    ear.position.set(sx * 0.07, 0.01, 0);
    headGroup.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), std(0x1a1210, 0.3));
    eye.position.set(sx * 0.02, 0.015, 0.078);
    headGroup.add(eye);
  }
  g.add(headGroup);
  // Arms: one hand to the mouth with a mango, or both resting on the knees.
  for (const sx of [-1, 1]) {
    const arm = cap(0.024, 0.12, fur);
    if (eating && sx === 1) {
      arm.position.set(0.07, 0.24, 0.1);
      arm.rotation.set(-1.0, 0, 0.5);
    } else {
      arm.position.set(sx * 0.1, 0.12, 0.1);
      arm.rotation.set(-0.6, 0, sx * 0.2);
    }
    g.add(arm);
  }
  if (eating) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), std(MANGO_SAFFRON, 0.55));
    m.scale.set(0.85, 1, 0.85);
    m.position.set(0.03, 0.3, 0.12);
    g.add(m);
    const bite = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), std(0xffc64a, 0.5));
    bite.position.set(0.015, 0.31, 0.15);
    g.add(bite);
  }
  // The long tail, hanging down the face of the wall.
  const tail = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.05, -0.1), new THREE.Vector3(0.03, -0.05, 0.05), new THREE.Vector3(0.04, -0.3, 0.17), new THREE.Vector3(0.02, -0.5, 0.18),
    ]), 16, 0.014, 6, false),
    furDark,
  );
  g.add(tail);
  return g;
}

/**
 * A bonnet macaque creeping on all fours along a branch (Level 2), built
 * facing +X on y 0 (the branch's top), its head turned down toward the
 * player; the tail arched up behind.
 */
function creepingMacaque(name: string, headName: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const fur = std(0x8a7860, 0.95);
  const furDark = std(0x6e5e48, 0.95);
  const face = std(0xd9a68a, 0.8);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), fur);
  body.scale.set(1.45, 0.82, 0.85);
  body.position.set(0, 0.2, 0);
  body.rotation.z = -0.12;
  g.add(body);
  // Four legs down to the branch, the front pair reaching on.
  for (const [lx, lz, tilt] of [[0.13, 0.07, -0.35], [0.13, -0.07, -0.1], [-0.12, 0.07, 0.25], [-0.12, -0.07, 0.4]] as const) {
    const leg = cap(0.026, 0.11, fur);
    leg.position.set(lx, 0.09, lz);
    leg.rotation.set(0, 0, tilt);
    g.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), face);
    paw.position.set(lx + Math.sin(-tilt) * 0.07, 0.015, lz);
    paw.scale.set(1.3, 0.6, 1);
    g.add(paw);
  }
  const headGroup = new THREE.Group();
  headGroup.name = headName;
  headGroup.position.set(0.2, 0.25, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), fur);
  headGroup.add(head);
  // The face looks along +Z of the head group (turned by the prop layer toward her).
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), face);
  muzzle.position.set(0, -0.015, 0.052);
  muzzle.scale.set(1, 0.85, 0.8);
  headGroup.add(muzzle);
  const brow = new THREE.Mesh(new THREE.SphereGeometry(0.047, 12, 8), face);
  brow.position.set(0, 0.02, 0.042);
  brow.scale.set(1.15, 0.6, 0.5);
  headGroup.add(brow);
  const bonnet = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), furDark);
  bonnet.position.set(0, 0.04, -0.01);
  bonnet.scale.set(1.25, 0.9, 1.15);
  headGroup.add(bonnet);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), face);
    ear.position.set(sx * 0.066, 0.01, 0);
    headGroup.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), std(0x1a1210, 0.3));
    eye.position.set(sx * 0.019, 0.014, 0.073);
    headGroup.add(eye);
  }
  headGroup.rotation.set(0.35, 0.9, 0);
  g.add(headGroup);
  const tail = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.16, 0.22, 0), new THREE.Vector3(-0.28, 0.3, 0), new THREE.Vector3(-0.36, 0.42, 0.02), new THREE.Vector3(-0.33, 0.52, 0.03),
    ]), 16, 0.013, 6, false),
    furDark,
  );
  g.add(tail);
  return g;
}

/** A rose-ringed parakeet perched on a twig, built facing -X on y 0: green, a red hooked beak, a long tail. */
function parakeet(): THREE.Group {
  const g = new THREE.Group();
  const green = std(0x5fae3e, 0.6);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), green);
  body.scale.set(1, 1.35, 0.9);
  body.position.set(0, 0.045, 0);
  body.rotation.z = -0.35;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), std(0x6cc04a, 0.6));
  head.position.set(-0.022, 0.095, 0);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.026, 8), std(0xc8312a, 0.5));
  beak.rotation.z = Math.PI / 2 + 0.5;
  beak.position.set(-0.046, 0.088, 0);
  g.add(beak);
  const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0035, 6, 16), std(0x2a2020, 0.5));
  ringM.position.set(-0.016, 0.078, 0);
  ringM.rotation.set(Math.PI / 2, 0.4, 0);
  g.add(ringM);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.16, 6), std(0x4e8f3a, 0.6));
  tail.rotation.z = -2.5;
  tail.position.set(0.05, -0.02, 0);
  g.add(tail);
  return g;
}

// ── The room ───────────────────────────────────────────────────────────

export interface MangoOrchardRoom {
  update(seconds: number): void;
  resize(width: number, height: number): void;
  /** Her start: origin on the floor (stage space), heading, metres per world unit. */
  setBody(origin: THREE.Vector3, heading: number, metre: number): void;
}

export function buildMangoOrchardRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  floorFraction: number,
  bodyFraction: number,
  variant: MangoOrchardVariant = 'low-branches',
): MangoOrchardRoom {
  const heavy = variant === 'heavy-bough';
  const storm = variant === 'before-rain';
  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const earthTex = earthTexture();
  if (earthTex) earthTex.wrapS = earthTex.wrapT = THREE.RepeatWrapping;
  const ground = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: earthTex ?? undefined, color: earthTex ? 0xffffff : LATERITE, roughness: 1,
  }));
  ground.renderOrder = -3;
  stage.add(ground);

  const dTex = dappleTexture();
  const dapple = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: dTex ?? undefined, transparent: true, opacity: dTex ? 0.85 : 0, depthWrite: false, fog: false,
  }));
  dapple.renderOrder = -2;
  stage.add(dapple);
  const dappleOpacity = dTex ? 0.85 : 0;

  const backTex = backdropTexture(heavy);
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    fog: false, map: backTex ?? undefined, color: backTex ? 0xffffff : 0xe8c79a,
  }));
  backdrop.renderOrder = -4;
  stage.add(backdrop);

  // Level 3: the monsoon bank over the far distance, and the lightning glowing deep inside it.
  let stormSheet: THREE.Mesh | null = null;
  const lightning: THREE.Sprite[] = [];
  if (storm) {
    const sTex = stormTexture();
    stormSheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      fog: false, map: sTex ?? undefined, transparent: true, depthWrite: false, opacity: sTex ? 1 : 0,
    }));
    stormSheet.name = MANGO_PIVOTS.storm;
    stormSheet.renderOrder = -4;
    stormSheet.userData.progress = 0;
    stormSheet.userData.flash = 0;
    stormSheet.userData.part = 0;
    stage.add(stormSheet);
    const glowCanvas = canvas(64, 64);
    let glowTex: THREE.CanvasTexture | null = null;
    if (glowCanvas) {
      const { c, g } = glowCanvas;
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(236,232,255,1)');
      grd.addColorStop(0.4, 'rgba(200,196,236,0.45)');
      grd.addColorStop(1, 'rgba(200,196,236,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      glowTex = texture(c);
    }
    for (let i = 0; i < 2; i += 1) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex ?? undefined, transparent: true, depthWrite: false, fog: false, opacity: 0, blending: THREE.AdditiveBlending,
      }));
      sp.renderOrder = -3;
      stage.add(sp);
      lightning.push(sp);
    }
  }

  // The compound wall: laterite blocks with a darker coping.
  const latTex = lateriteTexture();
  if (latTex) latTex.wrapS = THREE.RepeatWrapping;
  const W = MANGO_ORCHARD.wall;
  const wallLen = W.x1 - W.x0;
  const wallMat = new THREE.MeshStandardMaterial({ fog: false, map: latTex ?? undefined, color: latTex ? 0xffffff : LATERITE, roughness: 1 });
  if (latTex) latTex.repeat.set(wallLen / 2.2, 1);
  const wallGroup = new THREE.Group();
  const wall = box(wallLen, W.height, W.thick, wallMat);
  wall.position.set((W.x0 + W.x1) / 2, W.height / 2, W.z);
  wallGroup.add(wall);
  const coping = box(wallLen + 0.06, 0.06, W.thick + 0.06, std(LATERITE_LIGHT, 0.95));
  coping.position.set((W.x0 + W.x1) / 2, W.height + 0.03, W.z);
  wallGroup.add(coping);
  // A little grass and a fern at the wall's foot.
  const grassMat = std(0x5c7a34, 1);
  for (let i = 0; i < 18; i += 1) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.14 + rand(i) * 0.12, 4), grassMat);
    blade.position.set(W.x0 + 0.3 + rand(i + 3) * (wallLen - 0.4), 0.07, W.z + W.thick / 2 + 0.04);
    blade.rotation.z = (rand(i + 5) - 0.5) * 0.6;
    wallGroup.add(blade);
  }
  const teakTex = storm ? teakLeafTexture() : null;
  MANGO_ORCHARD.monkeys.forEach((m, i) => {
    // Level 3: nobody is eating; the first holds a big teak leaf over its head against the coming rain.
    const mk = macaque(m.eating && !storm, MANGO_PIVOTS.monkeyHead(i));
    mk.position.set(m.x, W.height + 0.06, W.z + 0.04);
    mk.rotation.y = 0.35 - i * 0.15;
    if (storm && i === 0) {
      const leafM = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshStandardMaterial({
        fog: false, map: teakTex ?? undefined, color: teakTex ? 0xffffff : 0x5f7a2e, transparent: true, alphaTest: 0.3,
        side: THREE.DoubleSide, roughness: 0.9,
      }));
      leafM.position.set(0.02, 0.5, 0.03);
      leafM.rotation.set(-Math.PI / 2 + 0.35, 0, 0.3);
      mk.add(leafM);
      // Its arm up, holding the leaf's stalk.
      const armUp = cap(0.022, 0.16, std(0x8a7860, 0.95));
      armUp.position.set(0.08, 0.36, 0.06);
      armUp.rotation.set(-0.2, 0, -0.35);
      mk.add(armUp);
    }
    wallGroup.add(mk);
  });
  // Level 2: the troop gathering on the wall, hidden until the prop layer brings each in.
  // Level 3: the whole troop already there, huddled against the wind.
  if (heavy || storm) {
    MANGO_TROOP.forEach((m, i) => {
      const grp = new THREE.Group();
      grp.name = MANGO_PIVOTS.troop(i);
      const mk = macaque(false, MANGO_PIVOTS.troopHead(i));
      mk.scale.setScalar(m.scale);
      grp.add(mk);
      if (m.baby) {
        // Her baby, clinging at her front.
        const baby = macaque(false, `mango-troop-baby-${i}`);
        baby.scale.setScalar(0.45);
        baby.position.set(0.04, 0.08, 0.13);
        grp.add(baby);
      }
      // A peeking one stands behind the wall: only its head and shoulders clear the coping.
      const y = m.peek ? W.height - 0.2 : W.height + 0.06;
      grp.position.set(m.x, y, m.peek ? W.z - W.thick / 2 - 0.08 : W.z + 0.04);
      grp.rotation.y = 0.3 + (i - 1) * 0.12;
      grp.userData.baseY = y;
      grp.visible = storm;
      wallGroup.add(grp);
    });
  }
  stage.add(wallGroup);

  // The tree: trunk, the low limb over her head, a limb up into the canopy, the canopy.
  const barkTex = barkTexture();
  if (barkTex) barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping;
  const barkMat = new THREE.MeshStandardMaterial({ fog: false, map: barkTex ?? undefined, color: barkTex ? 0xffffff : BARK, roughness: 1 });
  const tree = new THREE.Group();
  const T = MANGO_ORCHARD.trunk;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.27, 2.3, 16), barkMat);
  trunk.position.set(T.x, 1.15, T.z);
  tree.add(trunk);
  const root = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 16), barkMat);
  root.position.set(T.x, 0.15, T.z);
  tree.add(root);
  const L = MANGO_ORCHARD.limbTip;
  // Level 1's low limb reaches over her head to the mango's twig. On Level 2
  // the heavy bough carries the twig, and this limb ends short, behind her.
  const limbCurve = new THREE.CatmullRomCurve3(heavy ? [
    new THREE.Vector3(T.x, 2.15, T.z),
    new THREE.Vector3(T.x + 0.25, 2.45, T.z + 0.7),
    new THREE.Vector3(-0.3, 2.66, -0.95),
  ] : [
    new THREE.Vector3(T.x, 2.15, T.z),
    new THREE.Vector3(T.x + 0.25, 2.45, T.z + 0.7),
    new THREE.Vector3(-0.15, 2.62, -0.7),
    new THREE.Vector3(L.x - 0.1, L.y, L.z - 0.2),
    new THREE.Vector3(L.x + 0.35, L.y + 0.08, L.z),
  ]);
  /** A tube along `curve`, its radius tapering from r0 to r1. */
  const taperedTube = (curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number): THREE.BufferGeometry => {
    const geo = new THREE.TubeGeometry(curve, 48, 1, 10, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const segs = 48;
    const radial = 10;
    const p = new THREE.Vector3();
    for (let i = 0; i <= segs; i += 1) {
      const u = i / segs;
      const centre = curve.getPointAt(u);
      const r = r0 * (1 - u) + r1 * u;
      for (let j = 0; j <= radial; j += 1) {
        const idx = i * (radial + 1) + j;
        p.fromBufferAttribute(pos, idx).sub(centre).multiplyScalar(r).add(centre);
        pos.setXYZ(idx, p.x, p.y, p.z);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  };
  tree.add(new THREE.Mesh(taperedTube(limbCurve, 0.11, heavy ? 0.045 : 0.028), barkMat));
  const upLimb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(T.x, 2.1, T.z), new THREE.Vector3(T.x - 0.5, 2.8, T.z + 0.1), new THREE.Vector3(T.x - 1.3, 3.3, T.z + 0.3),
  ]), 24, 0.08, 8, false), barkMat);
  tree.add(upLimb);
  // Leaves along the low limb, and the canopy's clumps.
  const leafCanvas = canvas(256, 128);
  let sprayTex: THREE.CanvasTexture | null = null;
  if (leafCanvas) {
    const { c, g } = leafCanvas;
    g.clearRect(0, 0, 256, 128);
    for (let i = 0; i < 9; i += 1) leaf(g, 128, 30, 70 + rand(i + 300) * 40, Math.PI * (0.12 + (i / 9) * 0.76), i % 4 === 0 ? LEAF_COPPER : [LEAF, LEAF_DEEP, LEAF_LIGHT][i % 3]);
    sprayTex = texture(c);
  }
  const sprayMat = new THREE.MeshBasicMaterial({ map: sprayTex ?? undefined, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, fog: false, color: 0xc8c8c0, opacity: sprayTex ? 1 : 0 });
  for (let i = 0; i < 9; i += 1) {
    const u = 0.35 + (i / 8) * 0.62;
    const p = limbCurve.getPointAt(u);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), sprayMat);
    s.position.set(p.x + (rand(i + 400) - 0.5) * 0.1, p.y - 0.06, p.z - 0.03);
    s.rotation.set(0, (rand(i + 401) - 0.5) * 0.6, (rand(i + 402) - 0.5) * 0.5);
    tree.add(s);
  }
  const clumpTexes = [0, 1, 2, 3].map((k) => clumpTexture(500 + k * 97, k % 2 === 0));
  const clumpMats = clumpTexes.map((t, k) => new THREE.MeshBasicMaterial({
    map: t ?? undefined, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, fog: false,
    color: new THREE.Color().setScalar(0.72 + k * 0.05), opacity: t ? 1 : 0,
  }));
  const clumps: THREE.Mesh[] = [];
  for (let i = 0; i < 34; i += 1) {
    const x = -3.4 + rand(i + 600) * 6.8;
    // Higher over her, lower at the sides where the limbs droop.
    const y = 2.75 + rand(i + 601) * 0.9 + Math.min(0.5, Math.abs(x) * 0.05);
    // On Level 2 the canopy over the heavy bough stands behind it, so the monkeys on the bough stay in view.
    const w = 1.3 + rand(i + 603) * 0.9;
    const z = heavy && x + w / 2 > 0.1 ? -1.75 - rand(i + 602) * 0.6 : -0.45 - rand(i + 602) * 1.9;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.75), clumpMats[i % clumpMats.length]);
    m.position.set(x, y, z);
    m.rotation.set(0, 0, (rand(i + 604) - 0.5) * 0.3);
    m.userData.rz = m.rotation.z;
    tree.add(m);
    clumps.push(m);
  }
  // Level 3: the eight ripe mangoes still on the tree, each on its stalk (the prop layer takes them off one by one).
  if (storm) {
    const fruitGeo = new THREE.SphereGeometry(MANGO_FRUIT_R, 14, 12);
    fruitGeo.scale(0.82, 1, 0.76);
    const fruitMats = [std(MANGO_SAFFRON, 0.5), std(0xf0a43a, 0.5), std(0xe48a2c, 0.5)];
    const stemMat = std(0x4c5a24, 0.8);
    MANGO_TREE_FRUIT.forEach((p, i) => {
      const grp = new THREE.Group();
      grp.name = MANGO_PIVOTS.treeFruit(i);
      grp.position.set(p.x, p.y, p.z);
      const stalk = 0.16 + rand(i + 1700) * 0.1;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, stalk, 5), stemMat);
      stem.position.y = stalk / 2;
      grp.add(stem);
      const f = new THREE.Mesh(fruitGeo, fruitMats[i % 3]);
      f.position.y = -MANGO_FRUIT_R * 0.9;
      f.rotation.set(0, rand(i + 1701) * 3, (rand(i + 1702) - 0.5) * 0.4);
      grp.add(f);
      // A spray of leaves over the stalk, so it hangs from the canopy, not the air.
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), sprayMat);
      s.position.set((rand(i + 1703) - 0.5) * 0.08, stalk + 0.02, -0.04);
      s.rotation.set(0, (rand(i + 1704) - 0.5) * 0.6, (rand(i + 1705) - 0.5) * 0.5);
      grp.add(s);
      grp.userData.baseY = p.y;
      tree.add(grp);
    });
  }
  // Level 2: the heavy bough, laden with fruit, propped on bamboo, the monkeys on it.
  let parakeetBird: THREE.Group | null = null;
  if (heavy) {
    const C = MANGO_BOUGH_CURVE;
    tree.add(new THREE.Mesh(taperedTube(C, MANGO_BOUGH_RADIUS.r0, MANGO_BOUGH_RADIUS.r1), barkMat));
    // Its own old trunk, off the reader's right.
    const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 3.3, 16), barkMat);
    trunk2.position.set(2.8, 1.65, -2.55);
    tree.add(trunk2);
    for (let i = 0; i < 14; i += 1) {
      const u = 0.04 + (i / 13) * 0.82;
      const p = C.getPointAt(u);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.23), sprayMat);
      s.position.set(p.x + (rand(i + 900) - 0.5) * 0.12, p.y - 0.04 + (rand(i + 903) - 0.4) * 0.08, p.z - 0.05);
      s.rotation.set(0, (rand(i + 901) - 0.5) * 0.6, (rand(i + 902) - 0.5) * 0.6);
      tree.add(s);
    }
    // The load: ripe fruit in twos and threes on short stems, none by the tip (her mango hangs there alone).
    const fruitGeo = new THREE.SphereGeometry(MANGO_FRUIT_R, 14, 12);
    fruitGeo.scale(0.82, 1, 0.76);
    const fruitMats = [std(MANGO_SAFFRON, 0.5), std(0xf0a43a, 0.5), std(0xe48a2c, 0.5)];
    const stemMat = std(0x4c5a24, 0.8);
    [0.18, 0.26, 0.33, 0.4, 0.48, 0.55, 0.62, 0.7].forEach((u, b) => {
      const p = C.getPointAt(u);
      const n = 2 + (b % 2);
      for (let k = 0; k < n; k += 1) {
        const dx = (k - (n - 1) / 2) * 0.075;
        const dz = (rand(b * 7 + k + 950) - 0.5) * 0.08;
        const drop = 0.1 + rand(b * 7 + k + 960) * 0.12;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, drop, 5), stemMat);
        stem.position.set(p.x + dx * 0.6, p.y - drop / 2, p.z + dz);
        stem.rotation.z = -dx * 1.5;
        tree.add(stem);
        const f = new THREE.Mesh(fruitGeo, fruitMats[(b + k) % 3]);
        f.position.set(p.x + dx, p.y - drop - MANGO_FRUIT_R * 0.9, p.z + dz);
        f.rotation.set(0, rand(b + k + 970) * 3, (rand(b + k + 980) - 0.5) * 0.4);
        tree.add(f);
      }
    });
    // The forked bamboo prop under the heaviest part, down to the earth.
    const bamboo = std(BAMBOO, 0.6);
    const bambooDark = std(BAMBOO_DARK, 0.6);
    const top = C.getPointAt(MANGO_BOUGH_PROP_U).add(new THREE.Vector3(0, -MANGO_BOUGH_RADIUS.r0 * 0.7, 0));
    // Leaning out to the right, its foot well clear of Grandfather.
    const foot = new THREE.Vector3(top.x + 0.3, 0, top.z - 0.08);
    const dir = top.clone().sub(foot);
    const len = dir.length();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, len, 10), bamboo);
    pole.position.copy(foot).addScaledVector(dir, 0.5);
    pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    tree.add(pole);
    for (let i = 1; i < 6; i += 1) {
      const node = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 10), bambooDark);
      node.position.copy(foot).addScaledVector(dir, i / 6);
      node.quaternion.copy(pole.quaternion);
      tree.add(node);
    }
    for (const sx of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.2, 8), bamboo);
      prong.position.set(top.x + sx * 0.05, top.y + 0.02, top.z);
      prong.rotation.z = -sx * 0.45;
      tree.add(prong);
    }
    // A macaque sitting on the bough near its trunk end, watching her.
    const sitAt = mangoBoughTop(0.24, new THREE.Vector3());
    const sitter = macaque(false, 'mango-bough-sitter-head');
    sitter.position.copy(sitAt);
    sitter.rotation.y = Math.atan2(-sitAt.x, 0.4 - sitAt.z);
    tree.add(sitter);
    // A rose-ringed parakeet perched on a bunch's stalks, in front of the bough (clear of the creeper's path), pecking.
    parakeetBird = parakeet();
    parakeetBird.position.copy(MANGO_BOUGH_CURVE.getPointAt(0.5)).add(new THREE.Vector3(0, -0.11, 0.1));
    parakeetBird.rotation.y = 0.5;
    tree.add(parakeetBird);
    // The one creeping closer (the prop layer moves it along the bough).
    const creeper = creepingMacaque(MANGO_PIVOTS.creeper, MANGO_PIVOTS.creeperHead);
    mangoBoughTop(MANGO_CREEP.from, creeper.position);
    tree.add(creeper);
  }
  stage.add(tree);

  // Grandfather, facing her, and his shadow.
  const gf = grandfather(storm);
  stage.add(gf);

  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(50,18,6,0.6)');
    grad.addColorStop(1, 'rgba(50,18,6,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadowOf = (): THREE.Mesh => {
    const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined, transparent: true, opacity: shadowTex ? 0.75 : 0, depthWrite: false, fog: false,
    }));
    m.renderOrder = 0;
    stage.add(m);
    return m;
  };
  const gfShadow = shadowOf();
  const trunkShadow = shadowOf();

  // Drifting pollen in the warm light.
  const moteCanvas = canvas(32, 32);
  let moteTex: THREE.CanvasTexture | null = null;
  if (moteCanvas) {
    const { c, g } = moteCanvas;
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,240,200,1)');
    grad.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    moteTex = texture(c);
  }
  const motes: { s: THREE.Sprite; x: number; y: number; z: number; ph: number }[] = [];
  for (let i = 0; i < 22; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moteTex ?? undefined, transparent: true, depthWrite: false, fog: false, opacity: moteTex ? 0.55 : 0,
      blending: THREE.AdditiveBlending,
    }));
    s.renderOrder = 4;
    stage.add(s);
    motes.push({ s, x: -2.2 + rand(i + 700) * 4.4, y: 0.4 + rand(i + 701) * 2.2, z: -1.4 + rand(i + 702) * 1.6, ph: rand(i + 703) * 10 });
  }

  // A butterfly drifting along the wall.
  const wingCanvas = canvas(64, 64);
  let wingTex: THREE.CanvasTexture | null = null;
  if (wingCanvas) {
    const { c, g } = wingCanvas;
    g.fillStyle = '#f2a33a';
    g.beginPath();
    g.ellipse(32, 26, 26, 20, 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a1a10';
    g.beginPath();
    g.ellipse(36, 22, 8, 6, 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f7c86a';
    g.beginPath();
    g.ellipse(26, 46, 14, 12, -0.2, 0, Math.PI * 2);
    g.fill();
    wingTex = texture(c);
  }
  const butterfly = new THREE.Group();
  const wings = [-1, 1].map((sx) => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), new THREE.MeshBasicMaterial({
      map: wingTex ?? undefined, transparent: true, side: THREE.DoubleSide, fog: false, opacity: wingTex ? 1 : 0,
    }));
    w.geometry.translate(0.035, 0, 0);
    w.scale.x = sx;
    const pivot = new THREE.Group();
    pivot.add(w);
    butterfly.add(pivot);
    return pivot;
  });
  stage.add(butterfly);

  // Level 3: a line of cattle egrets flying ahead of the storm, toward the reader's right.
  const egrets: { g: THREE.Group; wings: THREE.Object3D[] }[] = [];
  if (storm) {
    const eTex = egretWingTexture();
    const eMat = new THREE.MeshBasicMaterial({ map: eTex ?? undefined, color: eTex ? 0xffffff : 0xf4f2ea, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, fog: false });
    const bodyMat = std(0xf4f2ea, 0.8);
    for (let j = 0; j < 6; j += 1) {
      const eg = new THREE.Group();
      const bodyE = cap(0.018, 0.09, bodyMat);
      bodyE.rotation.z = Math.PI / 2;
      eg.add(bodyE);
      const bill = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.04, 5), std(0xe0a83a, 0.6));
      bill.rotation.z = -Math.PI / 2;
      bill.position.x = 0.085;
      eg.add(bill);
      // Near and far wing, upright from the back, hinged along the body (X) so they beat up and down in view.
      const ws = [1, -1].map((sz) => {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.15), eMat);
        w.geometry.translate(-0.01, 0.075, 0);
        w.position.z = sz * 0.004;
        const pivot = new THREE.Group();
        pivot.add(w);
        eg.add(pivot);
        return pivot;
      });
      stage.add(eg);
      egrets.push({ g: eg, wings: ws });
    }
  }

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
  /** A group built in her frame (metres): placed at her origin, turned and scaled with her. */
  const inHerFrame = (o: THREE.Object3D): void => {
    if (!placed) return;
    her(0, 0, 0, o.position);
    o.rotation.set(0, placed.heading, 0);
    o.scale.setScalar(placed.metre);
  };
  const lay = (m: THREE.Object3D, x: number, z: number, w: number, d: number, lift = 0.002): void => {
    if (!placed) return;
    her(x, lift, z, m.position);
    m.rotation.set(0, placed.heading, 0);
    m.scale.set(w * placed.metre, 1, d * placed.metre);
  };

  const layOut = (): void => {
    if (!placed) return;
    const { heading, metre } = placed;
    inHerFrame(wallGroup);
    inHerFrame(tree);
    her(0, BACK_H / 2 - 0.2, BACK_Z, backdrop.position);
    backdrop.rotation.set(0, heading, 0);
    backdrop.scale.set(BACK_W * metre, BACK_H * metre, 1);
    lay(dapple, 0, -0.3, 4.6, 3.4, 0.003);
    const G = MANGO_ORCHARD.grandfather;
    her(G.x, 0, G.z, gf.position);
    // Turned toward her.
    gf.rotation.set(0, heading + Math.atan2(-G.x, 0.1 - G.z), 0);
    gf.scale.setScalar(metre * 0.98);
    lay(gfShadow, G.x, G.z + 0.05, 0.75, 0.55);
    lay(trunkShadow, T.x + 0.2, T.z + 0.25, 1.4, 0.8);
    layStorm(0);
  };

  /** Level 3: the bank as far as the prop layer says it has come, the lightning in it, the sun-dapple fading under it, the tree tossing. */
  const layStorm = (seconds: number): void => {
    if (!placed || !stormSheet) return;
    const { heading, metre } = placed;
    const u = stormSheet.userData;
    const progress = Math.max(0, Math.min(1, Number(u.progress) || 0));
    const part = Math.max(0, Math.min(1, Number(u.part) || 0));
    const flash = Math.max(0, Math.min(1, Number(u.flash) || 0));
    const dx = STORM_SLIDE.from + (STORM_SLIDE.to - STORM_SLIDE.from) * progress;
    her(dx, BACK_H / 2 - 0.2, BACK_Z + 0.03, stormSheet.position);
    stormSheet.rotation.set(0, heading, 0);
    stormSheet.scale.set(STORM_W * metre, BACK_H * metre, 1);
    (stormSheet.material as THREE.MeshBasicMaterial).opacity = 0.9 + 0.1 * progress - 0.3 * part;
    lightning.forEach((sp, i) => {
      her(dx + STORM_EDGE - 2.0 - i * 2.6, 2.15 + i * 0.35, BACK_Z + 0.06, sp.position);
      const sz = (1.5 - i * 0.3) * metre;
      sp.scale.set(sz, sz, 1);
      (sp.material as THREE.SpriteMaterial).opacity = flash * (i === 0 ? 0.75 : 0.5);
    });
    // Sunlight through the leaves goes as the cloud covers the sun, and comes back for a moment when the clouds part.
    (dapple.material as THREE.MeshBasicMaterial).opacity = dappleOpacity * Math.min(1, 1 - 0.85 * progress + 0.6 * part);
    // The rising wind: the canopy tosses harder as the storm comes in.
    const wind = 0.35 + progress;
    clumps.forEach((m, i) => {
      m.rotation.z = (m.userData.rz as number) + Math.sin(seconds * (1.4 + (i % 5) * 0.13) + i) * 0.035 * wind;
    });
  };

  const fit = (width: number, height: number): void => {
    floorY = -height * floorFraction;
    const metre = (height * bodyFraction) / 1.7;
    const depth = height * 3;
    const backZ = BACK_Z * metre;
    ground.position.set(0, floorY, backZ + depth / 2);
    ground.scale.set(width * 8, 1, depth);
    if (earthTex) earthTex.repeat.set((width * 8) / (metre * 1.4), depth / (metre * 1.4));
    layOut();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      if (!placed) return;
      const { metre } = placed;
      // Pollen drifts up and sideways, slowly, and twinkles.
      motes.forEach((m, i) => {
        const y = 0.3 + ((m.y + seconds * 0.05 + m.ph) % 2.4);
        her(m.x + Math.sin(seconds * 0.3 + m.ph) * 0.15, y, m.z, m.s.position);
        const sz = 0.025 * metre * (0.8 + 0.4 * Math.sin(seconds * 2 + i));
        m.s.scale.set(sz, sz, 1);
        (m.s.material as THREE.SpriteMaterial).opacity = 0.35 + 0.25 * Math.sin(seconds * 1.3 + m.ph);
      });
      // The butterfly wanders along the wall's top and back.
      const bx = -2.2 + 1.2 * Math.sin(seconds * 0.22);
      her(bx, 1.45 + 0.18 * Math.sin(seconds * 0.9), W.z + 0.35 + 0.2 * Math.sin(seconds * 0.37), butterfly.position);
      butterfly.rotation.set(0.4, placed.heading + Math.cos(seconds * 0.22) * 0.8, 0);
      butterfly.scale.setScalar(metre);
      const flap = Math.sin(seconds * 18) * 1.1;
      wings[0].rotation.y = flap;
      wings[1].rotation.y = -flap;
      // Level 3: the storm, the wind; the egrets crossing ahead of it, every 24 seconds.
      if (storm) {
        layStorm(seconds);
        egrets.forEach((e, j) => {
          const s = ((seconds / 24) + 0.15) % 1;
          her(-3.2 + 6.4 * s - j * 0.32, 2.3 + (j % 2) * 0.07 + j * 0.025 + 0.03 * Math.sin(seconds * 1.1 + j), BACK_Z + 0.35, e.g.position);
          e.g.rotation.set(0, placed!.heading, 0.06 * Math.sin(seconds * 0.9 + j));
          e.g.scale.setScalar(metre);
          // Up (nearly upright) to down (below the body), the near wing toward the camera, the far one away.
          const flapE = 1.35 + 1.15 * Math.sin(seconds * 6 + j * 1.3);
          e.wings[0].rotation.x = flapE;
          e.wings[1].rotation.x = -flapE;
        });
      }
      // The parakeet pecks at the fruit now and then.
      if (parakeetBird) {
        const peck = Math.max(0, Math.sin(seconds * 2.2)) ** 6;
        parakeetBird.rotation.z = -0.5 * peck;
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

/** For the prop layer's leaves and mangoes: the same painted leaf and fruit. */
export { leaf as paintMangoLeaf, fruit as paintMango };
/** Laterite-light, for the dust of a landing. */
export const MANGO_DUST = Object.freeze([LATERITE_LIGHT, '#e2b88c']);
