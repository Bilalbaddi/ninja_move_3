/**
 * monsoon-lane-room — Monsoon Lane Level 1's room: a Mumbai chawl lane in the
 * first big rain of the monsoon, at dusk, the lane the player walks home down
 * in the activity (`shared/monsoon-lane-scene.tsx`, the brief's story), built
 * around the demonstrator.
 *
 * She stands in the lane facing the reader, the lane running away behind her
 * and toward the reader, so her crossings run side to side across it:
 *
 *   ground   wet basalt setts, slick with rain, the lamps lying in them
 *   left     (the reader's) a lime-washed chawl, windows lit, laundry on the
 *            balconies; at street level a tea stall under a sagging blue
 *            tarpaulin, packet strips hanging, a kettle on the counter
 *   right    the family's building: a lit window, the home's green door under
 *            a marigold toran, rangoli on the step; the gutter running with
 *            rain at the foot of the wall, where paper boats sail
 *   far      the far end of the lane, painted: chawl roofs with their black
 *            water tanks, a lit tower block, a mobile mast, the overhead wires
 *            with two crows and a kite caught in them, a monsoon sky breaking
 *            warm at the horizon
 *   near     a wooden chair in front of her, a little to her right, its back
 *            toward her: within reach, never in front of her legs
 *   all      rain, falling through the whole lane
 *
 * The six street lights are dark until the prop layer turns them on, one with
 * every pair of crossings (the source: "street lights come on one by one as I
 * get closer to home"); at the end the door opens and the family is there.
 * The prop layer finds them by name (`MONSOON_LANE_PIVOTS`) and sets
 * `userData.on` (each lamp, 0..1) and `userData.open` (the door and family,
 * 0..1).
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as every other room here: no family film has a shot of an
 * empty lane in the rain to cut a plate from. Canvas textures only; nothing is
 * fetched. The colours are the activity's own (`monsoon-palette.ts`).
 *
 * Everything is built in her start frame, in metres (her left +X, toward the
 * reader +Z, floor 0), in one group that `setBody` places, turns and scales
 * with her. The far end stands at BACK_Z, inside the camera's far plane.
 *
 * ── THE FLOODED LANE (variant `'flooded'`, Level 2) ──
 *
 * The same lane later and wilder, as the game's Level 2 scene draws it
 * (`shared/monsoon-flooded-lane.tsx`): night has come down, the rain is driven
 * slantwise, lightning opens the clouds, and the lane is under water. On top of
 * Level 1's lane:
 *
 *   far      a storm sky with a lightning fork, flashing now and then; the far
 *            end in a flood haze; a kaali-peeli taxi stranded in the water up
 *            to its wheel arches, headlamps on
 *   ground   floodwater over the whole lane, the lamps lying on it, rain
 *            ringing it; a lost chappal, a bottle and marigolds drifting down
 *            it toward the reader
 *   left     the kirana shop in place of the tea stall: its rolling shutter
 *            pulled half down against the water, its bulb swinging inside
 *   right    a municipal "सावधान ! खड्डा" (caution: pothole) board on the
 *            family's wall; the home's door behind a wall of sandbags, on a
 *            raised doorstep
 *   home     at the end the door opens on Aai and the little sister on the
 *            doorstep (they do not step down into the flood), the hurricane
 *            lantern lit, the little sister waving
 *
 * ── HIGH TIDE (variant `'tide'`, Level 3) ──
 *
 * The same lane late on the same night, as the game's Level 3 scene draws it
 * (`shared/monsoon-high-tide.tsx`): the storm has broken up, a full moon is
 * tearing through the clouds, and the sea at the end of the lane is coming
 * over the wall. On top of the Flooded Lane (its water, doorstep, sandbags,
 * lantern and family):
 *
 *   far      the lane opens onto the sea front: the full moon laying a path
 *            of light on the Arabian Sea, the Sea Link strung with lights on
 *            the horizon, breakers bursting over the sea wall, the promenade
 *            lamps (the Queen's Necklace), the wet sea road; no lightning,
 *            no taxi
 *   road     at each wait a scooter rides along the sea road (rider, and a
 *            pillion under a black umbrella, headlamp on, spray flying):
 *            `MONSOON_LANE_PIVOTS.scooter`, `userData.ride` (-1 idle; 0..1
 *            toward her left, 0..-1 toward her right)
 *   ground   the tide over the lane, and the scooter's wave rolling down it,
 *            a white crest across the lane from the far end toward the
 *            reader, under her feet: `MONSOON_LANE_PIVOTS.wave`,
 *            `userData.z` (metres along the lane) and `userData.size` (0..1)
 *   left     a fish shop shuttered against the tide in place of the kirana,
 *            and a Koli fishing boat floated up the lane, moored to a ring in
 *            the wall, its flags snapping; it rocks as the wave goes by
 *   right    a lifebuoy on the family's wall in place of the warning board,
 *            and Aai watching from the lit window upstairs (until she comes
 *            down to the door at the end)
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import { box, canvas, cap, rand, std, texture } from './kathak-classroom';
import {
  ASPHALT, BASALT, CHAWL_GREEN, CHAWL_PINK, CREAM, LEAF, MARIGOLD, MONSOON_DEEP, MONSOON_SLATE, SODIUM, SODIUM_SOFT,
  TARP_BLUE,
} from '@/lib/monsoon-lane/monsoon-palette';

/** Level 1's lane in the first showers, Level 2's flooded lane, or Level 3's high tide. */
export type MonsoonLaneVariant = 'showers' | 'flooded' | 'tide';

/** Names the prop layer finds the room's moving parts by. */
export const MONSOON_LANE_PIVOTS = Object.freeze({
  lamp: (i: number): string => `monsoon-lamp-${i}`,
  /** The door and the family behind it: `userData.open`, 0..1. */
  home: 'monsoon-home',
  /** High tide: the scooter on the sea road, `userData.ride` (-1 idle, else -1..1 by direction). */
  scooter: 'monsoon-scooter',
  /** High tide: the scooter's wave down the lane, `userData.z` (metres) and `userData.size` (0..1). */
  wave: 'monsoon-wave',
});

/** Where things stand, metres in her frame. */
export const MONSOON_LANE_LAYOUT = Object.freeze({
  /** The two house fronts either side of the lane. */
  wallX: 1.35,
  /** The lane's far end. */
  backZ: -2.6,
  /** The lane's near end (off the bottom of the frame). */
  nearZ: 1.6,
  /** The gutter along the foot of the family's wall: paper boats sail down it toward the reader. */
  gutter: Object.freeze({ x: 1.2, z0: -1.45, z1: 1.5, y: 0.012, half: 0.08 }),
  /** The home's door in the right-hand wall: its middle along the lane, its width and height. */
  door: Object.freeze({ z: -2.0, w: 0.86, h: 1.95 }),
  /** The chair: the centre of its backrest's top rail, the backrest toward her. */
  chair: Object.freeze({ x: -0.7, z: 0.46, top: 0.9, halfWidth: 0.2, depth: 0.4, seatY: 0.45 }),
});

const L = MONSOON_LANE_LAYOUT;
const BACK_W = 8;
const BACK_H = 5.6;
const WALL_H = 5.4;
const WALL_LEN = L.nearZ - L.backZ;

/**
 * The six street lights, in the order they come on: the far end first, the
 * home's own lamp over its door last. `far` lamps are painted into the far
 * end, so only their glow is placed; `wall` lamps hang on a bracket.
 */
const LAMPS: readonly { x: number; y: number; z: number; kind: 'far' | 'wall'; s: number }[] = Object.freeze([
  { x: -0.62, y: 2.2, z: L.backZ + 0.05, kind: 'far', s: 0.55 },
  { x: 0.66, y: 2.1, z: L.backZ + 0.05, kind: 'far', s: 0.55 },
  { x: -L.wallX, y: 2.35, z: -1.7, kind: 'wall', s: 0.85 },
  { x: L.wallX, y: 2.3, z: -1.0, kind: 'wall', s: 0.9 },
  { x: -L.wallX, y: 2.3, z: -0.55, kind: 'wall', s: 1 },
  // The home's own lamp, beside its door: the last to come on.
  { x: L.wallX, y: 2.35, z: -2.0 + 0.62, kind: 'wall', s: 0.9 },
]);
/** A wall lamp's bracket: its head hangs this far out over the lane. */
const ARM = 0.5;

// ── Painting ───────────────────────────────────────────────────────────

/** The far end of the lane, BACK_W x BACK_H metres, painted. */
function backdropTexture(variant: MonsoonLaneVariant): THREE.CanvasTexture | null {
  const W = 2048;
  const H = Math.round((W * BACK_H) / BACK_W);
  const cv = canvas(W, H);
  if (!cv) return null;
  const { c, g } = cv;
  const X = (x: number): number => (x / BACK_W + 0.5) * W;
  const Y = (y: number): number => (1 - y / BACK_H) * H;
  const m = W / BACK_W;

  const tide = variant === 'tide';
  // The monsoon sky: slate overhead, breaking warm at the horizon.
  const sky = g.createLinearGradient(0, 0, 0, Y(0.8));
  sky.addColorStop(0, MONSOON_DEEP);
  sky.addColorStop(0.45, MONSOON_SLATE);
  sky.addColorStop(0.78, '#8d7f86');
  sky.addColorStop(0.92, '#e7a46c');
  sky.addColorStop(1, '#f6c891');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // Heavy cloud, in long dark bands.
  for (let i = 0; i < 26; i += 1) {
    const y = Y(3.3 + rand(i * 3 + 1) * 2.2);
    const x = X(-4 + rand(i * 3 + 2) * 8);
    const w = m * (1.2 + rand(i * 3 + 3) * 2.6);
    g.fillStyle = `rgba(24,32,46,${(0.18 + rand(i) * 0.22).toFixed(3)})`;
    g.beginPath();
    g.ellipse(x, y, w, m * (0.12 + rand(i + 7) * 0.18), 0, 0, Math.PI * 2);
    g.fill();
  }
  // Rain veils (at high tide the sky is painted again, over them, by `paintSeaFront`).
  g.strokeStyle = 'rgba(200,214,232,0.10)';
  g.lineWidth = m * 0.012;
  for (let i = 0; i < 260; i += 1) {
    const x = rand(i * 5 + 11) * W;
    const y = rand(i * 5 + 12) * H * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - m * 0.04, y + m * 0.35);
    g.stroke();
  }

  // The far skyline beyond the end of the lane: a lit tower block, a mast, chawl roofs with water tanks.
  const vpY = 1.55;
  if (tide) paintSeaFront(g, X, Y, m, vpY * ((L.wallX - 0.42) / L.wallX));
  else paintFarSkyline(g, X, Y, m);
  paintFarWalls(g, X, Y, m, vpY, variant);
  return texture(c);
}

/** The far skyline beyond the end of the lane (Levels 1 and 2): a lit tower block, a mast, chawl roofs with water tanks. */
function paintFarSkyline(g: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, m: number): void {
  g.fillStyle = '#2b3446';
  g.fillRect(X(-0.28), Y(4.6), 0.72 * m, (4.6 - 1.0) * m);
  for (let fy = 0; fy < 14; fy += 1) {
    for (let fx = 0; fx < 5; fx += 1) {
      const lit = rand(fy * 7 + fx * 13 + 3) > 0.42;
      g.fillStyle = lit ? `rgba(255,${200 + Math.round(rand(fx + fy) * 30)},130,0.85)` : 'rgba(70,82,104,0.8)';
      g.fillRect(X(-0.24 + fx * 0.135), Y(4.45 - fy * 0.24), 0.07 * m, 0.11 * m);
    }
  }
  // The mobile mast, a red light at its top.
  g.strokeStyle = '#1b2230';
  g.lineWidth = m * 0.03;
  g.beginPath();
  g.moveTo(X(0.75), Y(1.6));
  g.lineTo(X(0.75), Y(5.0));
  g.stroke();
  for (let k = 0; k < 6; k += 1) {
    g.beginPath();
    g.moveTo(X(0.66), Y(1.9 + k * 0.5));
    g.lineTo(X(0.84), Y(2.15 + k * 0.5));
    g.stroke();
  }
  g.fillStyle = '#ff5a4a';
  g.beginPath();
  g.arc(X(0.75), Y(5.05), m * 0.05, 0, Math.PI * 2);
  g.fill();
  // Chawl roofs across the far end, black water tanks on them.
  g.fillStyle = '#3a4252';
  g.beginPath();
  g.moveTo(X(-1.4), Y(0.9));
  for (let i = 0; i <= 10; i += 1) g.lineTo(X(-1.4 + i * 0.28), Y(2.15 + (rand(i + 40) - 0.5) * 0.35));
  g.lineTo(X(1.4), Y(0.9));
  g.closePath();
  g.fill();
  for (let i = 0; i < 4; i += 1) {
    const x = -1.1 + i * 0.66 + rand(i + 50) * 0.2;
    g.fillStyle = '#12161e';
    g.fillRect(X(x), Y(2.55 + rand(i + 51) * 0.2), 0.22 * m, 0.28 * m);
  }
  // Lit windows in the far chawls.
  for (let i = 0; i < 22; i += 1) {
    const x = -1.25 + rand(i * 3 + 60) * 2.5;
    const y = 1.1 + rand(i * 3 + 61) * 0.85;
    g.fillStyle = rand(i + 62) > 0.4 ? 'rgba(255,196,110,0.75)' : 'rgba(150,170,196,0.45)';
    g.fillRect(X(x), Y(y), 0.08 * m, 0.11 * m);
  }
}

