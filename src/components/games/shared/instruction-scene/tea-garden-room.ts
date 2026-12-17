/**
 * tea-garden-room — Tea Garden of Darjeeling Level 1's room ("Lower Slope"):
 * the morning tea garden the player stands in at the game's start
 * (`shared/tea-scene.tsx` / `tea-backdrop.tsx`, the brief's story: "I have
 * joined the tea pluckers on a steep hillside in Darjeeling. The best leaves,
 * two leaves and a bud, must be picked before the mist rolls in."), built
 * around the demonstrator.
 *
 * She stands in the narrow path between two rows of tea, feet together,
 * facing the reader, and reaches out sideways to the glowing sprigs on the
 * bushes' tops either side (the props draw the sprigs, the basket on her back
 * and the feet marks, not the room):
 *
 *   path     packed red-brown Darjeeling earth (|x| <= 0.30, from z +1.8 back
 *            to -7.5), worn paler down the middle, pebbles, a few dropped
 *            leaves, its edges fading into the earth under the bushes
 *   rows     clipped tea hedges either side, their flat "plucking tables" at
 *            0.90 m: glossy dark leaves (a painted leaf tile on lumpy rounded
 *            bushes, three shapes, instanced), shade under the bulging sides,
 *            the yellow-green flush on the tables and shoots of two leaves and
 *            a bud standing up out of it; tiny gaps between the bushes along
 *            each row. `TEA_LAYOUT.row`: the nearest row's inner edge at
 *            |x| = 0.32, outer at 1.20, a 0.32 path, the next row, and so on,
 *            three rows a side by the layout and more beyond them out to the
 *            frame's edge on a wide window, all running from z +1.6 back to
 *            -7.0, hazing into the valley mist toward the far end
 *   terrace  the slope steps down in front of her: the terrace's dry-stone
 *            retaining wall at z +1.95 (grass along its lip, ferns out of it
 *            at the frame's lower corners), and the tops of the next terrace's
 *            row of tea below it across the frame's bottom, all at or below
 *            the path's height
 *   oaks     silver oaks (Grevillea) for shade, standing in the rows further
 *            back, crowns hanging into the frame's top corners, never near her
 *   chair    a sturdy wooden chair on the path just behind her, a little to her
 *            right (`TEA_LAYOUT.chair`), its back toward her; mostly hidden
 *   plucker  a plucker in a red shawl and marigold headscarf with her doko,
 *            far down a row to the reader's right, plucking (the game's own)
 *   far      the game's painted Darjeeling (`tea-paint.ts`): the morning sky
 *            and sun, the far blue ranges, the gompa, valley mist, the two
 *            terraced hills with silver oaks, the estate bungalow, the toy
 *            train's road with the train puffing along it, the bamboo pole and
 *            the great oak with the prayer flags strung between them (the
 *            flags flutter), and Kanchenjunga behind its bank of cloud
 *   mist     soft sheets drifting slowly across the hillside behind her and
 *            low over the far rows (the free clock: it sets the mood, not the
 *            pace), and the valley mist drifting below the ranges
 *   life     two yellow butterflies over the rows to the sides
 *
 * The peaks: hidden behind their bank of cloud until `moments.peaksFrom`;
 * between `peaksFrom` and `peaksTo` (the clip's time, never the free clock)
 * the cloud sinks and thins, the mist lifts and thins, the haze over the far
 * garden clears a little, and the snows of Kanchenjunga come fully out ("The
 * snow peaks appear behind the garden after a clean level").
 *
 * Everything that moves is a function of `update(seconds, clipMs)` alone (the
 * free clock for the wind, the mist, the flags, the train, the plucker's arm
 * and the butterflies; the clip's time for the peaks and the mist lifting),
 * never of state kept between frames, so a card scrubbed or restarted shows
 * the same picture. Under reduced motion the free clock is held at 0.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as every other room here (`shikara-lake-room.ts`,
 * `monsoon-lane-room.ts`): canvas textures only (`tea-garden-paint.ts`),
 * nothing is fetched. The far sheets are painted by the game's own painters
 * (`gardenGeo`, `paintSky`, `paintPeaks`, `paintLand`), laid out for a
 * `ScreenRig` the room makes for its own frame, so the demonstration and the
 * playing screen are one place; the colours are the game's (`tea-palette.ts`).
 * The game wipes a soft "bell" out of its land round the player (the camera
 * picture shows through it); here the real body stands in front, so the room
 * lays the garden out with that bell empty and nothing is wiped.
 *
 * ── FRAMES ──
 *
 * Everything near her (the path, the rows, the terrace, the chair, the oaks,
 * the plucker, the mist, the butterflies) is built in HER frame, in metres of
 * her 1.70 m body (her left +X, the reader at +Z, up +Y, the origin on the
 * floor between her feet, `TEA_LAYOUT`), in one group that `setBody` places,
 * turns and scales with her, in the world's tilted stage group so it tips with
 * her. The camera's eye then sits about 1.47 m up, 5.7 m in front of her.
 *
 * The far garden is four painted sheets standing far behind in the scene (not
 * the stage), redrawn to the frame's shape on every resize, the horizon laid
 * so the terraced hills' feet sit where the 3D rows' far end lands on screen
 * (`shikara-lake-room.ts`'s trick): the sky at 2.75 x the screen-plane
 * distance behind the screen plane, Kanchenjunga at 2.74 x, its bank of cloud
 * at 2.73 x, the land at 2.70 x, the toy train at 2.699 x, the prayer flags at
 * 2.697 x and the drifting valley mist at 2.69 x: all inside the camera's far
 * plane (`camera-rig.ts`: 4 x from the camera, so 3 x behind the screen
 * plane). The 3D rows end at 7.0 m and the earth at 7.5 m behind her, about
 * 1.3 x the screen-plane distance; the last of the haze is reached there.
 *
 * Near things are placed across the frame by fractions of what the frame
 * shows at their depth (the oaks, the plucker, the ferns, the mist's width), so
 * a tall phone, a tablet and a wide window each see the same composition.
 *
 * ── NOTHING OVER HER ──
 *
 * The camera looks from +Z, raised 10 degrees. Inside |x| < 0.31 m above the
 * floor from z = -0.6 to +0.6 there is nothing of the room. Within |x| < 1.2 m
 * from z = -0.5 to +0.6 nothing rises above 0.93 m: the bushes' tables are at
 * most 0.90 m (each bush is fitted exactly into its box), the flush's shoots
 * there are cut to 0.925 m and none stand within 0.14 m of the sprigs. Between
 * the reader and her (|x| < 0.35 m, z > 0.5) there is only the path, the
 * terrace's edge (its grass at most 3 cm up) and, below it, the lower
 * terrace's bushes, their tops 0.12 m BELOW the path. The chair stands behind
 * her (its backrest at z = -0.74), the oaks in the rows from z = -1.3 back and
 * at least 1.96 m out, the plucker 6 m back, the butterflies 1.6 m back and
 * more, the mist 3.4 m back and more.
 *
 * ── LEVEL 2: THE STEEP TERRACE (`look: 'terrace'`) ──
 *
 * "The ground falls away on one side." The same path and the same two rows
 * she plucks from (unchanged, so the props' sprigs sit where they did), cut
 * into a steep hillside high above the valley (the game's
 * `tea-terrace-paint.ts` / `tea-terrace-backdrop.tsx`):
 *
 *   uphill   her RIGHT (-X, the reader's left): past her row the hillside
 *            climbs; each row further out stands `STEP` (0.5 m) higher on its
 *            own terrace, held up by a dry-stone retaining wall standing in the
 *            path before it (|x| = 1.36, 2.56, ... from z +1.95 back to -7.5,
 *            grass along each wall's top), the terraces' fronts a staircase of
 *            stone at z +1.95; the silver oaks and the plucker stand up here
 *   downhill her LEFT (+X, the reader's right): only her row (0.32-1.20), then
 *            a strip of earth and the terrace's lip of rounded stones at
 *            |x| 1.28-1.50 (no more than 0.13 m high, from z +1.95 back to
 *            -7.5, ferns spilling over it far back), and past it nothing: the
 *            earth, the front wall and the next terrace down all end at
 *            x = 1.42, and the far sheet behind shows the drop (`paintRoomDrop`:
 *            the shadow under the edge, the slope falling away with rows of
 *            tea far below in the haze, mist rising) where the lip's line
 *            runs on screen
 *   far      the game's terrace painting (`terraceGeo`, `paintTerraceSky`,
 *            `paintTerraceLand`): the high clear sky, the far ranges, the hill
 *            town along the ridge across the valley, the gorge with its sea of
 *            cloud and the river glinting at the bottom, the stepped hillside
 *            climbing uphill, the great oak, and the prayer-flag pole moved to
 *            where the lip ends on screen so the flags string out over the drop
 *   moving   two black kites circling over the valley below eye level, wisps
 *            of mist rising out of the drop, smoke from a chimney in the town,
 *            the toy train on its road along the far ridge (smaller), the flags,
 *            the sea of cloud drifting, the mist across the hillside (its bank
 *            at the far end higher, over the climbing terraces)
 *
 * Near her it keeps the same rules: nothing but the two rows and the path
 * within |x| < 1.25 m from z = -0.65 to +0.7 (the first wall stands at 1.36,
 * the lip's stones from 1.28 and no higher than 0.13 m), the chair where it
 * was, the front's terrace edge and the next terrace's row below it (cut off
 * at the lip). The peaks come out between `peaksFrom` and `peaksTo` the same
 * way; the wisps thin as the cloud parts.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import { TEA_LAYOUT } from './tea-garden-layout';
import {
  BUSH_COLOURS, canvasTexture, darchorStrips, flagLayout, framePaper, GRIFFON_SPRITE, HAZE, KITE_SPRITE, mixHex, painted, paintButterflySprite,
  paintEarthTile, paintFernSprite, paintFlagSprite, paintFlushSprite, paintFringeTile, paintGriffonSprite, paintKiteSprite, paintLeafTile,
  paintMistTile, paintOakSprite, paintPathTile, paintPluckerArmSprite, paintPluckerSprite, paintPuffSprite, paintRoomBank, paintRoomLand,
  paintRoomPeaks, paintRoomRidgeLand, paintRoomRidgePeaks, paintRoomRidgeSky, paintRoomSky, paintRoomTerraceLand, paintRoomTerraceSky,
  paintTrainSprite, paintWallTile, PLUCKER_ARM_SPRITE, PLUCKER_SPRITE, roomGarden, roomRidge, roomTerrace, sheet, smooth, SOIL, SOIL_DARK,
  TRAIN_SPRITE, type DarchorStrip, type RoomRidgeEdge, type ScaledPt, type Sheet,
} from './tea-garden-paint';
import type { GardenGeo, Pt } from '@/lib/tea-garden/tea-paint';
import type { RidgeGeo } from '@/lib/tea-garden/tea-ridge-paint';
import type { TerraceGeo } from '@/lib/tea-garden/tea-terrace-paint';
import type { ScreenRig } from '@/lib/tea-garden/tea-rig';
import {
  BAMBOO_DARK, EARTH, EARTH_DARK, FLAG_BLUE, FLAG_GREEN, FLAG_RED, FLAG_WHITE, FLAG_YELLOW, MIST, STONE,
} from '@/lib/tea-garden/tea-palette';

/**
 * Which level's garden: Level 1's lower slope, Level 2's steep terrace (the
 * ground falling away on her left), or Level 3's ridge (falling away on both
 * sides and in front, into a sea of cloud).
 */
