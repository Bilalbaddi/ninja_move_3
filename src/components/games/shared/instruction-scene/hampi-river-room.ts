/**
 * hampi-river-room — Boulders of Hampi Level 1's room ("The River Bank"): the
 * bank of the Tungabhadra at Hampi at sunrise, the place the player stands in
 * at the game's start (`shared/hampi-scene.tsx` / `hampi-backdrop.tsx`, the
 * brief's story: "I am exploring the ruins of Hampi at sunrise. The old temple
 * across the river can be reached only by crossing a field of giant boulders.
 * I go from boulder to boulder, landing on one foot and holding still."),
 * built around the demonstrator.
 *
 * She stands on one leg, hands on hips, on one of two flat granite rocks at
 * the water's edge and steps sideways from one to the other (the props draw
 * the two rocks, their bodies down to the bank, and their gold; not the room):
 *
 *   shelf    a broad shelf of smooth, river-worn granite the two rocks stand
 *            on, 11 cm below their tops (`HAMPI_LAYOUT.ground`), an irregular
 *            oval from just in front of the rocks back past the chair, its lip
 *            rounding down into the river, darker and wet at the waterline
 *   river    the Tungabhadra all round the shelf: the shallows in front of her
 *            and to the sides, and behind her the river running back to the
 *            far bank: a shader that takes the game's own water colours by
 *            their place on the screen (so the 3D water and the painted river
 *            beyond it are one surface), slow ripples drifting two ways, the
 *            sun's road of glitter under the sun, paler shallows and lapping
 *            foam along every shore and round every stone, stones' dark
 *            reflections
 *   stones   a line of flat-topped stepping stones from behind the shelf out
 *            toward the far bank, zig-zagging and hazing into the distance
 *            (the crossing ahead), and smaller river rocks scattered in the
 *            shallows, never within 0.45 m of her rocks
 *   banks    the side banks either side of the river, sand and granite rising
 *            away from the water, with Hampi's heaped boulder piles on them
 *            (rounded granite, rose on the sun's side, a rim of light), placed
 *            by fractions of the frame so a phone and a wide window each see a
 *            pile at either edge; palms and banana clumps behind them
 *   langurs  three Hanuman langurs (the game's own drawing): two on the piles'
 *            crests and a young one lower down, watching her, turning their
 *            heads now and then, their long tails swinging
 *   chair    a sturdy wooden chair on the shelf just behind her, its back
 *            toward her (`HAMPI_LAYOUT.chair`); mostly hidden behind her
 *   far      the game's painted Hampi (`hampi-paint.ts`): the sunrise sky, the
 *            sun, the boulder hills across the river, the Virupaksha gopuram,
 *            the mandapa ruin, palms and banana groves on the far bank, the
 *            river down to the 3D water; a coracle drifting across, mist on
 *            the water, birds crossing the sky, the gopuram's saffron flag
 *
 * The sun rises "a little higher with every clean landing": its share of the
 * climb is the count of golds the clip has reached over 10 (`moments.golds`),
 * each step eased in over 700 ms of the CLIP's time, and the painted dawn
 * crossfades to the morning by the same share, as the game does. At
 * `moments.bellsAt` (the last landing) the temple bells ring: a warm glow
 * pulses on the gopuram, rings of sound spread from it and a few birds lift
 * off its crown, for about 2.5 s.
 *
 * Everything that moves is a function of `update(seconds, clipMs)` alone (the
 * free clock for the water, the coracle, the birds, the mist, the flag, the
 * palms and the langurs; the clip's time for the sun, the light and the
 * bells), never of state kept between frames, so a card scrubbed or restarted
 * shows the same picture. Under reduced motion the free clock is held at 0.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as the other rooms (`tea-garden-room.ts`,
 * `shikara-lake-room.ts`): canvas textures only (`hampi-river-paint.ts`),
 * nothing is fetched. The far sheets are painted by the game's own painters
 * (`riverGeo`, `paintSky`, `paintBackdrop`, `sunAt`), laid out for a
 * `HampiScreenRig` the room makes for its own frame from where her head,
 * shoulders, hips, knees and the rocks' tops land on screen, so the
 * demonstration and the playing screen are one place; the colours are the
 * game's (`hampi-palette.ts`, `hampi-paint.ts`'s two lights). The game wipes a
 * soft region out of its painting round the player (the camera picture shows
 * through it); here the real body stands in front, so nothing is wiped
 * (`core` and `halo` are emptied).
 *
 * The granite and the water are drawn by the room's own small shaders, which
 * hold the game's two lights (dawn and morning) and mix them by the sun's
 * share, so the 3D bank turns from rose to gold with the painted one. They
 * write the game's sRGB colours straight out (the renderer has no tone
 * mapping), so the 3D water meets the painted river without a seam.
 *
 * ── FRAMES ──
 *
 * Everything near her (the shelf, the river, the stones, the banks, the piles,
 * the langurs, the palms, the chair) is built in HER frame, in metres of her
 * 1.70 m body (her left +X, the reader at +Z, up +Y, the origin on the rocks'
 * top level half-way between the two rocks, `HAMPI_LAYOUT`), in one group that
 * `setBody` places, turns and scales, in the world's tilted stage group so it
 * tips with her. The camera's eye then sits about 5.8 m in front of her.
 *
 * The far bank is painted sheets standing far behind in the scene (not the
 * stage), redrawn to the frame's shape on every resize: the dawn sky at 2.75 x
 * the screen-plane distance behind the screen plane, the morning sky at
 * 2.749 x, the sun at 2.72 x, the dawn land and river at 2.7 x, the morning's
 * at 2.699 x, the temple's flag, glow and rings at 2.698 x, the coracle at
 * 2.697 x, the mist on the water at 2.696 x, the glints at 2.695 x and the
 * birds at 2.69 x: all inside the camera's far plane (`camera-rig.ts`: 4 x from
 * the camera, so 3 x behind the screen plane). The 3D river ends 12 m behind
 * her (about 2 x the screen-plane distance from the camera), below the painted
 * far bank on screen; the painted river shows between.
 *
 * Near things are placed across the frame by fractions of what the frame shows
 * at their depth (the piles, the palms, the banana clumps), and their heights
 * are held so that, wherever the sun climbs or the gopuram stands on screen,
 * they stay below the painted far bank there: a tall phone, a tablet and a
 * wide window each see the same composition.
 *
 * ── NOTHING OVER HER ──
 *
 * The camera looks from +Z, raised 12 degrees. Within |x| < 0.75 m from
 * z = -0.45 to +0.75 nothing of the room rises above the bank (y = -0.11):
 * the shelf there is flat at the bank's level (and exactly level under the
 * rocks, x within 0.5, z -0.12 to 0.40), the river 4 cm below it. Her two rocks
 * (|x| < 0.45, z -0.06 to 0.34) are left empty. The chair stands behind her
 * (its back at z -0.49). The nearest stepping stone is 1.5 m behind her, the
 * small rocks in front stand further than 0.75 m in front or out past
 * |x| = 0.9, no higher than 8 cm above the water; the piles, palms and banana
 * clumps stand on the side banks, 1.5 m and more out to either side.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import type { HampiMoments } from './clips/boulders-hampi-l1';
import { HAMPI_LAYOUT } from './hampi-layout';
import {
  CORACLE_CARD, LANGUR_CARD, LANGUR_PIVOTS, paintBananaSprite, paintBirdSprite, paintCoracleSprite, paintGlintSprite, paintGlowSprite,
  paintGraniteTile, paintLangurSprite, paintPalmSprite, paintRingSprite, paintRippleTile, paintSunSprite, type LangurPart,
} from './hampi-river-paint';
import { canvasTexture, framePaper, painted, sheet, smooth, type Sheet } from './tea-garden-paint';
import { paintBackdrop, paintSky, riverGeo, sunAt, type RiverGeo, type SkyTime } from '@/lib/hampi/hampi-paint';
import type { HampiScreenRig } from '@/lib/hampi/hampi-rig';
import {
  GRANITE_DARK, PALM, PALM_DARK, SAFFRON, STONE, STONE_MID,
} from '@/lib/hampi/hampi-palette';

export interface HampiRiverRoom {
  /** `seconds` the free clock (water, coracle, birds, langurs); `clipMs` the clip's own time (the sun, the light, the bells). */
  update(seconds: number, clipMs: number): void;
  resize(width: number, height: number): void;
  /** Place, turn and scale her-frame group: origin = the floor point of her frame's origin (world), heading radians, metre = world units per metre. */
  setBody(origin: THREE.Vector3, heading: number, metre: number): void;
}

/** The setting's framing, which sets the room's scale and where the far bank lands. */
export interface HampiRiverFraming {
  /** How far below the container's centre the floor sits, as a fraction of its height. */
  floor: number;
  /** Her height as a fraction of the container's. */
  bodyHeight: number;
  /** The cap on her height as a fraction of the container's width, if any. */
  maxWidthFrac?: number;
  /** The stage's tilt toward the reader, degrees. */
  tiltDeg: number;
}

// ───────────────────────────── the layout ─────────────────────────────

const LAYOUT = HAMPI_LAYOUT;
const CHAIR = LAYOUT.chair;
/** The bank round the rocks. */
const GROUND = LAYOUT.ground;
/** The river's surface, a little below the bank. */
const WATER_Y = GROUND - 0.04;
/** One leg length in the phone's view, metres: the unit the game's painting is laid out in (`gap` is 0.55 of it). */
const LL_M = LAYOUT.gap / 0.55;

/** The 3D river: from in front of the frame's bottom back to here (metres behind her); the painted river carries on beyond. */
const WATER_NEAR = 3.6;
const WATER_FAR = -12;

/**
 * The shelf she stands on: an irregular oval of smooth granite round the two
 * rocks and the chair, its front edge 0.6 m in front of her, its back 1.3 m
 * behind, 1.24 m out either side.
 */
const SHELF = Object.freeze({ cz: -0.36, rx: 1.24, front: 0.98, back: 0.95 });
/** The flat, exactly level part under the rocks (their footprint with a margin). */
const LEVEL = Object.freeze({ hx: 0.5, z0: -0.12, z1: 0.4 });

/**
 * The side banks' inner shoreline: |x| of the waterline at depth z (metres),
 * from in front of the frame's bottom to their far ends 7.5 m back, where the
 * river opens out to the painted far bank.
 */