/** The lane's walls carrying on to the far end, the lane receding between them, the far lamps, the wires. */
function paintFarWalls(
  g: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, m: number, vpY: number, variant: MonsoonLaneVariant,
): void {
  const tide = variant === 'tide';
  // The lane's walls carry on to the far end: converging from the house fronts toward the vanishing point.
  const wallAt = (side: -1 | 1, color: string): void => {
    const xNear = side * L.wallX;
    const xFar = side * 0.42;
    const k = (L.wallX - 0.42) / L.wallX;
    const topFar = WALL_H + (vpY - WALL_H) * k;
    const footFar = vpY * k;
    const grd = g.createLinearGradient(X(xNear), 0, X(xFar), 0);
    grd.addColorStop(0, color);
    grd.addColorStop(1, '#2a3242');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(X(xNear), Y(0));
    g.lineTo(X(xNear), Y(WALL_H));
    g.lineTo(X(xFar), Y(topFar));
    g.lineTo(X(xFar), Y(footFar));
    g.closePath();
    g.fill();
    // Floors receding: lit windows, balconies.
    for (let f = 0; f < 3; f += 1) {
      for (let i = 0; i < 4; i += 1) {
        const u = 0.1 + i * 0.22;
        const x = xNear + (xFar - xNear) * u;
        const foot = vpY * u;
        const top = WALL_H + (vpY - WALL_H) * u;
        const y = foot + (top - foot) * (0.28 + f * 0.25);
        const wh = (top - foot) * 0.1;
        const ww = 0.16 * (1 - u * 0.7);
        g.fillStyle = rand(f * 9 + i * 3 + (side > 0 ? 70 : 90)) > 0.35 ? 'rgba(255,190,110,0.8)' : 'rgba(40,48,62,0.8)';
        g.fillRect(X(x - (side * ww) / 2) - (ww * m) / 2, Y(y + wh), ww * m, wh * m);
      }
    }
  };
  wallAt(-1, tide ? '#3f5f62' : '#5e8e86');
  wallAt(1, tide ? '#6a5560' : '#9b7b78');
  // The lane itself, receding, wet: the far lamps lie in it.
  const k = (L.wallX - 0.42) / L.wallX;
  const lane = g.createLinearGradient(0, Y(vpY * k), 0, Y(0));
  lane.addColorStop(0, '#5b5f66');
  lane.addColorStop(1, '#30363f');
  g.fillStyle = lane;
  g.beginPath();
  g.moveTo(X(-L.wallX), Y(0));
  g.lineTo(X(-0.42), Y(vpY * k));
  g.lineTo(X(0.42), Y(vpY * k));
  g.lineTo(X(L.wallX), Y(0));
  g.closePath();
  g.fill();
  for (const lx of [-0.62, 0.66]) {
    const ref = g.createLinearGradient(0, Y(0.9), 0, Y(0));
    ref.addColorStop(0, 'rgba(255,190,110,0.0)');
    ref.addColorStop(0.5, 'rgba(255,190,110,0.28)');
    ref.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = ref;
    g.fillRect(X(lx * 0.8) - 0.06 * m, Y(0.9), 0.12 * m, 0.9 * m);
  }
  // The far lamps' posts and heads, unlit (their glow is placed over them).
  for (const lp of LAMPS.filter((q) => q.kind === 'far')) {
    g.strokeStyle = '#1a202b';
    g.lineWidth = m * 0.035;
    g.beginPath();
    g.moveTo(X(lp.x), Y(0.95));
    g.lineTo(X(lp.x), Y(lp.y + 0.1));
    g.lineTo(X(lp.x - Math.sign(lp.x) * 0.18), Y(lp.y + 0.1));
    g.stroke();
    g.fillStyle = '#3b4252';
    g.fillRect(X(lp.x - Math.sign(lp.x) * 0.18) - 0.06 * m, Y(lp.y + 0.12), 0.12 * m, 0.05 * m);
  }
  // Overhead wires, sagging across, beaded with rain; two crows and a kite caught in them.
  const wires = [[3.65, 3.5, 0.32], [3.95, 3.85, 0.22], [4.3, 4.05, 0.18]] as const;
  g.strokeStyle = 'rgba(16,20,28,0.9)';
  g.lineWidth = m * 0.012;
  const wireY = (wi: number, x: number): number => {
    const [y0, y1, sag] = wires[wi];
    const u = (x + 4) / 8;
    return y0 + (y1 - y0) * u - sag * 4 * u * (1 - u);
  };
  wires.forEach((_, wi) => {
    g.beginPath();
    for (let x = -4; x <= 4; x += 0.1) {
      if (x === -4) g.moveTo(X(x), Y(wireY(wi, x)));
      else g.lineTo(X(x), Y(wireY(wi, x)));
    }
    g.stroke();
  });
  g.fillStyle = 'rgba(220,232,246,0.7)';
  for (let i = 0; i < 40; i += 1) {
    const wi = i % 3;
    const x = -3.8 + rand(i + 120) * 7.6;
    g.beginPath();
    g.arc(X(x), Y(wireY(wi, x)) + m * 0.012, m * 0.01, 0, Math.PI * 2);
    g.fill();
  }
  const crow = (x: number, wi: number, flip: boolean): void => {
    const y = Y(wireY(wi, x));
    const s = m * 0.11;
    g.save();
    g.translate(X(x), y);
    if (flip) g.scale(-1, 1);
    g.fillStyle = '#0d1016';
    g.beginPath();
    g.ellipse(0, -s * 0.55, s * 0.5, s * 0.36, -0.2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(s * 0.42, -s * 0.9, s * 0.2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(s * 0.6, -s * 0.92);
    g.lineTo(s * 0.86, -s * 0.84);
    g.lineTo(s * 0.6, -s * 0.8);
    g.fill();
    g.beginPath();
    g.moveTo(-s * 0.4, -s * 0.5);
    g.lineTo(-s * 0.95, -s * 0.2);
    g.lineTo(-s * 0.35, -s * 0.32);
    g.fill();
    g.restore();
  };
  crow(-0.95, 0, false);
  crow(0.25, 1, true);
  // The kite, a torn diamond of pink paper, its tail hanging.
  {
    const x = 1.05;
    const y = Y(wireY(2, x));
    const s = m * 0.2;
    g.save();
    g.translate(X(x), y + s * 0.2);
    g.rotate(0.5);
    g.fillStyle = '#e2557a';
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 0.7, 0);
    g.lineTo(0, s * 0.9);
    g.lineTo(-s * 0.7, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,240,220,0.6)';
    g.lineWidth = m * 0.01;
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(0, s * 0.9);
    g.moveTo(-s * 0.7, 0);
    g.lineTo(s * 0.7, 0);
    g.stroke();
    g.strokeStyle = '#f7a41d';
    g.beginPath();
    g.moveTo(0, s * 0.9);
    g.bezierCurveTo(s * 0.3, s * 1.5, -s * 0.3, s * 1.9, s * 0.1, s * 2.5);
    g.stroke();
    g.restore();
  }
  if (variant === 'flooded') paintFloodedEnd(g, X, Y, m, vpY * k);
  if (tide) paintTideEnd(g, X, Y, m, vpY * k);
}

/**
 * High tide's far end, behind the lane's walls (painted before them): the
 * night sky with the full moon tearing through billowing cloud, the Arabian
 * Sea under it with the moon's path of light, the Sea Link strung with
 * lights on the horizon, the sea wall with breakers bursting over it and the
 * promenade lamps along it, and the wet sea road where the scooters pass, at
 * the lane's end (`laneTop`, where the lane meets the far end).
 */
function paintSeaFront(g: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, m: number, laneTop: number): void {
  // Night over everything: deep blue overhead, lighter toward the moonlit horizon.
  const sky = g.createLinearGradient(0, 0, 0, Y(laneTop));
  sky.addColorStop(0, '#050a18');
  sky.addColorStop(0.5, '#132340');
  sky.addColorStop(0.86, '#30486a');
  sky.addColorStop(1, '#4a6488');
  g.fillStyle = sky;
  g.fillRect(0, 0, X(4), Y(laneTop));
  // The full moon low over the sea, in the gap the lane's walls leave (the frame's top meets the far end
  // about 2.9 m up), its halo, and the clouds tearing past it, lit on their edges.
  const MOON = { x: 0.24, y: 2.6, r: 0.13 };
  const mx = X(MOON.x);
  const my = Y(MOON.y);
  const halo = g.createRadialGradient(mx, my, 0, mx, my, m * 0.8);
  halo.addColorStop(0, 'rgba(226,236,255,0.6)');
  halo.addColorStop(0.3, 'rgba(170,196,236,0.24)');
  halo.addColorStop(1, 'rgba(120,150,200,0)');
  g.fillStyle = halo;
  g.fillRect(mx - m * 0.8, my - m * 0.8, m * 1.6, m * 1.6);
  g.fillStyle = '#f4f2e6';
  g.beginPath();
  g.arc(mx, my, m * MOON.r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(200,196,178,0.45)';
  for (const [dx, dy, r] of [[-0.035, -0.025, 0.03], [0.04, 0.02, 0.022], [-0.01, 0.05, 0.018]] as const) {
    g.beginPath();
    g.arc(mx + dx * m, my + dy * m, r * m, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 22; i += 1) {
    const x = -3.8 + rand(i * 4 + 700) * 7.6;
    // Banks of cloud from just over the moon upward, none across its face.
    const y = 2.84 + rand(i * 4 + 701) * 2.6;
    const w = 0.4 + rand(i * 4 + 702) * 1.2;
    const h = 0.08 + rand(i * 4 + 703) * 0.14;
    g.fillStyle = `rgba(14,22,40,${(0.55 + rand(i) * 0.3).toFixed(3)})`;
    g.beginPath();
    g.ellipse(X(x), Y(y), w * m, h * m, 0, 0, Math.PI * 2);
    g.fill();
    // Lit cream on the side toward the moon.
    const near = Math.max(0, 1 - Math.hypot(x - MOON.x, y - MOON.y) / 1.6);
    if (near > 0) {
      g.strokeStyle = `rgba(232,236,246,${(0.5 * near).toFixed(3)})`;
      g.lineWidth = m * 0.02;
      g.beginPath();
      g.ellipse(X(x), Y(y), w * m, h * m, 0, Math.PI * 1.05, Math.PI * 1.95);
      g.stroke();
    }
  }
  // The sea, from the horizon down to the wall.
  const horizon = laneTop + 0.62;
  const wallTop = laneTop + 0.2;
  const sea = g.createLinearGradient(0, Y(horizon), 0, Y(wallTop));
  sea.addColorStop(0, '#2c4466');
  sea.addColorStop(1, '#0e1c30');
  g.fillStyle = sea;
  g.fillRect(0, Y(horizon), X(4), (horizon - wallTop) * m);
  // The moon's path of light on the water.
  for (let i = 0; i < 40; i += 1) {
    const u = rand(i * 3 + 760);
    const y = wallTop + u * (horizon - wallTop);
    const half = (0.06 + (1 - u) * 0.22) * (0.5 + rand(i * 3 + 761));
    g.fillStyle = `rgba(236,240,250,${(0.25 + rand(i * 3 + 762) * 0.5).toFixed(3)})`;
    g.fillRect(X(MOON.x + (rand(i + 763) - 0.5) * 0.16 - half), Y(y), half * 2 * m, m * 0.012);
  }
  // The Sea Link on the horizon: its pylon, its cables, the deck strung with lights.
  g.strokeStyle = 'rgba(150,170,200,0.75)';
  g.lineWidth = m * 0.012;
  g.beginPath();
  g.moveTo(X(-0.28), Y(horizon + 0.02));
  g.lineTo(X(-0.2), Y(horizon + 0.55));
  g.lineTo(X(-0.12), Y(horizon + 0.02));
  g.stroke();
  g.lineWidth = m * 0.004;
  for (let k = 1; k <= 6; k += 1) {
    g.beginPath();
    g.moveTo(X(-0.2), Y(horizon + 0.5));
    g.lineTo(X(-0.2 - k * 0.22), Y(horizon + 0.08));
    g.moveTo(X(-0.2), Y(horizon + 0.5));
    g.lineTo(X(-0.2 + k * 0.22), Y(horizon + 0.08));
    g.stroke();
  }
  g.fillStyle = 'rgba(40,52,74,0.95)';
  g.fillRect(X(-4), Y(horizon + 0.08), 8 * m, 0.025 * m);
  for (let i = 0; i < 60; i += 1) {
    g.fillStyle = i % 5 === 0 ? 'rgba(255,120,110,0.9)' : 'rgba(255,224,160,0.9)';
    g.beginPath();
    g.arc(X(-3.6 + i * 0.12), Y(horizon + 0.07), m * 0.008, 0, Math.PI * 2);
    g.fill();
  }
  // The sea wall: dark stone, the tetrapods' tops showing over it.
  const wall = g.createLinearGradient(0, Y(wallTop), 0, Y(laneTop + 0.06));
  wall.addColorStop(0, '#4b5260');
  wall.addColorStop(1, '#2a2f38');
  g.fillStyle = wall;
  g.fillRect(0, Y(wallTop), X(4), (wallTop - laneTop - 0.06) * m);
  g.fillStyle = 'rgba(160,170,184,0.55)';
  g.fillRect(0, Y(wallTop), X(4), m * 0.01);
  // Breakers bursting over the wall: ragged crowns of spray over a lip of foam, never round puffs or even fans.
  for (const [bx, bs] of [[-0.3, 1], [0.34, 0.75], [-1.1, 0.9], [1.0, 0.7]] as const) {
    const foam = g.createLinearGradient(0, Y(wallTop + 0.05 * bs), 0, Y(wallTop - 0.01));
    foam.addColorStop(0, 'rgba(232,240,250,0)');
    foam.addColorStop(1, 'rgba(232,240,250,0.65)');
    g.fillStyle = foam;
    g.beginPath();
    g.ellipse(X(bx), Y(wallTop), 0.16 * bs * m, 0.05 * bs * m, 0, Math.PI, 0);
    g.fill();
    // A few uneven tongues of spray, leaning away from the sea, thick at the root and fraying at the tip.
    for (let k = 0; k < 6; k += 1) {
      const lean = (rand(k * 3 + bx * 11 + 780) - 0.35) * 1.1;
      const len = (0.07 + rand(k * 3 + bx * 11 + 781) * 0.11) * bs;
      const root = (rand(k * 3 + bx * 11 + 782) - 0.5) * 0.18 * bs;
      const w = (0.018 + rand(k + bx * 5 + 783) * 0.02) * bs;
      const tx = bx + root + Math.sin(lean) * len;
      const ty = wallTop + Math.cos(lean) * len;
      const tongue = g.createLinearGradient(X(bx + root), Y(wallTop), X(tx), Y(ty));
      tongue.addColorStop(0, 'rgba(236,242,250,0.6)');
      tongue.addColorStop(1, 'rgba(236,242,250,0)');
      g.fillStyle = tongue;
      g.beginPath();
      g.moveTo(X(bx + root - w), Y(wallTop));
      g.quadraticCurveTo(X(bx + root + Math.sin(lean) * len * 0.5 - w * 0.6), Y(wallTop + Math.cos(lean) * len * 0.6), X(tx), Y(ty));
      g.quadraticCurveTo(X(bx + root + Math.sin(lean) * len * 0.5 + w * 0.6), Y(wallTop + Math.cos(lean) * len * 0.5), X(bx + root + w), Y(wallTop));
      g.closePath();
      g.fill();
    }
    // Spray flying off the tips.
    g.fillStyle = 'rgba(236,242,250,0.55)';
    for (let k = 0; k < 10; k += 1) {
      const a = (rand(k * 2 + bx * 7 + 790) - 0.4) * 1.6;
      const r = (0.1 + rand(k * 2 + bx * 7 + 791) * 0.12) * bs;
      g.beginPath();
      g.arc(X(bx + Math.sin(a) * r), Y(wallTop + Math.cos(a) * r), m * (0.004 + rand(k + 795) * 0.005) * bs, 0, Math.PI * 2);
      g.fill();
    }
  }
  // The promenade lamps along the wall: the Queen's Necklace.
  for (let i = 0; i < 18; i += 1) {
    const x = -3.4 + i * 0.4;
    const lx = X(x);
    const ly = Y(wallTop + 0.16);
    g.strokeStyle = 'rgba(20,24,32,0.9)';
    g.lineWidth = m * 0.008;
    g.beginPath();
    g.moveTo(lx, Y(wallTop));
    g.lineTo(lx, ly);
    g.stroke();
    const glow = g.createRadialGradient(lx, ly, 0, lx, ly, m * 0.06);
    glow.addColorStop(0, 'rgba(255,214,140,0.95)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = glow;
    g.fillRect(lx - m * 0.06, ly - m * 0.06, m * 0.12, m * 0.12);
  }
  // The wet sea road at the lane's end, the lamps lying on it.
  const road = g.createLinearGradient(0, Y(laneTop + 0.06), 0, Y(laneTop - 0.05));
  road.addColorStop(0, '#30363f');
  road.addColorStop(1, '#22272e');
  g.fillStyle = road;
  g.fillRect(0, Y(laneTop + 0.06), X(4), 0.11 * m);
  for (let i = 0; i < 18; i += 1) {
    g.fillStyle = 'rgba(255,214,140,0.3)';
    g.fillRect(X(-3.4 + i * 0.4) - m * 0.01, Y(laneTop + 0.05), m * 0.02, m * 0.08);
  }
}

/** High tide over the far lane, after the walls: the far lane under moonlit seawater, a cool grade on the walls. */
function paintTideEnd(g: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, m: number, laneTop: number): void {
  g.fillStyle = 'rgba(10,18,40,0.3)';
  g.fillRect(0, Y(5.6), X(4), (5.6 - laneTop) * m);
  const water = g.createLinearGradient(0, Y(laneTop), 0, Y(0));
  water.addColorStop(0, 'rgba(44,66,92,0.88)');
  water.addColorStop(1, 'rgba(22,40,58,0.92)');
  g.fillStyle = water;
  // Over the lane between the walls only (it narrows to the far end).
  g.beginPath();
  g.moveTo(X(-1.35), Y(0));
  g.lineTo(X(-0.42), Y(laneTop));
  g.lineTo(X(0.42), Y(laneTop));
  g.lineTo(X(1.35), Y(0));
  g.closePath();
  g.fill();
  g.lineCap = 'round';
  for (let i = 0; i < 22; i += 1) {
    const y = rand(i * 5 + 801) * laneTop * 0.95;
    const half = 0.42 + (1.35 - 0.42) * (1 - y / laneTop) - 0.1;
    const x = (rand(i * 5 + 800) * 2 - 1) * half;
    g.strokeStyle = rand(i + 802) > 0.4 ? 'rgba(226,236,250,0.35)' : 'rgba(255,200,130,0.35)';
    g.lineWidth = m * 0.01;
    g.beginPath();
    g.moveTo(X(x - 0.07), Y(y));
    g.lineTo(X(x + 0.07), Y(y));
    g.stroke();
  }
}

/**
 * The Flooded Lane over the painted far end: night graded over the sky, a
 * lightning fork in the clouds, the far lane under water with the lamps lying
 * on it, and the kaali-peeli taxi stranded in it up to its wheel arches.
 */
function paintFloodedEnd(
  g: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, m: number, laneTop: number,
): void {
  // Night, and the storm: a cold grade over everything above the lane.
  g.fillStyle = 'rgba(8,14,32,0.42)';
  g.fillRect(0, 0, X(4), Y(laneTop));
  // A lightning fork in the clouds over the sea.
  g.strokeStyle = 'rgba(214,226,255,0.55)';
  g.lineWidth = m * 0.02;
  g.lineJoin = 'round';
  g.beginPath();
  const fork: readonly [number, number][] = [[1.6, 5.4], [1.45, 4.9], [1.7, 4.5], [1.5, 4.0], [1.62, 3.6]];
  fork.forEach(([x, y], i) => (i === 0 ? g.moveTo(X(x), Y(y)) : g.lineTo(X(x), Y(y))));
  g.moveTo(X(1.7), Y(4.5));
  g.lineTo(X(1.95), Y(4.15));
  g.stroke();
  // The far lane under water: dark, the lamps streaking on it.
  const water = g.createLinearGradient(0, Y(laneTop), 0, Y(0));
  water.addColorStop(0, 'rgba(40,58,74,0.85)');
  water.addColorStop(1, 'rgba(24,38,50,0.9)');
  g.fillStyle = water;
  g.fillRect(X(-1.35), Y(laneTop * 0.55), 2.7 * m, laneTop * 0.55 * m);
  g.lineCap = 'round';
  for (let i = 0; i < 18; i += 1) {
    const x = -1.2 + rand(i * 5 + 300) * 2.4;
    const y = rand(i * 5 + 301) * laneTop * 0.5;
    g.strokeStyle = rand(i + 302) > 0.5 ? 'rgba(255,190,110,0.45)' : 'rgba(214,230,244,0.3)';
    g.lineWidth = m * 0.012;
    g.beginPath();
    g.moveTo(X(x - 0.08), Y(y));
    g.lineTo(X(x + 0.08), Y(y));
    g.stroke();
  }
  // The kaali-peeli, nose toward the reader, in the water up to its wheel arches.
  const cx = -0.78;
  const w = 1.0;
  const body = (x0: number, x1: number, y0: number, y1: number, col: string): void => {
    g.fillStyle = col;
    g.fillRect(X(x0), Y(y1), (x1 - x0) * m, (y1 - y0) * m);
  };
  body(cx - w / 2, cx + w / 2, 0.2, 0.72, '#14161a');
  // The yellow roof and pillars over the cabin, the dark windscreen.
  g.fillStyle = '#f2b51b';
  g.beginPath();
  g.moveTo(X(cx - w * 0.42), Y(0.72));
  g.lineTo(X(cx - w * 0.33), Y(1.12));
  g.lineTo(X(cx + w * 0.33), Y(1.12));
  g.lineTo(X(cx + w * 0.42), Y(0.72));
  g.closePath();
  g.fill();
  g.fillStyle = '#26303c';
  g.beginPath();
  g.moveTo(X(cx - w * 0.36), Y(0.76));
  g.lineTo(X(cx - w * 0.29), Y(1.06));
  g.lineTo(X(cx + w * 0.29), Y(1.06));
  g.lineTo(X(cx + w * 0.36), Y(0.76));
  g.closePath();
  g.fill();
  // The TAXI board on the roof.
  body(cx - 0.12, cx + 0.12, 1.12, 1.2, '#f7e7a8');
  // Its grille, and the headlamps on, haloed in the rain.
  body(cx - w * 0.22, cx + w * 0.22, 0.4, 0.52, '#3a3e46');
  for (const sx of [-1, 1]) {
    const hx = X(cx + sx * w * 0.36);
    const hy = Y(0.47);
    const halo = g.createRadialGradient(hx, hy, 0, hx, hy, m * 0.32);
    halo.addColorStop(0, 'rgba(255,244,214,0.95)');
    halo.addColorStop(0.2, 'rgba(255,230,170,0.5)');
    halo.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = halo;
    g.fillRect(hx - m * 0.32, hy - m * 0.32, m * 0.64, m * 0.64);
    // Their light lying on the water below.
    g.fillStyle = 'rgba(255,230,170,0.35)';
    g.fillRect(hx - m * 0.03, Y(0.2), m * 0.06, m * 0.2);
  }
  // The flood round it: a lip of water across the wheels.
  g.fillStyle = 'rgba(34,52,66,0.92)';
  g.fillRect(X(cx - w / 2 - 0.1), Y(0.2), (w + 0.2) * m, 0.2 * m);
  g.strokeStyle = 'rgba(214,230,244,0.5)';
  g.lineWidth = m * 0.01;
  g.beginPath();
  g.moveTo(X(cx - w / 2 - 0.1), Y(0.2));
  g.lineTo(X(cx + w / 2 + 0.1), Y(0.2));
  g.stroke();
}

/** One house front, WALL_LEN x WALL_H metres, painted as seen from the lane (u 0 at the far end). */
function facadeTexture(kind: 'chawl' | 'home'): THREE.CanvasTexture | null {
  const W = 1024;
  const H = Math.round((W * WALL_H) / WALL_LEN);
  const cv = canvas(W, H);
  if (!cv) return null;
  const { c, g } = cv;
  const m = W / WALL_LEN;
  // u: metres from the far end along the lane; y: metres up.
  const U = (z: number): number => (z - L.backZ) * m;
  const Y = (y: number): number => H - y * m;
  const base = kind === 'chawl' ? CHAWL_GREEN : CHAWL_PINK;
  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#3f5a62');
  wall.addColorStop(0.25, base);
  wall.addColorStop(1, kind === 'chawl' ? '#4d7a72' : '#a4706a');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  // Dusk falls off toward the far end.
  const dusk = g.createLinearGradient(0, 0, W, 0);
  dusk.addColorStop(0, 'rgba(20,28,42,0.55)');
  dusk.addColorStop(0.6, 'rgba(20,28,42,0.12)');
  dusk.addColorStop(1, 'rgba(20,28,42,0.25)');
  g.fillStyle = dusk;
  g.fillRect(0, 0, W, H);
  // Rain stains, running down.
  for (let i = 0; i < 70; i += 1) {
    const x = rand(i * 3 + (kind === 'chawl' ? 1 : 500)) * W;
    const y0 = rand(i * 3 + 2) * H * 0.6;
    const len = H * (0.1 + rand(i * 3 + 3) * 0.4);
    const grd = g.createLinearGradient(0, y0, 0, y0 + len);
    grd.addColorStop(0, 'rgba(30,40,46,0.22)');
    grd.addColorStop(1, 'rgba(30,40,46,0)');
    g.fillStyle = grd;
    g.fillRect(x, y0, m * (0.02 + rand(i) * 0.05), len);
  }
  // A plinth of dark wet stone along the foot.
  g.fillStyle = 'rgba(28,32,38,0.85)';
  g.fillRect(0, Y(0.32), W, 0.32 * m);
  // Floor bands and windows on the upper floors.
  for (const fy of [1.95, 3.35, 4.75]) {
    g.fillStyle = 'rgba(30,36,44,0.35)';
    g.fillRect(0, Y(fy + 0.06), W, 0.06 * m);
  }
  const windowAt = (z: number, y: number, w: number, h: number, lit: boolean): void => {
    g.fillStyle = '#2b2a2a';
    g.fillRect(U(z) - (w * m) / 2 - 4, Y(y + h) - 4, w * m + 8, h * m + 8);
    if (lit) {
      const grd = g.createLinearGradient(0, Y(y + h), 0, Y(y));
      grd.addColorStop(0, '#ffd59a');
      grd.addColorStop(1, '#f39a4a');
      g.fillStyle = grd;
    } else {
      g.fillStyle = '#28323f';
    }
    g.fillRect(U(z) - (w * m) / 2, Y(y + h), w * m, h * m);
    // Window bars.
    g.strokeStyle = 'rgba(40,30,24,0.8)';
    g.lineWidth = Math.max(2, m * 0.012);
    for (let k = 1; k < 5; k += 1) {
      const x = U(z) - (w * m) / 2 + (k * w * m) / 5;
      g.beginPath();
      g.moveTo(x, Y(y + h));
      g.lineTo(x, Y(y));
      g.stroke();
    }
  };
  const balcony = (z0: number, z1: number, y: number, seed: number): void => {
    g.fillStyle = 'rgba(38,40,44,0.9)';
    g.fillRect(U(z0), Y(y + 0.05), (z1 - z0) * m, 0.06 * m);
    g.strokeStyle = 'rgba(38,40,44,0.9)';
    g.lineWidth = Math.max(2, m * 0.01);
    for (let z = z0; z <= z1; z += 0.09) {
      g.beginPath();
      g.moveTo(U(z), Y(y + 0.05));
      g.lineTo(U(z), Y(y + 0.75));
      g.stroke();
    }
    g.fillRect(U(z0), Y(y + 0.78), (z1 - z0) * m, 0.04 * m);
    // Laundry on a line: saris and shirts in colours.
    const cols = ['#d94f6b', '#f2b134', '#3d7bc4', '#f4ebd8', '#7b4fa2', '#e0783c', '#2f8f6b'];
    g.strokeStyle = 'rgba(30,30,30,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(U(z0), Y(y + 1.05));
    g.lineTo(U(z1), Y(y + 1.05));
    g.stroke();
    for (let z = z0 + 0.1; z < z1 - 0.15; z += 0.22 + rand(seed + z * 10) * 0.12) {
      const w = 0.14 + rand(seed + z * 7) * 0.16;
      const h = 0.3 + rand(seed + z * 3) * 0.45;
      g.fillStyle = cols[Math.floor(rand(seed + z * 13) * cols.length)];
      g.fillRect(U(z), Y(y + 1.05), w * m, h * m);
      z += w;
    }
  };
  if (kind === 'chawl') {
    for (const [fy, seed] of [[2.05, 11], [3.45, 23]] as const) {
      for (const z of [-2.2, -1.3, -0.4, 0.5, 1.3]) windowAt(z, fy + 0.25, 0.5, 0.75, rand(seed + z * 5) > 0.3);
      balcony(-2.5, -1.0, fy, seed);
    }
    for (const z of [-2.2, -1.2, -0.2, 0.8]) windowAt(z, 4.95, 0.45, 0.35, rand(z * 9 + 3) > 0.5);
    // The tea stall's opening at street level, warm inside, shelves of glasses and jars, packet strips hanging.
    const z0 = -0.6;
    const z1 = 0.75;
    const inside = g.createLinearGradient(0, Y(1.75), 0, Y(0.3));
    inside.addColorStop(0, '#3b2516');
    inside.addColorStop(1, '#8a4b22');
    g.fillStyle = inside;
    g.fillRect(U(z0), Y(1.75), (z1 - z0) * m, 1.45 * m);
    const glow = g.createRadialGradient(U(0.1), Y(1.2), 0, U(0.1), Y(1.2), 0.9 * m);
    glow.addColorStop(0, 'rgba(255,200,110,0.65)');
    glow.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = glow;
    g.fillRect(U(z0), Y(1.75), (z1 - z0) * m, 1.45 * m);
    for (const sy of [1.2, 1.5]) {
      g.fillStyle = 'rgba(70,40,20,0.95)';
      g.fillRect(U(z0 + 0.05), Y(sy), (z1 - z0 - 0.1) * m, 0.03 * m);
      for (let z = z0 + 0.12; z < z1 - 0.1; z += 0.1) {
        g.fillStyle = rand(z * 31 + sy) > 0.5 ? 'rgba(230,240,245,0.75)' : 'rgba(220,150,60,0.85)';
        g.fillRect(U(z), Y(sy + 0.12), 0.05 * m, 0.12 * m);
      }
    }
    const strips = ['#e2557a', '#f6c700', '#2d6fb5', '#e07856', '#3f7a4a'];
    for (let i = 0; i < 9; i += 1) {
      g.fillStyle = strips[i % strips.length];
      const z = z0 + 0.08 + i * 0.15;
      for (let k = 0; k < 5; k += 1) g.fillRect(U(z), Y(1.72 - k * 0.09), 0.08 * m, 0.075 * m);
    }
    // The stall's painted name board.
    g.fillStyle = '#c2412d';
    g.fillRect(U(z0 - 0.05), Y(2.0), (z1 - z0 + 0.1) * m, 0.2 * m);
    g.fillStyle = CREAM;
    for (let i = 0; i < 7; i += 1) g.fillRect(U(z0 + 0.08 + i * 0.18), Y(1.93), 0.1 * m, 0.06 * m);
  } else {
    for (const [fy, seed] of [[2.05, 41], [3.45, 53]] as const) {
      for (const z of [-2.15, -1.05, 0.05, 1.05]) windowAt(z, fy + 0.25, 0.55, 0.75, rand(seed + z * 7) > 0.25);
      balcony(0.3, 1.5, fy, seed);
    }
    // The family's own window at street level, warm and lit.
    windowAt(-0.9, 0.85, 0.6, 0.75, true);
    // The doorway: a carved frame of dark teak (the door itself is a panel that opens).
    const D = L.door;
    g.fillStyle = '#4a2a16';
    g.fillRect(U(D.z) - ((D.w / 2 + 0.1) * m), Y(D.h + 0.14), (D.w + 0.2) * m, (D.h + 0.14) * m);
    g.fillStyle = '#2a1608';
    g.fillRect(U(D.z) - (D.w / 2) * m, Y(D.h), D.w * m, D.h * m);
    // The step, with its rangoli.
    g.fillStyle = 'rgba(190,180,168,0.95)';
    g.fillRect(U(D.z) - ((D.w / 2 + 0.2) * m), Y(0.14), (D.w + 0.4) * m, 0.14 * m);
    // A blue enamel lamp bracket's plate and a small shrine niche beside the door.
    g.fillStyle = '#d8b06a';
    g.fillRect(U(D.z + D.w / 2 + 0.25), Y(1.55), 0.18 * m, 0.24 * m);
    g.fillStyle = '#f2932b';
    g.beginPath();
    g.arc(U(D.z + D.w / 2 + 0.34), Y(1.41), 0.025 * m, 0, Math.PI * 2);
    g.fill();
  }
  // Damp near the ground.
  const damp = g.createLinearGradient(0, Y(1.0), 0, H);
  damp.addColorStop(0, 'rgba(18,24,30,0)');
  damp.addColorStop(1, 'rgba(18,24,30,0.4)');
  g.fillStyle = damp;
  g.fillRect(0, Y(1.0), W, 1.0 * m);
  return texture(c);
}

/** Wet basalt setts, in rows, slick with rain; 2 x 2 metres, repeating. */
function groundTexture(): THREE.CanvasTexture | null {
  const S = 512;
  const cv = canvas(S, S);
  if (!cv) return null;
  const { c, g } = cv;
  g.fillStyle = ASPHALT;
  g.fillRect(0, 0, S, S);
  const rows = 10;
  const rh = S / rows;
  for (let r = 0; r < rows; r += 1) {
    const off = (r % 2) * rh * 0.6;
    for (let x = -rh; x < S + rh; x += rh * 1.2) {
      const id = r * 37 + Math.round(x);
      const shade = 0.75 + rand(id) * 0.3;
      const col = new THREE.Color(BASALT).multiplyScalar(shade);
      g.fillStyle = `#${col.getHexString()}`;
      g.beginPath();
      g.roundRect(x + off + 3, r * rh + 3, rh * 1.2 - 6, rh - 6, 6);
      g.fill();
      // A wet sheen on top.
      g.fillStyle = `rgba(190,206,226,${(0.06 + rand(id + 1) * 0.08).toFixed(3)})`;
      g.beginPath();
      g.ellipse(x + off + rh * 0.55, r * rh + rh * 0.4, rh * 0.35, rh * 0.15, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Water standing in the joints and in shallow dips.
  for (let i = 0; i < 6; i += 1) {
    const x = rand(i * 4 + 1) * S;
    const y = rand(i * 4 + 2) * S;
    const grd = g.createRadialGradient(x, y, 0, x, y, S * 0.12);
    grd.addColorStop(0, 'rgba(70,96,122,0.45)');
    grd.addColorStop(1, 'rgba(70,96,122,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }
  const t = texture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The floodwater over the lane: dark, wind-streaked, a few highlights; 2 x 2 metres, repeating. */
function floodTexture(): THREE.CanvasTexture | null {
  const S = 256;
  const cv = canvas(S, S);
  if (!cv) return null;
  const { c, g } = cv;
  g.fillStyle = 'rgba(30,52,66,0.9)';
  g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let i = 0; i < 40; i += 1) {
    const x = rand(i * 3 + 500) * S;
    const y = rand(i * 3 + 501) * S;
    const len = 10 + rand(i * 3 + 502) * 30;
    g.strokeStyle = `rgba(190,214,232,${(0.08 + rand(i + 503) * 0.14).toFixed(3)})`;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y);
    g.stroke();
  }
  const t = texture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The kirana shop's rolling shutter: corrugated, grey-blue, a rust stain and a painted shop name. */
function shutterTexture(label = 'KIRANA'): THREE.CanvasTexture | null {
  const cv = canvas(256, 256);
  if (!cv) return null;
  const { c, g } = cv;
  for (let y = 0; y < 256; y += 8) {
    const grd = g.createLinearGradient(0, y, 0, y + 8);
    grd.addColorStop(0, '#8d98a6');
    grd.addColorStop(0.5, '#6e7a88');
    grd.addColorStop(1, '#55606c');
    g.fillStyle = grd;
    g.fillRect(0, y, 256, 8);
  }
  const rust = g.createRadialGradient(60, 230, 0, 60, 230, 90);
  rust.addColorStop(0, 'rgba(140,72,34,0.55)');
  rust.addColorStop(1, 'rgba(140,72,34,0)');
  g.fillStyle = rust;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(30,40,56,0.85)';
  g.fillRect(40, 70, 176, 44);
  g.fillStyle = '#f2c23a';
  g.font = '700 30px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 128, 93);
  return texture(c);
}

/** The municipal warning board: "सावधान ! खड्डा" in red on white, a red rim, the corporation's line under it. */
function boardTexture(): THREE.CanvasTexture | null {
  const cv = canvas(512, 320);
  if (!cv) return null;
  const { c, g } = cv;
  g.fillStyle = '#f4f2ea';
  g.fillRect(0, 0, 512, 320);
  g.strokeStyle = '#c8242a';
  g.lineWidth = 22;
  g.strokeRect(11, 11, 490, 298);
  g.fillStyle = '#c8242a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 92px "Noto Sans Devanagari", "Mangal", "Nirmala UI", sans-serif';
  g.fillText('सावधान !', 256, 120);
  g.font = '700 78px "Noto Sans Devanagari", "Mangal", "Nirmala UI", sans-serif';
  g.fillText('खड्डा', 256, 222);
  g.fillStyle = 'rgba(40,40,48,0.8)';
  g.font = '600 22px sans-serif';
  g.fillText('MUNICIPAL CORPORATION', 256, 285);
  return texture(c);
}

/** A soft round glow, for lamps and the pools of light under them. */
function glowTexture(): THREE.CanvasTexture | null {
  const cv = canvas(128, 128);
  if (!cv) return null;
  const { c, g } = cv;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}

/** The rangoli on the home's step: a ring of petals in colour. */
function rangoliTexture(): THREE.CanvasTexture | null {
  const cv = canvas(256, 256);
  if (!cv) return null;
  const { c, g } = cv;
  const C = 128;
  const ring = (r: number, n: number, col: string, size: number): void => {
    g.fillStyle = col;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      g.beginPath();
      g.ellipse(C + Math.cos(a) * r, C + Math.sin(a) * r, size, size * 0.5, a, 0, Math.PI * 2);
      g.fill();
    }
  };
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.beginPath();
  g.arc(C, C, 120, 0, Math.PI * 2);
  g.fill();
  ring(96, 16, '#e2557a', 18);
  ring(64, 12, MARIGOLD, 16);
  ring(36, 8, '#2d6fb5', 12);
  g.fillStyle = '#d94f2b';
  g.beginPath();
  g.arc(C, C, 14, 0, Math.PI * 2);
  g.fill();
  return texture(c);
}

// ── Pieces ─────────────────────────────────────────────────────────────

/** A standing figure in her own frame, built facing +Z (toward the reader): kurta or sari, head, arms. */
function standingFigure(opts: { height: number; cloth: number; trim: number; skin: number; hair: number; name: string }): THREE.Group {
  const f = new THREE.Group();
  const k = opts.height / 1.6;
  const cloth = std(opts.cloth, 0.85);
  const skin = std(opts.skin, 0.7);
  const legs = cap(0.16 * k, 0.6 * k, cloth);
  legs.position.y = 0.46 * k;
  f.add(legs);
  const body = cap(0.15 * k, 0.42 * k, cloth);
  body.position.y = 1.06 * k;
  f.add(body);
  const sash = box(0.08 * k, 0.62 * k, 0.33 * k, std(opts.trim, 0.8));
  sash.position.set(0.04 * k, 1.06 * k, 0.04 * k);
  sash.rotation.z = 0.45;
  f.add(sash);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1 * k, 16, 12), skin);
  head.position.y = 1.45 * k;
  f.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.105 * k, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), std(opts.hair, 0.6));
  hair.position.y = 1.47 * k;
  f.add(hair);
  for (const side of [-1, 1]) {
    const arm = cap(0.04 * k, 0.42 * k, cloth);
    arm.position.set(side * 0.2 * k, 1.05 * k, 0);
    arm.rotation.z = side * 0.12;
    arm.name = `${opts.name}-arm-${side > 0 ? 'L' : 'R'}`;
    f.add(arm);
  }
  f.name = opts.name;
  return f;
}

export interface MonsoonLaneRoom {
  update(seconds: number): void;
  resize(width: number, height: number): void;
  /** Her start: origin on the floor (stage space), heading, metres per world unit. */
  setBody(origin: THREE.Vector3, heading: number, metre: number): void;
}

export function buildMonsoonLaneRoom(
  _ctx: SceneWorldContext,
  stage: THREE.Object3D,
  variant: MonsoonLaneVariant = 'showers',
): MonsoonLaneRoom {
  // High tide is the flooded lane later the same night: everything the flood has, and the sea.
  const tide = variant === 'tide';
  const flooded = variant === 'flooded' || tide;
  const world = new THREE.Group();
  world.matrixAutoUpdate = true;
  stage.add(world);
  const glowTex = glowTexture();

  // ── The ground: wet setts the length of the lane. ──
  const gTex = groundTexture();
  const groundW = 12;
  const groundD = WALL_LEN + 6;
  if (gTex) gTex.repeat.set(groundW / 1.6, groundD / 1.6);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundW, groundD).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
    fog: false, map: gTex ?? undefined, color: gTex ? 0xd8dde6 : ASPHALT, roughness: 0.55, metalness: 0.05,
  }));
  ground.position.set(0, 0, L.backZ + groundD / 2 - 0.2);
  ground.renderOrder = -3;
  world.add(ground);

  // ── The far end of the lane. ──
  const backTex = backdropTexture(variant);
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(BACK_W, BACK_H), new THREE.MeshBasicMaterial({
    fog: false, map: backTex ?? undefined, color: backTex ? 0xffffff : 0x3e4c63,
  }));
  backdrop.position.set(0, BACK_H / 2, L.backZ);
  backdrop.renderOrder = -4;
  world.add(backdrop);

  // ── The two house fronts. ──
  const front = (kind: 'chawl' | 'home', side: -1 | 1): THREE.Mesh => {
    const tex = facadeTexture(kind);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WALL_LEN, WALL_H), new THREE.MeshStandardMaterial({
      // At night in the flood, the fronts lie in a cold blue dark.
      fog: false, map: tex ?? undefined, color: tex ? (flooded ? 0xa3aec4 : 0xffffff) : (kind === 'chawl' ? CHAWL_GREEN : CHAWL_PINK), roughness: 0.95,
    }));
    // Facing the lane. The painting runs from the far end (left) toward the reader (right); the
    // left-hand front's plane runs the other way, so its painting is mirrored back.
    mesh.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    if (side < 0 && tex) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.repeat.x = -1;
      tex.offset.x = 1;
    }
    mesh.position.set(side * L.wallX, WALL_H / 2, (L.backZ + L.nearZ) / 2);
    world.add(mesh);
    return mesh;
  };
  front('chawl', -1);
  front('home', 1);

  // ── The tea stall's tarpaulin, sagging over the opening, and its counter (closed up in the flood). ──
  if (!flooded) {
    // A flat sheet out from the wall over the counter, sagging between its ropes and at its outer edge.
    const tarpGeo = new THREE.PlaneGeometry(0.62, 1.75, 6, 12).rotateX(-Math.PI / 2);
    const pos = tarpGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, -0.09 * (1 - (z / 0.875) ** 2) * ((x + 0.31) / 0.62));
    }
    tarpGeo.computeVertexNormals();
    const tarp = new THREE.Mesh(tarpGeo, new THREE.MeshStandardMaterial({
      fog: false, color: TARP_BLUE, roughness: 0.6, side: THREE.DoubleSide,
    }));
    // From the wall, sloping down toward the lane.
    tarp.rotation.z = -0.38;
    tarp.position.set(-L.wallX + 0.29, 1.98, 0.08);
    world.add(tarp);
    const counter = box(0.36, 0.9, 1.25, std(0x6e4428, 0.8));
    counter.position.set(-L.wallX + 0.2, 0.45, 0.08);
    world.add(counter);
    const top = box(0.4, 0.04, 1.3, std(0x9a6a3e, 0.7));
    top.position.set(-L.wallX + 0.2, 0.92, 0.08);
    world.add(top);
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.16, 14), std(0xb8b8b4, 0.35));
    kettle.position.set(-L.wallX + 0.24, 1.02, -0.18);
    world.add(kettle);
    const stove = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), std(0x2a2a2a, 0.6));
    stove.position.set(-L.wallX + 0.24, 0.965, -0.18);
    world.add(stove);
    for (let i = 0; i < 4; i += 1) {
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.07, 10), new THREE.MeshStandardMaterial({
        fog: false, color: 0xe8c48a, roughness: 0.2, transparent: true, opacity: 0.8,
      }));
      glass.position.set(-L.wallX + 0.22, 0.975, 0.18 + i * 0.07);
      world.add(glass);
    }
  }

  // ── The home: its door (a panel that opens), the toran over it, the rangoli on its step, the family. ──
  const D = L.door;
  const home = new THREE.Group();
  home.name = MONSOON_LANE_PIVOTS.home;
  home.userData.open = 0;
  world.add(home);
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(D.w, D.h), new THREE.MeshBasicMaterial({
    fog: false, color: 0xffc27a, transparent: true, opacity: 0,
  }));
  inside.rotation.y = -Math.PI / 2;
  inside.position.set(L.wallX - 0.004, D.h / 2, D.z);
  home.add(inside);
  const hinge = new THREE.Group();
  hinge.position.set(L.wallX - 0.02, 0, D.z + D.w / 2);
  home.add(hinge);
  const doorMat = std(0x2f7a55, 0.6);
  const door = box(0.05, D.h - 0.02, D.w - 0.02, doorMat);
  door.position.set(0, D.h / 2, -D.w / 2);
  hinge.add(door);
  for (const dy of [0.5, 1.35]) {
    const panel = box(0.012, 0.55, D.w * 0.7, std(0x23603f, 0.6));
    panel.position.set(-0.03, dy, -D.w / 2);
    hinge.add(panel);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), std(0xd8b06a, 0.3));
  knob.position.set(-0.05, 1.0, -D.w + 0.1);
  hinge.add(knob);
  // The marigold toran: strings of flowers swagged across the top of the door, mango leaves between.
  const marigold = std(MARIGOLD, 0.7);
  const leafMat = std(LEAF, 0.7);
  for (let s = 0; s < 3; s += 1) {
    for (let i = 0; i <= 14; i += 1) {
      const u = i / 14;
      const z = D.z - D.w / 2 - 0.06 + u * (D.w + 0.12);
      const y = D.h + 0.1 - 0.12 * Math.sin(u * Math.PI) - s * 0.0;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), s === 1 ? std(0xe06a1a, 0.7) : marigold);
      fl.position.set(L.wallX - 0.05 - s * 0.012, y - s * 0.045 * Math.sin(u * Math.PI), z);
      home.add(fl);
    }
  }
  for (let i = 0; i < 7; i += 1) {
    const lf = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.14, 4), leafMat);
    lf.rotation.x = Math.PI;
    lf.position.set(L.wallX - 0.05, D.h + 0.0, D.z - D.w / 2 + 0.06 + i * ((D.w - 0.12) / 6));
    home.add(lf);
  }
  // Hanging marigold strings at the sides.
  for (const zs of [D.z - D.w / 2 - 0.06, D.z + D.w / 2 + 0.06]) {
    for (let i = 0; i < 9; i += 1) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), marigold);
      fl.position.set(L.wallX - 0.05, D.h + 0.05 - i * 0.07, zs);
      home.add(fl);
    }
  }
  const rTex = rangoliTexture();
  const rangoli = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    fog: false, map: rTex ?? undefined, transparent: true, depthWrite: false, color: rTex ? 0xffffff : MARIGOLD,
  }));
  rangoli.position.set(L.wallX - 0.24, 0.004, D.z);
  // In the flood the rangoli is on the raised doorstep (built by `buildFlood`).
  if (flooded) rangoli.position.set(L.wallX - 0.14, 0.184, D.z);
  rangoli.renderOrder = -2;
  home.add(rangoli);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    fog: false, map: glowTex ?? undefined, color: 0xffb862, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  spill.position.set(L.wallX - 0.6, flooded ? 0.008 : 0.006, D.z);
  spill.renderOrder = -1;
  home.add(spill);
  // The family: her mother in a sari, and her little brother, who waves.
  const mother = standingFigure({ height: 1.55, cloth: 0xb0303e, trim: 0xf2b134, skin: 0x8a5a3c, hair: 0x15100c, name: 'monsoon-mother' });
  // In the flood, the little sister in her pink frock (the game's Level 2 family).
  const brother = standingFigure({
    height: 1.05, cloth: flooded ? 0xd9577a : 0x2d6fb5, trim: 0xf4ebd8, skin: 0x8f5e3e, hair: 0x15100c, name: 'monsoon-brother',
  });
  const family = new THREE.Group();
  family.add(mother, brother);
  mother.position.set(0, 0, 0);
  brother.position.set(0.05, 0, 0.42);
  // Facing her across the lane, a little toward the reader.
  mother.rotation.y = -Math.PI / 2 + 0.5;
  brother.rotation.y = -Math.PI / 2 + 0.6;
  family.position.set(L.wallX - 0.3, 0, D.z - 0.05);
  family.visible = false;
  home.add(family);

  // ── The street lights. ──
  const lamps: { group: THREE.Group; glow: THREE.Sprite; bulb: THREE.Mesh | null; pool: THREE.Mesh | null; on: number }[] = [];
  LAMPS.forEach((lp, i) => {
    const g = new THREE.Group();
    g.name = MONSOON_LANE_PIVOTS.lamp(i);
    g.userData.on = 0;
    world.add(g);
    let bulb: THREE.Mesh | null = null;
    let pool: THREE.Mesh | null = null;
    if (lp.kind === 'wall') {
      const side = Math.sign(lp.x);
      const arm = box(ARM + 0.02, 0.025, 0.025, std(0x1f242c, 0.5));
      arm.position.set(lp.x - (side * ARM) / 2, lp.y + 0.1, lp.z);
      g.add(arm);
      const plate = box(0.02, 0.18, 0.1, std(0x1f242c, 0.5));
      plate.position.set(lp.x - side * 0.005, lp.y + 0.1, lp.z);
      g.add(plate);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 14, 1, true), std(0x2a313b, 0.5));
      head.position.set(lp.x - side * ARM, lp.y + 0.06, lp.z);
      g.add(head);
      bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ fog: false, color: 0x5a5e66 }));
      bulb.position.set(lp.x - side * ARM, lp.y + 0.02, lp.z);
      g.add(bulb);
      pool = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
        fog: false, map: glowTex ?? undefined, color: SODIUM, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      pool.position.set(lp.x - side * (ARM + 0.15), 0.003, lp.z);
      pool.renderOrder = -1;
      g.add(pool);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex ?? undefined, color: SODIUM_SOFT, transparent: true, depthWrite: false, fog: false, opacity: 0, blending: THREE.AdditiveBlending,
    }));
    glow.position.set(lp.kind === 'wall' ? lp.x - Math.sign(lp.x) * ARM : lp.x - Math.sign(lp.x) * 0.18, lp.y + (lp.kind === 'wall' ? 0.02 : 0.13), lp.z + 0.02);
    glow.scale.setScalar(0.9 * lp.s);
    g.add(glow);
    lamps.push({ group: g, glow, bulb, pool, on: 0 });
  });

  // ── The gutter along the family's wall, running with rain. ──
  const G = L.gutter;
  const gutter = new THREE.Mesh(new THREE.PlaneGeometry(G.half * 2, G.z1 - G.z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
    fog: false, color: 0x4f6f8c, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9,
  }));
  gutter.position.set(G.x, G.y - 0.008, (G.z0 + G.z1) / 2);
  world.add(gutter);
  const kerb = box(0.06, 0.07, G.z1 - G.z0, std(0x5d636b, 0.9));
  kerb.position.set(G.x - G.half - 0.03, 0.035, (G.z0 + G.z1) / 2);
  world.add(kerb);
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i += 1) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      fog: false, color: 0xdfeaf4, transparent: true, opacity: 0, depthWrite: false,
    }));
    r.renderOrder = -1;
    world.add(r);
    ripples.push(r);
  }

  // ── The chair: in front of her, a little to her right, its back toward her. ──
  {
    const C = L.chair;
    const chair = new THREE.Group();
    const wood = std(0x8a5a32, 0.7);
    const dark = std(0x5e3a1e, 0.75);
    const post = 0.034;
    const zBack = C.z;
    const zFar = C.z + C.depth;
    for (const sx of [-1, 1]) {
      const back = box(post, C.top, post, dark);
      back.position.set(C.x + sx * C.halfWidth, C.top / 2, zBack);
      chair.add(back);
      const leg = box(post, C.seatY, post, dark);
      leg.position.set(C.x + sx * C.halfWidth, C.seatY / 2, zFar);
      chair.add(leg);
      const rung = box(0.02, 0.022, C.depth, wood);
      rung.position.set(C.x + sx * C.halfWidth, 0.16, (zBack + zFar) / 2);
      chair.add(rung);
    }
    const rail = box(2 * C.halfWidth + post, 0.05, 0.03, wood);
    rail.position.set(C.x, C.top - 0.025, zBack);
    chair.add(rail);
    const slat = box(2 * C.halfWidth, 0.04, 0.018, wood);
    slat.position.set(C.x, 0.7, zBack);
    chair.add(slat);
    const seat = box(2 * C.halfWidth + post, 0.035, C.depth + post, std(0xb88a52, 0.8));
    seat.position.set(C.x, C.seatY, (zBack + zFar) / 2);
    chair.add(seat);
    world.add(chair);
  }

  // ── Rain through the whole lane. ──
  const DROPS = flooded ? 560 : 360;
  const rainPos = new Float32Array(DROPS * 6);
  const drops: { x: number; y: number; z: number; v: number }[] = [];
  for (let i = 0; i < DROPS; i += 1) {
    drops.push({ x: -L.wallX + rand(i * 3 + 900) * L.wallX * 2, y: rand(i * 3 + 901) * 4.2, z: L.backZ + rand(i * 3 + 902) * (WALL_LEN - 0.4), v: (flooded ? 7 : 5.5) + rand(i) * 2 });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
    fog: false, color: 0xcfe0f2, transparent: true, opacity: 0.32, depthWrite: false,
  }));
  rain.frustumCulled = false;
  rain.renderOrder = 4;
  world.add(rain);

  const flood = flooded ? buildFlood(world, glowTex, home, family, mother, tide) : null;
  const sea = tide ? buildTide(world, glowTex, home) : null;

  let placed = false;
  const layRain = (seconds: number): void => {
    for (let i = 0; i < DROPS; i += 1) {
      const d = drops[i];
      const y = ((((d.y - seconds * d.v) % 4.2) + 4.2) % 4.2) + 0.02;
      // Driven slantwise by the wind, in the flood.
      const slant = flooded ? 0.13 : 0.04;
      const x = d.x - (4.2 - y) * slant;
      rainPos[i * 6] = x;
      rainPos[i * 6 + 1] = y;
      rainPos[i * 6 + 2] = d.z;
      rainPos[i * 6 + 3] = x - 0.012 * (flooded ? 3 : 1);
      rainPos[i * 6 + 4] = y - 0.13;
      rainPos[i * 6 + 5] = d.z;
    }
    rainGeo.attributes.position.needsUpdate = true;
    // Drops ringing the gutter.
    ripples.forEach((r, i) => {
      const cycle = seconds * 1.1 + i * 0.37;
      const ph = cycle - Math.floor(cycle);
      const id = Math.floor(cycle) * 11 + i;
      r.position.set(G.x + (rand(id) - 0.5) * G.half * 1.4, G.y, G.z0 + rand(id + 0.5) * (G.z1 - G.z0));
      r.scale.setScalar(0.01 + ph * 0.05);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - ph);
    });
  };

  const layLamps = (seconds: number): void => {
    lamps.forEach((lp, i) => {
      const on = Math.max(0, Math.min(1, Number(lp.group.userData.on) || 0));
      // A sodium lamp flickers as it strikes, then holds.
      const flicker = on > 0 && on < 1 ? 0.6 + 0.4 * Math.abs(Math.sin(seconds * 37 + i)) : 1;
      const k = on * flicker;
      (lp.glow.material as THREE.SpriteMaterial).opacity = 0.95 * k;
      if (lp.bulb) (lp.bulb.material as THREE.MeshBasicMaterial).color.set(k > 0.05 ? 0xffd28a : 0x5a5e66);
      if (lp.pool) (lp.pool.material as THREE.MeshBasicMaterial).opacity = 0.32 * k;
    });
  };

  const layHome = (seconds: number): void => {
    const open = Math.max(0, Math.min(1, Number(home.userData.open) || 0));
    hinge.rotation.y = -open * 1.75;
    (inside.material as THREE.MeshBasicMaterial).opacity = Math.min(1, open * 1.6);
    (spill.material as THREE.MeshBasicMaterial).opacity = 0.55 * open;
    family.visible = open > 0.2;
    const step = Math.max(0, Math.min(1, (open - 0.2) / 0.8));
    if (flood) {
      // In the flood they stay on the raised doorstep behind the sandbags, the lantern lit.
      family.position.set(L.wallX - 0.2 - 0.08 * step, FLOOD.stepH, D.z + 0.05);
      flood.lantern(open);
    } else {
      // Out of the door and a few steps into the lane, toward her.
      family.position.x = L.wallX - 0.1 - 0.55 * step;
      family.position.z = D.z + 0.45 * step;
    }
    // The little brother waves.
    const arm = brother.getObjectByName('monsoon-brother-arm-R');
    if (arm) {
      arm.rotation.z = -0.12 - step * (2.4 + 0.35 * Math.sin(seconds * 7));
      arm.position.y = (1.05 + 0.18 * step) * (1.05 / 1.6);
    }
  };

  return {
    update(seconds: number): void {
      if (!placed) return;
      layRain(seconds);
      layLamps(seconds);
      layHome(seconds);
      flood?.update(seconds);
      sea?.update(seconds);
    },
    resize(): void {
      // Everything is in her frame; `setBody` re-places it after every resize.
    },
    setBody(origin: THREE.Vector3, heading: number, metre: number): void {
      placed = true;
      world.position.copy(origin);
      world.rotation.set(0, heading, 0);
      world.scale.setScalar(metre);
      layRain(0);
      layLamps(0);
      layHome(0);
      flood?.update(0);
      sea?.update(0);
    },
  };
}