export type TeaGardenLook = 'lower' | 'terrace' | 'ridge';

export interface TeaGardenRoom {
  /** `seconds` the free clock (wind, mist drift); `clipMs` the clip's own time (the peaks/mist-lift). */
  update(seconds: number, clipMs: number): void;
  resize(width: number, height: number): void;
  /** Place, turn and scale her-frame group: origin = the floor under her (world), heading radians, metre = world units per metre. */
  setBody(origin: THREE.Vector3, heading: number, metre: number): void;
}

/** The setting's framing, which sets the room's scale and where the rows' far end lands. */
export interface TeaGardenFraming {
  /** How far below the container's centre the floor sits, as a fraction of its height. */
  floor: number;
  /** Her height as a fraction of the container's. */
  bodyHeight: number;
  /** The cap on her height as a fraction of the container's width, if any. */
  maxWidthFrac?: number;
  /** The stage's tilt toward the reader, degrees. */
  tiltDeg: number;
}

/** Clip times (ms): the peaks start to come out of the cloud at `peaksFrom` and are fully out by `peaksTo`. */
export interface TeaGardenMoments {
  peaksFrom: number;
  peaksTo: number;
}

// ───────────────────────────── the layout ─────────────────────────────

const ROW = TEA_LAYOUT.row;
const PATH = TEA_LAYOUT.path;
const CHAIR = TEA_LAYOUT.chair;
const LEAF = TEA_LAYOUT.leaf;

/** Rows a side actually built: the layout's three, then more the same way out to a wide window's edge. */
const ROWS_A_SIDE = 10;
/** A row's width, and the pitch from one row to the next. */
const ROW_W = ROW.outer - ROW.inner;
const ROW_PITCH = ROW_W + ROW.gap;
const rowCentre = (i: number): number => ROW.inner + i * ROW_PITCH + ROW_W / 2;
const gapCentre = (i: number): number => ROW.outer + i * ROW_PITCH + ROW.gap / 2;
/** One bush: half its width across the row, its length along it, its table's height. */
const BUSH = Object.freeze({ hw: ROW_W / 2, len: 0.8, top: ROW.top });

/** The terrace's edge in front of her, the drop to the next terrace, and that terrace's row of tea (its tops below the path). */
const EDGE_Z = 1.95;
const DROP = 0.8;
const LOWER = Object.freeze({ z: 2.75, depth: 1.1, height: 0.68, from: -8.4, to: 8.4 });
/** The earth runs back to the path's far end. */
const GROUND_FAR = PATH.zFar;
const GROUND_HALF = 14;
/** The path's soft edge: painted out to here, feathering from `PATH.halfWidth`. */
const PATH_EDGE = 0.38;

/** Far sheets: depth behind the screen plane, as a multiple of the screen-plane distance. */
const DEPTH = Object.freeze({ sky: 2.75, peaks: 2.74, bank: 2.73, land: 2.7, train: 2.699, flags: 2.697, valley: 2.69, wisps: 2.686, kites: 2.68 });

/** The haze over the far garden, before and after the mist lifts. */
const HAZE_MAX = 0.62;
const HAZE_LIFTED = 0.42;
/** The bushes' vertex colours are lifted against the leaf tile's darkening (its mean is about 0.6). */
const LEAF_LIFT = 1.5;

/** Between the reader and her: from `z` forward nothing within `halfWidth` of the middle rises above the path. */
const FRONT = Object.freeze({ z: 0.5, halfWidth: 0.35 });

/** Where nothing may rise above 0.93 m (her reach and the sprigs), with a margin. */
const nearHer = (x: number, z: number): boolean => Math.abs(x) < 1.25 && z > -0.65 && z < 0.7;

/**
 * Silver oaks, in the rows: `frac` of what the frame shows across at depth `z`
 * (snapped to the nearest row's middle, never nearer her than row `minRow`),
 * and `fill` of the height the frame shows there (above 1, the crown hangs in
 * from the top; below 1, the whole tree stands in the frame).
 */
const OAKS = [
  { side: 1, frac: 0.97, z: -1.3, fill: 1.45, seed: 11, minRow: 1 },
  { side: -1, frac: 0.95, z: -2.4, fill: 1.4, seed: 7, minRow: 1 },
  { side: 1, frac: 0.62, z: -4.2, fill: 1.2, seed: 7, minRow: 1 },
  { side: -1, frac: 0.72, z: -5.0, fill: 1.15, seed: 11, minRow: 2 },
  { side: -1, frac: 0.48, z: -6.3, fill: 0.86, seed: 11, minRow: 1 },
  { side: 1, frac: 0.3, z: -6.8, fill: 0.8, seed: 7, minRow: 1 },
] as const;

/** Mist: the bank over the rows' far end, a sheet low over the far rows, a thin one across the hillside behind her. */
const MISTS = [
  { z: -7.25, y0: 0.25, y1: 2.2, op: 0.78, speed: 0.0032, phase: 0.1, tile: 0 },
  { z: -5.4, y0: 0.7, y1: 1.75, op: 0.42, speed: -0.0045, phase: 0.45, tile: 1 },
  { z: -3.4, y0: 0.85, y1: 2.1, op: 0.24, speed: 0.0055, phase: 0.7, tile: 1 },
] as const;

/** Butterflies over the rows to either side, well back from her. */
const BUTTERFLIES = [
  { side: 1, frac: 0.7, z: -1.8, y: 1.15, ph: 0.3 },
  { side: -1, frac: 0.62, z: -2.6, y: 1.25, ph: 2.1 },
] as const;

const FLAG_COLOURS = [FLAG_BLUE, FLAG_WHITE, FLAG_RED, FLAG_GREEN, FLAG_YELLOW];
const MAX_FLAGS = 72;
/** The ridge's darchor: at most this many strips of cloth (two poles of six), each rippling in this many pieces. */
const MAX_STREAMERS = 12;
const STREAM_SEGS = 12;

// ── Level 2, the steep terrace ──

/** Her terrace's edge on the downhill side (her left, +X): the earth, the front wall and the next terrace down end here. */
const LIP_X = 1.42;
/** The lip's rounded stones: from just outside her row to just past the edge, and how high at most. */
const LIP_STONES = Object.freeze({ inner: 1.28, outer: 1.5, maxH: 0.13 });
/** Uphill (her right, -X): each row further out stands this much higher than the one before, on its own terrace. */
const STEP = 0.5;
/** Terrace `i`'s retaining wall (i >= 1) stands in the middle of the path before row `i`, |x| this far out; terrace 0 is hers. */
const wallX = (i: number): number => ROW.inner + i * ROW_PITCH - ROW.gap / 2;
/** The uphill terrace a point |x| out stands on (0, hers, inside the first wall). */
const terraceAt = (ax: number): number => {
  for (let i = ROWS_A_SIDE - 1; i >= 1; i -= 1) if (ax >= wallX(i)) return i;
  return 0;
};

/** Silver oaks, as `OAKS`; `side` -1 is her right. */
interface OakDef {
  side: number;
  frac: number;
  z: number;
  fill: number;
  seed: number;
  minRow: number;
}

/** On the terrace the oaks stand uphill only, each on its own row's terrace (none over the drop). */
const TERRACE_OAKS: readonly OakDef[] = [
  { side: -1, frac: 0.97, z: -1.3, fill: 1.45, seed: 11, minRow: 1 },
  { side: -1, frac: 0.82, z: -3.3, fill: 1.3, seed: 7, minRow: 2 },
  { side: -1, frac: 0.62, z: -5.2, fill: 1.1, seed: 11, minRow: 1 },
  { side: -1, frac: 0.95, z: -6.6, fill: 0.95, seed: 7, minRow: 3 },
];

/** A sheet of mist, as `MISTS`. */
interface MistDef {
  z: number;
  y0: number;
  y1: number;
  op: number;
  speed: number;
  phase: number;
  tile: number;
}

/** Mist on the terrace: the far bank stands higher, over the terraces climbing uphill. */
const TERRACE_MISTS: readonly MistDef[] = [
  { z: -7.25, y0: 0.25, y1: 3.4, op: 0.78, speed: 0.0032, phase: 0.1, tile: 0 },
  MISTS[1],
  MISTS[2],
];

/** Two black kites circling over the valley below eye level (the game's `Kites`): their periods and turns. */
const KITES = [
  { period: 28, dir: 1, delay: 0, size: 1.05 },
  { period: 37, dir: -1, delay: 7, size: 0.8 },
] as const;

/** Wisps of mist rising up out of the drop (the game's `rises`). */
const WISPS = 5;

/** A sheet of mist, as `MISTS`, that moves `lift` metres (default 0.55) as the cloud parts. */
interface RidgeMistDef extends MistDef {
  lift?: number;
}

// ── Level 3, the ridge ──

/** The ledge's stone face in front of her: from the path down this far, then the fall. */
const FACE = 0.4;

/** Mist on the ridge: the hillside's three sheets, and two low in the valleys either side (hidden under the ridge top), settling as the cloud parts. */
const RIDGE_MISTS: readonly RidgeMistDef[] = [
  MISTS[0],
  MISTS[1],
  MISTS[2],
  { z: -2.6, y0: -2.6, y1: -0.12, op: 0.5, speed: -0.0036, phase: 0.25, tile: 0, lift: -0.35 },
  { z: -5.2, y0: -2.2, y1: -0.04, op: 0.58, speed: 0.0042, phase: 0.6, tile: 1, lift: -0.35 },
];

/** Wisps rising up out of the drops, three a side. */
const RIDGE_WISPS = 6;

/**
 * The slopes falling away either side of the ridge, for the drop painted past
 * its lips: each row of tea `d` metres out from the lip stands this far below
 * the path (steepening as it goes). In front, below the face, the fall is too
 * steep to see down in this frame; the painting shows the rows far below there.
 */
const fallAt = (d: number): number => -(0.5 * d + 0.12 * d * d);
const SIDE_ROWS = [0.45, 1.1, 1.85, 2.7, 3.7, 4.9] as const;

// ───────────────────────────── helpers ─────────────────────────────

/** A seeded 0..1 generator. */
function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const wrap01 = (x: number): number => x - Math.floor(x);

interface HazeUniforms {
  uHazeColor: { value: THREE.Color };
  uHazeNear: { value: number };
  uHazeFar: { value: number };
  uHazeMax: { value: number };
}

/**
 * Fade a material toward the valley's haze with its distance from the camera.
 * The scene's fog is the kit's dawn blue (and off on every room material), so
 * the room hazes its own: one shared set of uniforms, set on every fit. The
 * blend runs after the output colour conversion, as three's own fog does, so
 * the colour is given in the output's space.
 */