const SHORE: readonly (readonly [number, number])[] = [
  [3.6, 2.4], [2.2, 2.05], [1.0, 1.78], [0.0, 1.62], [-1.0, 1.52], [-2.0, 1.48], [-3.0, 1.55], [-4.0, 1.72], [-5.0, 1.98],
  [-5.8, 2.3], [-6.5, 2.85], [-7.0, 3.6], [-7.35, 4.8], [-7.55, 6.6], [-7.65, 9.5],
];
/** The land's lip: how far inside its edge it starts to round down into the river, and the shoreline's offset from the edge. */
const LIP_IN = 0.1;
const LIP_SHORE = 0.011;

/**
 * Stepping stones out toward the far bank: centre (x, z), half width and half
 * depth at the waterline, and how high their flat tops stand out of the water.
 */
const STONES: readonly { x: number; z: number; rx: number; rz: number; top: number; seed: number }[] = [
  { x: -0.62, z: -1.8, rx: 0.3, rz: 0.25, top: 0.08, seed: 11 },
  { x: 0.06, z: -2.62, rx: 0.3, rz: 0.24, top: 0.08, seed: 12 },
  { x: 0.66, z: -3.45, rx: 0.29, rz: 0.24, top: 0.075, seed: 13 },
  { x: 1.0, z: -4.45, rx: 0.28, rz: 0.23, top: 0.07, seed: 14 },
  { x: 0.52, z: -5.55, rx: 0.28, rz: 0.22, top: 0.07, seed: 15 },
  { x: -0.18, z: -6.65, rx: 0.27, rz: 0.22, top: 0.065, seed: 16 },
  { x: -0.68, z: -7.8, rx: 0.27, rz: 0.21, top: 0.065, seed: 17 },
  { x: -0.32, z: -9.05, rx: 0.26, rz: 0.2, top: 0.06, seed: 18 },
  { x: 0.3, z: -10.3, rx: 0.26, rz: 0.2, top: 0.06, seed: 19 },
];

/** Smaller river-worn rocks scattered in the shallows and the channel: centre, radius at the waterline, height out of the water. */
const PEBBLES: readonly { x: number; z: number; r: number; top: number; seed: number }[] = [
  { x: 1.04, z: 0.68, r: 0.09, top: 0.05, seed: 31 },
  { x: -1.08, z: 0.76, r: 0.12, top: 0.07, seed: 32 },
  { x: 0.34, z: 1.08, r: 0.07, top: 0.04, seed: 33 },
  { x: -0.52, z: 1.34, r: 0.1, top: 0.06, seed: 34 },
  { x: 1.3, z: 1.28, r: 0.14, top: 0.08, seed: 35 },
  { x: -1.4, z: -0.98, r: 0.11, top: 0.06, seed: 36 },
  { x: 1.38, z: -1.2, r: 0.1, top: 0.05, seed: 37 },
  { x: -1.12, z: -2.3, r: 0.09, top: 0.05, seed: 38 },
  { x: 1.28, z: -2.1, r: 0.08, top: 0.04, seed: 39 },
  { x: -0.98, z: -3.45, r: 0.1, top: 0.06, seed: 40 },
  { x: 0.22, z: -4.1, r: 0.08, top: 0.04, seed: 41 },
  { x: -0.95, z: -5.6, r: 0.1, top: 0.05, seed: 42 },
  { x: 1.3, z: -6.3, r: 0.12, top: 0.06, seed: 43 },
];

/** One boulder of a pile, relative to the pile's foot (metres at scale 1; +x away from the middle of the frame). */
interface PileBoulder {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  seed: number;
}

/**
 * Hampi's heaped boulders: three heaps, each balanced from the ground up, the
 * smaller boulders at their feet on the outer side, the crest leaning a little
 * toward the middle (where the langurs sit, in sight).
 */
const PILE_SHAPES: readonly (readonly PileBoulder[])[] = [
  [
    { x: 0, y: 0.3, z: 0, rx: 0.6, ry: 0.42, rz: 0.52, seed: 1 },
    { x: 0.64, y: 0.2, z: 0.2, rx: 0.42, ry: 0.3, rz: 0.38, seed: 2 },
    { x: 0.48, y: 0.26, z: -0.42, rx: 0.5, ry: 0.36, rz: 0.44, seed: 3 },
    { x: 0.1, y: 0.86, z: -0.05, rx: 0.44, ry: 0.32, rz: 0.4, seed: 4 },
    { x: -0.07, y: 1.28, z: 0.02, rx: 0.3, ry: 0.22, rz: 0.28, seed: 5 },
  ],
  [
    { x: 0, y: 0.32, z: 0, rx: 0.66, ry: 0.44, rz: 0.56, seed: 6 },
    { x: 0.72, y: 0.24, z: 0.16, rx: 0.46, ry: 0.32, rz: 0.4, seed: 7 },
    { x: 0.52, y: 0.2, z: -0.42, rx: 0.42, ry: 0.28, rz: 0.36, seed: 8 },
    { x: 0.06, y: 0.92, z: -0.02, rx: 0.48, ry: 0.34, rz: 0.42, seed: 9 },
    { x: -0.1, y: 1.36, z: 0.04, rx: 0.27, ry: 0.2, rz: 0.25, seed: 10 },
  ],
  [
    { x: 0, y: 0.26, z: 0, rx: 0.48, ry: 0.34, rz: 0.42, seed: 21 },
    { x: 0.42, y: 0.16, z: 0.2, rx: 0.3, ry: 0.22, rz: 0.27, seed: 22 },
    { x: 0.12, y: 0.66, z: -0.02, rx: 0.3, ry: 0.22, rz: 0.27, seed: 23 },
  ],
];

/** A langur on a pile: on which boulder, how far across it (+ away from the middle, metres at scale 1), how far forward on it (0 the crest, 1 its front), its size. */
interface LangurDef {
  on: number;
  dx: number;
  zf: number;
  size: number;
}

/**
 * Where the piles stand: which side (-1 her right, the reader's left), `frac`
 * of what the frame shows across at depth `z` (never nearer the middle than
 * `minX`), which heap, and the langurs on it.
 */
const PILES: readonly { side: number; frac: number; z: number; minX: number; shape: number; langurs: readonly LangurDef[] }[] = [
  { side: -1, frac: 0.84, z: -2.5, minX: 1.12, shape: 0, langurs: [{ on: 4, dx: 0, zf: 0.5, size: 1 }, { on: 0, dx: -0.3, zf: 0.82, size: 0.7 }] },
  { side: 1, frac: 0.84, z: -3.1, minX: 1.2, shape: 1, langurs: [{ on: 4, dx: 0, zf: 0.5, size: 0.92 }] },
  { side: -1, frac: 0.78, z: -5.4, minX: 2.4, shape: 1, langurs: [] },
  { side: 1, frac: 0.74, z: -6.2, minX: 3.0, shape: 0, langurs: [] },
  { side: 1, frac: 1.02, z: 1.5, minX: 2.5, shape: 2, langurs: [] },
  { side: -1, frac: 1.02, z: 1.2, minX: 2.35, shape: 2, langurs: [] },
];

/** Palms on the side banks, behind the piles: `frac` of the frame at depth `z`, their height (m) and lean. */
const PALMS: readonly { side: number; frac: number; z: number; h: number; lean: number; seed: number }[] = [
  { side: -1, frac: 0.9, z: -4.3, h: 3.4, lean: 0.3, seed: 3 },
  { side: 1, frac: 0.92, z: -4.9, h: 3.8, lean: -0.26, seed: 5 },
  { side: -1, frac: 0.62, z: -6.9, h: 3.1, lean: 0.12, seed: 8 },
  { side: 1, frac: 0.58, z: -7.1, h: 2.9, lean: -0.16, seed: 9 },
];

/** Banana clumps on the side banks: `frac` of the frame at depth `z`, their height (m). */
const BANANAS: readonly { side: number; frac: number; z: number; h: number; seed: number }[] = [
  { side: -1, frac: 0.82, z: -3.7, h: 1.2, seed: 51 },
  { side: 1, frac: 0.8, z: -4.2, h: 1.3, seed: 52 },
  { side: -1, frac: 0.98, z: -1.5, h: 1.0, seed: 53 },
  { side: 1, frac: 0.99, z: -1.9, h: 1.05, seed: 54 },
  { side: -1, frac: 0.7, z: -6.2, h: 1.2, seed: 55 },
  { side: 1, frac: 0.68, z: -6.6, h: 1.25, seed: 56 },
];

/** Far sheets: depth behind the screen plane, as a multiple of the screen-plane distance. */
const DEPTH = Object.freeze({
  skyDawn: 2.75, skyDay: 2.749, sun: 2.72, backDawn: 2.7, backDay: 2.699, temple: 2.698, coracle: 2.697, mist: 2.696, glints: 2.695, birds: 2.69,
});

/**
 * The props' tally plate in the frame's top-left corner, CSS px (`boulders-hampi-l1-props.ts` `placeTally`: 16 px in,
 * 84 px down, 160 x 53): the sun's climb stops just under it.
 */
const TALLY = Object.freeze({ x1: 16 + 160, y0: 84, y1: 84 + 160 * (140 / 420) });

/** The haze over the far river and banks. */
const HAZE_MAX = 0.5;

/** The sun's climb for each gold eases in over this long (clip ms). */
const SUN_EASE_MS = 700;
/** How long the bells ring, seconds of clip time. */
const BELLS_S = 2.6;

/**
 * Toward the sun (her frame): low, across the river behind her, a little to
 * her right (the reader's left, where the game's sun rises).
 */
const SUN_DIR = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();

// ── the game's two lights, as the room's shaders take them (sRGB, 0..1) ──