// ── The Flooded Lane ───────────────────────────────────────────────────

/** The flood's dimensions, metres in her frame. */
const FLOOD = Object.freeze({
  /** The water's surface over the lane (it lies on the setts: her real feet always show). */
  y: 0.004,
  /** The raised doorstep before the home's door, and the sandbag wall in front of it. */
  stepH: 0.18,
  stepDepth: 0.3,
  /** The kirana shop's opening in the left-hand wall: its middle along the lane, its width, the shutter's bottom edge. */
  shop: Object.freeze({ z: -1.15, w: 1.25, h: 2.1, shutterBottom: 1.05 }),
  /** The warning board on the family's wall. */
  board: Object.freeze({ z: -1.2, y: 1.45, w: 0.62, h: 0.39 }),
  /** Where the debris drifts down the lane: either side of the lane, clear of her. */
  driftX: [-0.98, 0.9, -0.82, 0.98],
});

interface FloodParts {
  update(seconds: number): void;
  /** The hurricane lantern, 0 dark .. 1 lit, with the door. */
  lantern(open: number): void;
}

/**
 * The flood's own pieces (see the header): the water over the lane, the
 * lightning, the kirana shop, the warning board, the doorstep and sandbags,
 * the lantern, the debris drifting down the lane.
 */
function buildFlood(
  world: THREE.Group, glowTex: THREE.Texture | null, home: THREE.Group, family: THREE.Group, mother: THREE.Group, tide = false,
): FloodParts {
  const D = L.door;

  // ── The water over the whole lane, the rain ringing it. ──
  const fTex = floodTexture();
  if (fTex) fTex.repeat.set((L.wallX * 2) / 2, WALL_LEN / 2);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(L.wallX * 2, WALL_LEN).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    fog: false, map: fTex ?? undefined, color: fTex ? 0xffffff : 0x1e3442, transparent: true, opacity: 0.88, depthWrite: false,
  }));
  water.position.set(0, FLOOD.y, (L.backZ + L.nearZ) / 2);
  water.renderOrder = -2.5;
  world.add(water);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i += 1) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
      fog: false, color: 0xd6e6f4, transparent: true, opacity: 0, depthWrite: false,
    }));
    r.renderOrder = -1;
    world.add(r);
    rings.push(r);
  }

  // ── Lightning over the far end. ──
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(BACK_W, BACK_H * 0.6), new THREE.MeshBasicMaterial({
    fog: false, color: 0xc8d8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  flash.position.set(0, BACK_H * 0.7, L.backZ + 0.02);
  flash.renderOrder = -3;
  world.add(flash);

  // ── The kirana shop: its opening lit warm, the rolling shutter half down, the bulb swinging. ──
  const S = FLOOD.shop;
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.shutterBottom), new THREE.MeshBasicMaterial({ fog: false, color: 0x7a5232 }));
  inside.rotation.y = Math.PI / 2;
  inside.position.set(-L.wallX + 0.006, S.shutterBottom / 2, S.z);
  world.add(inside);
  // Shelves of tins and packets inside, in the lamplight.
  for (let r = 0; r < 3; r += 1) {
    const shelf = box(0.02, 0.025, S.w * 0.9, std(0x4a3020, 0.8));
    shelf.position.set(-L.wallX + 0.02, 0.3 + r * 0.26, S.z);
    world.add(shelf);
    for (let i = 0; i < 9; i += 1) {
      const col = [0xd94f2b, 0xf2b134, 0x2d6fb5, 0x3e8e5e][(i + r) % 4];
      const tin = box(0.03, 0.12, 0.08, std(col, 0.6));
      tin.position.set(-L.wallX + 0.03, 0.375 + r * 0.26, S.z - S.w * 0.4 + i * (S.w * 0.8) / 8);
      world.add(tin);
    }
  }
  // At high tide the shop is the fish shop, shuttered against the sea.
  const shTex = shutterTexture(tide ? 'FISH' : 'KIRANA');
  const shutter = new THREE.Mesh(new THREE.PlaneGeometry(S.w + 0.06, S.h - S.shutterBottom), new THREE.MeshStandardMaterial({
    fog: false, map: shTex ?? undefined, color: shTex ? 0xb4bccb : 0x6e7a88, roughness: 0.5, metalness: 0.3,
  }));
  shutter.rotation.y = Math.PI / 2;
  shutter.position.set(-L.wallX + 0.012, S.shutterBottom + (S.h - S.shutterBottom) / 2, S.z);
  world.add(shutter);
  const lip = box(0.05, 0.03, S.w + 0.06, std(0x3c434c, 0.5));
  lip.position.set(-L.wallX + 0.03, S.shutterBottom, S.z);
  world.add(lip);
  const bulb = new THREE.Group();
  bulb.position.set(-L.wallX + 0.2, S.shutterBottom - 0.02, S.z + 0.1);
  const cord = box(0.004, 0.18, 0.004, std(0x1a1a1a, 0.5));
  cord.position.y = -0.09;
  bulb.add(cord);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ fog: false, color: 0xffe0a0 }));
  glass.position.y = -0.2;
  bulb.add(glass);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex ?? undefined, color: 0xffc070, transparent: true, opacity: 0.85, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  halo.position.y = -0.2;
  halo.scale.setScalar(0.5);
  bulb.add(halo);
  world.add(bulb);

  // ── The warning board on the family's wall (a lifebuoy hangs there at high tide, `buildTide`). ──
  const bTex = tide ? null : boardTexture();
  const B = FLOOD.board;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), new THREE.MeshStandardMaterial({
    fog: false, map: bTex ?? undefined, color: bTex ? 0xd8dce6 : 0xf4f2ea, roughness: 0.6,
  }));
  board.rotation.y = -Math.PI / 2;
  board.position.set(L.wallX - 0.012, B.y, B.z);
  board.visible = !tide;
  world.add(board);
  for (const dz of tide ? [] : [-B.w * 0.4, B.w * 0.4]) {
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), std(0x8a8f96, 0.4));
    bolt.position.set(L.wallX - 0.016, B.y + B.h * 0.42, B.z + dz);
    world.add(bolt);
  }

  // ── The raised doorstep, and the sandbag wall in front of it. ──
  const stepMesh = box(FLOOD.stepDepth, FLOOD.stepH, D.w + 0.3, std(0x6d6a66, 0.9));
  stepMesh.position.set(L.wallX - FLOOD.stepDepth / 2, FLOOD.stepH / 2, D.z);
  home.add(stepMesh);
  const sack = std(0xa8916a, 0.95);
  const sackDark = std(0x8c7754, 0.95);
  for (let row = 0; row < 2; row += 1) {
    const n = 5 - row;
    for (let i = 0; i < n; i += 1) {
      const bag = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), (i + row) % 2 ? sack : sackDark);
      bag.scale.set(0.11, 0.065, 0.2);
      bag.position.set(L.wallX - FLOOD.stepDepth - 0.1, 0.06 + row * 0.11, D.z - ((n - 1) * 0.36) / 2 + i * 0.36);
      bag.rotation.y = (rand(i * 7 + row) - 0.5) * 0.3;
      home.add(bag);
    }
  }

  // ── The hurricane lantern, in Aai's hand. ──
  const lantern = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.13, 10, 1, true), std(0x2b2f36, 0.5));
  lantern.add(frame);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ fog: false, color: 0x5a4a30 }));
  lantern.add(flame);
  const lglow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex ?? undefined, color: 0xffb455, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  lglow.scale.setScalar(0.9);
  lantern.add(lglow);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.004, 6, 16, Math.PI), std(0x2b2f36, 0.5));
  handle.position.y = 0.065;
  lantern.add(handle);
  // Held out at her side, toward the lane.
  lantern.position.set(0.24 * (1.55 / 1.6), 0.86 * (1.55 / 1.6), 0.06);
  mother.add(lantern);
  void family;

  // ── What the flood carries down the lane: a lost chappal, a bottle, marigolds. ──
  const drift: { o: THREE.Object3D; x: number; speed: number; phase: number }[] = [];
  const chappal = new THREE.Group();
  const sole = box(0.09, 0.012, 0.24, std(0x2d6fb5, 0.7));
  chappal.add(sole);
  const strap = box(0.08, 0.02, 0.02, std(0xf4ebd8, 0.7));
  strap.position.set(0, 0.012, -0.03);
  chappal.add(strap);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({
    fog: false, color: 0x9fd0c6, roughness: 0.15, transparent: true, opacity: 0.75,
  }));
  const flowers = new THREE.Group();
  for (let i = 0; i < 3; i += 1) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6).scale(1, 0.5, 1), std(i === 1 ? 0xe06a1a : MARIGOLD, 0.7));
    fl.position.set((i - 1) * 0.06, 0, (rand(i + 40) - 0.5) * 0.06);
    flowers.add(fl);
  }
  const leafRaft = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 4).rotateX(Math.PI / 2).scale(1, 0.25, 1), std(LEAF, 0.7));
  [chappal, bottle, flowers, leafRaft].forEach((o, i) => {
    world.add(o);
    drift.push({ o, x: FLOOD.driftX[i], speed: 0.1 + rand(i + 70) * 0.05, phase: rand(i + 71) });
  });
  const span = L.nearZ - (L.backZ + 0.3);

  let lit = 0;
  return {
    lantern(open: number): void {
      lit = open;
      (lglow.material as THREE.SpriteMaterial).opacity = 0.9 * open;
      (flame.material as THREE.MeshBasicMaterial).color.set(open > 0.1 ? 0xffd890 : 0x5a4a30);
    },
    update(seconds: number): void {
      // Rain ringing the flood.
      rings.forEach((r, i) => {
        const cycle = seconds * 1.3 + i * 0.29;
        const ph = cycle - Math.floor(cycle);
        const id = Math.floor(cycle) * 16 + i + 2000;
        r.position.set(-L.wallX + 0.15 + rand(id) * (L.wallX * 2 - 0.3), FLOOD.y + 0.001, L.backZ + 0.3 + rand(id + 0.5) * (WALL_LEN - 0.6));
        r.scale.setScalar(0.015 + ph * 0.07);
        (r.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - ph);
      });
      // Lightning: a double flash every few seconds, the second fainter.
      const ph = seconds % 8.7;
      // At high tide the storm has broken up: no lightning, only the moon.
      const fl = tide ? 0 : (ph < 0.07 ? 1 : 0) + (ph > 0.16 && ph < 0.22 ? 0.55 : 0);
      (flash.material as THREE.MeshBasicMaterial).opacity = 0.32 * fl;
      // The shop's bulb swinging on its cord.
      bulb.rotation.x = Math.sin(seconds * 1.6) * 0.18;
      // The lantern's flame flickers.
      if (lit > 0.1) (lglow.material as THREE.SpriteMaterial).opacity = 0.9 * lit * (0.88 + 0.12 * Math.sin(seconds * 13));
      // The debris drifting down the lane toward the reader, bobbing.
      drift.forEach((d, i) => {
        const u = ((seconds * d.speed) / span + d.phase) % 1;
        d.o.position.set(d.x + Math.sin(seconds * 0.7 + i) * 0.05, FLOOD.y + 0.008 + Math.sin(seconds * 2.1 + i) * 0.004, L.backZ + 0.3 + u * span);
        d.o.rotation.y = seconds * 0.15 * (i % 2 ? 1 : -1) + i;
        d.o.visible = u < 0.97;
      });
    },
  };
}