function hazed<M extends THREE.Material>(m: M, u: HazeUniforms): M {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = `varying float vTeaHaze;\n${shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n\tvTeaHaze = -mvPosition.z;',
    )}`;
    shader.fragmentShader = `uniform vec3 uHazeColor;\nuniform float uHazeNear;\nuniform float uHazeFar;\nuniform float uHazeMax;\nvarying float vTeaHaze;\n${shader.fragmentShader.replace(
      '#include <fog_fragment>',
      '#include <fog_fragment>\n\tgl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColor, uHazeMax * smoothstep(uHazeNear, uHazeFar, vTeaHaze));',
    )}`;
  };
  m.customProgramCacheKey = () => 'tea-garden-haze';
  return m;
}

/** Average the normals of vertices that share a position (a sphere's seam and poles), so the lumps shade smoothly. */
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
    for (const i of list) {
      n.x += nor.getX(i);
      n.y += nor.getY(i);
      n.z += nor.getZ(i);
    }
    n.normalize();
    for (const i of list) nor.setXYZ(i, n.x, n.y, n.z);
  });
  nor.needsUpdate = true;
}

const sgnPow = (a: number, e: number): number => Math.sign(a) * Math.pow(Math.abs(a), e);

/**
 * One tea bush, fitted exactly into its box (|x| <= `BUSH.hw`, 0 <= y <=
 * `BUSH.top`, |z| <= `BUSH.len` / 2): a rounded, clipped shape with a flat
 * table, sides that bulge out above and draw in toward the stems at the
 * ground, lumpy all over (`seed`). The leaf tile is box-mapped onto it; the
 * colours are in the vertices, from the deep shade underneath to the flush on
 * the table.
 */
function bushGeometry(seed: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 26, 16);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const y01 = (sgnPow(v.y, 0.3) + 1) / 2;
    const taper = 0.72 + 0.28 * smooth(0, 0.55, y01) - 0.05 * smooth(0.82, 1, y01);
    let x = sgnPow(v.x, 0.45) * taper;
    let z = sgnPow(v.z, 0.6) * (0.92 + 0.08 * taper);
    const n = 0.5 * Math.sin(x * 9.1 + z * 6.3 + y01 * 4 + seed)
      + 0.3 * Math.sin(z * 13.7 - y01 * 7.9 + seed * 2.1)
      + 0.2 * Math.sin(x * 21 + y01 * 17 + z * 5 + seed * 3.7);
    const sideK = 1 - 0.75 * smooth(0.9, 1, y01);
    x *= 1 + 0.07 * n * sideK;
    z *= 1 + 0.05 * n * sideK;
    const y = y01 + (y01 > 0.9 ? 0.016 * n : 0);
    pos.setXYZ(i, x, y, z);
  }
  g.computeBoundingBox();
  const bb = g.boundingBox as THREE.Box3;
  const sx = bb.max.x - bb.min.x;
  const sy = bb.max.y - bb.min.y;
  const sz = bb.max.z - bb.min.z;
  for (let i = 0; i < pos.count; i += 1) {
    pos.setXYZ(
      i,
      ((pos.getX(i) - bb.min.x) / sx * 2 - 1) * BUSH.hw,
      ((pos.getY(i) - bb.min.y) / sy) * BUSH.top,
      ((pos.getZ(i) - bb.min.z) / sz * 2 - 1) * (BUSH.len / 2),
    );
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  smoothSeams(g);
  g.computeBoundingBox();
  g.computeBoundingSphere();

  // Box-mapped leaf tile, and the colours from shade to flush.
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const T = 1.3;
  const off = seed * 0.37;
  const cols = new Float32Array(pos.count * 3);
  const shadow = new THREE.Color(BUSH_COLOURS.shadow);
  const deep = new THREE.Color(BUSH_COLOURS.deep);
  const tea = new THREE.Color(BUSH_COLOURS.tea);
  const light = new THREE.Color(BUSH_COLOURS.light);
  const flush = new THREE.Color(BUSH_COLOURS.flush);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = nor.getX(i);
    const ny = nor.getY(i);
    const nz = nor.getZ(i);
    if (Math.abs(ny) > 0.65) uv.setXY(i, x * T + off, z * T + off);
    else if (Math.abs(nx) >= Math.abs(nz)) uv.setXY(i, z * T + off, y * T);
    else uv.setXY(i, x * T + off, y * T);
    const y01 = y / BUSH.top;
    const wob = 0.5 + 0.5 * Math.sin(x * 17 + z * 23 + seed);
    c.copy(shadow).lerp(deep, smooth(0, 0.35, y01)).lerp(tea, smooth(0.3, 0.82, y01)).lerp(light, 0.55 * smooth(0.75, 0.97, y01));
    c.lerp(flush, smooth(0.45, 0.9, ny) * smooth(0.86, 0.98, y01) * (0.7 + 0.3 * wob));
    if (ny < -0.2) c.multiplyScalar(0.55);
    c.multiplyScalar(LEAF_LIFT * (0.92 + 0.12 * wob));
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  uv.needsUpdate = true;
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return g;
}

/** Where one bush stands, in her frame: its middle on the floor (`y` its foot), its turn, its scale and its tint. */
interface BushAt {
  /** Which side of the path (-1 her right, +1 her left) and which row out (0 the nearest); the next terrace down's row is -1. */
  side: number;
  row: number;
  x: number;
  y: number;
  z: number;
  turn: number;
  sx: number;
  sy: number;
  sz: number;
  shape: number;
  tint: number;
  /** Shoots of flush on its table. */
  shoots: number;
  /** Its table's extent along x and along z, in her frame. */
  ex: number;
  ez: number;
}

/** Every bush of the garden: the rows either side of the path, then the next terrace's row across the front. */
function layBushes(): BushAt[] {
  const out: BushAt[] = [];
  const r = rng(5150);
  for (const side of [-1, 1]) {
    for (let i = 0; i < ROWS_A_SIDE; i += 1) {
      const x = side * rowCentre(i);
      // The layout's rows end exactly at its far end; the ones beyond end a little short of it, unevenly.
      const zEnd = i < ROW.count ? ROW.zFar : ROW.zFar + r() * 0.6;
      const span = ROW.zNear - zEnd;
      const n = Math.max(2, Math.round(span / 0.72));
      const pitch = (span - BUSH.len) / (n - 1);
      for (let j = 0; j < n; j += 1) {
        const end = j === 0 || j === n - 1;
        let sx = 0.95 + 0.05 * r();
        const sy = 0.965 + 0.035 * r();
        const sz = end ? 0.97 + 0.03 * r() : 0.97 + 0.08 * r();
        const z = ROW.zNear - BUSH.len / 2 - j * pitch;
        let bx = x;
        if (i === 0 && z + BUSH.len / 2 > FRONT.z) {
          // Between the reader and her the nearest rows' faces stand back to |x| = 0.35 (their outer edges stay put).
          sx = Math.min(sx, (ROW.outer - FRONT.halfWidth - 0.002) / ROW_W);
          bx = side * (ROW.outer - BUSH.hw * sx);
        }
        out.push({
          side, row: i, x: bx, y: 0, z, turn: r() < 0.5 ? 0 : Math.PI, sx, sy, sz,
          shape: Math.floor(r() * 3), tint: r(), shoots: i < 4 ? 10 : 4, ex: BUSH.hw * sx, ez: (BUSH.len / 2) * sz,
        });
      }
    }
  }
  // The next terrace down: one row running across the frame, its tops below the path.
  const sy = LOWER.height / BUSH.top;
  const sx = LOWER.depth / (2 * BUSH.hw);
  for (let x = LOWER.from; x <= LOWER.to; x += 0.74) {
    const sz = 0.97 + 0.06 * r();
    out.push({
      side: Math.sign(x), row: -1, x, y: -DROP, z: LOWER.z, turn: Math.PI / 2 + (r() < 0.5 ? 0 : Math.PI), sx, sy, sz,
      shape: Math.floor(r() * 3), tint: r(), shoots: 16, ex: (BUSH.len / 2) * sz, ez: BUSH.hw * sx,
    });
  }
  return out;
}

/**
 * The steep terrace's bushes (Level 2), from the same garden: her two rows as
 * they stand; uphill every further row lifted onto its own terrace; downhill
 * nothing past her row (the drop); the next terrace down cut off at the lip.
 */
function terraceBushes(all: readonly BushAt[]): BushAt[] {
  const out: BushAt[] = [];
  for (const b of all) {
    if (b.row < 0) {
      if (b.x + b.ex <= LIP_X) out.push(b);
    } else if (b.side > 0) {
      if (b.row === 0) out.push(b);
    } else {
      out.push(b.row === 0 ? b : { ...b, y: STEP * b.row });
    }
  }
  return out;
}

/**
 * The ridge's bushes (Level 3), from the same garden: only her two rows as
 * they stand (the ground falls away past both), and nothing across the front.
 */
function ridgeBushes(all: readonly BushAt[]): BushAt[] {
  return all.filter((b) => b.row === 0);
}

/** The earth's shade at |x|: full on the paths, deep under the rows, softening toward their edges. */
function earthShade(x: number): number {
  const ax = Math.abs(x);
  if (ax <= PATH.halfWidth) return 1.05;
  let best = 1e9;
  for (let i = 0; i < ROWS_A_SIDE; i += 1) {
    const a = ROW.inner + i * ROW_PITCH;
    const b = a + ROW_W;
    if (ax >= a && ax <= b) return 0.42;
    best = Math.min(best, Math.abs(ax - a), Math.abs(ax - b));
  }
  return 0.6 + 0.4 * smooth(0, 0.16, best);
}

/**
 * Lay a texture over a plane by its place in her frame (metres over `tile`
 * metres), so neighbouring pieces of earth or wall join without seams: `u`
 * and `v` pick the position's axes (0 x, 1 y, 2 z, negated when `flip`).
 * `vTop` puts a wall's top at the tile's top (the shade under its lip).
 */
function worldUv(
  g: THREE.BufferGeometry, u: 0 | 1 | 2, v: 0 | 1 | 2, tileU: number, tileV: number, flipU = false, vTop: number | null = null,
): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const pu = pos.getComponent(i, u);
    const pv = pos.getComponent(i, v);
    uv.setXY(i, (flipU ? -pu : pu) / tileU, vTop === null ? pv / tileV : 1 - (vTop - pv) / tileV);
  }
  uv.needsUpdate = true;
}

// ───────────────────────────── the room ─────────────────────────────

/**
 * Build the garden: everything near her into `stage` (one group, placed by
 * `setBody`), the painted far garden into the scene behind it.
 *
 * @param framing The setting's framing (its floor, her height, the tilt), which lays the far sheets.
 * @param moments The clip times the peaks come out of the cloud between.
 * @param look Level 1's lower slope (the default), Level 2's steep terrace or Level 3's ridge.
 */