/** The game's boulders (`hampi-paint.ts` `boulder`): lit flank, middle, shade, the deepest shade. */
const GRANITE_RAMP: Record<SkyTime, readonly string[]> = {
  dawn: ['#F2B39A', '#C98479', '#6E4A5C', '#3E2A3A'],
  day: ['#F6C79E', '#D1946E', '#8C5A47', '#4E3026'],
};
/** The bank and the shelf: the same granite, a little sandier and softer. */
const BANK_RAMP: Record<SkyTime, readonly string[]> = {
  dawn: ['#E8AE96', '#B98080', '#6C4C60', '#3A2A3C'],
  day: ['#F0C8A2', '#C79674', '#8A624E', '#4A3228'],
};
/** The boulders' rim of light (`boulder`'s rim). */
const RIM: Record<SkyTime, string> = { dawn: '#FFBA96', day: '#FFE0AA' };
/** The game's river (`hampi-paint.ts` LIGHT.water): stops and colours down from the far bank to the frame's bottom. */
const WATER_STOPS: Record<SkyTime, readonly [number, string][]> = {
  dawn: [[0, '#FFB878'], [0.16, '#E2807A'], [0.5, '#7A4C7E'], [1, '#261F4C']],
  day: [[0, '#FFE0A6'], [0.16, '#A2C4BD'], [0.55, '#4D8893'], [1, '#1F444D']],
};
/** The sun's glitter on the water (LIGHT.glitter). */
const GLITTER: Record<SkyTime, string> = { dawn: '#FFD6A0', day: '#FFF0C4' };
/** The shallows, the river bed's sand showing through. */
const SHALLOW: Record<SkyTime, string> = { dawn: '#C88A86', day: '#B9C7A8' };
/** The haze the far river and banks fade into (LIGHT.mist). */
const MIST: Record<SkyTime, string> = { dawn: '#FFBEAA', day: '#FFEED6' };
/** Palms and banana leaves against the light (LIGHT.palm, lifted a little, so they read as leaves near to). */
const LEAF: Record<SkyTime, string> = { dawn: '#4A2C50', day: PALM_DARK };
const BANANA: Record<SkyTime, string> = { dawn: '#5C3A5E', day: PALM };
/** The langurs' fur in the light: rosy at dawn, its own grey by morning. */
const FUR: Record<SkyTime, string> = { dawn: '#C9A3AE', day: '#F2EEE6' };

// ───────────────────────────── helpers ─────────────────────────────

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const wrap01 = (x: number): number => x - Math.floor(x);
/** A to-and-fro 0..1..0 (the CSS `alternate` of a linear animation). */
const pingPong = (x: number): number => 1 - Math.abs((((x % 2) + 2) % 2) - 1);

function hex3(h: string): THREE.Vector3 {
  const n = parseInt(h.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Linear through a table of [key, value] pairs, keys descending. */
function table(rows: readonly (readonly [number, number])[], k: number): number {
  if (k >= rows[0][0]) return rows[0][1];
  for (let i = 1; i < rows.length; i += 1) {
    const [k1, v1] = rows[i];
    const [k0, v0] = rows[i - 1];
    if (k >= k1) return v0 + (v1 - v0) * ((k - k0) / (k1 - k0));
  }
  return Infinity;
}

// ── the land: one height field for the shelf and both side banks ──

/** How far inside the shelf's edge a point is, metres (negative outside). */
function shelfInside(x: number, z: number): number {
  const dz = z - SHELF.cz;
  const rz = dz > 0 ? SHELF.front : SHELF.back;
  const nx = x / SHELF.rx;
  const nz = dz / rz;
  const a = Math.atan2(nz, nx);
  const wob = 1 + 0.05 * Math.sin(a * 3 + 0.7) + 0.035 * Math.sin(a * 5 + 2.1) + 0.02 * Math.sin(a * 9 + 0.3);
  return (wob - Math.hypot(nx, nz)) * Math.min(SHELF.rx, rz);
}

/** How far inland of a side bank's waterline a point is, metres (negative in the river). */
function bankInside(x: number, z: number): number {
  const side = x < 0 ? -1 : 1;
  const sx = table(SHORE, z) + 0.06 * Math.sin(z * 2.3 + side * 1.7) + 0.035 * Math.sin(z * 5.9 + side);
  return Math.abs(x) - sx;
}

/** The lip of any land `d` metres inside its edge: level from `LIP_IN` in, rounding down under the water at the edge. */
function lip(d: number): number {
  return GROUND - 0.13 * smooth(LIP_IN, -0.14, d);
}

/** A gentle unevenness, -1..1. */
function lumps(x: number, z: number): number {
  return 0.5 * Math.sin(x * 2.1 + z * 1.3) + 0.3 * Math.sin(x * 4.7 - z * 3.9 + 1.1) + 0.2 * Math.sin(x * 9.3 + z * 7.1 + 2.3);
}

/** The land's height at (x, z): the shelf, the side banks rising away from the water, or the river bed. */
function landHeight(x: number, z: number): number {
  const ds = shelfInside(x, z);
  let h = -0.45;
  if (ds > -0.2) {
    let s = lip(ds);
    if (ds >= LIP_IN) {
      // Hollows worn into the shelf, never above the bank, and none under the rocks.
      const nearRocks = Math.abs(x) < LEVEL.hx && z > LEVEL.z0 && z < LEVEL.z1;
      if (!nearRocks) {
        const ax = Math.max(0, Math.abs(x) - LEVEL.hx);
        const az = Math.max(0, LEVEL.z0 - z, z - LEVEL.z1);
        s -= 0.009 * (0.5 + 0.5 * Math.sin(x * 7.1 + z * 5.3)) * (0.5 + 0.5 * Math.sin(x * 3.3 - z * 8.9)) * smooth(0, 0.15, Math.hypot(ax, az));
      }
    }
    h = Math.max(h, s);
  }
  const db = bankInside(x, z);
  if (db > -0.2) {
    let b = lip(db);
    if (db >= LIP_IN) b += 0.22 * smooth(0.25, 2.2, db) + 0.4 * smooth(1.8, 5.5, db) + 0.04 * lumps(x, z) * smooth(0.2, 0.9, db);
    h = Math.max(h, b);
  }
  return h;
}

// ── geometry ──

/** Average the normals of vertices that share a position (a sphere's seam and poles), so the boulders shade smoothly. */
function smoothSeams(g: THREE.BufferGeometry): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i += 1) {
    const key = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    const list = groups.get(key);
    if (list) list.push(i);
    else groups.set(key, [i]);
  }
  const n = new THREE.Vector3();
  groups.forEach((list) => {
    if (list.length < 2) return;
    n.set(0, 0, 0);
    for (const i of list) n.add(new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)));
    n.normalize();
    for (const i of list) nor.setXYZ(i, n.x, n.y, n.z);
  });
  nor.needsUpdate = true;
}

/**
 * One rounded granite boulder, centred on the origin: a lumpy ellipsoid
 * (`seed`), its bottom flattened where it sits, its top cut flat at
 * `flatTop` of its height when given (the stepping stones), with world-mapped
 * uvs (metres) for the granite tile.
 */
function boulderGeometry(rx: number, ry: number, rz: number, seed: number, flatTop: number | null = null): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 30, 20);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const n = 0.5 * Math.sin(v.x * 3.1 + v.y * 1.7 + seed) + 0.3 * Math.sin(v.z * 5.3 - v.x * 2.2 + seed * 1.7)
      + 0.2 * Math.sin(v.y * 7.9 + v.z * 4.1 + seed * 2.3);
    v.multiplyScalar(1 + 0.07 * n);
    if (v.y < -0.55) v.y = -0.55 + (v.y + 0.55) * 0.3;
    if (flatTop !== null && v.y > flatTop) v.y = flatTop + (v.y - flatTop) * 0.06;
    pos.setXYZ(i, v.x * rx, v.y * ry, v.z * rz);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  smoothSeams(g);
  return g;
}

/** Bake the granite shader's light into a geometry placed in her frame: the lit share and the rim of light. */
function bakeLight(g: THREE.BufferGeometry, groundY: number, height: number, view: THREE.Vector3): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const lit = new Float32Array(pos.count);
  const rim = new Float32Array(pos.count);
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    n.fromBufferAttribute(nor, i);
    const sun = Math.max(0, n.dot(SUN_DIR));
    const sky = Math.max(0, n.y);
    const y01 = clamp01((pos.getY(i) - groundY) / Math.max(0.05, height));
    const ao = 0.6 + 0.4 * smooth(0, 0.45, y01);
    const wob = 0.5 + 0.5 * Math.sin(pos.getX(i) * 13 + pos.getZ(i) * 17 + pos.getY(i) * 9);
    lit[i] = clamp01((0.16 + 0.66 * sun + 0.24 * sky) * ao * (0.94 + 0.1 * wob));
    const edge = 1 - Math.abs(n.dot(view));
    const flat = Math.max(0, n.x * SUN_DIR.x + n.y * SUN_DIR.y * 0.6) / Math.hypot(SUN_DIR.x, SUN_DIR.y * 0.6);
    rim[i] = smooth(0.5, 0.95, edge) * smooth(0.1, 0.7, flat) * 0.75 * (0.4 + 0.6 * y01);
  }
  g.setAttribute('aLit', new THREE.BufferAttribute(lit, 1));
  g.setAttribute('aRim', new THREE.BufferAttribute(rim, 1));
}