// ── High Tide ──────────────────────────────────────────────────────────

/** The scooter on the sea road, painted at the far end's scale: rider, pillion under a black umbrella, headlamp, spray. */
function scooterTexture(): THREE.CanvasTexture | null {
  const cv = canvas(512, 384);
  if (!cv) return null;
  const { c, g } = cv;
  // Facing right; drawn on a 512 x 384 canvas, the wheels' bottoms at y 340.
  // Spray thrown up behind it.
  for (let i = 0; i < 26; i += 1) {
    const a = Math.PI + 0.25 + rand(i + 820) * 0.9;
    const r = 40 + rand(i + 821) * 120;
    g.fillStyle = `rgba(226,238,250,${(0.25 + rand(i + 822) * 0.4).toFixed(3)})`;
    g.beginPath();
    g.arc(150 + Math.cos(a) * r, 330 - Math.abs(Math.sin(a)) * r * 0.6, 3 + rand(i + 823) * 5, 0, Math.PI * 2);
    g.fill();
  }
  // Wheels.
  g.fillStyle = '#121418';
  for (const x of [170, 360]) {
    g.beginPath();
    g.arc(x, 312, 28, 0, Math.PI * 2);
    g.fill();
  }
  // Body: a step-through scooter, red, with a front apron.
  g.fillStyle = '#b8282e';
  g.beginPath();
  g.moveTo(140, 300);
  g.quadraticCurveTo(150, 240, 230, 238);
  g.lineTo(300, 260);
  g.lineTo(330, 200);
  g.lineTo(358, 196);
  g.quadraticCurveTo(372, 260, 384, 300);
  g.closePath();
  g.fill();
  g.fillStyle = '#2a2d33';
  g.fillRect(170, 226, 90, 14);
  // Handlebar, and the headlamp on, haloed.
  g.strokeStyle = '#2a2d33';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(344, 200);
  g.lineTo(334, 150);
  g.lineTo(316, 146);
  g.stroke();
  const hl = g.createRadialGradient(366, 186, 0, 366, 186, 70);
  hl.addColorStop(0, 'rgba(255,250,226,1)');
  hl.addColorStop(0.25, 'rgba(255,236,180,0.6)');
  hl.addColorStop(1, 'rgba(255,236,180,0)');
  g.fillStyle = hl;
  g.fillRect(296, 116, 140, 140);
  // The rider, in a raincoat, and the pillion behind under a black umbrella.
  const person = (x: number, coat: string): void => {
    g.fillStyle = coat;
    g.beginPath();
    g.moveTo(x - 26, 230);
    g.lineTo(x - 18, 140);
    g.lineTo(x + 18, 140);
    g.lineTo(x + 30, 230);
    g.closePath();
    g.fill();
    g.fillStyle = '#7a5038';
    g.beginPath();
    g.arc(x, 118, 18, 0, Math.PI * 2);
    g.fill();
  };
  person(300, '#e2b23a');
  person(220, '#3f6fb0');
  g.fillStyle = '#16181c';
  g.beginPath();
  g.moveTo(150, 92);
  g.quadraticCurveTo(220, 30, 290, 92);
  g.closePath();
  g.fill();
  g.strokeStyle = '#16181c';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(220, 60);
  g.lineTo(224, 140);
  g.stroke();
  // A clear border, so the plate's clamped edges stay clear as the painting slides through it.
  g.clearRect(0, 0, 3, 384);
  g.clearRect(509, 0, 3, 384);
  return texture(c);
}