export function buildTeaGardenRoom(
  ctx: SceneWorldContext,
  stage: THREE.Group,
  framing: TeaGardenFraming,
  moments: TeaGardenMoments,
  look: TeaGardenLook = 'lower',
): TeaGardenRoom {
  const { scene } = ctx;
  const terrace = look === 'terrace';
  const ridge = look === 'ridge';
  const tilt = THREE.MathUtils.degToRad(framing.tiltDeg);
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const peaksFrom = moments.peaksFrom;
  const peaksTo = Math.max(moments.peaksTo, moments.peaksFrom + 1);
  const world = new THREE.Group();
  world.name = 'tea-garden-room';
  stage.add(world);

  const haze: HazeUniforms = {
    uHazeColor: { value: new THREE.Color() },
    uHazeNear: { value: 1e9 },
    uHazeFar: { value: 2e9 },
    uHazeMax: { value: HAZE_MAX },
  };
  {
    // The haze's colour in the output's space (the blend runs after the output conversion).
    const rgb = { r: 0, g: 0, b: 0 };
    new THREE.Color(HAZE).getRGB(rgb, ctx.renderer.outputColorSpace);
    haze.uHazeColor.value.setRGB(rgb.r, rgb.g, rgb.b, THREE.LinearSRGBColorSpace);
  }
  const lambert = (p: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial => hazed(new THREE.MeshLambertMaterial({ fog: false, ...p }), haze);
  const basic = (p: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => hazed(new THREE.MeshBasicMaterial({ fog: false, ...p }), haze);

  // ── the far sheets: sky, peaks, their cloud, the land; the train, the flags and the valley mist over it ──
  const skyPaper: Sheet | null = sheet(8, 8);
  const peaksPaper: Sheet | null = sheet(8, 8);
  const bankPaper: Sheet | null = sheet(8, 8);
  const landPaper: Sheet | null = sheet(8, 8);
  let skyTex: THREE.CanvasTexture | null = null;
  let peaksTex: THREE.CanvasTexture | null = null;
  let bankTex: THREE.CanvasTexture | null = null;
  let landTex: THREE.CanvasTexture | null = null;
  const skyMat = new THREE.MeshBasicMaterial({ color: skyPaper ? 0xffffff : 0xc3dae2, fog: false, depthWrite: false });
  const peaksMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, fog: false, depthWrite: false });
  const bankMat = new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false });
  const landMat = new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false });
  const farSheet = (mat: THREE.Material, order: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const skySheet = farSheet(skyMat, -9);
  const peaksSheet = farSheet(peaksMat, -8.9);
  const bankSheet = farSheet(bankMat, -8.8);
  const landSheet = farSheet(landMat, -8.5);
  peaksSheet.visible = false;
  bankSheet.visible = false;
  landSheet.visible = false;

  /** A group standing at a far sheet's depth whose units are the frame's CSS pixels (x right of the middle, y up from it). */
  const pxGroup = (): THREE.Group => {
    const gr = new THREE.Group();
    scene.add(gr);
    return gr;
  };
  const trainLayer = pxGroup();
  const flagLayer = pxGroup();
  const valleyLayer = pxGroup();

  // The toy train and its puffs.
  const trainTex = painted(TRAIN_SPRITE.w, TRAIN_SPRITE.h, (g) => paintTrainSprite(g));
  const trainMat = new THREE.MeshBasicMaterial({ map: trainTex ?? undefined, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const trainGeo = new THREE.PlaneGeometry(TRAIN_SPRITE.w / TRAIN_SPRITE.scale, TRAIN_SPRITE.h / TRAIN_SPRITE.scale)
    .translate(-(TRAIN_SPRITE.ox - TRAIN_SPRITE.w / 2) / TRAIN_SPRITE.scale, -(TRAIN_SPRITE.h / 2 - TRAIN_SPRITE.oy) / TRAIN_SPRITE.scale, 0);
  const train = new THREE.Mesh(trainGeo, trainMat);
  train.renderOrder = -8.45;
  // On the ridge the toy train's road is far below, out of sight under the cloud.
  train.visible = !!trainTex && !ridge;
  trainLayer.add(train);
  const puffTex = painted(32, 32, paintPuffSprite);
  const puffGeo = new THREE.PlaneGeometry(1, 1);
  const puffs = [0, 0.7, 1.4].map((delay) => {
    const mat = new THREE.MeshBasicMaterial({ map: puffTex ?? undefined, transparent: true, opacity: 0, fog: false, depthWrite: false });
    const m = new THREE.Mesh(puffGeo, mat);
    m.renderOrder = -8.44;
    m.visible = !!puffTex && !!trainTex && !ridge;
    trainLayer.add(m);
    return { m, mat, delay };
  });

  // The prayer flags: cloth squares hung by their top edge along the painted string, fluttering.
  const flagTex = painted(32, 40, paintFlagSprite);
  const flagMat = new THREE.MeshBasicMaterial({ map: flagTex ?? undefined, transparent: true, opacity: 0.95, side: THREE.DoubleSide, fog: false, depthWrite: false });
  const flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), flagMat, MAX_FLAGS);
  flags.renderOrder = -8.4;
  flags.frustumCulled = false;
  flags.count = 0;
  flagLayer.add(flags);
  let flagAt: { x: number; y: number; w: number; h: number }[] = [];
  // The ridge's darchor: long strips of cloth tied down tall poles by the chorten, each its own strip of
  // `STREAM_SEGS` pieces so it can ripple along its length, streaming in the wind.
  const streamers = ridge
    ? Array.from({ length: MAX_STREAMERS }, () => {
      const geo = new THREE.PlaneGeometry(1, 1, STREAM_SEGS, 1).translate(0.5, -0.5, 0);
      const base = Float32Array.from((geo.getAttribute('position') as THREE.BufferAttribute).array);
      const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.93, side: THREE.DoubleSide, fog: false, depthWrite: false });
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = -8.41;
      m.frustumCulled = false;
      m.visible = false;
      flagLayer.add(m);
      return { m, mat, geo, base };
    })
    : [];
  let stripAt: DarchorStrip[] = [];

  // The valley's mist, drifting below the ranges.
  const valleyTex = painted(512, 128, (g, w, h) => paintMistTile(g, w, h, 707, 26), 'x');
  const valleyMat = new THREE.MeshBasicMaterial({ map: valleyTex ?? undefined, color: MIST, transparent: true, opacity: 0.6, fog: false, depthWrite: false });
  const valley = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), valleyMat);
  valley.renderOrder = -8.3;
  valley.visible = !!valleyTex;
  valleyLayer.add(valley);

  // ── the terrace's moving far things: smoke from a chimney in the town, wisps rising out of the drop, the kites ──
  const smoke = terrace
    ? [0, 1.4, 2.8].map((delay) => {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex ?? undefined, color: 0xeeefec, transparent: true, opacity: 0, fog: false, depthWrite: false });
      const m = new THREE.Mesh(puffGeo, mat);
      m.renderOrder = -8.44;
      m.visible = !!puffTex;
      trainLayer.add(m);
      return { m, mat, delay };
    })
    : [];
  const wispLayer = terrace || ridge ? pxGroup() : null;
  const wisps = wispLayer
    ? Array.from({ length: ridge ? RIDGE_WISPS : WISPS }, () => {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex ?? undefined, color: MIST, transparent: true, opacity: 0, fog: false, depthWrite: false });
      const m = new THREE.Mesh(puffGeo, mat);
      m.renderOrder = -8.25;
      m.visible = !!puffTex;
      wispLayer.add(m);
      return { m, mat, x: 0, y: 0, rx: 1, ry: 1, dx: 0, dy: 0, dur: 14, delay: 0, o: 0.5 };
    })
    : [];
  const kiteLayer = terrace || ridge ? pxGroup() : null;
  const kiteTex = terrace ? painted(KITE_SPRITE.w, KITE_SPRITE.h, (g) => paintKiteSprite(g)) : null;
  const kites = kiteLayer && terrace
    ? KITES.map((def) => {
      const geo = new THREE.PlaneGeometry(KITE_SPRITE.w / KITE_SPRITE.scale, KITE_SPRITE.h / KITE_SPRITE.scale)
        .translate(-(KITE_SPRITE.ox - KITE_SPRITE.w / 2) / KITE_SPRITE.scale, -(KITE_SPRITE.h / 2 - KITE_SPRITE.oy) / KITE_SPRITE.scale, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: kiteTex ?? undefined, transparent: true, fog: false, depthWrite: false }));
      m.renderOrder = -8.2;
      m.visible = !!kiteTex;
      kiteLayer.add(m);
      return { def, m, cx: 0, cy: 0, r: 1 };
    })
    : [];
  // ── the ridge's: a griffon gliding on the wind over the valley below eye level, banks of cloud drifting over the cloud sea ──
  let griffon: { m: THREE.Mesh; x: number; y: number; r: number } | null = null;
  if (ridge && kiteLayer) {
    const G = GRIFFON_SPRITE;
    const tex = painted(G.w, G.h, (g) => paintGriffonSprite(g));
    if (tex) {
      const geo = new THREE.PlaneGeometry(G.w / G.scale, G.h / G.scale)
        .translate(-(G.ox - G.w / 2) / G.scale, -(G.h / 2 - G.oy) / G.scale, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
      m.renderOrder = -8.2;
      kiteLayer.add(m);
      griffon = { m, x: 0, y: 0, r: 1 };
    }
  }
  const drifts = ridge
    ? [0, 1, 2].map(() => {
      const mat = new THREE.MeshBasicMaterial({ map: puffTex ?? undefined, color: MIST, transparent: true, opacity: 0, fog: false, depthWrite: false });
      const m = new THREE.Mesh(puffGeo, mat);
      m.renderOrder = -8.28;
      m.visible = !!puffTex;
      valleyLayer.add(m);
      return { m, mat, x: 0, y: 0, rx: 1, ry: 1 };
    })
    : [];

  // ── the ground: red-brown earth between and under the rows, darker in their shade ──
  const earthTex = painted(512, 512, (g, w) => paintEarthTile(g, w), 'both');
  if (ridge) {
    // The ridge top: her path and her two rows on a strip of earth from lip to lip; past either lip, nothing.
    const depth = EDGE_Z - GROUND_FAR;
    const w = LIP_X * 2;
    const geo = new THREE.PlaneGeometry(w, depth, Math.round(w / 0.05), 4).rotateX(-Math.PI / 2).translate(0, 0, (EDGE_Z + GROUND_FAR) / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      // Darker toward the lips, where the ground starts to fall away.
      const lip = 0.8 + 0.2 * smooth(LIP_X, LIP_X - 0.16, Math.abs(x));
      const k = earthShade(x) * lip * (0.95 + 0.05 * smooth(GROUND_FAR, 0, pos.getZ(i)));
      cols[i * 3] = k;
      cols[i * 3 + 1] = k;
      cols[i * 3 + 2] = k;
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    worldUv(geo, 0, 2, 1.6, 1.6);
    const ground = new THREE.Mesh(geo, lambert({ map: earthTex ?? undefined, color: earthTex ? 0xffffff : SOIL, vertexColors: true }));
    ground.name = 'tea-ground';
    world.add(ground);
  } else if (!terrace) {
    const depth = EDGE_Z - GROUND_FAR;
    const geo = new THREE.PlaneGeometry(GROUND_HALF * 2, depth, 280, 4).rotateX(-Math.PI / 2).translate(0, 0, (EDGE_Z + GROUND_FAR) / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i += 1) {
      const k = earthShade(pos.getX(i)) * (0.95 + 0.05 * smooth(GROUND_FAR, 0, pos.getZ(i)));
      cols[i * 3] = k;
      cols[i * 3 + 1] = k;
      cols[i * 3 + 2] = k;
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    if (earthTex) earthTex.repeat.set((GROUND_HALF * 2) / 1.6, depth / 1.6);
    const ground = new THREE.Mesh(geo, lambert({ map: earthTex ?? undefined, color: earthTex ? 0xffffff : SOIL, vertexColors: true }));
    ground.name = 'tea-ground';
    world.add(ground);
  } else {
    // The terrace: her terrace from the first wall uphill to the lip, then each terrace uphill a step higher,
    // held up by its dry-stone wall (grass along its top); past the lip, nothing.
    const depth = EDGE_Z - GROUND_FAR;
    const zMid = (EDGE_Z + GROUND_FAR) / 2;
    const earthMat = lambert({ map: earthTex ?? undefined, color: earthTex ? 0xffffff : SOIL, vertexColors: true });
    const wallTex = painted(512, 256, paintWallTile, 'both');
    const wallMat = lambert({ map: wallTex ?? undefined, color: wallTex ? 0xffffff : STONE });
    const fringeTex = painted(512, 64, paintFringeTile, 'x');
    const fringeMat = fringeTex ? lambert({ map: fringeTex, alphaTest: 0.4, side: THREE.DoubleSide }) : null;
    const terraces = new THREE.Group();
    terraces.name = 'tea-terraces';
    for (let i = 0; i < ROWS_A_SIDE; i += 1) {
      const y = STEP * i;
      const inner = i === 0 ? -LIP_X : wallX(i);
      const outer = i < ROWS_A_SIDE - 1 ? wallX(i + 1) : GROUND_HALF;
      const w = outer - inner;
      const geo = new THREE.PlaneGeometry(w, depth, Math.max(8, Math.round(w / 0.05)), 4)
        .rotateX(-Math.PI / 2).translate(-(inner + outer) / 2, y, zMid);
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const cols = new Float32Array(pos.count * 3);
      for (let j = 0; j < pos.count; j += 1) {
        const x = pos.getX(j);
        // Shade at the foot of the next wall up.
        const foot = i < ROWS_A_SIDE - 1 ? 0.72 + 0.28 * smooth(0, 0.22, outer + x) : 1;
        const k = earthShade(x) * foot * (0.95 + 0.05 * smooth(GROUND_FAR, 0, pos.getZ(j)));
        cols[j * 3] = k;
        cols[j * 3 + 1] = k;
        cols[j * 3 + 2] = k;
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      worldUv(geo, 0, 2, 1.6, 1.6);
      terraces.add(new THREE.Mesh(geo, earthMat));
      if (i === 0) continue;
      // The wall holding this terrace up, facing her across the path below it.
      const wall = new THREE.PlaneGeometry(depth, STEP).rotateY(Math.PI / 2).translate(-wallX(i), y - STEP / 2, zMid);
      worldUv(wall, 2, 1, 1.6, 0.8, true, y);
      terraces.add(new THREE.Mesh(wall, wallMat));
      if (fringeMat) {
        const fringe = new THREE.PlaneGeometry(depth, 0.1).rotateY(Math.PI / 2).translate(-wallX(i) + 0.004, y - 0.02, zMid);
        worldUv(fringe, 2, 1, 0.8, 0.1, true, y + 0.03);
        terraces.add(new THREE.Mesh(fringe, fringeMat));
      }
    }
    world.add(terraces);
  }

  // ── the path she stands on ──
  const pathTex = painted(192, 512, (g, w, h) => paintPathTile(g, w, h, PATH.halfWidth, PATH_EDGE), 'y');
  {
    const len = PATH.zNear - PATH.zFar;
    if (pathTex) pathTex.repeat.set(1, len / 2.0);
    const geo = new THREE.PlaneGeometry(PATH_EDGE * 2, len).rotateX(-Math.PI / 2).translate(0, 0.003, (PATH.zNear + PATH.zFar) / 2);
    const path = new THREE.Mesh(geo, lambert({ map: pathTex ?? undefined, color: 0xffffff, transparent: true, depthWrite: false }));
    path.renderOrder = -1;
    path.visible = !!pathTex;
    path.name = 'tea-path';
    world.add(path);
  }

  // ── the terrace's edge in front of her: the dry-stone wall, its grassy lip, the next terrace's earth ──
  if (ridge) {
    // The ledge's stone face, lip to lip, and below it nothing: the fall, painted on the far sheet.
    const wallTex = painted(512, 256, paintWallTile, 'both');
    const face = new THREE.PlaneGeometry(LIP_X * 2, FACE, 1, 1).translate(0, -FACE / 2, EDGE_Z);
    worldUv(face, 0, 1, 1.6, 0.8, false, 0);
    const front = new THREE.Group();
    front.name = 'tea-ridge-face';
    front.add(new THREE.Mesh(face, lambert({ map: wallTex ?? undefined, color: wallTex ? 0xffffff : STONE })));
    const fringeTex = painted(512, 64, paintFringeTile, 'x');
    if (fringeTex) {
      // At most 3 cm above the path (the grass along the lip).
      const fringe = new THREE.PlaneGeometry(LIP_X * 2, 0.1).translate(0, -0.02, EDGE_Z + 0.004);
      worldUv(fringe, 0, 1, 0.8, 0.1, false, 0.03);
      front.add(new THREE.Mesh(fringe, lambert({ map: fringeTex, alphaTest: 0.4, side: THREE.DoubleSide })));
    }
    world.add(front);
  } else if (terrace) {
    // The same edge, cut off at the lip on her left, and stepping up with the terraces on her right.
    const wallTex = painted(512, 256, paintWallTile, 'both');
    const wallMat = lambert({ map: wallTex ?? undefined, color: wallTex ? 0xffffff : STONE });
    const fringeTex = painted(512, 64, paintFringeTile, 'x');
    const fringeMat = fringeTex ? lambert({ map: fringeTex, alphaTest: 0.4, side: THREE.DoubleSide }) : null;
    const half = (LOWER.to - LOWER.from + 2) / 2;
    const front = new THREE.Group();
    front.name = 'tea-terrace-front';
    for (let i = 0; i < ROWS_A_SIDE; i += 1) {
      const top = STEP * i;
      const x0 = -(i < ROWS_A_SIDE - 1 ? wallX(i + 1) : GROUND_HALF);
      const x1 = i === 0 ? LIP_X : -wallX(i);
      const h = top + DROP;
      const face = new THREE.PlaneGeometry(x1 - x0, h).translate((x0 + x1) / 2, top - h / 2, EDGE_Z);
      worldUv(face, 0, 1, 1.6, 0.8, false, top);
      front.add(new THREE.Mesh(face, wallMat));
      if (fringeMat) {
        // At most 3 cm above each terrace (the grass along its lip).
        const fringe = new THREE.PlaneGeometry(x1 - x0, 0.1).translate((x0 + x1) / 2, top - 0.02, EDGE_Z + 0.004);
        worldUv(fringe, 0, 1, 0.8, 0.1, false, top + 0.03);
        front.add(new THREE.Mesh(fringe, fringeMat));
      }
    }
    world.add(front);
    const width = half + LIP_X;
    const lowerTex = earthTex ? earthTex.clone() : null;
    if (lowerTex) {
      lowerTex.repeat.set(width / 1.6, 2.8 / 1.6);
      lowerTex.needsUpdate = true;
    }
    const lower = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 2.8).rotateX(-Math.PI / 2),
      lambert({ map: lowerTex ?? undefined, color: lowerTex ? 0x9a8a80 : SOIL_DARK }),
    );
    lower.position.set((LIP_X - half) / 2, -DROP, EDGE_Z + 1.4);
    world.add(lower);
  } else {
    const wallTex = painted(512, 256, paintWallTile, 'x');
    const width = LOWER.to - LOWER.from + 2;
    if (wallTex) wallTex.repeat.set(width / 1.6, 1);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, DROP), lambert({ map: wallTex ?? undefined, color: wallTex ? 0xffffff : STONE }));
    wall.position.set(0, -DROP / 2, EDGE_Z);
    world.add(wall);
    const fringeTex = painted(512, 64, paintFringeTile, 'x');
    if (fringeTex) {
      fringeTex.repeat.set(width / 0.8, 1);
      const fringe = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.1), lambert({ map: fringeTex, alphaTest: 0.4, side: THREE.DoubleSide }));
      // At most 3 cm above the path (the grass along the lip).
      fringe.position.set(0, -0.02, EDGE_Z + 0.004);
      world.add(fringe);
    }
    const lowerTex = earthTex ? earthTex.clone() : null;
    if (lowerTex) {
      lowerTex.repeat.set(width / 1.6, 2.8 / 1.6);
      lowerTex.needsUpdate = true;
    }
    const lower = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 2.8).rotateX(-Math.PI / 2),
      lambert({ map: lowerTex ?? undefined, color: lowerTex ? 0x9a8a80 : SOIL_DARK }),
    );
    lower.position.set(0, -DROP, EDGE_Z + 1.4);
    world.add(lower);
  }

  // ── the tea: the rows either side, and the next terrace's row across the front ──
  const bushes = ridge ? ridgeBushes(layBushes()) : terrace ? terraceBushes(layBushes()) : layBushes();
  const leafTex = painted(512, 512, (g, w) => paintLeafTile(g, w), 'both');
  const bushMat = lambert({ map: leafTex ?? undefined, vertexColors: true });
  const shapes = [bushGeometry(1.3), bushGeometry(4.7), bushGeometry(8.9)];
  {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const tint = new THREE.Color();
    shapes.forEach((geo, shape) => {
      const mine = bushes.filter((b) => b.shape === shape);
      const mesh = new THREE.InstancedMesh(geo, bushMat, Math.max(1, mine.length));
      mesh.count = mine.length;
      mine.forEach((b, i) => {
        m4.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(yAxis, b.turn), s.set(b.sx, b.sy, b.sz));
        mesh.setMatrixAt(i, m4);
        const k = 0.86 + 0.2 * b.tint;
        mesh.setColorAt(i, tint.setRGB(k * (0.97 + 0.06 * wrap01(b.tint * 7.3)), k, k * (0.94 + 0.1 * wrap01(b.tint * 3.1))));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.name = `tea-bushes-${shape}`;
      world.add(mesh);
    });
  }

  // The flush: shoots of two leaves and a bud standing up out of the tables.
  const flushTex = painted(64, 64, paintFlushSprite);
  if (flushTex) {
    const r = rng(8080);
    const shoots: THREE.Matrix4[] = [];
    const tints: number[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (const b of bushes) {
      const tableY = b.y + BUSH.top * b.sy;
      for (let k = 0; k < b.shoots; k += 1) {
        const x = b.x + (r() - 0.5) * 2 * 0.82 * b.ex;
        const z = b.z + (r() - 0.5) * 2 * 0.85 * b.ez;
        const base = tableY - 0.028;
        let h = 0.075 * (0.7 + 0.6 * r());
        const yaw = r() * Math.PI * 2;
        const lean = (r() - 0.5) * 0.6;
        const t = r();
        if (nearHer(x, z)) {
          // Nothing over 0.925 m where she reaches, and the sprigs stand alone.
          if (Math.abs(Math.abs(x) - LEAF.x) < 0.14 && Math.abs(z - LEAF.z) < 0.14) continue;
          h = Math.min(h, (0.925 - base) / Math.cos(lean));
          if (h < 0.02) continue;
        }
        shoots.push(new THREE.Matrix4().compose(p.set(x, base, z), q.setFromEuler(e.set(lean, yaw, 0, 'YXZ')), s.set(h * 0.9, h, 1)));
        tints.push(t);
      }
    }
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
      lambert({ map: flushTex, alphaTest: 0.45, side: THREE.DoubleSide }),
      Math.max(1, shoots.length),
    );
    mesh.count = shoots.length;
    const c = new THREE.Color();
    shoots.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setScalar(1.05 + 0.3 * tints[i]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.name = 'tea-flush';
    world.add(mesh);
  }

  // ── the chair: on the path just behind her, a little to her right, its back toward her ──
  {
    const chair = new THREE.Group();
    chair.name = 'tea-chair';
    const dark = lambert({ color: EARTH_DARK });
    const wood = lambert({ color: mixHex(EARTH, BAMBOO_DARK, 0.4) });
    const seatWood = lambert({ color: EARTH });
    const post = 0.045;
    const hw = CHAIR.width / 2 - post / 2;
    const zBack = CHAIR.z + CHAIR.depth / 2 - post / 2;
    const zFront = CHAIR.z - CHAIR.depth / 2 + post / 2;
    const add = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): void => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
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

  // ── silver oaks in the rows further back ──
  const oakTex = [painted(256, 640, (g, w, h) => paintOakSprite(g, w, h, 7)), painted(256, 640, (g, w, h) => paintOakSprite(g, w, h, 11))];
  // On the ridge no oaks: it stands open over the drop on both sides.
  const oakDefs: readonly OakDef[] = ridge ? [] : terrace ? TERRACE_OAKS : OAKS;
  const oaks = oakDefs.map((def) => {
    const tex = oakTex[def.seed === 7 ? 0 : 1];
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 1).translate(0, 0.5, 0),
      basic({ map: tex ?? undefined, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xeeeeee }),
    );
    mesh.visible = !!tex;
    world.add(mesh);
    return { def, mesh };
  });

  // ── the plucker far down a row, plucking ──
  const UNIT = 1.5 / 66;
  const plucker = new THREE.Group();
  plucker.name = 'tea-plucker';
  let pluckerArm: THREE.Mesh | null = null;
  {
    const S = PLUCKER_SPRITE;
    const A = PLUCKER_ARM_SPRITE;
    const bodyTex = painted(S.w, S.h, (g) => paintPluckerSprite(g));
    const armTex = painted(A.w, A.h, (g) => paintPluckerArmSprite(g));
    if (bodyTex && armTex) {
      const u = UNIT / S.scale;
      const body = new THREE.Mesh(
        new THREE.PlaneGeometry(S.w * u, S.h * u).translate(-(S.ox - S.w / 2) * u, -(S.h / 2 - S.oy) * u, 0),
        basic({ map: bodyTex, alphaTest: 0.4, side: THREE.DoubleSide }),
      );
      plucker.add(body);
      const ua = UNIT / A.scale;
      pluckerArm = new THREE.Mesh(
        new THREE.PlaneGeometry(A.w * ua, A.h * ua).translate(-(A.ox - A.w / 2) * ua, -(A.h / 2 - A.oy) * ua, 0),
        basic({ map: armTex, alphaTest: 0.4, side: THREE.DoubleSide }),
      );
      pluckerArm.position.set(0, 48 * UNIT, 0.004);
      plucker.add(pluckerArm);
      // On the ridge there is no row for her to pluck down (the game's plucker is on the far knoll).
      if (!ridge) world.add(plucker);
    }
  }

  // ── ferns growing out of the wall at the frame's lower corners ──
  const fernTex = painted(256, 256, (g, w, h) => paintFernSprite(g, w, h, 21));
  const ferns = [-1, 1].map((side) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.62).translate(0, 0.31, 0),
      lambert({ map: fernTex ?? undefined, alphaTest: 0.4, side: THREE.DoubleSide }),
    );
    mesh.visible = !!fernTex;
    mesh.scale.x = side;
    mesh.rotation.z = -side * 0.12;
    world.add(mesh);
    return { side, mesh };
  });

  // ── the terrace's lip on her left (on the ridge, both lips): a row of rounded stones along the edge, ferns spilling over it far back ──
  if (terrace || ridge) {
    const r = rng(1428);
    const stones: { x: number; y: number; z: number; hx: number; hy: number; hz: number; turn: number; t: number }[] = [];
    for (const side of ridge ? [1, -1] : [1]) {
      let z = EDGE_Z - 0.06;
      while (z > GROUND_FAR + 0.08) {
        const hz = 0.09 + 0.07 * r();
        const x = (LIP_STONES.inner + LIP_STONES.outer) / 2 + (r() - 0.5) * 0.04;
        const hx = Math.min(0.07 + 0.05 * r(), x - LIP_STONES.inner, LIP_STONES.outer - x);
        const hy = 0.05 + 0.035 * r();
        // Set half into the earth: the top at 1.5 of its half-height, under `LIP_STONES.maxH`.
        stones.push({ x: side * x, y: hy * 0.5, z: z - hz, hx, hy: Math.min(hy, LIP_STONES.maxH / 1.5), hz, turn: (r() - 0.5) * 0.5, t: r() });
        z -= hz * 2 * (0.86 + 0.1 * r());
      }
    }
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const mesh = new THREE.InstancedMesh(geo, lambert({ color: 0xffffff, flatShading: true }), stones.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    stones.forEach((st, i) => {
      m4.compose(p.set(st.x, st.y, st.z), q.setFromAxisAngle(yAxis, st.turn), s.set(st.hx, st.hy, st.hz));
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, c.set(mixHex(STONE, st.t < 0.5 ? '#8E8676' : '#C9C0AE', 0.2 + 0.6 * wrap01(st.t * 7.1))));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.name = 'tea-lip-stones';
    world.add(mesh);
    // Ferns hanging over the edge, well back from her.
    for (const side of ridge ? [1, -1] : [1]) {
      for (const [fz, fs] of side > 0 ? ([[-2.6, 0.55], [-4.4, 0.7], [-6.4, 0.8]] as const) : ([[-3.3, 0.6], [-5.5, 0.75]] as const)) {
        const fern = new THREE.Mesh(
          new THREE.PlaneGeometry(fs, fs).translate(0, fs / 2, 0),
          lambert({ map: fernTex ?? undefined, alphaTest: 0.4, side: THREE.DoubleSide }),
        );
        fern.visible = !!fernTex;
        fern.position.set(side * (LIP_X + 0.02), -fs * 0.42, fz);
        fern.rotation.z = -0.35 * side;
        if (side < 0) fern.scale.x = -1;
        world.add(fern);
      }
    }
  }

  // ── mist drifting across the hillside ──
  const mistTiles = [
    painted(512, 256, (g, w, h) => paintMistTile(g, w, h, 1203, 30), 'x'),
    painted(512, 256, (g, w, h) => paintMistTile(g, w, h, 3407, 18), 'x'),
  ];
  const mistDefs: readonly RidgeMistDef[] = ridge ? RIDGE_MISTS : terrace ? TERRACE_MISTS : MISTS;
  const mists = mistDefs.map((def) => {
    const base = mistTiles[def.tile];
    const tex = base ? base.clone() : null;
    if (tex) tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: tex ?? undefined, color: MIST, transparent: true, opacity: def.op, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.visible = !!tex;
    world.add(mesh);
    return { def, mesh, mat, tex };
  });

  // ── butterflies ──
  const flyTex = painted(64, 32, paintButterflySprite);
  const flies = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 0.5),
    basic({ map: flyTex ?? undefined, alphaTest: 0.4, side: THREE.DoubleSide }),
    BUTTERFLIES.length,
  );
  flies.frustumCulled = false;
  // The wind over the ridge is too much for them.
  flies.visible = !!flyTex && !ridge;
  world.add(flies);
  const flyHome = BUTTERFLIES.map(() => new THREE.Vector3());

  // ── fitting to the frame ──
  let sceneW = 1;
  let sceneH = 1;
  let metre = 1;
  let camZ = 1;
  let floorY = 0;
  let geo: GardenGeo | null = null;
  let tgeo: TerraceGeo | null = null;
  let rgeo: RidgeGeo | null = null;
  let bankGk = 1;
  /** The toy train's size on its road: the terrace's far ridge is further off. */
  const trainScale = terrace ? 0.55 : 0.9;

  /** Where a point of her frame (metres) lands on screen, CSS px from the top. */
  const screenY = (y: number, z: number): number => {
    const dy = y * metre;
    const dz = z * metre;
    const ty = floorY + dy * cosT - dz * sinT;
    const tz = dy * sinT + dz * cosT;
    return sceneH / 2 - (ty * camZ) / (camZ - tz);
  };
  /** Where a point of her frame (metres) lands on screen, CSS px from the top left. */
  const screenAt = (x: number, y: number, z: number): Pt => {
    const tz = (y * sinT + z * cosT) * metre;
    return { x: sceneW / 2 + (x * metre * camZ) / (camZ - tz), y: screenY(y, z) };
  };
  /** A point of her frame's distance in front of the camera, along its axis. */
  const camDist = (y: number, z: number): number => camZ - (y * metre * sinT + z * metre * cosT);
  /** Half what the frame shows across, in metres, at depth `z` behind her. */
  const halfAcross = (z: number): number => (sceneW / 2) * ((camZ - z * metre * cosT) / camZ) / metre;
  /** The height (metres, her frame) at which the frame's top edge cuts depth `z`. */
  const frameTopY = (z: number): number => {
    const h2 = sceneH / 2;
    return (h2 * (camZ - z * metre * cosT) - (floorY - z * metre * sinT) * camZ) / (metre * (cosT * camZ + h2 * sinT));
  };

  const repaint = (paper: Sheet | null, old: THREE.CanvasTexture | null, mat: THREE.MeshBasicMaterial, scale: number, paint: (p: ReturnType<typeof framePaper>) => void): THREE.CanvasTexture | null => {
    if (!paper) return null;
    try {
      paint(framePaper(paper, sceneW, sceneH, scale));
    } catch (e) {
      console.warn('[TeaGardenRoom] paint failed:', (e as Error).message);
      return old;
    }
    old?.dispose();
    const t = canvasTexture(paper.c);
    mat.map = t;
    mat.needsUpdate = true;
    return t;
  };

  const fit = (width: number, height: number): void => {
    sceneW = Math.max(1, width);
    sceneH = Math.max(1, height);
    floorY = -sceneH * framing.floor;
    let bodyH = sceneH * framing.bodyHeight;
    if (framing.maxWidthFrac) bodyH = Math.min(bodyH, sceneW * framing.maxWidthFrac);
    metre = bodyH / 1.7;
    camZ = ctx.rig.screenPlaneDistance;

    // The haze: clear at her, thickest at the rows' far end.
    const farDist = camDist(ROW.top / 2, ROW.zFar - 0.3);
    haze.uHazeNear.value = camDist(ROW.top, -1.2);
    haze.uHazeFar.value = farDist;

    // The garden of the game's painting, laid out for this frame: the horizon above her head and above the
    // rows' far end, so the terraced hills fill the band between, their feet behind the 3D rows.
    const W = sceneW;
    const H = sceneH;
    const seamY = screenY(ROW.top, ROW.zFar);
    const headTop = screenY(1.72, 0.06);
    const horizonY = Math.max(0.1 * H, Math.min(0.4 * H, Math.min(headTop - 0.02 * H, seamY - 0.1 * H)));
    const tr = Math.max(8, (TEA_LAYOUT.shoulderY - TEA_LAYOUT.hipY) * metre);
    const arm = TEA_LAYOUT.arm * metre;
    const rig: ScreenRig = {
      W, H, cx: W / 2,
      hipY: screenY(TEA_LAYOUT.hipY, 0.12),
      shoulderY: screenY(TEA_LAYOUT.shoulderY, 0.05),
      // `gardenGeo` lays its horizon 0.04 H above the head's top, which it takes 0.45 of a trunk above the nose.
      noseY: horizonY + 0.04 * H + 0.45 * tr,
      kneeY: screenY(0.48, 0.11),
      ankleY: screenY(0.08, 0.11),
      // The flag pole's foot: hidden behind the rows' far end.
      bushTopY: seamY,
      arm, tr, bushInner: 0.66 * arm,
      leafL: { x: W / 2 + LEAF.x * metre, y: screenY(LEAF.y, LEAF.z) },
      leafR: { x: W / 2 - LEAF.x * metre, y: screenY(LEAF.y, LEAF.z) },
    };
    // The terrace: where its lip runs on screen (from its far end, down the frame, over the front edge and down
    // to the next terrace's edge), for the drop painted past it; the flag pole stands at the lip's far end.
    let lip: Pt[] | null = null;
    let tg: TerraceGeo | null = null;
    if (terrace) {
      lip = [];
      for (let z = GROUND_FAR; z < EDGE_Z; z += 0.5) lip.push(screenAt(LIP_X, 0, z));
      lip.push(screenAt(LIP_X, 0, EDGE_Z), screenAt(LIP_X, -DROP, EDGE_Z), screenAt(LIP_X, -DROP, EDGE_Z + 1.5));
      tg = roomTerrace(rig, { x: lip[0].x, bottom: lip[0].y });
    }
    // The ridge: where its top and front face stand on screen (the drop is painted everywhere outside them), the
    // edges the ground falls away from, and the rows of tea on the slopes below them, projected from this layout.
    let edge: RoomRidgeEdge | null = null;
    let rg: RidgeGeo | null = null;
    if (ridge) {
      const at = (x: number, y: number, z: number): ScaledPt => ({ ...screenAt(x, y, z), s: (metre * camZ) / Math.max(1e-3, camDist(y, z)) });
      const lipLine = (side: number): ScaledPt[] => {
        const out: ScaledPt[] = [];
        for (let z = GROUND_FAR; z < EDGE_Z; z += 0.5) out.push(at(side * LIP_X, 0, z));
        out.push(at(side * LIP_X, 0, EDGE_Z));
        return out;
      };
      const left = lipLine(-1);
      const right = lipLine(1);
      const footL = at(-LIP_X, -FACE, EDGE_Z);
      const footR = at(LIP_X, -FACE, EDGE_Z);
      const rows: RoomRidgeEdge['rows'] = [];
      SIDE_ROWS.forEach((d, j) => {
        for (const side of [-1, 1]) {
          const pts: ScaledPt[] = [];
          for (let z = GROUND_FAR - 0.4 * d; z <= EDGE_Z + 0.3 * d; z += 0.4) pts.push(at(side * (LIP_X + d), fallAt(d), z));
          rows.push({ pts, u: j / (SIDE_ROWS.length - 1) });
        }
      });
      edge = {
        rim: [...left, footL, footR, ...right.slice().reverse()],
        top: Math.min(left[0].y, right[0].y),
        foot: footL.y,
        edges: [[...left, footL], [footL, footR], [footR, ...right.slice().reverse()]],
        rows,
      };
      const r = roomRidge(rig);
      rg = r;
      // The wisps rise out of the drops either side, beyond the lips' far ends.
      wisps.forEach((w, i) => {
        const side = i % 2 ? -1 : 1;
        const j = Math.floor(i / 2);
        const a = side > 0 ? right[0] : left[0];
        const room = Math.max(side > 0 ? W - a.x : a.x, W * 0.2);
        w.x = a.x + side * (0.18 + j * 0.3) * room;
        w.y = a.y + H * (0.03 + j * 0.05);
        w.rx = room * (0.22 + (j % 2) * 0.08);
        w.ry = H * 0.022;
        w.dur = 14 + i * 2.5;
        w.delay = -i * 2.7;
        w.o = 0.5 - (j % 2) * 0.12;
        w.dx = -side * 12 * r.k;
        w.dy = -H * (0.08 + j * 0.03);
      });
      // The griffon glides over the valley on the reader's right, past the ridge's lip, inside the frame.
      if (griffon) {
        const c = r.griffon;
        const half = 34 * r.k;
        griffon.r = c.r;
        griffon.x = Math.min(W - c.r - half, Math.max(c.x, right[0].x + c.r + half * 1.2));
        griffon.y = c.y;
      }
      r.drifts.forEach((c, i) => {
        if (drifts[i]) Object.assign(drifts[i], { x: c.x, y: c.y, rx: c.rx, ry: c.ry });
      });
    }
    const g: GardenGeo = tg ?? rg ?? roomGarden(rig);
    geo = g;
    tgeo = tg;
    rgeo = rg;

    // The sheets, filling the frame exactly at their depths.
    const place = (o: THREE.Object3D, depth: number, sized: boolean): number => {
      const gz = -camZ * depth;
      const gk = (camZ - gz) / camZ;
      o.position.set(0, 0, gz);
      if (sized) o.scale.set(W * gk, H * gk, 1);
      else o.scale.set(gk, gk, 1);
      return gk;
    };
    place(skySheet, DEPTH.sky, true);
    place(peaksSheet, DEPTH.peaks, true);
    bankGk = place(bankSheet, DEPTH.bank, true);
    place(landSheet, DEPTH.land, true);
    place(trainLayer, DEPTH.train, false);
    place(flagLayer, DEPTH.flags, false);
    place(valleyLayer, DEPTH.valley, false);
    if (wispLayer) place(wispLayer, DEPTH.wisps, false);
    if (kiteLayer) place(kiteLayer, DEPTH.kites, false);

    const res = Math.min(1.5, 1800 / Math.max(W, H));
    skyTex = repaint(skyPaper, skyTex, skyMat, res * 0.6, (p) => (tg ? paintRoomTerraceSky(p, tg) : rg ? paintRoomRidgeSky(p, rg) : paintRoomSky(p, g)));
    peaksTex = repaint(peaksPaper, peaksTex, peaksMat, res, (p) => (rg ? paintRoomRidgePeaks(p, rg) : paintRoomPeaks(p, g)));
    bankTex = repaint(bankPaper, bankTex, bankMat, res * 0.5, (p) => paintRoomBank(p, g));
    landTex = repaint(landPaper, landTex, landMat, res, (p) => (
      tg ? paintRoomTerraceLand(p, tg, seamY, lip) : rg ? paintRoomRidgeLand(p, rg, seamY, edge) : paintRoomLand(p, g, seamY)
    ));
    if (!skyTex) skyMat.color.set(0xc3dae2);
    peaksSheet.userData.ok = !!peaksTex;
    bankSheet.visible = !!bankTex;
    landSheet.visible = !!landTex;

    if (tg && lip) {
      // The terrace's sea of cloud drifting in the gorge, under the ridge.
      valley.scale.set(W * 1.02, H * 0.12, 1);
      valley.position.set(0, H / 2 - (tg.valleyTop + H * 0.05), 0);
      // The kites circle over the valley, past the lip, inside the frame.
      kites.forEach((kite, i) => {
        const c = tg.kites[Math.min(i, tg.kites.length - 1)];
        kite.r = c.r;
        kite.cx = Math.min(W - c.r * 1.1, Math.max(c.x, (lip as Pt[])[0].x + c.r * 1.15));
        kite.cy = c.y;
      });
      // Wisps rising out of the drop, beyond the lip's far end.
      const lx = lip[0].x;
      const ly = lip[0].y;
      const room = Math.max(W - lx, W * 0.25);
      wisps.forEach((w, i) => {
        w.x = lx + (0.18 + i * 0.18) * room;
        w.y = ly + H * (0.03 + (i % 3) * 0.035);
        w.rx = room * (0.2 + (i % 2) * 0.08);
        w.ry = H * 0.022;
        w.dur = 14 + i * 3;
        w.delay = -i * 3.1;
        w.o = 0.5 - (i % 2) * 0.12;
        w.dx = (i % 2 ? -1 : 1) * 12 * tg.k;
        w.dy = -H * (0.08 + (i % 3) * 0.03);
      });
    } else if (rg) {
      // The ridge's sea of cloud drifting on its surface, under the far spur.
      valley.scale.set(W * 1.02, H * 0.1, 1);
      valley.position.set(0, H / 2 - (rg.cloudTop + H * 0.03), 0);
    } else {
      // The valley mist band, just below the ranges.
      valley.scale.set(W * 1.02, H * 0.1, 1);
      valley.position.set(0, H / 2 - (g.horizonY + H * 0.035), 0);
    }
    if (valleyTex) valleyTex.repeat.set(Math.max(1, W / 420), 1);

    // The flags along the string.
    flagAt = flagLayout(g).slice(0, MAX_FLAGS);
    flags.count = flagAt.length;
    const fc = new THREE.Color();
    flagAt.forEach((_, i) => flags.setColorAt(i, fc.set(FLAG_COLOURS[i % FLAG_COLOURS.length])));
    if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
    flags.visible = !!flagTex && flagAt.length > 0;
    // The darchor's strips down their poles.
    if (rg) {
      stripAt = darchorStrips(rg).slice(0, streamers.length);
      streamers.forEach((st, i) => {
        const f = stripAt[i];
        st.m.visible = !!f;
        if (f) st.mat.color.set(f.pole % 2 ? FLAG_WHITE : FLAG_COLOURS[f.strip % FLAG_COLOURS.length]);
      });
    }

    // The oaks, by fractions of the frame, in the rows.
    for (const { def, mesh } of oaks) {
      const want = def.frac * halfAcross(def.z);
      const idx = Math.max(def.minRow, Math.round((want - rowCentre(0)) / ROW_PITCH));
      // On the terrace an oak stands on its row's terrace, up the slope.
      const base = terrace && def.side < 0 ? STEP * idx : 0;
      const h = Math.max(3.2, Math.min(9, (frameTopY(def.z) - base) * def.fill));
      mesh.position.set(def.side * rowCentre(idx), base, def.z);
      mesh.scale.set(h * (def.side > 0 ? 1 : -1), h, 1);
    }

    // The plucker in a path between rows far back, a little right of the middle of the frame;
    // on the terrace, uphill on the reader's left, on the strip below the next wall, turned to face the middle.
    {
      const z = -6.2;
      const idx = Math.max(0, Math.round((0.62 * halfAcross(z) - gapCentre(0)) / ROW_PITCH));
      if (terrace) {
        plucker.position.set(-(ROW.outer + idx * ROW_PITCH + 0.08), STEP * idx, z);
        plucker.scale.x = -1;
      } else {
        plucker.position.set(gapCentre(idx), 0, z);
      }
    }

    // The ferns out of the wall, near the frame's lower corners (on the terrace, never past the lip).
    for (const f of ferns) {
      const x = f.side * Math.max(0.8, 0.86 * halfAcross(EDGE_Z));
      const lim = LIP_X - 0.25;
      f.mesh.position.set(ridge ? f.side * Math.min(Math.abs(x), lim) : terrace ? Math.min(x, lim) : x, -0.27, EDGE_Z + 0.03);
    }

    // The mist sheets, across the whole frame at their depths.
    for (const m of mists) {
      const w = 2 * halfAcross(m.def.z) + 3;
      m.mesh.scale.set(w, m.def.y1 - m.def.y0, 1);
      m.mesh.position.set(0, (m.def.y0 + m.def.y1) / 2, m.def.z);
      if (m.tex) m.tex.repeat.set(w / 7, 1);
    }

    // The butterflies' homes.
    BUTTERFLIES.forEach((b, i) => {
      const x = b.side * Math.max(1.4, b.frac * halfAcross(b.z));
      // On the terrace, uphill they flutter over their own terrace's rows.
      const lift = terrace && x < 0 ? STEP * terraceAt(-x) : 0;
      flyHome[i].set(x, b.y + lift, b.z);
    });
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  // ── moving ──
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const pv = new THREE.Vector3();
  const sv = new THREE.Vector3();

  return {
    update(seconds: number, clipMs: number): void {
      const s = ctx.reducedMotion ? 0 : seconds;
      const p = smooth(peaksFrom, peaksTo, clipMs);
      const g = geo;

      // The peaks come out of their cloud; the mist lifts; the haze clears.
      peaksMat.opacity = p;
      peaksSheet.visible = !!peaksSheet.userData.ok && p > 0.002;
      bankMat.opacity = 1 - 0.94 * p;
      bankSheet.position.y = g ? -24 * g.k * p * bankGk : 0;
      haze.uHazeMax.value = HAZE_MAX + (HAZE_LIFTED - HAZE_MAX) * p;
      landMat.color.setScalar(0.95 + 0.05 * p);
      for (const m of mists) {
        m.mat.opacity = m.def.op * (1 - 0.7 * p);
        m.mesh.position.y = (m.def.y0 + m.def.y1) / 2 + (m.def.lift ?? 0.55) * p;
        if (m.tex) m.tex.offset.x = m.def.phase + s * m.def.speed;
      }
      valleyMat.opacity = 0.6 * (1 - 0.55 * p);
      if (valleyTex) valleyTex.offset.x = s * 0.003;

      if (g) {
        // The prayer flags lift and fall on their string.
        flagAt.forEach((f, i) => {
          const dur = 2.2 + (i % 4) * 0.35;
          const ang = 0.1 * Math.sin((s * Math.PI * 2) / dur + i * 1.37) + 0.035 * Math.sin(s * 5.3 + i);
          const flap = 1 + 0.1 * Math.sin(s * 4.1 + i * 1.9);
          m4.compose(pv.set(f.x - g.W / 2, g.H / 2 - f.y, 0), q.setFromAxisAngle(zAxis, ang), sv.set(f.w * flap, f.h, 1));
          flags.setMatrixAt(i, m4);
        });
        if (flagAt.length) flags.instanceMatrix.needsUpdate = true;

        // The toy train along its road, every 40 seconds, and its smoke.
        const { road, k } = g;
        const u = wrap01((s + 12) / 40);
        const shown = smooth(0, 0.06, u) * (1 - smooth(0.9, 1, u));
        const dx = road.x1 - road.x0;
        const dy = road.y1 - road.y0;
        const ang = -Math.atan2(dy, dx);
        const tx = road.x0 + dx * u - g.W / 2;
        const ty = g.H / 2 - (road.y0 - k + dy * u);
        train.position.set(tx, ty, 0);
        train.rotation.z = ang;
        train.scale.setScalar(trainScale * k);
        trainMat.opacity = shown;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        for (const pf of puffs) {
          const ph = wrap01((s + pf.delay) / 2.2);
          const lx = (-4.5 - 8 * ph) * trainScale * k;
          const ly = (11 + 16 * ph) * trainScale * k;
          pf.m.position.set(tx + lx * ca - ly * sa, ty + lx * sa + ly * ca, 0.5);
          pf.m.scale.setScalar(4.8 * (0.4 + 1.5 * ph) * trainScale * k);
          pf.mat.opacity = 0.8 * (1 - ph) * shown;
        }
      }

      const tg = tgeo;
      if (tg) {
        const { k, W, H } = tg;
        // Smoke from a chimney in the town across the valley.
        const sx = tg.bungalow.x + 3 * tg.bungalow.s - W / 2;
        const sy = H / 2 - (tg.bungalow.y - 18 * tg.bungalow.s);
        for (const sm of smoke) {
          const ph = wrap01((s + sm.delay) / 4.2);
          sm.m.position.set(sx + 7 * k * ph, sy + 26 * k * ph, 0.4);
          sm.m.scale.setScalar(2 * 1.6 * k * (0.6 + 1.6 * ph));
          sm.mat.opacity = 0.55 * (1 - ph);
        }
        // Wisps of mist rising up out of the drop; thinner once the cloud parts.
        for (const w of wisps) {
          const u = wrap01((s - w.delay) / w.dur);
          const sc = 0.7 + 0.8 * u;
          w.m.position.set(w.x + w.dx * u - W / 2, H / 2 - (w.y + w.dy * u), 0);
          w.m.scale.set(2 * w.rx * sc, 2 * w.ry * sc, 1);
          w.mat.opacity = w.o * (u < 0.2 ? u / 0.2 : (1 - u) / 0.8) * (1 - 0.6 * p);
        }
        // The kites wheel over the valley below eye level, banking as they turn.
        kites.forEach((kite, i) => {
          const { period, dir, delay, size } = kite.def;
          const th = dir * ((s + delay) / period) * Math.PI * 2;
          const flat = 0.6;
          const ct = Math.cos(th);
          const st = Math.sin(th);
          // Its heading along the circle (screen up), the wings tipping one way and the other.
          const hx = -st * dir;
          const hy = -flat * ct * dir;
          const bank = Math.sin(((s + i * 2) * Math.PI * 2) / 5);
          kite.m.position.set(kite.cx + kite.r * ct - W / 2, H / 2 - (kite.cy + kite.r * flat * st), 0);
          kite.m.rotation.z = Math.atan2(hy, hx) - Math.PI / 2 + 0.14 * bank;
          kite.m.scale.set(k * size * (0.86 + 0.14 * Math.cos(bank * 1.3)), k * size, 1);
        });
      }

      const rg = rgeo;
      if (rg) {
        const { k, W, H } = rg;
        // Wisps of mist rising up out of the drops either side; thinner once the cloud parts.
        for (const w of wisps) {
          const u = wrap01((s - w.delay) / w.dur);
          const sc = 0.7 + 0.8 * u;
          w.m.position.set(w.x + w.dx * u - W / 2, H / 2 - (w.y + w.dy * u), 0);
          w.m.scale.set(2 * w.rx * sc, 2 * w.ry * sc, 1);
          w.mat.opacity = w.o * (u < 0.2 ? u / 0.2 : (1 - u) / 0.8) * (1 - 0.6 * p);
        }
        // The griffon glides to and fro on the wind below eye level, wings level, banking a little.
        if (griffon) {
          const bank = 0.5 - 0.5 * Math.cos((s * Math.PI * 2) / 7);
          const gx = griffon.x - griffon.r * Math.cos((s * Math.PI) / 23);
          const gy = griffon.y - 0.35 * griffon.r * Math.cos((s * Math.PI) / 9);
          griffon.m.position.set(gx - W / 2, H / 2 - gy, 0);
          griffon.m.rotation.z = THREE.MathUtils.degToRad(6 - 14 * bank);
          griffon.m.scale.set(0.95 * k, 0.95 * k * (1 - 0.08 * bank), 1);
        }
        // Banks of cloud drifting slowly to and fro over the cloud sea; thinner once the peaks are out.
        drifts.forEach((d, i) => {
          const off = -0.14 * d.rx * Math.cos(((s + i * 11) * Math.PI * 2) / (46 + i * 13));
          d.m.position.set(d.x + off - W / 2, H / 2 - d.y, 0);
          d.m.scale.set(2 * d.rx, 2 * d.ry, 1);
          d.mat.opacity = 0.7 - 0.45 * p;
        });
        // The darchor's strips stream off their poles, lifting and dipping in the wind.
        stripAt.forEach((f, i) => {
          const st = streamers[i];
          if (!st) return;
          const dur = 2.1 + (f.strip % 3) * 0.4;
          const ph = ((s + f.strip * 0.31 + f.pole * 0.7) * Math.PI * 2) / dur;
          // A ripple running out along the strip, growing toward its free end, which narrows a little.
          const pos = st.geo.getAttribute('position') as THREE.BufferAttribute;
          for (let v = 0; v < pos.count; v += 1) {
            const x = st.base[v * 3];
            const y = st.base[v * 3 + 1];
            pos.setXY(v, x, -0.5 + (y + 0.5) * (1 - 0.3 * x) + 0.9 * x * Math.sin(Math.PI * 2 * 1.3 * x - ph));
          }
          pos.needsUpdate = true;
          st.m.position.set(f.x - W / 2, H / 2 - f.y, 0);
          st.m.rotation.z = -0.06 + 0.05 * Math.sin(ph * 0.5 + i);
          st.m.scale.set(f.len * (0.97 + 0.04 * Math.sin(ph + 1.3)), f.w, 1);
        });
      }

      // The plucker's arm: down to the bush, up over her shoulder to the doko.
      if (pluckerArm) pluckerArm.rotation.z = 0.28 * (1 - Math.cos((s * Math.PI * 2) / 2.6));

      // The butterflies wander over the rows.
      flyHome.forEach((h, i) => {
        const t = s + BUTTERFLIES[i].ph * 10;
        const flap = 0.2 + 0.8 * Math.abs(Math.sin(t * 15 + i));
        pv.set(
          h.x + 0.4 * Math.sin(t * 0.37) + 0.12 * Math.sin(t * 1.3),
          h.y + 0.18 * Math.sin(t * 0.9) + 0.05 * Math.sin(t * 3.1),
          h.z + 0.3 * Math.sin(t * 0.29),
        );
        m4.compose(pv, q.setFromAxisAngle(zAxis, 0.25 * Math.sin(t * 0.7)), sv.set(0.09 * flap, 0.09, 1));
        flies.setMatrixAt(i, m4);
      });
      flies.instanceMatrix.needsUpdate = true;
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