/** Join geometries with the same attributes (position, normal, uv, aLit, aRim) into one. */
function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const names = ['position', 'normal', 'uv', 'aLit', 'aRim'];
  const out = new THREE.BufferGeometry();
  let count = 0;
  let icount = 0;
  for (const g of list) {
    count += g.getAttribute('position').count;
    icount += g.index ? g.index.count : g.getAttribute('position').count;
  }
  for (const name of names) {
    const size = list[0].getAttribute(name).itemSize;
    const arr = new Float32Array(count * size);
    let off = 0;
    for (const g of list) {
      const a = g.getAttribute(name) as THREE.BufferAttribute;
      arr.set(a.array as Float32Array, off);
      off += a.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const idx = new Uint32Array(icount);
  let base = 0;
  let io = 0;
  for (const g of list) {
    const n = g.getAttribute('position').count;
    if (g.index) {
      for (let i = 0; i < g.index.count; i += 1) idx[io++] = g.index.getX(i) + base;
    } else {
      for (let i = 0; i < n; i += 1) idx[io++] = i + base;
    }
    base += n;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

/** Re-map a geometry's uvs to its place in her frame (metres over `tile`), from x and z or x and y. */
function worldUv(g: THREE.BufferGeometry, tile: number, offset: number): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const ny = Math.abs(nor.getY(i));
    const u = (pos.getX(i) + pos.getZ(i) * (1 - ny) * 0.7) / tile + offset;
    const v = (ny > 0.6 ? pos.getZ(i) : pos.getY(i)) / tile + offset * 1.3;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

// ── the shaders ──

interface Shared {
  uP: { value: number };
  uHaze: { value: THREE.Vector3 };
  uHazeNear: { value: number };
  uHazeFar: { value: number };
  uHazeMax: { value: number };
}

const GRANITE_VERT = /* glsl */ `
attribute float aLit;
attribute float aRim;
varying vec2 vUv;
varying float vLit;
varying float vRim;
varying float vDepth;
void main() {
  vUv = uv;
  vLit = aLit;
  vRim = aRim;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const GRANITE_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uP;
uniform vec3 uD0; uniform vec3 uD1; uniform vec3 uD2; uniform vec3 uD3;
uniform vec3 uY0; uniform vec3 uY1; uniform vec3 uY2; uniform vec3 uY3;
uniform vec3 uRimD; uniform vec3 uRimY;
uniform float uTexAmt;
uniform vec3 uHaze; uniform float uHazeNear; uniform float uHazeFar; uniform float uHazeMax;
varying vec2 vUv;
varying float vLit;
varying float vRim;
varying float vDepth;
vec3 ramp(vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  t = clamp(t, 0.0, 1.0);
  if (t < 0.35) return mix(a, b, t / 0.35);
  if (t < 0.75) return mix(b, c, (t - 0.35) / 0.4);
  return mix(c, d, (t - 0.75) / 0.25);
}
void main() {
  float t = 1.0 - vLit;
  vec3 col = mix(ramp(uD0, uD1, uD2, uD3, t), ramp(uY0, uY1, uY2, uY3, t), uP);
  float tex = texture2D(uMap, vUv).r;
  col *= mix(1.0, tex / 0.8, uTexAmt);
  col += mix(uRimD, uRimY, uP) * vRim;
  col = mix(col, uHaze, uHazeMax * smoothstep(uHazeNear, uHazeFar, vDepth));
  gl_FragColor = vec4(col, 1.0);
}
`;

const WATER_VERT = /* glsl */ `
uniform vec4 uMapBox;
varying vec2 vXZ;
varying vec2 vMap;
varying float vFar;
void main() {
  vXZ = position.xz;
  vMap = vec2((position.x - uMapBox.x) / uMapBox.z, (position.z - uMapBox.y) / uMapBox.w);
  vFar = clamp((-position.z - 3.0) / 9.0, 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const WATER_FRAG = /* glsl */ `
uniform sampler2D uRip;
uniform sampler2D uShore;
uniform vec2 uRes;
uniform vec2 uFrame;
uniform float uHorizon;
uniform float uSunX;
uniform float uTime;
uniform float uP;
uniform vec4 uDo; uniform vec4 uYo;
uniform vec3 uD0; uniform vec3 uD1; uniform vec3 uD2; uniform vec3 uD3;
uniform vec3 uY0; uniform vec3 uY1; uniform vec3 uY2; uniform vec3 uY3;
uniform vec3 uGlitD; uniform vec3 uGlitY;
uniform vec3 uShallowD; uniform vec3 uShallowY;
varying vec2 vXZ;
varying vec2 vMap;
varying float vFar;
vec3 grad(vec3 a, vec3 b, vec3 c, vec3 d, vec4 o, float v) {
  if (v < o.y) return mix(a, b, (v - o.x) / (o.y - o.x));
  if (v < o.z) return mix(b, c, (v - o.y) / (o.z - o.y));
  return mix(c, d, clamp((v - o.z) / (o.w - o.z), 0.0, 1.0));
}
void main() {
  vec2 px = gl_FragCoord.xy / uRes * uFrame;
  float sy = uFrame.y - px.y;
  float v = clamp((sy - uHorizon) / max(1.0, uFrame.y - uHorizon), 0.0, 1.0);
  vec3 col = mix(grad(uD0, uD1, uD2, uD3, uDo, v), grad(uY0, uY1, uY2, uY3, uYo, v), uP);
  float near = 1.0 - smoothstep(0.55, 1.0, vFar);
  // Ripples drifting two ways across the current.
  vec2 uv1 = vec2(vXZ.x * 0.42 + uTime * 0.013, vXZ.y * 1.25 + uTime * 0.045);
  vec2 uv2 = vec2(vXZ.x * 0.71 - uTime * 0.011, vXZ.y * 2.1 - uTime * 0.028 + 0.37);
  float r = texture2D(uRip, uv1).r + texture2D(uRip, uv2).r - 1.0;
  // The shallows: the sand showing through, foam lapping at every shore, the stones' reflections.
  vec3 sh = texture2D(uShore, vMap).rgb;
  float d = sh.r;
  col = mix(col, mix(uShallowD, uShallowY, uP), (1.0 - smoothstep(0.0, 0.7, d)) * 0.38);
  col *= 1.0 - 0.5 * sh.g;
  col *= 1.0 + 0.2 * r * near;
  vec3 glit = mix(uGlitD, uGlitY, uP);
  // The sun's road of glitter: under the sun, widening toward the reader.
  float dx = (px.x - uSunX) / (uFrame.y * (0.025 + 0.2 * v));
  float road = exp(-dx * dx);
  col += glit * road * smoothstep(0.25, 0.85, r) * (1.0 - 0.45 * v) * (0.35 + 0.65 * near);
  col += glit * 0.22 * smoothstep(0.62, 0.95, r) * near;
  // Foam: a band at the waterline that swells and falls back as the river laps.
  float lap = 0.5 + 0.5 * sin(uTime * 1.25 + vXZ.x * 2.3 + vXZ.y * 3.1);
  float band = 0.035 + 0.075 * lap;
  float froth = smoothstep(0.42, 0.75, texture2D(uRip, vXZ * vec2(2.3, 4.1) + vec2(uTime * 0.02, -uTime * 0.035)).r
    + 0.5 * texture2D(uRip, vXZ * vec2(5.1, 7.9) - vec2(uTime * 0.03, uTime * 0.02)).r);
  float edge = 1.0 - smoothstep(0.0, 0.02, d);
  float foam = max((1.0 - smoothstep(band * 0.3, band, d)) * froth, 0.55 * edge) * near;
  col = mix(col, mix(vec3(1.0, 0.9, 0.86), vec3(0.98, 0.97, 0.93), uP), foam * 0.62);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** The haze over far things that are not the room's shaders (the sprites): the same uniforms, after the output conversion. */
function hazed<M extends THREE.Material>(m: M, u: Shared): M {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uHazeC = u.uHaze;
    shader.uniforms.uHazeNear = u.uHazeNear;
    shader.uniforms.uHazeFar = u.uHazeFar;
    shader.uniforms.uHazeMax = u.uHazeMax;
    shader.vertexShader = `varying float vHampiHaze;\n${shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n\tvHampiHaze = -mvPosition.z;',
    )}`;
    shader.fragmentShader = `uniform vec3 uHazeC;\nuniform float uHazeNear;\nuniform float uHazeFar;\nuniform float uHazeMax;\nvarying float vHampiHaze;\n${shader.fragmentShader.replace(
      '#include <colorspace_fragment>',
      '#include <colorspace_fragment>\n\tgl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeC, uHazeMax * smoothstep(uHazeNear, uHazeFar, vHampiHaze));',
    )}`;
  };
  m.customProgramCacheKey = () => 'hampi-river-haze';
  return m;
}

/** A texture of data (the shaders read its values as they are). */
function dataTex(t: THREE.CanvasTexture | null): THREE.CanvasTexture | null {
  if (t) t.colorSpace = THREE.NoColorSpace;
  return t;
}

/**
 * The river's shallows, as a map over her frame's floor (x from `box.x`, z
 * from `box.y`, `box.z` by `box.w` metres): red, how far out from the nearest
 * waterline (0 at it, 1 at half a metre out); green, how dark a stone's
 * reflection lies there.
 */
function shoreMap(box: { x: number; y: number; z: number; w: number }, nx: number, nz: number): THREE.DataTexture {
  const data = new Uint8Array(nx * nz * 4);
  const stones = [
    ...STONES.map((s) => ({ x: s.x, z: s.z, rx: s.rx, rz: s.rz, top: s.top })),
    ...PEBBLES.map((p) => ({ x: p.x, z: p.z, rx: p.r, rz: p.r * 0.85, top: p.top })),
  ];
  for (let j = 0; j < nz; j += 1) {
    const z = box.y + ((j + 0.5) / nz) * box.w;
    for (let i = 0; i < nx; i += 1) {
      const x = box.x + ((i + 0.5) / nx) * box.z;
      let dist = LIP_SHORE - Math.max(shelfInside(x, z), bankInside(x, z));
      let refl = 0;
      for (const s of stones) {
        const dx = (x - s.x) / s.rx;
        const dz = (z - s.z) / s.rz;
        if (Math.abs(dx) > 4 || Math.abs(dz) > 6) continue;
        const e = Math.hypot(dx, dz);
        dist = Math.min(dist, (e - 1) * Math.min(s.rx, s.rz));
        // The reflection lies toward the reader, under the stone on screen.
        const back = z - s.z;
        const len = s.rz + 0.12 + 2.5 * s.top;
        if (back > 0 && back < len && Math.abs(dx) < 1) refl = Math.max(refl, Math.pow(1 - dx * dx, 0.7) * (1 - smooth(s.rz * 0.6, len, back)) * 0.75);
      }
      const k = (j * nx + i) * 4;
      data[k] = Math.round(255 * clamp01(dist / 0.5));
      data[k + 1] = Math.round(255 * clamp01(refl));
      data[k + 2] = 0;
      data[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// ───────────────────────────── the room ─────────────────────────────

/**
 * Build the river bank: everything near her into `stage` (one group, placed by
 * `setBody`), the game's painted far bank into the scene behind it.
 *
 * @param framing The setting's framing (its floor, her height, the tilt), which lays the far sheets.
 * @param moments The clip times each landing turns gold (the sun's climb) and the bells ring.
 */
export function buildHampiRiverRoom(ctx: SceneWorldContext, stage: THREE.Group, framing: HampiRiverFraming, moments: HampiMoments): HampiRiverRoom {
  const { scene } = ctx;
  const tilt = THREE.MathUtils.degToRad(framing.tiltDeg);
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const view = new THREE.Vector3(0, sinT, cosT);
  const golds = [...moments.golds].sort((a, b) => a.t - b.t);
  const bellsAt = moments.bellsAt;
  const world = new THREE.Group();
  world.name = 'hampi-river-room';
  stage.add(world);

  const shared: Shared = {
    uP: { value: 0 },
    uHaze: { value: hex3(MIST.dawn) },
    uHazeNear: { value: 1e9 },
    uHazeFar: { value: 2e9 },
    uHazeMax: { value: HAZE_MAX },
  };

  const graniteTex = dataTex(painted(512, 512, (g, w) => paintGraniteTile(g, w), 'both'));
  const graniteMat = (ramp: Record<SkyTime, readonly string[]>, texAmt: number): THREE.ShaderMaterial => new THREE.ShaderMaterial({
    vertexShader: GRANITE_VERT,
    fragmentShader: GRANITE_FRAG,
    uniforms: {
      uMap: { value: graniteTex },
      uTexAmt: { value: graniteTex ? texAmt : 0 },
      uP: shared.uP,
      uD0: { value: hex3(ramp.dawn[0]) }, uD1: { value: hex3(ramp.dawn[1]) }, uD2: { value: hex3(ramp.dawn[2]) }, uD3: { value: hex3(ramp.dawn[3]) },
      uY0: { value: hex3(ramp.day[0]) }, uY1: { value: hex3(ramp.day[1]) }, uY2: { value: hex3(ramp.day[2]) }, uY3: { value: hex3(ramp.day[3]) },
      uRimD: { value: hex3(RIM.dawn) }, uRimY: { value: hex3(RIM.day) },
      uHaze: shared.uHaze, uHazeNear: shared.uHazeNear, uHazeFar: shared.uHazeFar, uHazeMax: shared.uHazeMax,
    },
  });
  const basic = (p: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => hazed(new THREE.MeshBasicMaterial({ fog: false, ...p }), shared);

  // ── the far sheets: the dawn and the morning sky, the sun, the dawn and the morning land and river ──
  const papers = {
    skyDawn: sheet(8, 8), skyDay: sheet(8, 8), backDawn: sheet(8, 8), backDay: sheet(8, 8),
  };
  const farMat = (opaque: boolean): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({
    transparent: !opaque, fog: false, depthWrite: false, color: 0xffffff,
  });
  const skyDawnMat = farMat(true);
  const skyDayMat = farMat(false);
  const backDawnMat = farMat(false);
  const backDayMat = farMat(false);
  const texs: Record<keyof typeof papers, THREE.CanvasTexture | null> = { skyDawn: null, skyDay: null, backDawn: null, backDay: null };
  const farSheet = (mat: THREE.Material, order: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.renderOrder = order;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const skyDawnSheet = farSheet(skyDawnMat, -9);
  const skyDaySheet = farSheet(skyDayMat, -8.95);
  const backDawnSheet = farSheet(backDawnMat, -8.5);
  const backDaySheet = farSheet(backDayMat, -8.45);
  skyDawnMat.color.set(papers.skyDawn ? 0xffffff : 0xb0548a);

  /** A group standing at a far sheet's depth whose units are the frame's CSS pixels (x right of the middle, y up from it). */
  const pxGroup = (): THREE.Group => {
    const gr = new THREE.Group();
    scene.add(gr);
    return gr;
  };
  const sunLayer = pxGroup();
  const templeLayer = pxGroup();
  const coracleLayer = pxGroup();
  const mistLayer = pxGroup();
  const glintLayer = pxGroup();
  const birdLayer = pxGroup();

  /** A flat card in a px layer: `w` x `h` px, its pivot at (`ox`, `oy`) of the card (0..1, from the top left). */
  const card = (
    layer: THREE.Group, tex: THREE.Texture | null, order: number, ox = 0.5, oy = 0.5, additive = false, colour = 0xffffff,
  ): { m: THREE.Mesh; mat: THREE.MeshBasicMaterial } => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex ?? undefined, color: colour, transparent: true, depthWrite: false, fog: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5 - ox, oy - 0.5, 0), mat);
    m.renderOrder = order;
    m.visible = !!tex;
    m.frustumCulled = false;
    layer.add(m);
    return { m, mat };
  };

  // The sun.
  const sunTex = painted(256, 256, paintSunSprite);
  const sun = card(sunLayer, sunTex, -8.7);
  // The temple's saffron flag, its glow and its rings of sound when the bells ring, the birds lifting off it.
  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.3, -0.35, 0, 0, -0.75, 0], 3));
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshBasicMaterial({ color: SAFFRON, side: THREE.DoubleSide, fog: false, depthWrite: false, transparent: true }));
  flag.renderOrder = -8.4;
  flag.frustumCulled = false;
  templeLayer.add(flag);
  const pole = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: '#5A3A2A', fog: false, depthWrite: false, transparent: true }));
  pole.renderOrder = -8.41;
  pole.frustumCulled = false;
  templeLayer.add(pole);
  const glowTex = painted(128, 128, paintGlowSprite);
  const bellGlow = card(templeLayer, glowTex, -8.39, 0.5, 0.5, true, 0xffc870);
  const ringTex = painted(256, 256, paintRingSprite);
  const rings = [0, 0.8, 1.6].map((delay) => ({ ...card(templeLayer, ringTex, -8.38, 0.5, 0.5, false, 0xffe296), delay }));
  const birdTex = painted(72, 36, paintBirdSprite);
  const bellBirds = Array.from({ length: 6 }, (_, i) => ({ ...card(templeLayer, birdTex, -8.37, 0.5, 1), i }));
  // The coracle drifting across, the mist lying on the water, the glints on the painted river.
  const coracleTex = painted(CORACLE_CARD.w * 4, CORACLE_CARD.h * 4, paintCoracleSprite);
  const coracle = card(coracleLayer, coracleTex, -8.36, 0, 0);
  const mist = card(mistLayer, glowTex, -8.35, 0.5, 0.5, false, 0xffeee1);
  const glintTex = painted(32, 32, paintGlintSprite);
  const glints = Array.from({ length: 14 }, (_, i) => {
    const r = (n: number): number => wrap01(Math.sin((i + 1) * 77.7 + n * 19.3) * 43758.5453);
    return { ...card(glintLayer, glintTex, -8.34, 0.5, 0.5, true, 0xfff2d8), v: r(1), u: r(2) - 0.5, size: r(3), dur: 1.6 + r(4) * 2.4, ph: r(5) };
  });
  // Birds crossing the sky: two flocks.
  const FLOCKS = [{ y: 0.28, dur: 34, delay: -8, n: 4, s: 1 }, { y: 0.5, dur: 48, delay: -30, n: 3, s: 0.8 }] as const;
  const flockBirds = FLOCKS.flatMap((f, fi) => Array.from({ length: f.n }, (_, j) => ({ ...card(birdLayer, birdTex, -8.3, 0.5, 1), fi, j })));

  // ── the river ──
  const MAP_BOX = { x: -9, y: -11, z: 18, w: 14.6 };
  const shore = shoreMap(MAP_BOX, 768, 624);
  ctx.track(shore);
  const rippleTex = dataTex(painted(512, 512, (g, w) => paintRippleTile(g, w), 'both'));
  const stopVec = (t: SkyTime): THREE.Vector4 => {
    const s = WATER_STOPS[t];
    return new THREE.Vector4(s[0][0], s[1][0], s[2][0], s[3][0]);
  };
  const waterUniforms = {
    uRip: { value: rippleTex },
    uShore: { value: shore },
    uMapBox: { value: new THREE.Vector4(MAP_BOX.x, MAP_BOX.y, MAP_BOX.z, MAP_BOX.w) },
    uRes: { value: new THREE.Vector2(1, 1) },
    uFrame: { value: new THREE.Vector2(1, 1) },
    uHorizon: { value: 0 },
    uSunX: { value: 0 },
    uTime: { value: 0 },
    uP: shared.uP,
    uDo: { value: stopVec('dawn') },
    uYo: { value: stopVec('day') },
    uD0: { value: hex3(WATER_STOPS.dawn[0][1]) }, uD1: { value: hex3(WATER_STOPS.dawn[1][1]) },
    uD2: { value: hex3(WATER_STOPS.dawn[2][1]) }, uD3: { value: hex3(WATER_STOPS.dawn[3][1]) },
    uY0: { value: hex3(WATER_STOPS.day[0][1]) }, uY1: { value: hex3(WATER_STOPS.day[1][1]) },
    uY2: { value: hex3(WATER_STOPS.day[2][1]) }, uY3: { value: hex3(WATER_STOPS.day[3][1]) },
    uGlitD: { value: hex3(GLITTER.dawn) }, uGlitY: { value: hex3(GLITTER.day) },
    uShallowD: { value: hex3(SHALLOW.dawn) }, uShallowY: { value: hex3(SHALLOW.day) },
  };
  {
    const len = WATER_NEAR - WATER_FAR;
    const geo = new THREE.PlaneGeometry(26, len, 8, 48).rotateX(-Math.PI / 2).translate(0, WATER_Y, (WATER_NEAR + WATER_FAR) / 2);
    const water = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms: waterUniforms }));
    water.name = 'hampi-water';
    water.renderOrder = -6;
    world.add(water);
  }

  // ── the land: the shelf and the side banks, one height field (its triangles under the river left out) ──
  {
    const NX = 200;
    const NZ = 190;
    const xs: number[] = [];
    for (let i = 0; i <= NX; i += 1) {
      const u = (i / NX) * 2 - 1;
      xs.push(Math.sign(u) * (3 * Math.abs(u) + 8 * u * u));
    }
    const zs: number[] = [];
    const Z0 = WATER_NEAR - 0.2;
    const Z1 = -7.9;
    for (let j = 0; j <= NZ; j += 1) {
      const u = j / NZ;
      // Denser near her, where the shelf's lip is.
      zs.push(Z0 + (Z1 - Z0) * (0.55 * u + 0.45 * u * u));
    }
    const pos = new Float32Array((NX + 1) * (NZ + 1) * 3);
    const uv = new Float32Array((NX + 1) * (NZ + 1) * 2);
    for (let j = 0; j <= NZ; j += 1) {
      for (let i = 0; i <= NX; i += 1) {
        const k = j * (NX + 1) + i;
        const x = xs[i];
        const z = zs[j];
        pos[k * 3] = x;
        pos[k * 3 + 1] = landHeight(x, z);
        pos[k * 3 + 2] = z;
        uv[k * 2] = x / 1.1;
        uv[k * 2 + 1] = z / 1.1;
      }
    }
    const idx: number[] = [];
    const under = (k: number): boolean => pos[k * 3 + 1] < WATER_Y - 0.03;
    for (let j = 0; j < NZ; j += 1) {
      for (let i = 0; i < NX; i += 1) {
        const a = j * (NX + 1) + i;
        const b = a + 1;
        const c = a + NX + 1;
        const d = c + 1;
        if (under(a) && under(b) && under(c) && under(d)) continue;
        idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // The light: the granite's own, darker and wet down at the waterline, patches of damp on the shelf.
    bakeLight(geo, GROUND - 0.4, 1.2, view);
    const lit = geo.getAttribute('aLit') as THREE.BufferAttribute;
    const rim = geo.getAttribute('aRim') as THREE.BufferAttribute;
    for (let k = 0; k < lit.count; k += 1) {
      const x = pos[k * 3];
      const y = pos[k * 3 + 1];
      const z = pos[k * 3 + 2];
      const wet = 1 - smooth(WATER_Y, GROUND + 0.004, y);
      const damp = 0.5 + 0.5 * Math.sin(x * 2.7 + z * 3.4 + 1.3) * Math.sin(x * 5.1 - z * 2.2);
      const grain = 0.5 + 0.5 * Math.sin(x * 11.3 + z * 7.7) * Math.sin(x * 6.1 - z * 13.9 + 0.7);
      lit.setX(k, clamp01(lit.getX(k) * (1 - 0.55 * wet) * (0.82 + 0.2 * damp) * (0.94 + 0.08 * grain) - 0.05));
      rim.setX(k, rim.getX(k) * 0.4);
    }
    const land = new THREE.Mesh(geo, graniteMat(BANK_RAMP, 0.8));
    land.name = 'hampi-bank';
    world.add(land);
  }

  // ── the stepping stones and the smaller rocks in the river ──
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const s of STONES) {
      // A flat-topped stone: its top `top` out of the water, its body under it.
      const ry = 0.2;
      const g = boulderGeometry(s.rx * 1.05, ry, s.rz * 1.05, s.seed, 0.62);
      g.translate(s.x, WATER_Y + s.top - ry * 0.62 * 1.07, s.z);
      worldUv(g, 0.9, s.seed * 0.37);
      bakeLight(g, WATER_Y - 0.02, s.top + 0.05, view);
      parts.push(g);
    }
    for (const p of PEBBLES) {
      const ry = p.top * 1.6;
      const g = boulderGeometry(p.r * 1.1, ry, p.r * 0.95, p.seed);
      g.translate(p.x, WATER_Y + p.top - ry, p.z);
      worldUv(g, 0.7, p.seed * 0.41);
      bakeLight(g, WATER_Y - 0.02, p.top + 0.04, view);
      parts.push(g);
    }
    const stones = new THREE.Mesh(mergeAll(parts), graniteMat(GRANITE_RAMP, 0.6));
    stones.name = 'hampi-stones';
    world.add(stones);
  }

  // ── the boulder piles on the side banks (placed and sized in `fit`) ──
  const pileGeos = PILE_SHAPES.map((shape) => {
    const parts = shape.map((b) => {
      const g = boulderGeometry(b.rx, b.ry, b.rz, b.seed);
      g.translate(b.x, b.y, b.z);
      return g;
    });
    const top = Math.max(...shape.map((b) => b.y + b.ry));
    const half = Math.max(...shape.map((b) => Math.abs(b.x) + b.rx));
    return { parts, top, half };
  });
  const piles = PILES.map((def, pi) => {
    const shape = PILE_SHAPES[def.shape];
    // The heaps are drawn with +x outward: mirrored on the reader's left.
    const parts = pileGeos[def.shape].parts.map((g0) => {
      const g = g0.clone();
      if (def.side < 0) {
        g.scale(-1, 1, 1);
        const idx = g.index;
        if (idx) {
          for (let i = 0; i < idx.count; i += 3) {
            const a = idx.getX(i + 1);
            idx.setX(i + 1, idx.getX(i + 2));
            idx.setX(i + 2, a);
          }
        }
        g.computeVertexNormals();
        smoothSeams(g);
      }
      worldUv(g, 1.0, pi * 0.53);
      bakeLight(g, 0, pileGeos[def.shape].top, view);
      return g;
    });
    const mesh = new THREE.Mesh(mergeAll(parts), graniteMat(GRANITE_RAMP, 0.62));
    mesh.name = `hampi-pile-${pi}`;
    world.add(mesh);
    return { def, shape, mesh, top: pileGeos[def.shape].top, half: pileGeos[def.shape].half, scale: 1 };
  });
  pileGeos.forEach((p) => p.parts.forEach((g) => g.dispose()));

  // ── the langurs on the piles ──
  const LANGUR_RES = 4;
  const langurTex: Record<LangurPart, THREE.CanvasTexture | null> = {
    body: painted(LANGUR_CARD.w * LANGUR_RES, LANGUR_CARD.h * LANGUR_RES, (g, w, h) => paintLangurSprite(g, w, h, 'body')),
    head: painted(LANGUR_CARD.w * LANGUR_RES, LANGUR_CARD.h * LANGUR_RES, (g, w, h) => paintLangurSprite(g, w, h, 'head')),
    tail: painted(LANGUR_CARD.w * LANGUR_RES, LANGUR_CARD.h * LANGUR_RES, (g, w, h) => paintLangurSprite(g, w, h, 'tail')),
  };
  const langurMats: Record<LangurPart, THREE.MeshBasicMaterial> = {
    body: basic({ map: langurTex.body ?? undefined, alphaTest: 0.35, side: THREE.DoubleSide }),
    head: basic({ map: langurTex.head ?? undefined, alphaTest: 0.35, side: THREE.DoubleSide }),
    tail: basic({ map: langurTex.tail ?? undefined, alphaTest: 0.35, side: THREE.DoubleSide }),
  };
  /** One card unit, metres: the card's 80 units are about 0.8 m (a sitting langur, its tail hanging). */
  const LU = 0.0105;
  const SEAT = LANGUR_PIVOTS.seat;
  const langurPart = (part: LangurPart, pivot: { x: number; y: number }, dz: number): THREE.Mesh => {
    const geo = new THREE.PlaneGeometry(LANGUR_CARD.w * LU, LANGUR_CARD.h * LU)
      .translate((LANGUR_CARD.w / 2 - pivot.x) * LU, (pivot.y - LANGUR_CARD.h / 2) * LU, 0);
    const m = new THREE.Mesh(geo, langurMats[part]);
    m.position.set((pivot.x - SEAT.x) * LU, (SEAT.y - pivot.y) * LU, dz);
    return m;
  };
  const langurs = piles.flatMap((pile) => pile.def.langurs.map((l, li) => {
    const gr = new THREE.Group();
    gr.name = 'hampi-langur';
    const tail = langurPart('tail', LANGUR_PIVOTS.tail, -0.004);
    const body = langurPart('body', SEAT, 0);
    const head = langurPart('head', LANGUR_PIVOTS.head, 0.004);
    gr.add(tail, body, head);
    gr.visible = !!langurTex.body;
    world.add(gr);
    return { pile, def: l, gr, head, tail, ph: pile.def.z * 1.7 + li * 2.3 };
  }));

  // ── palms and banana clumps on the side banks ──
  // Each palm its own card (square, its foot at the bottom middle, leaning toward the middle of the frame once mirrored).
  const leafMats: THREE.MeshBasicMaterial[] = [];
  const palms = PALMS.map((def) => {
    const tex = painted(512, 512, (g, w, h) => paintPalmSprite(g, w, h, 60 + def.seed, Math.abs(def.lean)));
    const mat = basic({ map: tex ?? undefined, alphaTest: 0.3, side: THREE.DoubleSide });
    leafMats.push(mat);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), mat);
    mesh.visible = !!tex;
    world.add(mesh);
    return { def, mesh, ok: !!tex };
  });
  const bananaTex = painted(256, 160, (g, w, h) => paintBananaSprite(g, w, h, 51));
  const bananaMat = basic({ map: bananaTex ?? undefined, alphaTest: 0.3, side: THREE.DoubleSide });
  const bananaClumps = BANANAS.map((def) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1).translate(0, 0.5, 0), bananaMat);
    mesh.visible = !!bananaTex;
    world.add(mesh);
    return { def, mesh };
  });

  // ── the chair: on the shelf just behind her, its back toward her ──
  {
    const chair = new THREE.Group();
    chair.name = 'hampi-chair';
    const dark = new THREE.MeshLambertMaterial({ color: STONE, fog: false });
    const wood = new THREE.MeshLambertMaterial({ color: STONE_MID, fog: false });
    const seatWood = new THREE.MeshLambertMaterial({ color: GRANITE_DARK, fog: false });
    const post = 0.045;
    const hw = CHAIR.width / 2 - post / 2;
    const zBack = CHAIR.z + CHAIR.depth / 2 - post / 2;
    const zFront = CHAIR.z - CHAIR.depth / 2 + post / 2;
    const add = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): void => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, GROUND + y, z);
      chair.add(b);
    };
    for (const sx of [-1, 1]) {
      // The back posts (nearest her) to the top of the back, the far legs to the seat; a side rung low between them.
      add(post, CHAIR.back, post, dark, CHAIR.x + sx * hw, CHAIR.back / 2, zBack);
      add(post, CHAIR.seat, post, dark, CHAIR.x + sx * hw, CHAIR.seat / 2, zFront);
      add(0.022, 0.026, CHAIR.depth - post, wood, CHAIR.x + sx * hw, 0.16, CHAIR.z);
    }
    add(CHAIR.width - post, 0.026, 0.022, wood, CHAIR.x, 0.2, zFront);
    add(CHAIR.width - post, 0.026, 0.022, wood, CHAIR.x, 0.2, zBack);
    // The top rail and a slat across the back.
    add(CHAIR.width + 0.01, 0.06, 0.032, wood, CHAIR.x, CHAIR.back - 0.03, zBack);
    add(CHAIR.width - post, 0.045, 0.02, wood, CHAIR.x, 0.72, zBack);
    // The seat.
    add(CHAIR.width + 0.01, 0.04, CHAIR.depth + 0.01, seatWood, CHAIR.x, CHAIR.seat - 0.02, CHAIR.z);
    world.add(chair);
  }

  // ── fitting to the frame ──
  let sceneW = 1;
  let sceneH = 1;
  let metre = 1;
  let camZ = 1;
  let floorY = 0;
  let geo: RiverGeo | null = null;
  /** Where the 3D river's far edge lands on screen (CSS px from the top). */
  let seamY = 0;

  /** Where a point of her frame (metres) lands on screen, CSS px from the top. */
  const screenY = (y: number, z: number): number => {
    const dy = y * metre;
    const dz = z * metre;
    const ty = floorY + dy * cosT - dz * sinT;
    const tz = dy * sinT + dz * cosT;
    return sceneH / 2 - (ty * camZ) / (camZ - tz);
  };
  /** Where a point of her frame (metres) lands across the screen, CSS px from the left. */
  const screenX = (x: number, y: number, z: number): number => {
    const tz = (y * sinT + z * cosT) * metre;
    return sceneW / 2 + (x * metre * camZ) / (camZ - tz);
  };
  /** A point of her frame's distance in front of the camera, along its axis. */
  const camDist = (y: number, z: number): number => camZ - (y * metre * sinT + z * metre * cosT);
  /** Half what the frame shows across, in metres, at depth `z` behind her. */
  const halfAcross = (z: number): number => (sceneW / 2) * ((camZ - z * metre * cosT) / camZ) / metre;

  const repaint = (key: keyof typeof papers, mat: THREE.MeshBasicMaterial, scale: number, paint: (p: ReturnType<typeof framePaper>) => void): void => {
    const paper: Sheet | null = papers[key];
    if (!paper) return;
    try {
      paint(framePaper(paper, sceneW, sceneH, scale));
    } catch (e) {
      console.warn('[HampiRiverRoom] paint failed:', (e as Error).message);
      return;
    }
    texs[key]?.dispose();
    const t = canvasTexture(paper.c);
    texs[key] = t;
    mat.map = t;
    mat.needsUpdate = true;
  };

  /** The columns of the frame above the far bank where the sun climbs and the temple and the mandapa stand: kept clear. */
  let keep: { x0: number; x1: number }[] = [];
  const clearOfKeep = (x0: number, x1: number): boolean => keep.every((k) => x1 < k.x0 || x0 > k.x1);

  const fit = (width: number, height: number): void => {
    sceneW = Math.max(1, width);
    sceneH = Math.max(1, height);
    floorY = -sceneH * framing.floor;
    let bodyH = sceneH * framing.bodyHeight;
    if (framing.maxWidthFrac) bodyH = Math.min(bodyH, sceneW * framing.maxWidthFrac);
    metre = bodyH / 1.7;
    camZ = ctx.rig.screenPlaneDistance;
    const W = sceneW;
    const H = sceneH;

    // The haze: clear at her and the piles beside her, thickest at the river's far end.
    shared.uHazeNear.value = camDist(0.4, -2.2);
    shared.uHazeFar.value = camDist(0, WATER_FAR);

    // The game's river bank laid out for this frame: her head, shoulders, hips, knees and the rocks' tops as they land on
    // screen; nothing wiped round her (she stands in front of it).
    const LLpx = LL_M * metre;
    const headTop = screenY(1.72, 0.08);
    const rig: HampiScreenRig = {
      W, H, cx: W / 2,
      noseY: headTop + 0.2 * LLpx,
      shoulderY: screenY(LAYOUT.shoulderY, 0.05),
      hipY: screenY(LAYOUT.hipY, 0.12),
      kneeY: screenY(0.48, 0.11),
      floorY: screenY(0, LAYOUT.rockA.z),
      LL: LLpx,
      SW: 0.36 * metre,
      leftOnScreen: 1,
    };
    const g0 = riverGeo(rig);
    // In a narrow frame the game's sun climbs to just under its plate in the top corner; here the props' tally stands
    // there (`TALLY`), so the climb stops just under the tally instead.
    // Where that leaves too short a climb (a short frame), it climbs on past the tally to above it.
    const sunPath = { ...g0.sun };
    if (Math.min(sunPath.x0, sunPath.x1) - sunPath.r * 1.5 < TALLY.x1) {
      const under = TALLY.y1 + sunPath.r * 1.35;
      const climb = sunPath.y0 - sunPath.y1;
      sunPath.y1 = under <= sunPath.y0 - 0.6 * climb ? Math.max(sunPath.y1, under) : Math.max(sunPath.r * 1.5, TALLY.y0 - sunPath.r * 1.4);
    }
    // In the game's wide layout the gopuram stands left of her, where the tally is on a narrow window: then it
    // changes places with the mandapa (or crosses to her other side).
    let temple = g0.temple;
    let mandapa = g0.mandapa;
    const tallyHit = (t: RiverGeo['temple']): boolean => t.x - t.w * 0.6 < TALLY.x1 + 8 && t.baseY - t.h * 1.12 < TALLY.y1 + 8 && t.baseY > TALLY.y0;
    if (tallyHit(temple)) {
      const x = mandapa ? mandapa.x : 2 * g0.cx - temple.x;
      if (mandapa) mandapa = { ...mandapa, x: temple.x };
      temple = { ...temple, x };
    }
    const g: RiverGeo = { ...g0, sun: sunPath, temple, mandapa, core: [], halo: [] };
    geo = g;
    seamY = screenY(WATER_Y, WATER_FAR);

    // The sheets, filling the frame exactly at their depths.
    const place = (o: THREE.Object3D, depth: number, sized: boolean): number => {
      const gz = -camZ * depth;
      const gk = (camZ - gz) / camZ;
      o.position.set(0, 0, gz);
      if (sized) o.scale.set(W * gk, H * gk, 1);
      else o.scale.set(gk, gk, 1);
      return gk;
    };
    place(skyDawnSheet, DEPTH.skyDawn, true);
    place(skyDaySheet, DEPTH.skyDay, true);
    place(backDawnSheet, DEPTH.backDawn, true);
    place(backDaySheet, DEPTH.backDay, true);
    place(sunLayer, DEPTH.sun, false);
    place(templeLayer, DEPTH.temple, false);
    place(coracleLayer, DEPTH.coracle, false);
    place(mistLayer, DEPTH.mist, false);
    place(glintLayer, DEPTH.glints, false);
    place(birdLayer, DEPTH.birds, false);

    const res = Math.min(1.5, 1800 / Math.max(W, H));
    repaint('skyDawn', skyDawnMat, res * 0.7, (p) => paintSky(p, g, 'dawn'));
    repaint('skyDay', skyDayMat, res * 0.7, (p) => paintSky(p, g, 'day'));
    repaint('backDawn', backDawnMat, res, (p) => paintBackdrop(p, g, 'dawn'));
    repaint('backDay', backDayMat, res, (p) => paintBackdrop(p, g, 'day'));
    skyDaySheet.visible = !!texs.skyDay;
    backDawnSheet.visible = !!texs.backDawn;
    backDaySheet.visible = !!texs.backDay;

    // The water shader reads the frame's pixels.
    waterUniforms.uFrame.value.set(W, H);
    waterUniforms.uHorizon.value = g.horizonY;

    // The sun and its glow.
    sun.m.scale.set(g.sun.r * 6, g.sun.r * 6, 1);
    // The flag on the gopuram's crown, the bells' glow over it.
    const crown = templeTop(g);
    const flagH = g.temple.h * 0.08;
    pole.position.set(g.temple.x - W / 2, H / 2 - (crown - flagH * 1.6), 0);
    pole.scale.set(Math.max(1, g.k), flagH * 2, 1);
    flag.position.set(g.temple.x - W / 2, H / 2 - (crown - flagH * 1.6), 0);
    flag.scale.set(flagH, flagH, 1);
    // The mist on the water under the far bank.
    mist.m.scale.set(W * 1.4, g.LL * 0.3, 1);

    // What the piles, the palms and the clumps keep clear of: the sun's climb, the gopuram, the mandapa.
    keep = [
      { x0: Math.min(g.sun.x0, g.sun.x1) - g.sun.r * 2.4, x1: Math.max(g.sun.x0, g.sun.x1) + g.sun.r * 2.4 },
      { x0: g.temple.x - g.temple.w * 0.7, x1: g.temple.x + g.temple.w * 0.7 },
    ];
    if (g.mandapa) keep.push({ x0: g.mandapa.x - g.mandapa.w * 0.6, x1: g.mandapa.x + g.mandapa.w * 0.6 });

    // The piles: at their fraction of the frame, sized so that over the kept columns they stay below the far bank.
    for (const pile of piles) {
      const { def } = pile;
      const x = def.side * Math.max(def.minX, def.frac * halfAcross(def.z));
      const foot = landHeight(x, def.z) - 0.06;
      const extra = def.langurs.length ? 0.55 : 0;
      const fits = (s: number): boolean => {
        const top = screenY(foot + (pile.top + extra) * s, def.z);
        const x0 = screenX(x - pile.half * s, foot, def.z);
        const x1 = screenX(x + pile.half * s, foot, def.z);
        const limit = clearOfKeep(x0, x1) ? H * 0.16 : g.horizonY + H * 0.004;
        return top >= limit;
      };
      let s = 1.15;
      if (!fits(s)) {
        let lo = 0.3;
        let hi = s;
        for (let i = 0; i < 18; i += 1) {
          const mid = (lo + hi) / 2;
          if (fits(mid)) lo = mid;
          else hi = mid;
        }
        s = lo;
      }
      pile.scale = s;
      pile.mesh.position.set(x, foot, def.z);
      pile.mesh.scale.setScalar(s);
    }
    // The langurs on their boulders, toward the front of its top, facing her.
    for (const l of langurs) {
      const { pile, def: ld } = l;
      const b = pile.shape[ld.on];
      const s = pile.scale;
      const up = Math.sqrt(Math.max(0.04, 1 - (ld.dx / b.rx) ** 2 - ld.zf * ld.zf));
      const bx = pile.def.side * (b.x + ld.dx) * s;
      l.gr.position.set(pile.mesh.position.x + bx, pile.mesh.position.y + (b.y + b.ry * up * 0.97) * s, pile.def.z + (b.z + b.rz * ld.zf) * s);
      l.gr.scale.set(-pile.def.side * ld.size, ld.size, 1);
    }

    // The palms on the banks, pushed out of the kept columns (and out of sight if need be).
    for (const { def, mesh, ok } of palms) {
      const z = def.z;
      let x = def.side * Math.max(table(SHORE, z) + 0.45, def.frac * halfAcross(z));
      // The card is as wide as it is tall (h / 0.86); the crown leans 0.3 x lean x h toward the middle, its fronds 0.45 h either side.
      // No taller than lets the crown sit inside the frame's top.
      let h = def.h;
      const foot0 = landHeight(x, z);
      while (h > 1.2 && screenY(foot0 + h * 1.05, z) < H * 0.04) h -= 0.05;
      const spread = h * 0.45;
      const crownX = (px: number): [number, number] => {
        const cx = px - def.side * 0.3 * Math.abs(def.lean) * h;
        return [screenX(cx - spread, h, z), screenX(cx + spread, h, z)];
      };
      // In a narrow frame the sun and the gopuram fill the sky either side of her head: the far bank's own palms are enough.
      let shown = g.wide && h > 1.6;
      for (let i = 0; i < 40 && shown; i += 1) {
        const [a, b] = crownX(x);
        if (clearOfKeep(Math.min(a, b), Math.max(a, b))) break;
        x += def.side * 0.12;
        if (Math.abs(x) - spread > halfAcross(z) + 0.2) {
          shown = false;
          break;
        }
      }
      const foot = landHeight(x, z) - 0.03;
      mesh.position.set(x, foot, z);
      mesh.scale.set((h / 0.86) * (def.side > 0 ? -1 : 1), h / 0.86, 1);
      mesh.visible = shown && ok;
    }
    for (const { def, mesh } of bananaClumps) {
      const z = def.z;
      const x = def.side * Math.max(table(SHORE, z) + 0.6, def.frac * halfAcross(z));
      const foot = landHeight(x, z) - 0.04;
      // No taller than the far bank where it stands.
      let h = def.h;
      while (h > 0.4 && screenY(foot + h, z) < g.horizonY + H * 0.004) h -= 0.05;
      mesh.position.set(x, foot, z);
      mesh.scale.set(h * (def.side > 0 ? -1 : 1), h, 1);
    }
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  // ── moving ──
  const tint = new THREE.Color();
  const tintB = new THREE.Color();
  const bufSize = new THREE.Vector2();
  /** The sun's share of its climb at a clip time: each gold's step eased in over `SUN_EASE_MS`. */
  const sunShare = (ms: number): number => {
    let p = 0;
    let prev = 0;
    for (const gd of golds) {
      const e = clamp01((ms - gd.t) / SUN_EASE_MS);
      p += ((gd.count - prev) / 10) * (1 - (1 - e) * (1 - e) * (1 - e));
      prev = gd.count;
    }
    return clamp01(p);
  };
  const mixColour = (out: THREE.Color, a: string, b: string, t: number): THREE.Color => out.set(a).lerp(tintB.set(b), t);

  return {
    update(seconds: number, clipMs: number): void {
      const s = ctx.reducedMotion ? 0 : seconds;
      const p = sunShare(clipMs);
      const g = geo;
      shared.uP.value = p;

      // The morning comes in over the dawn.
      skyDayMat.opacity = p;
      backDayMat.opacity = p;
      skyDaySheet.visible = !!texs.skyDay && p > 0.002;
      backDaySheet.visible = !!texs.backDay && p > 0.002;
      shared.uHaze.value.copy(hex3(MIST.dawn)).lerp(hex3(MIST.day), p);
      langurMats.body.color.copy(mixColour(tint, FUR.dawn, FUR.day, p));
      langurMats.head.color.copy(tint);
      langurMats.tail.color.copy(tint);
      mixColour(tint, LEAF.dawn, LEAF.day, p).multiplyScalar(2.2);
      for (const m of leafMats) m.color.copy(tint);
      bananaMat.color.copy(mixColour(tint, BANANA.dawn, BANANA.day, p)).multiplyScalar(2);

      // The water.
      ctx.renderer.getDrawingBufferSize(bufSize);
      waterUniforms.uRes.value.copy(bufSize);
      waterUniforms.uTime.value = s;

      if (g) {
        const { W, H, k } = g;
        // The sun, a little higher with every clean landing.
        const sp = sunAt(g, p);
        sun.m.position.set(sp.x - W / 2, H / 2 - sp.y, 0);
        waterUniforms.uSunX.value = sp.x;

        // The saffron flag on the gopuram, fluttering.
        const fl = 0.5 - 0.5 * Math.cos((s * Math.PI * 2) / 1.4);
        flag.rotation.z = THREE.MathUtils.degToRad(-8 * fl) * 0.6;
        flag.scale.x = g.temple.h * 0.08 * (1 - 0.1 * fl);

        // The temple bells: a warm glow pulsing on the gopuram, rings of sound spreading over the water, birds lifting off.
        const tb = (clipMs - bellsAt) / 1000;
        const ringing = tb >= 0 && tb < BELLS_S + 1.6;
        const env = smooth(0, 0.25, tb) * (1 - smooth(BELLS_S - 0.6, BELLS_S, tb));
        const cx = g.temple.x - W / 2;
        const cy = H / 2 - (g.temple.baseY - g.temple.h * 0.62);
        bellGlow.m.visible = !!glowTex && env > 0.002;
        bellGlow.m.position.set(cx, cy, 0);
        bellGlow.m.scale.setScalar(g.temple.h * 1.9 * (1 + 0.06 * Math.sin(tb * Math.PI * 2.5)));
        bellGlow.mat.opacity = env * (0.75 + 0.25 * (0.5 + 0.5 * Math.cos(tb * Math.PI * 2.5)));
        for (const r of rings) {
          const u = (tb - r.delay) / 2.4;
          const on = ringing && u >= 0 && u < 1 && tb < BELLS_S + 1.6;
          r.m.visible = !!ringTex && on;
          if (!on) continue;
          const d = g.temple.h * 1.6 * (0.2 + 0.8 * u);
          r.m.position.set(cx, H / 2 - (g.temple.baseY - g.temple.h * 0.7), 0);
          r.m.scale.set(d, d, 1);
          r.mat.opacity = 0.9 * (1 - u) * (1 - smooth(BELLS_S + 0.8, BELLS_S + 1.6, tb));
        }
        for (const b of bellBirds) {
          const u = clamp01((tb - 0.15 - b.i * 0.12) / 2.8);
          const on = !!birdTex && tb >= 0 && u > 0 && u < 1;
          b.m.visible = on;
          if (!on) continue;
          const dir = b.i % 2 ? 1 : -1;
          const e = 1 - (1 - u) * (1 - u);
          const bx = g.temple.x + dir * (8 + b.i * 9) * k * e + Math.sin(u * 9 + b.i) * 3 * k;
          const by = templeTop(g) - (14 + b.i * 6) * k * e - 30 * k * e;
          const flap = 0.45 + 0.55 * Math.abs(Math.sin((tb + b.i * 0.13) * Math.PI * 2 / 0.5));
          b.m.position.set(bx - W / 2, H / 2 - by, 0);
          b.m.scale.set(16 * k * 0.9, 8 * k * 0.9 * flap, 1);
          b.mat.opacity = Math.min(1, u * 6) * (1 - smooth(0.7, 1, u));
        }

        // The coracle drifting across the river, bobbing.
        const cu = pingPong(s / 70 + 0.35);
        const cs = g.coracle.s;
        coracle.m.position.set(g.coracle.x0 + (g.coracle.x1 - g.coracle.x0) * cu - W / 2, H / 2 - (g.coracle.y - 30 * cs) + 1.5 * cs * Math.sin(s * Math.PI * 2 / 3.2), 0);
        coracle.m.rotation.z = THREE.MathUtils.degToRad(1.5 * Math.sin(s * Math.PI * 2 / 3.2));
        coracle.m.scale.set(CORACLE_CARD.w * cs, CORACLE_CARD.h * cs, 1);
        coracle.mat.opacity = 1;

        // The mist on the water under the far bank, drifting to and fro.
        const mu = 0.5 - 0.5 * Math.cos(Math.PI * pingPong(s / 22));
        mist.m.position.set(W * 0.18 * (2 * mu - 1), H / 2 - (g.horizonY + g.LL * 0.09), 0);
        mist.mat.color.set(mixColour(tint, '#FFE4DA', '#FFF0E0', p));
        mist.mat.opacity = 0.5;

        // Glints on the painted river under the sun, between the far bank and the 3D water.
        const band = Math.max(4, seamY - g.horizonY - 2);
        for (const gl of glints) {
          const y = g.horizonY + 3 + band * gl.v * gl.v;
          const tw = 0.5 - 0.5 * Math.cos(((s / gl.dur) + gl.ph) * Math.PI * 2);
          const sz = (3 + 5 * gl.v) * k * (0.6 + 0.4 * tw) * (0.7 + 0.6 * gl.size);
          gl.m.position.set(sp.x + gl.u * (30 + 160 * gl.v) * k - W / 2, H / 2 - y, 0);
          gl.m.scale.set(sz * 2.2, sz, 1);
          gl.mat.opacity = (0.15 + 0.85 * tw) * (0.7 + 0.3 * (1 - p));
        }

        // Birds crossing the sky.
        for (const b of flockBirds) {
          const f = FLOCKS[b.fi];
          const u = wrap01((s - f.delay) / f.dur);
          const x = -0.12 * W + 1.24 * W * u + (b.j * 16 + (b.j % 2) * 4) * f.s * k;
          const y = g.horizonY * f.y + ((b.j % 2) * 7 + b.j * 2) * f.s * k;
          const flap = 0.45 + 0.55 * Math.abs(Math.cos((s - b.j * 0.13) * Math.PI * 2 / 1.0));
          b.m.position.set(x - W / 2, H / 2 - y, 0);
          b.m.scale.set(16 * f.s * k, 8 * f.s * k * flap, 1);
        }
      }

      // The langurs: a glance round now and then, the tail swinging.
      for (const l of langurs) {
        const hc = wrap01((s + l.ph) / 7);
        const turn = smooth(0.7, 0.78, hc) * (1 - smooth(0.92, 1, hc));
        l.head.rotation.z = THREE.MathUtils.degToRad(14 * turn);
        l.tail.rotation.z = THREE.MathUtils.degToRad(-7 * (0.5 - 0.5 * Math.cos(((s + l.ph) * Math.PI * 2) / 4.5)));
      }
      // The palms and the banana leaves move a little in the morning air.
      palms.forEach(({ mesh }, i) => {
        mesh.rotation.z = 0.018 * Math.sin(s * 0.8 + i * 1.9) + 0.008 * Math.sin(s * 2.1 + i);
      });
      bananaClumps.forEach(({ mesh }, i) => {
        mesh.rotation.z = 0.012 * Math.sin(s * 1.1 + i * 2.3);
      });
    },
    resize(width: number, height: number): void {
      fit(width, height);
    },
    setBody(origin: THREE.Vector3, heading: number, metreValue: number): void {
      world.position.copy(origin);
      world.rotation.y = heading;
      world.scale.setScalar(metreValue);
    },
  };
}

/** The gopuram's crown on screen, CSS px from the top. */
function templeTop(g: RiverGeo): number {
  return g.temple.baseY - g.temple.h;
}