/** The scooter's wave down the lane: a crest of white water with foam behind it, across the lane (u across, v along). */
function crestTexture(): THREE.CanvasTexture | null {
  const cv = canvas(512, 64);
  if (!cv) return null;
  const { c, g } = cv;
  const body = g.createLinearGradient(0, 0, 0, 64);
  body.addColorStop(0, 'rgba(120,160,190,0)');
  body.addColorStop(0.55, 'rgba(170,204,226,0.5)');
  body.addColorStop(0.8, 'rgba(236,244,252,0.95)');
  body.addColorStop(1, 'rgba(236,244,252,0.2)');
  g.fillStyle = body;
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = 'rgba(250,252,255,0.8)';
  for (let i = 0; i < 80; i += 1) {
    g.beginPath();
    g.arc(rand(i + 840) * 512, 40 + rand(i + 841) * 20, 1.5 + rand(i + 842) * 3, 0, Math.PI * 2);
    g.fill();
  }
  return texture(c);
}

/** Where the tide's pieces stand, metres in her frame. */
const TIDE = Object.freeze({
  /**
   * The scooter on the painted sea road: its wheels' line, its painted size (the far end's scale), and the gap
   * between the painted walls it is seen through, at the lane's end.
   */
  scooter: Object.freeze({ y: 1.04, w: 0.8, h: 0.6, gap: 0.84, z: L.backZ + 0.015 }),
  /** The Koli boat floated up the lane along the left wall: its middle, length and beam. */
  boat: Object.freeze({ x: -1.06, z: -0.3, length: 1.15, beam: 0.34 }),
  /** The lifebuoy on the family's wall, where the warning board hangs in the flood. */
  buoy: Object.freeze({ z: -1.2, y: 1.45, r: 0.2 }),
  /** Aai at the lit window upstairs (the home facade's first-floor window). */
  window: Object.freeze({ z: -1.05, y: 2.3, w: 0.55, h: 0.75 }),
});

interface TideParts {
  update(seconds: number): void;
}

/**
 * High tide's own pieces (see the header): the scooter on the sea road, its
 * wave down the lane, the Koli boat, the lifebuoy, Aai at the window.
 */
function buildTide(world: THREE.Group, glowTex: THREE.Texture | null, home: THREE.Group): TideParts {
  // ── The scooter. ──
  const S = TIDE.scooter;
  const scooter = new THREE.Group();
  scooter.name = MONSOON_LANE_PIVOTS.scooter;
  scooter.userData.ride = -1;
  // A fixed plate across the gap between the painted walls; the scooter slides through it by its texture's offset,
  // so it comes out from behind one wall and goes in behind the other.
  const scTex = scooterTexture();
  if (scTex) scTex.wrapS = THREE.ClampToEdgeWrapping;
  const scMat = new THREE.MeshBasicMaterial({ fog: false, map: scTex ?? undefined, color: 0xd8dee8, transparent: true, opacity: 0, depthWrite: false });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(S.gap, S.h), scMat);
  // The wheels' bottoms are 44 px up from the foot of the 384 px painting.
  plate.position.y = S.y + S.h / 2 - S.h * (44 / 384);
  plate.renderOrder = -3.5;
  scooter.add(plate);
  scooter.position.z = S.z;
  world.add(scooter);

  // ── The wave down the lane: a white crest across it, a lip standing up from the water. ──
  const wave = new THREE.Group();
  wave.name = MONSOON_LANE_PIVOTS.wave;
  wave.userData.z = -99;
  wave.userData.size = 0;
  const cTex = crestTexture();
  const crestMat = new THREE.MeshBasicMaterial({ fog: false, map: cTex ?? undefined, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(L.wallX * 2 - 0.1, 0.3).rotateX(-Math.PI / 2), crestMat);
  crest.position.y = 0.007;
  crest.renderOrder = -1;
  wave.add(crest);
  const lipMat = new THREE.MeshBasicMaterial({ fog: false, color: 0xe6f0fa, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(L.wallX * 2 - 0.1, 0.035), lipMat);
  lip.position.set(0, 0.018, 0.14);
  lip.renderOrder = -1;
  wave.add(lip);
  wave.visible = false;
  world.add(wave);

  // ── The Koli boat, floated up the lane and moored to a ring in the left wall, its flags snapping. ──
  const BT = TIDE.boat;
  const boat = new THREE.Group();
  {
    const hullGeo = new THREE.BoxGeometry(BT.beam, 0.2, BT.length, 4, 2, 10);
    const pos = hullGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const z = pos.getZ(i) / (BT.length / 2);
      const y = pos.getY(i);
      // Pointed at both ends, the bow raised, the keel narrower than the gunwale.
      const taper = Math.max(0.05, 1 - Math.abs(z) ** 2.2);
      const keel = y < 0 ? 0.55 : 1;
      pos.setX(i, pos.getX(i) * taper * keel);
      pos.setY(i, y + (z > 0 ? 0.08 * z ** 2 : 0.03 * z ** 2));
    }
    hullGeo.computeVertexNormals();
    const hull = new THREE.Mesh(hullGeo, std(0x2b6cb0, 0.6));
    hull.position.y = 0.06;
    boat.add(hull);
    // A white band and a red stripe along the gunwale.
    for (const [yy, col] of [[0.135, 0xf4ebd8], [0.115, 0xc8242a]] as const) {
      for (const sx of [-1, 1]) {
        const band = box(0.006, 0.018, BT.length * 0.78, std(col, 0.6));
        band.position.set(sx * (BT.beam / 2 - 0.01), yy, 0);
        boat.add(band);
      }
    }
    // A short mast, and its flags.
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.7, 8), std(0x6e4428, 0.7));
    mast.position.set(0, 0.5, 0.18);
    boat.add(mast);
    const flags: THREE.Mesh[] = [];
    [[0xf26a1b, 0.82], [0x2f8f4e, 0.7], [0xf2c23a, 0.58]].forEach(([col, y], i) => {
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0.04, 0, 0, -0.04, 0, 0, 0, -0.16]), 3));
      fg.computeVertexNormals();
      const flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ fog: false, color: col, roughness: 0.8, side: THREE.DoubleSide }));
      flag.position.set(0, y, 0.18);
      flag.userData.i = i;
      boat.add(flag);
      flags.push(flag);
    });
    boat.userData.flags = flags;
    boat.position.set(BT.x, 0, BT.z);
    world.add(boat);
    // The mooring ring in the wall, and the rope to the bow.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16).rotateY(Math.PI / 2), std(0x6a6e74, 0.4));
    ring.position.set(-L.wallX + 0.01, 0.55, BT.z + BT.length * 0.42);
    world.add(ring);
    const from = new THREE.Vector3(-L.wallX + 0.02, 0.53, BT.z + BT.length * 0.42);
    const to = new THREE.Vector3(BT.x, 0.2, BT.z + BT.length * 0.4);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, from.distanceTo(to), 6), std(0xd6be8c, 0.9));
    rope.position.copy(from).add(to).multiplyScalar(0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    world.add(rope);
  }

  // ── The lifebuoy on the family's wall. ──
  {
    const BU = TIDE.buoy;
    for (let k = 0; k < 8; k += 1) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(BU.r * 0.78, BU.r * 0.22, 10, 8, Math.PI / 4).rotateY(Math.PI / 2), std(k % 2 ? 0xf4f2ea : 0xe8551e, 0.6));
      arc.rotation.x = (k * Math.PI) / 4;
      arc.position.set(L.wallX - BU.r * 0.24, BU.y, BU.z);
      world.add(arc);
    }
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6).rotateZ(Math.PI / 2), std(0x3a3e44, 0.4));
    hook.position.set(L.wallX - 0.03, BU.y + BU.r + 0.02, BU.z);
    world.add(hook);
  }

  // ── Aai at the lit window upstairs: head and shoulders against the lamplight, until she comes down to the door. ──
  const Wn = TIDE.window;
  const aai = new THREE.Group();
  {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(Wn.w * 1.8, Wn.h * 1.6), new THREE.MeshBasicMaterial({
      fog: false, map: glowTex ?? undefined, color: 0xffb862, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    lamp.rotation.y = -Math.PI / 2;
    lamp.position.set(L.wallX - 0.02, Wn.y + Wn.h / 2, Wn.z);
    world.add(lamp);
    const dark = new THREE.MeshBasicMaterial({ fog: false, color: 0x241a16 });
    const shoulders = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20, 0, Math.PI), dark);
    shoulders.position.set(0, Wn.y + 0.02, 0);
    aai.add(shoulders);
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), dark);
    head.position.set(0, Wn.y + 0.24, 0);
    aai.add(head);
    const bun = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), dark);
    bun.position.set(-0.07, Wn.y + 0.26, 0);
    aai.add(bun);
    aai.rotation.y = -Math.PI / 2;
    aai.position.set(L.wallX - 0.015, 0, Wn.z);
    world.add(aai);
  }

  const scooterAt = (ride: number): void => {
    const on = ride !== -1 && Math.abs(ride) <= 1;
    scMat.opacity = on && scTex ? 1 : 0;
    if (!on || !scTex) return;
    const u = Math.abs(ride);
    const dir = ride >= 0 ? 1 : -1;
    // Toward her left (+X) or her right along the road: the scooter's middle from one wall's far side to the other's.
    const span = (S.gap + S.w) / 2;
    const x = dir * (-span + u * span * 2);
    // Plate u (0..1 across the gap) to painting s: s = u * g / w + (w / 2 - g / 2 - x) / w; mirrored when riding toward her right.
    const k = S.gap / S.w;
    const o = (S.w / 2 - S.gap / 2 - x) / S.w;
    if (dir > 0) {
      scTex.repeat.x = k;
      scTex.offset.x = o;
    } else {
      scTex.repeat.x = -k;
      scTex.offset.x = 1 - o;
    }
    scooter.position.y = Math.sin(u * 40) * 0.002;
  };

  return {
    update(seconds: number): void {
      // The scooter along the sea road.
      scooterAt(Number(scooter.userData.ride ?? -1));
      // The wave rolling down the lane.
      const wz = Number(wave.userData.z);
      const size = Math.max(0, Math.min(1, Number(wave.userData.size) || 0));
      wave.visible = size > 0.01 && wz > -50;
      if (wave.visible) {
        wave.position.z = wz;
        crestMat.opacity = 0.85 * size;
        lipMat.opacity = 0.55 * size * (0.8 + 0.2 * Math.sin(seconds * 9));
        lip.scale.y = 0.6 + 0.4 * size;
      }
      // The boat bobs on the tide, and rocks as the wave goes under it.
      const near = wave.visible ? Math.max(0, 1 - Math.abs(wz - BT.z) / 0.7) * size : 0;
      boat.position.y = 0.004 + Math.sin(seconds * 1.4) * 0.008 + near * 0.025;
      boat.rotation.z = Math.sin(seconds * 1.1) * 0.03 + near * 0.08 * Math.sin(seconds * 6);
      boat.rotation.x = Math.sin(seconds * 0.9 + 1) * 0.015;
      for (const flag of boat.userData.flags as THREE.Mesh[]) {
        flag.rotation.y = 0.4 + Math.sin(seconds * 7 + Number(flag.userData.i) * 1.3) * 0.35;
      }
      // Aai leaves the window when the door opens below.
      aai.visible = (Number(home.userData.open) || 0) < 0.15;
    },
  };
}
