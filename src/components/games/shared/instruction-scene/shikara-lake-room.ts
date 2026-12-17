/**
 * shikara-lake-room — Shikara on Dal Lake Level 1's room ("Quiet Canals"): a
 * walnut shikara on the quiet backwaters of Dal Lake, Srinagar, at first light,
 * the boat the player sits in at the game's start (`shared/shikara-boat.tsx`,
 * the brief's story: a boatman taking flowers to the floating market before it
 * closes at sunrise), built around the demonstrator.
 *
 * She sits on a plain wooden chair in the middle of the boat, both feet flat on
 * the floorboards, facing the reader, the paddle's strokes running side to side
 * across her:
 *
 *   boat     a walnut hull with carved gold trim, low gunwales (0.12 m) and a
 *            narrow waist where she sits, a bow that curls up to a carved
 *            finial with a small perch post for the kingfisher; planked
 *            floorboards, the chair, a teal cushion on a thwart behind her,
 *            marigold and rose heaped on the rear deck, beside the thwart
 *            (never on the foredeck, which the props keep clear for the
 *            baskets); a red-and-gold canopy on four carved posts, its curtains
 *            rolled up and tied, a fringe of gold tassels along its front edge
 *            and the gilt name board "GUL-E-DAL", marigold garlands on the posts
 *   lake     deep teal water, its colour running into the sky's rose and
 *            apricot toward the horizon, soft ripples that drift, the sun's
 *            gold laid in a column under it, the boat's foam and a gentle wake,
 *            lotus beds with a few pink lotuses on both sides, low mist
 *            drifting over it
 *   banks    willows and chinar on both banks, a moored houseboat with carved
 *            eaves on one side, a wooden ghat on the other, two shikaras far
 *            off, the far shore, the Zabarwan hills in three hazes and a sky
 *            going indigo, violet, rose, apricot at the horizon
 *   sun      climbs behind the hills between `SHIKARA_L1_MOMENTS.sunFrom` and
 *            `.sunTo` (driven by the clip's time, never the free clock): the
 *            sky turns from deep dawn to warm gold, the water and everything on
 *            the banks warms with it
 *
 * ── LEVEL 2: THE OPEN LAKE ──
 *
 * With `variant` `{ look: 'open', rainbowFrom, rainbowTo }` the room is Level 2
 * ("Open Lake"): the same boat, chair, hull and canopy later the same morning,
 * out on the open water in the wind (the game's `shikara-open-lake.tsx` and
 * the boat's 'open' variant; "the wind is picking up, and water splashes into
 * the boat ... The wind drops, and a rainbow stands over the spray"):
 *
 *   sky      a clear blue morning, the sun already high on the left (no
 *            sunrise, no dawn mist), cumulus drifting slowly across on a sheet
 *            of their own
 *   far side the Zabarwan low and green-blue with a faint snow range behind,
 *            Hari Parbat on the right with the Mughal fort's walls, bastions
 *            and pavilion along its crest (`HARI_PARBAT`), placed on screen
 *            just outside the canopy's right-hand post, the far shore
 *   water    deeper, bluer and choppier: many sharp crests moving faster, a
 *            sheet of whitecaps over them, the sun's glitter rolling gently;
 *            two small lotus beds far off on the left edge, the rest open
 *   wind     reeds and a mooring pole with a red pennant at the reader's right
 *            edge (the frame's top left carries the cards; the reeds bend and
 *            the pennant streams and snaps down-wind, toward -X, in toward the
 *            middle), a chinar at the left edge; thin spray drifting across
 *            behind her in place of the mist; chinar leaves blowing across
 *            behind her; the curtains' ties and the valance's tassels swing
 *   far off  Char Chinari (four chinars on their island) to her right in front
 *            of Hari Parbat's foot, a small houseboat at the left, two
 *            shikaras riding the chop
 *   rainbow  between `rainbowFrom` and `rainbowTo` (clip time) the wind drops:
 *            the whitecaps, the spray, the leaves and the sway calm, the
 *            pennant droops, and a low rainbow (the sun is high) fades in over
 *            the spray to her right, its feet on the far water
 *
 * ── LEVEL 3: THE FLOATING MARKET ──
 *
 * With `variant` `{ look: 'market', sunFrom, sunTo }` the room is Level 3
 * ("Floating Market"; the game's `shikara-floating-market.tsx` and the boat's
 * 'market' variant): "the market is crowded, so I rise off my seat to see over
 * the other boats", in the last blue light before sunrise.
 *
 *   boat     the same hull, but no chair (she stands, and holds a sit in the
 *            air); the canopy set back and raised clear of a standing head
 *            (`SHIKARA_LAYOUT.market.canopy`: front edge at z = -0.55, 2.17 m
 *            up at the sides, tassels no lower than 2.0 m), curtains rolled up
 *            behind it, and the boat's own hurricane lantern hung on a cord
 *            from the roof's front corner on the reader's right, swinging
 *   sky      the blue hour: deep indigo to rose and apricot at the hills, the
 *            last stars and a thin old moon (a sheet of their own); the Pir
 *            Panjal's snow in the alpenglow (a sheet of its own, tinted) over
 *            the dark Zabarwan, the old city on the far shore with lit windows
 *            and the tiered wooden shrine, the far market's lamps (a sheet
 *            added over the hills)
 *   market   the vegetable seller's shikara drawn up on the reader's left
 *            (samovar, nadru, haakh, pumpkins, apples, a lantern on a bamboo
 *            pole over its bow), the flower seller's boat, the mooring post
 *            with its lantern and the willow's fronds on the right, a crowd of
 *            sellers' boats with lanterns out on the water to either side of
 *            her (never behind her), two passenger shikaras; every lantern has
 *            a flickering halo and a long broken reflection on the water;
 *            marigold petals floating by the hull, a few lotus, the mist
 *   sun      between `sunFrom` and `sunTo` (clip time) the sun comes up from
 *            behind the hills to the right of her (`MARKET_SUN_U`, clear of
 *            the canopy's post): the sky warms to gold, the snow goes from pink
 *            to gold, the water lightens and takes a gold column, everything on
 *            the lake warms, the stars and the lanterns pale
 *
 * Everything that moves is a function of `update(seconds, clipMs)` (the free
 * clock for the wind and the water, the clip's time for the rainbow and the
 * sunrises), never of
 * state kept between frames, so a card scrubbed or restarted shows the same
 * picture. The boat and she never move: only the water's surface, the cloth
 * and what stands off in the lake do. Left out, `variant` is Level 1's canals,
 * unchanged.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as every other room here (`zanskar-chadar.ts`,
 * `monsoon-lane-room.ts`): no family film has a shot of an empty Dal Lake
 * backwater at first light to cut a plate from, so the room draws it. Canvas
 * textures only (`shikara-lake-paint.ts`), nothing is fetched; the colours are
 * the game's own (`shikara-palette.ts`), so the demonstration and the playing
 * screen are one place.
 *
 * ── FRAMES ──
 *
 * Everything near her (the hull, the chair, the canopy, the water, the lotus,
 * the mist, the banks' cut-outs) is built in HER frame, in metres of her 1.70 m
 * body (her left +X, the reader at +Z, up +Y, the origin under her hips on the
 * floorboards where her soles rest; the water a hand's width below,
 * `SHIKARA_LAYOUT`), in one group that `setBody` places, turns and scales with
 * her, in the world's tilted stage group so it tips with her. The sky, the sun
 * and the hills are two painted backdrops standing far behind in the scene,
 * redrawn to the frame's shape on every resize so the feet of the hills sit
 * exactly where the water's far edge lands on screen (`zanskar-chadar.ts`'s
 * trick). Both stand inside the camera's far plane (`camera-rig.ts`: 4 x the
 * screen-plane distance from the camera): the water's far edge at 2.3 x, the
 * backdrops at 2.7 x and 2.75 x behind the screen plane; the open lake's
 * cumulus sheet at 2.72 x and its rainbow at 2.69 x, the market's stars at
 * 2.74 x, its snow at 2.698 x and its far lights at 2.696 x, all inside it.
 *
 * The banks' cut-outs are placed across the frame by fractions of what the
 * frame shows at their depth, so a tall phone, a tablet and a wide window each
 * see the same composition, spread to the room they have.
 *
 * ── NOTHING OVER HER ──
 *
 * The camera looks from +Z, raised about 12 degrees. Inside |x| < 0.75 m,
 * 0 < y < 1.55 m, from z = -0.4 forward, there is only the chair, the
 * floorboards (and the props). The hull is narrow (half-beam 0.34) from the
 * chair forward and never above the gunwale before z = 1.2; it widens only
 * behind her, where the canopy's posts stand (|x| = 0.64, beyond z = -1.0); the
 * canopy's roof ends at z = +0.30 with its front edge at 1.68 m and the
 * valance's tassels no lower than 1.55 m; nothing stands directly behind her
 * but the lake, the mist and the hills, light against her dark jacket. At the
 * market (she stands, 1.70 m) the same holds up to 1.95 m from z = -0.6
 * forward (`SHIKARA_LAYOUT.market.keepClear`): there is no chair, the roof
 * ends at z = -0.55 at least 2.0 m up, and the boat's lantern hangs at
 * x = 0.84, outside it.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import { SHIKARA_L1_MOMENTS } from './clips/shikara-dal-lake-l1';
import { SHIKARA_LAYOUT } from './shikara-layout';
import {
  farWater, HARI_PARBAT, makeCanvas, makeTexture, MARKET_CROWD_BOAT, MARKET_CROWD_LANTERN, MARKET_FLOWER_BOAT, MARKET_FLOWER_WATERLINE,
  MARKET_POST, MARKET_POST_LANTERN, MARKET_SHRINE_U, MARKET_SUN_U, MARKET_VEG_BOAT, MARKET_VEG_LANTERN, marketFarWater, mix, OPEN_FAR_WATER,
  OPEN_SUN_U, paintCharChinari, paintChinar, paintChinarLeaf, paintChopTile, paintCrowdBoat, paintCumulus, paintFarShikara, paintFlowerBoat,
  paintFoam, paintGarland, paintGhat, paintGlints, paintGrain, paintHills, paintHouseboat, paintLanternHalo, paintLanternStreak,
  paintLotusFlower, paintLotusPad, paintMarketHills, paintMarketLights, paintMarketNight, paintMarketPost, paintMarketSky, paintMarketSnow, paintMistPuff,
  paintMooringPole, paintNameBoard, paintOpenHills, paintOpenSky, paintPennant, paintPlanks, paintRainbow, paintReeds, paintRoofLining,
  paintSky, paintSprayDrift, paintTexture, paintValance, paintVegBoat, paintWake, paintWaterTile, paintWhitecaps, paintWillow,
  paintWillowFronds, rand, smooth, SUN_U,
} from './shikara-lake-paint';
import {
  CANOPY_RED, CARVED_GOLD, CUSHION_TEAL, FRINGE_GOLD, LAKE, LAKE_DEEP, LAKE_SHEEN, MARIGOLD, MIST, ROSE, WALNUT, WALNUT_DEEP, WALNUT_LIGHT,
} from '@/lib/shikara/shikara-palette';

export interface ShikaraLakeRoom {
  /** `seconds`: a free-running clock (or the clip's time when frozen); `clipMs`: the clip time being shown. */
  update(seconds: number, clipMs: number): void;
  resize(width: number, height: number): void;
  /**
   * Lay the boat, the water and the banks in her frame.
   *
   * @param origin Stage point on the floor at her origin (under her hips, on the floorboards).
   * @param heading Her heading about the vertical, radians (the view's yaw).
   * @param metre World units per metre of her 1.70 m body.
   */
  setBody(origin: THREE.Vector3, heading: number, metre: number): void;
}

/** The setting's framing, which sets the room's scale and where the water's far edge lands. */
export interface ShikaraLakeFraming {
  /** How far below the container's centre the floor sits, as a fraction of its height. */
  floor: number;
  /** Her height as a fraction of the container's. */
  bodyHeight: number;
  /** The cap on her height as a fraction of the container's width, if any. */
  maxWidthFrac?: number;
  /** The stage's tilt toward the reader, degrees. */
  tiltDeg: number;
}

/** `SHIKARA_FRAMING` in `instruction-world.ts`. */
const DEFAULT_FRAMING: ShikaraLakeFraming = { floor: 0.02, bodyHeight: 0.4, maxWidthFrac: 0.95, tiltDeg: 12 };

/** Which lake: Level 1's quiet canals at sunrise (the default), or Level 2's open lake in the wind. */
export type ShikaraLakeLook =
  | { readonly look: 'canals' }
  | {
    readonly look: 'open';
    /** Clip ms: the wind drops and a rainbow fades in over the spray, from `rainbowFrom` to `rainbowTo`. */
    readonly rainbowFrom: number;
    readonly rainbowTo: number;
  }
  | {
    readonly look: 'market';
    /** Clip ms: the sun comes up over the hills behind the market, from `sunFrom` to `sunTo`. */
    readonly sunFrom: number;
    readonly sunTo: number;
  };

const { hull: HULL, seat: SEAT, perch: PERCH, waterY: WATER_Y, market: MARKET } = SHIKARA_LAYOUT;

/** Where the sun rises, clip time ms. */
const SUN_FROM = SHIKARA_L1_MOMENTS.sunFrom;
const SUN_TO = SHIKARA_L1_MOMENTS.sunTo;

/** How wide the rail on the hull's top is, metres. */
const RAIL = 0.07;

/** The open lake's water, near the boat to the middle distance: deeper and bluer than the canals' teal (the game's `skol-farwater`). */
const OPEN_WATER = Object.freeze({ near: '#0C374C', mid: '#18566F', sheen: '#4D8DA6' });

// ───────────────────────────── the boat's shape ─────────────────────────────

/** The hull's outer half-width at `z`: 0.34 from the chair forward, plump behind her under the canopy, pointed at both ends. */
function halfBeam(z: number): number {
  if (z >= 1.2) {
    const t = Math.min(1, (z - 1.2) / (HULL.bowZ - 1.2));
    return 0.34 * Math.pow(1 - Math.pow(t, 1.35), 0.8);
  }
  if (z >= -0.15) return 0.34;
  const w = 0.34 + 0.16 * smooth(0, -1.2, z);
  const sternFrom = -1.6;
  if (z >= sternFrom) return w;
  const t = Math.min(1, (sternFrom - z) / (sternFrom - HULL.sternZ));
  return w * (1 - 0.92 * Math.pow(t, 1.3));
}

/** How far the stem is raked: the bow's lower parts sit back from its top, so the waterline ends well short of the finial. */
const RAKE = 0.8;
function rakeAt(z: number, below: number): number {
  return RAKE * below * Math.max(0, Math.min(1, (z - 1.2) / (HULL.bowZ - 1.2)));
}

/** The gunwale's top above the floorboards at `z`: 0.12 for the whole waist, rising only toward the bow's curl and the stern's. */
function gunwale(z: number): number {
  if (z > 1.2) return HULL.gunwaleY + (HULL.bowTipY - HULL.gunwaleY) * Math.pow((z - 1.2) / (HULL.bowZ - 1.2), 2.4);
  if (z < -1.6) return HULL.gunwaleY + 0.1 * Math.pow((-1.6 - z) / (-1.6 - HULL.sternZ), 2);
  return HULL.gunwaleY;
}

/** Where the canopy's roof ends toward the bow (`front`, z) and how high its underside is there at the sides (`edge`, metres). */
interface CanopySpec {
  readonly front: number;
  readonly edge: number;
}
/** Levels 1 and 2: the roof reaches forward over her chair, its front edge at 1.68 m. */
const CANOPY: CanopySpec = { front: 0.3, edge: 1.68 };
/** Level 3: she stands, so the roof is set back behind her and raised clear of a standing head (`SHIKARA_LAYOUT.market.canopy`). */
const MARKET_CANOPY: CanopySpec = { front: MARKET.canopy.frontZ, edge: MARKET.canopy.edgeY };

/** The canopy's roof underside at (`x`, `z`): crowned across, rising toward the stern, its front edge no lower than `c.edge`. */
function roofY(x: number, z: number, c: CanopySpec = CANOPY): number {
  return c.edge + 0.19 * ((c.front - z) / 2.15) + 0.11 * (1 - (x / 0.92) ** 2);
}

// ───────────────────────────── geometry helpers ─────────────────────────────

/** Concatenate indexed or plain geometries (position, normal, uv) into one draw call. */
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let offset = 0;
  for (const p of parts) {
    const pa = p.getAttribute('position');
    const na = p.getAttribute('normal');
    const ua = p.getAttribute('uv');
    for (let i = 0; i < pa.count; i += 1) {
      pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      nor.push(na.getX(i), na.getY(i), na.getZ(i));
      uv.push(ua ? ua.getX(i) : 0, ua ? ua.getY(i) : 0);
    }
    const ix = p.getIndex();
    if (ix) for (let i = 0; i < ix.count; i += 1) idx.push(ix.getX(i) + offset);
    else for (let i = 0; i < pa.count; i += 1) idx.push(i + offset);
    offset += pa.count;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function box(sx: number, sy: number, sz: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** A round rod of radius `r` between two points. */
function rod(r: number, a: THREE.Vector3, b: THREE.Vector3, seg = 8): THREE.BufferGeometry {
  _dir.subVectors(b, a);
  const len = _dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
  g.applyQuaternion(_q.setFromUnitVectors(_up, _dir.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** A tube along a smooth path, with its texture tiled `tiles` times along it. */
function tube(points: THREE.Vector3[], r: number, tiles: number): THREE.BufferGeometry {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(12, points.length * 4), r, 6, false);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * tiles);
  return g;
}

/**
 * The hull, lofted along z: its inner wall, the rail on top (gold), the outer
 * side with a gold band and a gold pinstripe below it, and the underbody
 * (below the water, never seen). Colours are in the vertices, the grain is the
 * texture.
 */
function buildHullGeometry(): THREE.BufferGeometry {
  const N = 52;
  const deep = new THREE.Color(WALNUT_DEEP);
  const wal = new THREE.Color(WALNUT);
  const gold = new THREE.Color(CARVED_GOLD);
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let rows = 0;
  for (let i = 0; i <= N; i += 1) {
    const s = i / N;
    const z = HULL.sternZ + (HULL.bowZ - HULL.sternZ) * (0.5 - 0.5 * Math.cos(Math.PI * s));
    const wo = Math.max(0.012, halfBeam(z));
    const wi = Math.max(0.004, wo - RAIL);
    const top = gunwale(z);
    // One side, from the inner foot up over the rail and down the outer side to the keel (x < 0).
    const half: [number, number, THREE.Color][] = [
      [-wi, 0, deep],
      [-wi, top, wal],
      [-wi, top, gold],
      [-wo, top, gold],
      [-wo, top - 0.035, gold],
      [-wo, top - 0.035, wal],
      [-wo * 0.985, top - 0.09, wal],
      [-wo * 0.985, top - 0.09, gold],
      [-wo * 0.975, top - 0.105, gold],
      [-wo * 0.975, top - 0.105, deep],
      [-wo * 0.9, -0.17, deep],
      [-wo * 0.5, -0.21, deep],
    ];
    const ring: [number, number, THREE.Color][] = [...half, [0, -0.23, deep], ...[...half].reverse().map(([x, y, c]): [number, number, THREE.Color] => [-x, y, c])];
    let run = 0;
    ring.forEach(([x, y, c], j) => {
      if (j > 0) run += Math.hypot(x - ring[j - 1][0], y - ring[j - 1][1]);
      // The stem's lower parts (the outer side, below the rail) sit back from its top.
      const outer = j >= 4 && j <= ring.length - 5;
      pos.push(x, y, outer ? z - rakeAt(z, top - y) : z);
      col.push(c.r, c.g, c.b);
      uv.push(z * 0.9, run * 1.6);
    });
    rows = ring.length;
  }
  for (let i = 0; i < N; i += 1) {
    for (let j = 0; j < rows - 1; j += 1) {
      const a = i * rows + j;
      const b = a + rows;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The hull's floor between z0 and z1, filled to the inner wall; or its outline for the bow deck. Shape y = -z. */
function floorGeometry(z0: number, z1: number, inset: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const n = 28;
  const half = (z: number): number => Math.max(0.01, halfBeam(z) - inset);
  for (let i = 0; i <= n; i += 1) {
    const z = z0 + ((z1 - z0) * i) / n;
    if (i === 0) shape.moveTo(-half(z), -z); else shape.lineTo(-half(z), -z);
  }
  for (let i = n; i >= 0; i -= 1) {
    const z = z0 + ((z1 - z0) * i) / n;
    shape.lineTo(half(z), -z);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

/** The foam round the hull at the waterline: a strip from just inside the side to a hand's width out. Alpha across the width from its texture. */
function foamGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const n = 60;
  const outline: [number, number][] = [];
  const at = (i: number): number => HULL.sternZ + ((HULL.bowZ - HULL.sternZ) * i) / n;
  const waterline = (z: number): number => z - rakeAt(z, gunwale(z) - WATER_Y);
  for (let i = 0; i <= n; i += 1) outline.push([-halfBeam(at(i)), waterline(at(i))]);
  for (let i = n; i >= 0; i -= 1) outline.push([halfBeam(at(i)), waterline(at(i))]);
  const cx = 0;
  const cz = (HULL.sternZ + HULL.bowZ) / 2;
  outline.forEach(([x, z], i) => {
    const dx = x - cx;
    const dz = (z - cz) * 0.02;
    const len = Math.hypot(dx, dz) || 1;
    // Outward normal approximated from the hull's own x; at the pointed ends push along z.
    const endK = Math.abs(x) < 0.05 ? 1 : 0;
    const nx = endK ? 0 : dx / len;
    const nz = endK ? Math.sign(z - cz) : 0;
    pos.push(x * 0.9, 0, z, x + nx * 0.065, 0, z + nz * 0.065);
    uv.push(i / 4, 0, i / 4, 1);
    if (i < outline.length - 1) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** The canopy roof: a crowned surface from the stern end to the front edge, shaded darker toward the back. */
function roofGeometry(c: CanopySpec = CANOPY): THREE.BufferGeometry {
  const nx = 18;
  const nz = 8;
  const zF = c.front;
  const zR = -1.85;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nz; j += 1) {
    const z = zF + ((zR - zF) * j) / nz;
    for (let i = 0; i <= nx; i += 1) {
      const x = -0.92 + (1.84 * i) / nx;
      pos.push(x, roofY(x, z, c) + 0.012, z);
      uv.push(i / nx, j / nz);
      const k = 1 - 0.32 * (j / nz);
      col.push(k, k, k);
    }
  }
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** The valance hanging from the roof's front edge, `drop` metres, following its crown. */
function valanceGeometry(drop: number, c: CanopySpec = CANOPY): THREE.BufferGeometry {
  const nx = 18;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nx; i += 1) {
    const x = -0.92 + (1.84 * i) / nx;
    const y = roofY(x, c.front, c);
    pos.push(x, y, c.front, x, y - drop, c.front);
    uv.push(i / nx, 1, i / nx, 0);
    if (i < nx) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ───────────────────────────── the room ─────────────────────────────

/** A cut-out standing in the water: its texture, its size in metres and the fraction of its height below the waterline. */
interface Standee {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  side: 1 | -1;
  /** Across the frame, as a fraction of what it shows at the standee's depth. */
  frac: number;
  /** Metres, in her frame. */
  z: number;
  /** The open lake: a phase, if it rides the chop (a far boat). */
  bob?: number;
  /** Its size in metres (width, height). */
  w: number;
  h: number;
}

interface Bed {
  side: 1 | -1;
  z: number;
  frac: number;
  n: number;
  radius: number;
  flowers: number;
}

const BEDS: readonly Bed[] = [
  { side: -1, z: -2.4, frac: 1.0, n: 9, radius: 0.42, flowers: 2 },
  { side: 1, z: -3.1, frac: 0.96, n: 10, radius: 0.5, flowers: 3 },
  { side: -1, z: -4.8, frac: 0.7, n: 12, radius: 0.65, flowers: 3 },
  { side: 1, z: -5.9, frac: 0.66, n: 13, radius: 0.72, flowers: 3 },
  { side: -1, z: -7.6, frac: 0.42, n: 13, radius: 0.8, flowers: 2 },
  { side: 1, z: -8.9, frac: 0.38, n: 12, radius: 0.8, flowers: 2 },
  { side: -1, z: -10.2, frac: 0.78, n: 12, radius: 0.9, flowers: 2 },
  { side: 1, z: -10.6, frac: 0.86, n: 12, radius: 0.9, flowers: 2 },
];
/** The open lake keeps only two small beds, far off on the left edge: the rest is open water. */
const OPEN_BEDS: readonly Bed[] = [
  { side: -1, z: -6.6, frac: 1.0, n: 7, radius: 0.5, flowers: 1 },
  { side: -1, z: -9.6, frac: 0.92, n: 8, radius: 0.6, flowers: 1 },
];
const MIST_PUFFS = 8;

/** The open lake's spray drifts and blown leaves: depth behind her (metres), and their own pace. */
const SPRAY = [
  { z: -2.3, w: 2.6, speed: 0.55, phase: 0.1, y: 0.0 },
  { z: -3.1, w: 3.2, speed: 0.48, phase: 0.62, y: 0.03 },
  { z: -4.0, w: 2.9, speed: 0.6, phase: 0.35, y: 0.0 },
  { z: -5.0, w: 3.6, speed: 0.42, phase: 0.85, y: 0.05 },
  { z: -6.2, w: 3.4, speed: 0.5, phase: 0.2, y: 0.02 },
  { z: -7.6, w: 4.0, speed: 0.4, phase: 0.55, y: 0.06 },
] as const;
const LEAVES = [
  { z: -2.5, y: 1.15, size: 0.13, speed: 1.3, every: 11, at: 2.0, autumn: false },
  { z: -3.1, y: 1.7, size: 0.14, speed: 1.1, every: 13, at: 7.5, autumn: true },
  { z: -3.9, y: 0.75, size: 0.15, speed: 1.4, every: 9, at: 4.6, autumn: false },
  { z: -4.6, y: 2.0, size: 0.16, speed: 1.0, every: 15, at: 11.0, autumn: true },
] as const;
/** Where along the boat the curtains' ties hang, either side of the roof (the market's roof is set back, and its ties with it). */
const TIE_ZS = [-1.5, -0.8, -0.1] as const;
const MARKET_TIE_ZS = [-1.6, -1.25, -0.9] as const;

/** The market keeps a few small beds of lotus and leaves among the boats. */
const MARKET_BEDS: readonly Bed[] = [
  { side: -1, z: -1.9, frac: 0.6, n: 6, radius: 0.32, flowers: 1 },
  { side: 1, z: -4.6, frac: 0.4, n: 8, radius: 0.5, flowers: 2 },
  { side: -1, z: -6.8, frac: 0.42, n: 8, radius: 0.55, flowers: 1 },
];
/** The market's cut-outs near her: the vegetable boat (the reader's left), the flower boat, the post and the willow's fronds (the reader's right); widths and depths in metres, across as a fraction of the frame at their depth. */
const VEG_W = 2.3;
const VEG_FRAC = 1.08;
const VEG_Z = -2.6;
const FLOWER_W = 2.4;
const FLOWER_FRAC = 1.0;
const FLOWER_Z = -3.4;
const POST_W = 0.4;
const POST_FRAC = 0.9;
const POST_Z = -2.5;
const FRONDS_W = 1.7;
const FRONDS_FRAC = 1.0;
const FRONDS_Z = -2.1;
/** How high above the water the fronds' canvas starts (its foot), metres: they hang from above the frame's top. */
const FRONDS_LIFT = 1.1;
/** The crowd on the water: sellers' boats behind her to either side, clear of her outline (|frac| >= 0.3). */
const CROWD = [
  { seed: 3, flip: false, lamp: true, w: 1.5, side: -1, frac: 0.56, z: -5.6 },
  { seed: 8, flip: true, lamp: true, w: 1.45, side: 1, frac: 0.52, z: -6.4 },
  { seed: 13, flip: true, lamp: true, w: 1.4, side: -1, frac: 0.95, z: -8.2 },
  { seed: 21, flip: false, lamp: false, w: 1.4, side: 1, frac: 0.86, z: -9.0 },
  { seed: 34, flip: false, lamp: true, w: 1.35, side: -1, frac: 0.42, z: -10.6 },
  { seed: 55, flip: true, lamp: true, w: 1.35, side: 1, frac: 0.7, z: -11.6 },
] as const;

/**
 * Build the lake: the boat and everything near it into `stage` (one group,
 * placed by `setBody`), the sky and the hills into the scene behind it.
 *
 * @param framing The setting's framing (defaults to Level 1's own).
 * @param variant Which lake: Level 1's canals (the default) or Level 2's open lake, with the clip times its rainbow fades in.
 */
export function buildShikaraLakeRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  framing: ShikaraLakeFraming = DEFAULT_FRAMING,
  variant: ShikaraLakeLook = { look: 'canals' },
): ShikaraLakeRoom {
  const { scene } = ctx;
  const tilt = THREE.MathUtils.degToRad(framing.tiltDeg);
  const world = new THREE.Group();
  stage.add(world);
  const standees: Standee[] = [];
  const open = variant.look === 'open';
  const market = variant.look === 'market';
  const sunFrom = variant.look === 'market' ? variant.sunFrom : SUN_FROM;
  const sunTo = variant.look === 'market' ? Math.max(variant.sunTo, variant.sunFrom + 1) : SUN_TO;
  const canopy = market ? MARKET_CANOPY : CANOPY;
  const roofAt = (x: number, z: number): number => roofY(x, z, canopy);
  const bowFrom = variant.look === 'open' ? variant.rainbowFrom : 0;
  const bowTo = variant.look === 'open' ? Math.max(variant.rainbowTo, variant.rainbowFrom + 1) : 1;
  const sunU = open ? OPEN_SUN_U : market ? MARKET_SUN_U : SUN_U;
  const beds = open ? OPEN_BEDS : market ? MARKET_BEDS : BEDS;
  const padCount = beds.reduce((a, b) => a + b.n, 0);
  const flowerCount = beds.reduce((a, b) => a + b.flowers, 0);

  // ── the backdrops: the sky with the sun, and the hills over it ──
  const skyPaper = makeCanvas(8, 8);
  const hillPaper = makeCanvas(8, 8);
  let skyTex: THREE.CanvasTexture | null = skyPaper ? makeTexture(skyPaper.c) : null;
  let hillTex: THREE.CanvasTexture | null = hillPaper ? makeTexture(hillPaper.c) : null;
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex ?? undefined, color: skyTex ? 0xffffff : open ? 0x5d9dd0 : market ? 0x1c2654 : 0x4a3d6b, fog: false, depthWrite: false });
  const hillMat = new THREE.MeshBasicMaterial({ map: hillTex ?? undefined, transparent: true, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), skyMat);
  sky.renderOrder = -9;
  scene.add(sky);
  const hills = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hillMat);
  hills.renderOrder = -8;
  hills.visible = !!hillTex;
  scene.add(hills);

  // The open lake's two more sheets: the cumulus (behind the hills, sliding with the free clock) and the rainbow (in front of them, faded in by the clip).
  const cloudPaper = open ? makeCanvas(8, 8) : null;
  const bowPaper = open ? makeCanvas(8, 8) : null;
  let cloudTex: THREE.CanvasTexture | null = cloudPaper ? makeTexture(cloudPaper.c, true) : null;
  let bowTex: THREE.CanvasTexture | null = bowPaper ? makeTexture(bowPaper.c) : null;
  const cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex ?? undefined, transparent: true, fog: false, depthWrite: false });
  const bowMat = new THREE.MeshBasicMaterial({ map: bowTex ?? undefined, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cloudMat);
  clouds.renderOrder = -8.5;
  clouds.visible = !!cloudTex;
  const rainbow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bowMat);
  rainbow.renderOrder = -7.5;
  rainbow.visible = false;
  if (open) scene.add(clouds, rainbow);

  // The market's last stars and its moon: a sheet of their own between the sky and the hills, sharp at any size, fading as it gets light.
  const nightPaper = market ? makeCanvas(8, 8) : null;
  let nightTex: THREE.CanvasTexture | null = nightPaper ? makeTexture(nightPaper.c) : null;
  const nightMat = new THREE.MeshBasicMaterial({ map: nightTex ?? undefined, transparent: true, fog: false, depthWrite: false });
  const nightSheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), nightMat);
  nightSheet.renderOrder = -8.8;
  nightSheet.visible = !!nightTex;
  if (market) scene.add(nightSheet);
  // The market's two more sheets over the hills: the Pir Panjal's snow (white, tinted from the alpenglow's pink to the sun's gold) and the far lights (added, fading as the sun comes up).
  const snowPaper = market ? makeCanvas(8, 8) : null;
  const lightsPaper = market ? makeCanvas(8, 8) : null;
  let snowTex: THREE.CanvasTexture | null = snowPaper ? makeTexture(snowPaper.c) : null;
  let lightsTex: THREE.CanvasTexture | null = lightsPaper ? makeTexture(lightsPaper.c) : null;
  const snowMat = new THREE.MeshBasicMaterial({ map: snowTex ?? undefined, transparent: true, opacity: 0.92, fog: false, depthWrite: false });
  const lightsMat = new THREE.MeshBasicMaterial({ map: lightsTex ?? undefined, transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false });
  const snowSheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), snowMat);
  snowSheet.renderOrder = -7.9;
  snowSheet.visible = !!snowTex;
  const lightsSheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lightsMat);
  lightsSheet.renderOrder = -7.8;
  lightsSheet.visible = !!lightsTex;
  if (market) scene.add(snowSheet, lightsSheet);

  // ── the water: a long plane, colour in its rows, ripples in its texture ──
  const WATER_ROWS = 18;
  const waterGeo = (() => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= WATER_ROWS; j += 1) {
      const t = Math.pow(j / WATER_ROWS, 1.25);
      pos.push(-0.5, 0, t, 0.5, 0, t);
      uv.push(0, t, 1, t);
      if (j < WATER_ROWS) {
        const a = j * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array((WATER_ROWS + 1) * 6).fill(1), 3));
    g.setIndex(idx);
    return g;
  })();
  const waterTex = paintTexture(512, 512, (g, w) => (open ? paintChopTile(g, w) : paintWaterTile(g, w)), true);
  const water = new THREE.Mesh(waterGeo, new THREE.MeshBasicMaterial({ map: waterTex ?? undefined, vertexColors: true, fog: false, side: THREE.DoubleSide }));
  water.position.y = WATER_Y;
  water.renderOrder = -6;
  world.add(water);

  // The open lake's whitecaps: a white sheet over the same plane, tiled wider and running faster, faded as the wind drops.
  const capsTex = open ? paintTexture(512, 512, (g, w) => paintWhitecaps(g, w), true) : null;
  const capsMat = new THREE.MeshBasicMaterial({ map: capsTex ?? undefined, transparent: true, opacity: 0.6, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const caps = new THREE.Mesh(waterGeo, capsMat);
  caps.position.y = WATER_Y + 0.001;
  caps.renderOrder = -5.5;
  caps.visible = !!capsTex;
  if (open) world.add(caps);

  // The sun's glitter: a ribbon under the sun, gold, added to the water.
  const GLINT_ROWS = 12;
  const glintGeo = (() => {
    const pos = new Float32Array((GLINT_ROWS + 1) * 6);
    const uv: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= GLINT_ROWS; j += 1) {
      uv.push(0, j / GLINT_ROWS * 3, 1, j / GLINT_ROWS * 3);
      if (j < GLINT_ROWS) {
        const a = j * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  })();
  const glintTex = paintTexture(256, 256, paintGlints, true);
  const glintMat = new THREE.MeshBasicMaterial({
    map: glintTex ?? undefined, color: open ? 0xfff4d8 : market ? 0xffd9a0 : 0xffe2a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
  });
  const glints = new THREE.Mesh(glintGeo, glintMat);
  glints.position.y = WATER_Y + 0.002;
  glints.renderOrder = -5;
  glints.visible = !!glintTex;
  world.add(glints);

  // The wake behind the stern, and the foam round the hull.
  const wakeTex = paintTexture(256, 512, paintWake);
  const wakeMat = new THREE.MeshBasicMaterial({ map: wakeTex ?? undefined, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 7).rotateX(-Math.PI / 2), wakeMat);
  wake.position.set(0, WATER_Y + 0.003, HULL.sternZ - 3.45);
  wake.renderOrder = -5;
  wake.visible = !!wakeTex;
  world.add(wake);
  const foamTex = paintTexture(4, 64, paintFoam);
  const foamMat = new THREE.MeshBasicMaterial({ map: foamTex ?? undefined, transparent: true, opacity: 0.4, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const foam = new THREE.Mesh(foamGeometry(), foamMat);
  foam.position.y = WATER_Y + 0.004;
  foam.renderOrder = -4;
  foam.visible = !!foamTex;
  world.add(foam);

  // ── lotus: pads in one instanced mesh, flowers in another ──
  const padTex = paintTexture(128, 128, paintLotusPad);
  const padGeo = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  const pads = new THREE.InstancedMesh(padGeo, new THREE.MeshBasicMaterial({ map: padTex ?? undefined, alphaTest: 0.4, fog: false, side: THREE.DoubleSide }), padCount);
  pads.frustumCulled = false;
  pads.visible = !!padTex;
  pads.renderOrder = -4;
  world.add(pads);
  const flowerTex = paintTexture(128, 160, paintLotusFlower);
  const flowers = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ map: flowerTex ?? undefined, alphaTest: 0.4, fog: false, side: THREE.DoubleSide }),
    flowerCount,
  );
  flowers.frustumCulled = false;
  flowers.visible = !!flowerTex;
  flowers.renderOrder = -4;
  world.add(flowers);

  // ── the banks' cut-outs ──
  /** The market's lanterns: on a cut-out (at `u`, `v` across and down its canvas) or, with none, the boat's own; the halo's size and the reflection's length, metres. */
  const lamps: { st: Standee | null; u: number; v: number; size: number; streak: number; phase: number }[] = [];
  const standee = (
    tex: THREE.CanvasTexture | null, width: number, aspect: number, side: 1 | -1, frac: number, z: number, foot: number, order = -3, rows = 1,
  ): Standee => {
    const mat = new THREE.MeshBasicMaterial({ map: tex ?? undefined, transparent: true, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width * aspect, 1, rows).translate(0, (width * aspect) / 2, 0), mat);
    mesh.renderOrder = order;
    mesh.visible = !!tex;
    mesh.userData.drop = foot * width * aspect;
    world.add(mesh);
    const entry: Standee = { mesh, mat, side, frac, z, w: width, h: width * aspect };
    standees.push(entry);
    return entry;
  };
  const willow = (seed: number): THREE.CanvasTexture | null => paintTexture(256, 340, (g, w, h) => paintWillow(g, w, h, seed));
  const chinar = (seed: number): THREE.CanvasTexture | null => paintTexture(320, 320, (g, w, h) => paintChinar(g, w, h, seed));
  const farShikara = (flip: boolean): THREE.CanvasTexture | null => paintTexture(192, 80, (g, w, h) => paintFarShikara(g, w, h, flip));

  // The open lake's wind-blown pieces (null on the canals): the reeds that bend, the pole the pennant flies from, the pennant.
  const REEDS_W = 1.6;
  const REEDS_H = REEDS_W * (256 / 384);
  const POLE_H = 0.1 * 10;
  const PENNANT_L = 0.42;
  let reeds: Standee | null = null;
  let pole: Standee | null = null;
  let reedsBase: Float32Array | null = null;
  let pennant: THREE.Mesh | null = null;
  let pennantBase: Float32Array | null = null;
  if (open) {
    // The reader's right (the left of the frame carries the cards): reeds and the mooring pole near the frame's edge, the pennant streaming in toward the middle.
    reeds = standee(paintTexture(384, 256, (g, w, h) => paintReeds(g, w, h, 7)), REEDS_W, 256 / 384, 1, 1.0, -3.2, 0.05, -3, 6);
    reedsBase = Float32Array.from(reeds.mesh.geometry.getAttribute('position').array);
    pole = standee(paintTexture(24, 240, paintMooringPole), 0.1, 10, 1, 0.8, -3.12, 0.04);
    // Char Chinari far out on the water to the right of her, in front of Hari Parbat's foot.
    standee(paintTexture(512, 256, paintCharChinari), 2.0, 0.5, 1, 0.42, -11.0, 0.16);
    // The left: a chinar at the frame's edge, a small houseboat far off.
    standee(chinar(63), 3.2, 1, -1, 1.12, -5.2, 0.04);
    standee(paintTexture(768, 300, paintHouseboat), 2.0, 300 / 768, -1, 0.9, -12.2, 0.1);
    // Two shikaras riding the chop.
    standee(farShikara(true), 0.95, 80 / 192, -1, 0.45, -9.4, 0.2).bob = 0;
    standee(farShikara(false), 0.8, 80 / 192, 1, 0.66, -10.4, 0.2).bob = 1.9;
    // The pennant: a strip from the pole's top streaming down-wind (-X), tapered and flapped in `update`.
    const pennantTex = paintTexture(128, 32, paintPennant);
    const pennantGeo = new THREE.PlaneGeometry(PENNANT_L, 0.12, 10, 1).translate(-PENNANT_L / 2, 0, 0);
    pennantBase = Float32Array.from(pennantGeo.getAttribute('position').array);
    pennant = new THREE.Mesh(pennantGeo, new THREE.MeshBasicMaterial({ map: pennantTex ?? undefined, side: THREE.DoubleSide, fog: false }));
    pennant.renderOrder = -2.9;
    pennant.visible = !!pennantTex && !!pole.mesh.visible;
    world.add(pennant);
  } else if (market) {
    // The reader's left (her right): the vegetable seller's shikara drawn up close, its bow and lantern pole toward her.
    const veg = standee(paintTexture(MARKET_VEG_BOAT.w, MARKET_VEG_BOAT.h, paintVegBoat), VEG_W, MARKET_VEG_BOAT.h / MARKET_VEG_BOAT.w, -1, VEG_FRAC, VEG_Z, 1 - MARKET_VEG_LANTERN.waterline);
    lamps.push({ st: veg, u: MARKET_VEG_LANTERN.u, v: MARKET_VEG_LANTERN.v, size: 1.2, streak: 2.0, phase: 0.3 });
    // The reader's right: the flower seller's boat, the mooring post with its lantern, the willow's fronds hanging from above.
    standee(paintTexture(MARKET_FLOWER_BOAT.w, MARKET_FLOWER_BOAT.h, paintFlowerBoat), FLOWER_W, MARKET_FLOWER_BOAT.h / MARKET_FLOWER_BOAT.w, 1, FLOWER_FRAC, FLOWER_Z, 1 - MARKET_FLOWER_WATERLINE);
    const post = standee(paintTexture(MARKET_POST.w, MARKET_POST.h, paintMarketPost), POST_W, MARKET_POST.h / MARKET_POST.w, 1, POST_FRAC, POST_Z, 1 - MARKET_POST.waterline);
    lamps.push({ st: post, u: MARKET_POST_LANTERN.u, v: MARKET_POST_LANTERN.v, size: 1.1, streak: 1.9, phase: 2.1 });
    standee(paintTexture(256, 512, (g, w, h) => paintWillowFronds(g, w, h, 23)), FRONDS_W, 2, 1, FRONDS_FRAC, FRONDS_Z, -FRONDS_LIFT / (FRONDS_W * 2), -2.5);
    // The crowd: sellers' boats out on the water, most with a lantern, and two passenger shikaras.
    CROWD.forEach((c, i) => {
      const st = standee(
        paintTexture(MARKET_CROWD_BOAT.w, MARKET_CROWD_BOAT.h, (g, w, h) => paintCrowdBoat(g, w, h, c.seed, c.flip, c.lamp)),
        c.w, MARKET_CROWD_BOAT.h / MARKET_CROWD_BOAT.w, c.side, c.frac, c.z, 1 - MARKET_CROWD_BOAT.waterline,
      );
      st.bob = i * 1.7;
      if (c.lamp) lamps.push({ st, u: c.flip ? 1 - MARKET_CROWD_LANTERN.u : MARKET_CROWD_LANTERN.u, v: MARKET_CROWD_LANTERN.v, size: 0.7 * c.w, streak: 1.1 * c.w, phase: i * 1.3 + 0.7 });
    });
    standee(farShikara(true), 1.5, 80 / 192, -1, 0.66, -12.4, 0.2).bob = 4.1;
    standee(farShikara(false), 1.4, 80 / 192, 1, 0.3, -13.2, 0.2).bob = 5.3;
  } else {
    // Left bank (the reader's left): a willow near the edge, the houseboat, a chinar, a far willow.
    standee(willow(0), 2.0, 340 / 256, -1, 1.02, -3.6, 0.04);
    standee(paintTexture(768, 300, paintHouseboat), 3.3, 300 / 768, -1, 0.92, -8.2, 0.1);
    standee(chinar(40), 3.2, 1, -1, 1.05, -10.4, 0.04);
    standee(willow(77), 2.1, 340 / 256, -1, 0.6, -11.2, 0.04);
    // Right bank: a willow near the edge, the ghat, a chinar, a willow.
    standee(willow(21), 2.1, 340 / 256, 1, 1.04, -4.4, 0.04);
    standee(paintTexture(384, 240, paintGhat), 2.5, 240 / 384, 1, 0.98, -6.9, 0.12);
    standee(chinar(63), 3.4, 1, 1, 0.78, -9.6, 0.04);
    standee(willow(105), 2.2, 340 / 256, 1, 1.0, -11.6, 0.04);
    // The shikaras far off on the water.
    standee(farShikara(false), 0.95, 80 / 192, 1, 0.42, -10.6, 0.2);
    standee(farShikara(true), 0.8, 80 / 192, -1, 0.3, -11.6, 0.2);
  }

  // The open lake's spray: thin wisps blowing across behind her, down-wind, each with its own material so it can fade at the frame's edges.
  const sprayTex = open ? paintTexture(256, 64, paintSprayDrift) : null;
  const sprays = (open ? SPRAY : []).map((def) => {
    const mat = new THREE.MeshBasicMaterial({ map: sprayTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(def.w, def.w * 0.09).translate(0, def.w * 0.045, 0), mat);
    mesh.renderOrder = -2;
    mesh.visible = !!sprayTex;
    world.add(mesh);
    return { def, mesh, mat, span: 8 };
  });
  // And a few chinar leaves torn off and blown across, behind her.
  const leafTex = open ? paintTexture(64, 64, (g, w, h) => paintChinarLeaf(g, w, h, false)) : null;
  const leafTexAutumn = open ? paintTexture(64, 64, (g, w, h) => paintChinarLeaf(g, w, h, true)) : null;
  const leaves = (open ? LEAVES : []).map((def) => {
    const tex = def.autumn ? leafTexAutumn : leafTex;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(def.size, def.size), new THREE.MeshBasicMaterial({ map: tex ?? undefined, alphaTest: 0.4, side: THREE.DoubleSide, fog: false }));
    mesh.renderOrder = -2;
    mesh.visible = false;
    world.add(mesh);
    return { def, mesh, hasTex: !!tex, span: 8 };
  });

  // The mist: soft blobs standing on the water, behind her, drifting (the canals only: on the open lake the wind has blown it away).
  const mistTex = open ? null : paintTexture(256, 96, paintMistPuff);
  const mistMat = new THREE.MeshBasicMaterial({ map: mistTex ?? undefined, color: MIST, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  const mists: { mesh: THREE.Mesh; x: number; z: number; speed: number; phase: number }[] = [];
  for (let i = 0; i < (open ? 0 : MIST_PUFFS); i += 1) {
    const w = 3.4 + rand(i + 3) * 2.4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.2).translate(0, w * 0.1, 0), mistMat);
    mesh.renderOrder = -2;
    mesh.visible = !!mistTex;
    world.add(mesh);
    mists.push({ mesh, x: (rand(i + 11) - 0.5) * 3.2, z: -2.4 - i * 1.05, speed: 0.03 + rand(i + 5) * 0.04, phase: rand(i + 8) * 6 });
  }

  // ── the boat ──
  const grain = paintTexture(256, 64, paintGrain, true);
  const hullMat = new THREE.MeshStandardMaterial({ map: grain ?? undefined, vertexColors: true, roughness: 0.55, metalness: 0.05, fog: false, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(buildHullGeometry(), hullMat);
  world.add(hull);

  const planks = paintTexture(512, 512, paintPlanks, true);
  if (planks) planks.repeat.set(1 / 0.62, 1 / 1.1);
  const floorMat = new THREE.MeshStandardMaterial({ map: planks ?? undefined, color: planks ? 0xffffff : WALNUT_LIGHT, roughness: 0.7, fog: false });
  const floor = new THREE.Mesh(floorGeometry(HULL.sternZ + 0.06, PERCH.z + 0.1, RAIL), floorMat);
  floor.position.y = -0.004;
  world.add(floor);
  const deckMat = new THREE.MeshStandardMaterial({ map: grain ?? undefined, color: WALNUT_LIGHT, roughness: 0.55, fog: false });
  const deck = new THREE.Mesh(floorGeometry(PERCH.z + 0.06, HULL.bowZ - 0.03, RAIL * 0.6), deckMat);
  deck.position.y = 0.15;
  world.add(deck);

  const gold = new THREE.MeshStandardMaterial({ color: CARVED_GOLD, roughness: 0.4, metalness: 0.25, emissive: 0x2a1c06, fog: false });
  const walnut = new THREE.MeshStandardMaterial({ map: grain ?? undefined, color: WALNUT, roughness: 0.6, fog: false });

  // The bow's carved finial curling up and back, a perch post for the kingfisher behind it (at `SHIKARA_LAYOUT.perch`), a small curl at the stern.
  const finial = new THREE.Mesh(
    merge([
      tube([v3(0, HULL.bowTipY - 0.04, HULL.bowZ - 0.02), v3(0, HULL.bowTipY + 0.02, HULL.bowZ + 0.01), v3(0, HULL.bowTipY + 0.08, HULL.bowZ - 0.02), v3(0, HULL.bowTipY + 0.08, HULL.bowZ - 0.08)], 0.013, 5),
      new THREE.SphereGeometry(0.022, 10, 8).translate(0, HULL.bowTipY + 0.065, HULL.bowZ - 0.09),
      tube([v3(0, 0.2, -2.15), v3(0, 0.3, -2.22), v3(0, 0.36, -2.18), v3(0, 0.37, -2.12)], 0.013, 3),
      rod(0.01, v3(0, 0.0, PERCH.z), v3(0, PERCH.y - 0.04, PERCH.z), 8),
      new THREE.SphereGeometry(0.024, 10, 8).translate(0, PERCH.y - 0.035, PERCH.z),
    ]),
    gold,
  );
  world.add(finial);

  // The chair: plain, sturdy, no wheels, no arms, standing on the floorboards at the measured seat. None at the market: she stands.
  const chairX = SEAT.halfWidth - 0.03;
  if (!market) world.add(new THREE.Mesh(
    merge([
      box(SEAT.halfWidth * 2, 0.04, SEAT.zFront - SEAT.zBack, 0, SEAT.top - 0.02, (SEAT.zFront + SEAT.zBack) / 2),
      ...[-1, 1].flatMap((s) => [
        box(0.04, SEAT.top - 0.04, 0.04, s * chairX, (SEAT.top - 0.04) / 2, SEAT.zBack + 0.03),
        box(0.04, SEAT.top - 0.04, 0.04, s * chairX, (SEAT.top - 0.04) / 2, SEAT.zFront - 0.04),
        box(0.025, 0.03, SEAT.zFront - SEAT.zBack - 0.1, s * chairX, 0.17, (SEAT.zFront + SEAT.zBack) / 2 - 0.005),
        box(0.04, SEAT.backTop - SEAT.top, 0.04, s * chairX, (SEAT.backTop + SEAT.top) / 2 - 0.005, SEAT.zBack + 0.03),
      ]),
      box(SEAT.halfWidth * 2 - 0.02, 0.08, 0.03, 0, SEAT.backTop - 0.04, SEAT.zBack + 0.03),
      box(SEAT.halfWidth * 2 - 0.08, 0.05, 0.025, 0, 0.72, SEAT.zBack + 0.03),
      box(SEAT.halfWidth * 2 - 0.08, 0.05, 0.025, 0, 0.58, SEAT.zBack + 0.03),
    ]),
    new THREE.MeshStandardMaterial({ map: grain ?? undefined, color: WALNUT_LIGHT, roughness: 0.65, fog: false }),
  ));

  // A thwart behind the chair with a teal cushion on it.
  // Not in the market (Level 3): with no chair, a cushion just behind her hips reads as the seat she is sitting on.
  if (!market) {
    const thwart = new THREE.Mesh(merge([box(0.86, 0.05, 0.2, 0, 0.17, -0.7), box(0.05, 0.14, 0.2, -0.38, 0.075, -0.7), box(0.05, 0.14, 0.2, 0.38, 0.075, -0.7)]), walnut);
    world.add(thwart);
    const cushion = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshStandardMaterial({ color: CUSHION_TEAL, roughness: 0.9, fog: false }));
    cushion.scale.set(0.4, 0.05, 0.15);
    cushion.position.set(0, 0.23, -0.7);
    world.add(cushion);
  }
  const piping = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 6, 28).rotateX(Math.PI / 2), gold);
  piping.scale.set(0.4, 1, 0.15);
  piping.position.set(0, 0.231, -0.7);
  world.add(piping);

  // The canopy: four carved posts, side rails, a crowned roof lined in red and gold, rolled curtains, a valance with tassels, the name board.
  const POST_X = 0.64;
  const posts = [[-1, -1.0], [1, -1.0], [-1, -1.65], [1, -1.65]] as const;
  const postParts: THREE.BufferGeometry[] = [];
  const ringParts: THREE.BufferGeometry[] = [];
  for (const [s, z] of posts) {
    const top = roofAt(s * POST_X, z) - 0.03;
    postParts.push(rod(0.026, v3(s * POST_X, HULL.gunwaleY, z), v3(s * POST_X, top, z), 10));
    // A carved bracket from the hull's side out to the post, which stands over the water's edge.
    const inner = halfBeam(z) - RAIL;
    postParts.push(box(POST_X + 0.07 - inner, 0.04, 0.13, s * ((POST_X + 0.07 + inner) / 2), HULL.gunwaleY - 0.02, z));
    postParts.push(box(0.1, 0.05, 0.1, s * POST_X, HULL.gunwaleY + 0.025, z));
    for (const y of [0.32, 0.62, 1.2]) ringParts.push(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 12).translate(s * POST_X, y, z));
    ringParts.push(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12).translate(s * POST_X, top - 0.02, z));
  }
  for (const s of [-1, 1]) {
    // The side rail under the roof's edge, from the rear post to the front edge.
    postParts.push(rod(0.02, v3(s * POST_X, roofAt(s * POST_X, -1.65) - 0.045, -1.65), v3(s * POST_X, roofAt(s * POST_X, canopy.front - 0.05) - 0.04, canopy.front - 0.05), 8));
  }
  world.add(new THREE.Mesh(merge(postParts), walnut), new THREE.Mesh(merge(ringParts), gold));

  const roofTex = paintTexture(256, 256, paintRoofLining);
  const roof = new THREE.Mesh(roofGeometry(canopy), new THREE.MeshBasicMaterial({ map: roofTex ?? undefined, color: roofTex ? 0xffffff : CANOPY_RED, vertexColors: true, side: THREE.DoubleSide, fog: false }));
  world.add(roof);
  const valTex = paintTexture(1024, 96, paintValance);
  const valance = new THREE.Mesh(valanceGeometry(MARKET.canopy.valanceDrop, canopy), new THREE.MeshBasicMaterial({ map: valTex ?? undefined, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  valance.visible = !!valTex;
  valance.renderOrder = 1;
  world.add(valance);
  // On the open lake the valance's lower edge (its tassels) sways down-wind; its height never changes, so the tassels stay above 1.55 m.
  const valanceBase = open ? Float32Array.from(valance.geometry.getAttribute('position').array) : null;
  const nameTex = paintTexture(512, 96, paintNameBoard);
  const nameBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.105), new THREE.MeshBasicMaterial({ map: nameTex ?? undefined, color: nameTex ? 0xffffff : CANOPY_RED, side: THREE.DoubleSide, fog: false }));
  nameBoard.position.set(0, roofAt(0, canopy.front) - 0.07, canopy.front + 0.012);
  world.add(nameBoard);

  // The curtains, rolled up and tied along each side of the roof. On the open lake each tie's hanging cord swings from its own pivot in the wind.
  const curtainParts: THREE.BufferGeometry[] = [];
  const tieParts: THREE.BufferGeometry[] = [];
  const ties: { pivot: THREE.Group; phase: number }[] = [];
  for (const s of [-1, 1]) {
    const x = s * 0.9;
    curtainParts.push(rod(0.05, v3(x, roofAt(x, -1.75) - 0.06, -1.75), v3(x, roofAt(x, canopy.front - 0.3) - 0.06, canopy.front - 0.3), 10));
    for (const z of market ? MARKET_TIE_ZS : TIE_ZS) {
      tieParts.push(new THREE.CylinderGeometry(0.056, 0.056, 0.022, 12).rotateZ(Math.PI / 2).translate(x, roofAt(x, z) - 0.06, z));
      if (open) {
        const pivot = new THREE.Group();
        pivot.position.set(x, roofAt(x, z) - 0.1, z);
        pivot.add(new THREE.Mesh(merge([rod(0.006, v3(0, 0, 0), v3(0, -0.17, 0), 4), new THREE.SphereGeometry(0.02, 8, 6).translate(0, -0.185, 0)]), gold));
        world.add(pivot);
        ties.push({ pivot, phase: rand(z * 7 + s * 3 + 20) * 6 });
      } else {
        tieParts.push(rod(0.006, v3(x, roofAt(x, z) - 0.1, z), v3(x, roofAt(x, z) - 0.27, z), 4));
        tieParts.push(new THREE.SphereGeometry(0.02, 8, 6).translate(x, roofAt(x, z) - 0.285, z));
      }
    }
  }
  world.add(new THREE.Mesh(merge(curtainParts), new THREE.MeshStandardMaterial({ color: CANOPY_RED, roughness: 0.9, fog: false })), new THREE.Mesh(merge(tieParts), gold));

  // Marigold garlands: wound round the posts and festooned between them behind her.
  const garlandTex = paintTexture(256, 32, paintGarland, true);
  const garlandMat = new THREE.MeshStandardMaterial({ map: garlandTex ?? undefined, color: garlandTex ? 0xffffff : MARIGOLD, roughness: 0.9, fog: false });
  const garlandParts: THREE.BufferGeometry[] = [];
  for (const [s, z] of posts) {
    const pts: THREE.Vector3[] = [];
    const y0 = 0.5;
    const y1 = roofAt(s * POST_X, z) - 0.25;
    for (let i = 0; i <= 40; i += 1) {
      const t = i / 40;
      pts.push(v3(s * POST_X + Math.cos(t * 12 * Math.PI) * 0.036, y0 + (y1 - y0) * t, z + Math.sin(t * 12 * Math.PI) * 0.036));
    }
    garlandParts.push(tube(pts, 0.013, 14));
  }
  for (const z of [-1.0, -1.65]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i += 1) {
      const t = i / 14;
      const x = -POST_X + 2 * POST_X * t;
      const sag = 4 * 0.2 * t * (1 - t);
      pts.push(v3(x, roofAt(x, z) - 0.1 - sag, z));
    }
    garlandParts.push(tube(pts, 0.015, 10));
  }
  world.add(new THREE.Mesh(merge(garlandParts), garlandMat));

  // Flowers heaped on the rear deck, behind her: the foredeck's strip is the baskets'.
  const heap = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ roughness: 0.85, fog: false }), 96);
  const m4 = new THREE.Matrix4();
  const colour = new THREE.Color();
  const scl = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const heapPalette = [MARIGOLD, '#FFC24A', '#F08A12', ROSE, MARIGOLD, '#E2506B'];
  let hi = 0;
  const heapAt = (cx: number, cz: number, rx: number, rz: number, count: number, seed: number): void => {
    for (let i = 0; i < count && hi < 96; i += 1) {
      const a = rand(seed + i * 3) * Math.PI * 2;
      const d = Math.sqrt(rand(seed + i * 3 + 1));
      const x = cx + Math.cos(a) * d * rx;
      const z = cz + Math.sin(a) * d * rz;
      const h = 0.09 * (1 - d * d) + 0.03;
      const r = 0.034 + rand(seed + i * 3 + 2) * 0.016;
      m4.compose(v3(x, h, z), quat, scl.set(r, r * 0.8, r));
      heap.setMatrixAt(hi, m4);
      heap.setColorAt(hi, colour.set(heapPalette[Math.floor(rand(seed + i) * heapPalette.length)]));
      hi += 1;
    }
  };
  heapAt(-0.42, -1.4, 0.16, 0.22, 24, 1);
  heapAt(0.42, -1.4, 0.16, 0.22, 24, 200);
  heapAt(-0.5, -0.95, 0.12, 0.1, 8, 400);
  heapAt(0.5, -0.95, 0.12, 0.1, 8, 500);
  heap.count = hi;
  heap.instanceMatrix.needsUpdate = true;
  if (heap.instanceColor) heap.instanceColor.needsUpdate = true;
  heap.frustumCulled = false;
  world.add(heap);

  // ── the market's lights ──
  // The boat's own hurricane lantern, hung on a cord from the roof's front corner on the reader's right, swinging a little (`update`).
  const LANTERN = MARKET.lantern;
  const lanternDrop = roofAt(LANTERN.x, LANTERN.z) - LANTERN.y;
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xffd47e, fog: false });
  let lanternPivot: THREE.Group | null = null;
  if (market) {
    lanternPivot = new THREE.Group();
    lanternPivot.position.set(LANTERN.x, roofAt(LANTERN.x, LANTERN.z) - 0.01, LANTERN.z);
    const d = -lanternDrop;
    const frame = new THREE.Mesh(
      merge([
        rod(0.004, v3(0, 0, 0), v3(0, d + 0.13, 0), 4),
        new THREE.TorusGeometry(0.03, 0.004, 5, 14, Math.PI).translate(0, d + 0.1, 0),
        new THREE.CylinderGeometry(0.026, 0.05, 0.04, 12).translate(0, d + 0.08, 0),
        new THREE.CylinderGeometry(0.05, 0.042, 0.03, 12).translate(0, d - 0.075, 0),
        ...[0, 1, 2, 3].map((q) => rod(0.004, v3(Math.cos(q * 1.57 + 0.6) * 0.048, d - 0.065, Math.sin(q * 1.57 + 0.6) * 0.048), v3(Math.cos(q * 1.57 + 0.6) * 0.048, d + 0.065, Math.sin(q * 1.57 + 0.6) * 0.048), 4)),
      ]),
      new THREE.MeshStandardMaterial({ color: '#4A3A26', roughness: 0.5, metalness: 0.35, fog: false }),
    );
    const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10).scale(0.042, 0.068, 0.042).translate(0, d, 0), glassMat);
    lanternPivot.add(frame, glass);
    world.add(lanternPivot);
    lamps.push({ st: null, u: 0, v: 0, size: 0.95, streak: 1.6, phase: 4.2 });
  }
  // Every lantern's halo, added over the scene, and its long broken reflection lying on the water toward the reader.
  const haloTex = market ? paintTexture(128, 128, paintLanternHalo) : null;
  const haloMat = new THREE.MeshBasicMaterial({ map: haloTex ?? undefined, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), haloMat, Math.max(1, lamps.length));
  halos.frustumCulled = false;
  halos.renderOrder = 2;
  halos.visible = market && !!haloTex;
  const streakTex = market ? paintTexture(64, 256, paintLanternStreak) : null;
  const streakMat = new THREE.MeshBasicMaterial({ map: streakTex ?? undefined, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const streaks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), streakMat, Math.max(1, lamps.length));
  streaks.frustumCulled = false;
  streaks.renderOrder = -4.5;
  streaks.visible = market && !!streakTex;
  /** Each lantern's reflection: where it lies (its middle on the water) and how wide and long it is, set by `layOutBanks`. */
  const streakAt = lamps.map(() => ({ pos: new THREE.Vector3(), w: 0.2, len: 1 }));
  if (market) world.add(halos, streaks);

  // Marigold petals and a few rose petals floating on the water either side of the hull, turning slowly.
  const PETALS = market ? 30 : 0;
  const petalMat = new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide });
  const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), petalMat, Math.max(1, PETALS));
  petals.frustumCulled = false;
  petals.renderOrder = -4;
  petals.visible = market;
  const petalAt: { x: number; z: number; r: number; ph: number }[] = [];
  for (let i = 0; i < PETALS; i += 1) {
    const side = i % 2 ? 1 : -1;
    const z = -2.0 + rand(i * 7 + 801) * 4.2;
    const x = side * (halfBeam(z) + 0.1 + rand(i * 7 + 802) * 1.2);
    petalAt.push({ x, z, r: 0.022 + rand(i * 7 + 803) * 0.016, ph: rand(i * 7 + 804) * 6.28 });
    const c = rand(i * 7 + 805);
    petals.setColorAt(i, colour.set(c < 0.6 ? MARIGOLD : c < 0.82 ? '#FFC93A' : ROSE));
  }
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
  if (market) world.add(petals);

  // ── colour that follows the sun ──
  let paintedP = -1;
  const col = new THREE.Color();
  const cNear = new THREE.Color();
  const cMid = new THREE.Color();
  const cFar = new THREE.Color();
  const tintDawn = new THREE.Color(0x7d7aa6);
  const tintUp = new THREE.Color(0xffffff);
  let horizonFrac = 0.3;
  let skyW = 1;
  let skyH = 1;
  let camZ = 1;
  let metre = 1;
  let sceneW = 1;

  const setWaterColours = (p: number): void => {
    const attr = waterGeo.getAttribute('color') as THREE.BufferAttribute;
    cNear.set(LAKE_DEEP);
    cMid.set(LAKE);
    cFar.set(farWater(p));
    const sheen = new THREE.Color(LAKE_SHEEN);
    const zFar = -(camZ / metre) * 2.3;
    for (let j = 0; j <= WATER_ROWS; j += 1) {
      const t = Math.pow(j / WATER_ROWS, 1.25);
      const z = 4.2 + (zFar - 4.2) * t;
      const mid = smooth(1.0, -3.0, z);
      const far = smooth(-1.2, zFar, z);
      col.copy(cNear).lerp(cMid, mid).lerp(sheen, 0.55 * smooth(-1.5, -6, z)).lerp(cFar, Math.pow(far, 0.75));
      // The lake lightens a little as the sun comes up.
      col.multiplyScalar(0.92 + 0.14 * p);
      attr.setXYZ(j * 2, col.r, col.g, col.b);
      attr.setXYZ(j * 2 + 1, col.r, col.g, col.b);
    }
    attr.needsUpdate = true;
  };

  const applyPhase = (p: number): void => {
    paintedP = p;
    if (skyPaper && skyTex) {
      paintSky(skyPaper.g, skyW, skyH, horizonFrac * skyH, p);
      skyTex.needsUpdate = true;
    }
    setWaterColours(p);
    // Everything standing on the lake takes the light: cool and dim before the sun, full after.
    const k = 0.25 + 0.75 * smooth(0, 0.7, p);
    col.copy(tintDawn).lerp(tintUp, k);
    hillMat.color.copy(col);
    for (const s of standees) s.mat.color.copy(col);
    glintMat.opacity = 0.1 + 0.6 * smooth(0.05, 0.9, p);
    mistMat.opacity = 0.34 - 0.12 * p;
    mistMat.color.set(mix(MIST, '#FFE6CF', p));
  };

  /** The market's colours at `p` 0 (the last blue light) to 1 (the sun up): the sky repainted, the water, everything on the lake from the blue hour's cool to the sun's warmth, the snow from pink to gold, the far lights going pale. */
  let skySx = 1;
  const tintBlue = new THREE.Color('#7C80B4');
  const tintSun = new THREE.Color('#FFF1E0');
  const applyMarket = (p: number): void => {
    paintedP = p;
    if (skyPaper && skyTex) {
      paintMarketSky(skyPaper.g, skyW, skyH, horizonFrac * skyH, p, skySx);
      skyTex.needsUpdate = true;
    }
    const attr = waterGeo.getAttribute('color') as THREE.BufferAttribute;
    cNear.set(mix('#222C58', '#24405E', p));
    cMid.set(mix('#313D78', '#35607E', p));
    cFar.set(marketFarWater(p));
    const sheen = new THREE.Color(mix('#5C5A90', '#B89A8E', p));
    const zFar = -(camZ / metre) * 2.3;
    for (let j = 0; j <= WATER_ROWS; j += 1) {
      const t = Math.pow(j / WATER_ROWS, 1.25);
      const z = 4.2 + (zFar - 4.2) * t;
      col.copy(cNear).lerp(cMid, smooth(1.0, -3.0, z)).lerp(sheen, 0.5 * smooth(-1.5, -6, z)).lerp(cFar, Math.pow(smooth(-1.2, zFar, z), 0.8));
      attr.setXYZ(j * 2, col.r, col.g, col.b);
      attr.setXYZ(j * 2 + 1, col.r, col.g, col.b);
    }
    attr.needsUpdate = true;
    col.copy(tintBlue).lerp(tintSun, smooth(0, 0.85, p));
    for (const st of standees) st.mat.color.copy(col);
    petalMat.color.copy(col);
    hillMat.color.set(mix('#D2D2EE', '#FFE8D0', smooth(0, 1, p)));
    snowMat.color.set(mix('#F6B2C2', '#FFE9C4', p));
    lightsMat.opacity = 1 - 0.8 * smooth(0, 0.9, p);
    nightMat.opacity = 1 - 0.85 * smooth(0, 0.8, p);
    glintMat.opacity = 0.03 + 0.8 * smooth(0.1, 1, p);
    mistMat.opacity = 0.32 - 0.14 * p;
    mistMat.color.set(mix('#D9D4EE', '#FFE6CF', p));
  };

  /** The open lake's colours: no sunrise, so set once per fit. Deeper and bluer near the boat, pale with the sky at the far edge; everything in full light. */
  const applyOpen = (): void => {
    const attr = waterGeo.getAttribute('color') as THREE.BufferAttribute;
    cNear.set(OPEN_WATER.near);
    cMid.set(OPEN_WATER.mid);
    cFar.set(OPEN_FAR_WATER);
    const sheen = new THREE.Color(OPEN_WATER.sheen);
    const zFar = -(camZ / metre) * 2.3;
    for (let j = 0; j <= WATER_ROWS; j += 1) {
      const t = Math.pow(j / WATER_ROWS, 1.25);
      const z = 4.2 + (zFar - 4.2) * t;
      col.copy(cNear).lerp(cMid, smooth(1.0, -3.0, z)).lerp(sheen, 0.5 * smooth(-2, -7, z)).lerp(cFar, Math.pow(smooth(-1.2, zFar, z), 0.9));
      attr.setXYZ(j * 2, col.r, col.g, col.b);
      attr.setXYZ(j * 2 + 1, col.r, col.g, col.b);
    }
    attr.needsUpdate = true;
    hillMat.color.set(0xffffff);
    for (const s of standees) s.mat.color.set(0xffffff);
  };

  // ── fitting to the frame ──
  const lotusM = new THREE.Matrix4();
  const lotusPos = new THREE.Vector3();
  const lotusScale = new THREE.Vector3();
  const lotusQuat = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const padTint = new THREE.Color();

  /** Half what the frame shows across, in metres, at depth `z` behind her. */
  const halfAcross = (z: number): number => (sceneW / 2) * ((camZ - z * metre * Math.cos(tilt)) / camZ) / metre;

  const lampPos = new THREE.Vector3();
  /** Where lantern `l`'s glass is, in her frame, its cut-out bobbing by `bob` metres (the boat's own swinging by `swing` radians). */
  const lampAt = (l: (typeof lamps)[number], bob: number, out: THREE.Vector3, swing = 0): THREE.Vector3 => {
    if (l.st) return out.set(l.st.mesh.position.x + (l.u - 0.5) * l.st.w, WATER_Y - (l.st.mesh.userData.drop as number) + bob + (1 - l.v) * l.st.h, l.st.z + 0.03);
    const py = roofAt(LANTERN.x, LANTERN.z) - 0.01;
    return out.set(LANTERN.x + lanternDrop * Math.sin(swing), py - lanternDrop * Math.cos(swing), LANTERN.z + 0.06);
  };

  const layOutBanks = (): void => {
    for (const s of standees) {
      s.mesh.position.set(s.side * s.frac * halfAcross(s.z), WATER_Y - (s.mesh.userData.drop as number), s.z);
    }
    mists.forEach((m, i) => {
      m.mesh.position.set(m.x * (0.5 + 0.5 * (halfAcross(m.z) / 1.4)), WATER_Y - 0.04, m.z);
      m.x = (rand(i + 11) - 0.5) * 3.2;
    });
    // The open lake: the spray and the leaves cross the whole frame at their depth; the pennant flies from the pole's top.
    for (const p of sprays) p.span = 2 * halfAcross(p.def.z) + p.def.w + 0.6;
    for (const l of leaves) l.span = 2 * (halfAcross(l.def.z) + 0.3);
    if (pennant && pole) pennant.position.set(pole.mesh.position.x, pole.mesh.position.y + POLE_H - 0.09, pole.z + 0.012);
    // The market: each lantern's reflection runs from under it toward the reader.
    lamps.forEach((l, i) => {
      lampAt(l, 0, lampPos);
      const at = streakAt[i];
      at.w = 0.12 + 0.12 * l.size;
      at.len = l.streak;
      at.pos.set(lampPos.x, WATER_Y + 0.004, (l.st ? l.st.z : LANTERN.z) + l.streak / 2 + 0.05);
    });
    let pi = 0;
    let fi = 0;
    for (const bed of beds) {
      const cx = bed.side * bed.frac * halfAcross(bed.z);
      for (let i = 0; i < bed.n; i += 1) {
        const a = rand(bed.z * 31 + i * 7 + 1) * Math.PI * 2;
        const d = Math.sqrt(rand(bed.z * 17 + i * 5 + 2));
        const x = cx + Math.cos(a) * d * bed.radius;
        const z = bed.z + Math.sin(a) * d * bed.radius * 0.8;
        const r = 0.13 + rand(bed.z * 13 + i * 3 + 4) * 0.1;
        lotusM.compose(lotusPos.set(x, WATER_Y + 0.004 + rand(i + bed.z) * 0.004, z), lotusQuat.setFromAxisAngle(yAxis, rand(i * 5 + bed.z) * 6.28), lotusScale.set(r, 1, r));
        pads.setMatrixAt(pi, lotusM);
        pads.setColorAt(pi, padTint.setScalar(0.78 + rand(i * 9 + bed.z) * 0.26));
        pi += 1;
        if (i < bed.flowers) {
          const fh = 0.26 + rand(i + bed.z * 3) * 0.1;
          lotusM.compose(lotusPos.set(x, WATER_Y + 0.02, z), lotusQuat.identity(), lotusScale.set(fh * 0.8, fh, 1));
          flowers.setMatrixAt(fi, lotusM);
          flowers.setColorAt(fi, padTint.setScalar(1));
          fi += 1;
        }
      }
    }
    pads.instanceMatrix.needsUpdate = true;
    if (pads.instanceColor) pads.instanceColor.needsUpdate = true;
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  };

  const fit = (width: number, height: number): void => {
    sceneW = width;
    const floorY = -height * framing.floor;
    let bodyH = height * framing.bodyHeight;
    if (framing.maxWidthFrac) bodyH = Math.min(bodyH, width * framing.maxWidthFrac);
    metre = bodyH / 1.7;
    camZ = ctx.rig.screenPlaneDistance;
    const cz = camZ / metre;

    // The water, from under the reader out to its far edge, well inside the far plane.
    const zFar = -cz * 2.3;
    const zNear = 4.2;
    // Row t runs 0..1 from the near edge to the far one: remap the plane so t = 0 sits at zNear.
    water.scale.set(90, 1, -(zNear - zFar));
    water.position.z = zNear;
    if (waterTex) waterTex.repeat.set(90 / 3, (zNear - zFar) / 3);
    caps.scale.copy(water.scale);
    caps.position.z = zNear;
    if (capsTex) capsTex.repeat.set(90 / 4.5, (zNear - zFar) / 4.5);

    // Where the far edge lands on screen: the stage tips it `tilt` toward the reader about the floor under her.
    const dy = WATER_Y * metre;
    const zf = zFar * metre;
    const tipY = floorY + dy * Math.cos(tilt) - zf * Math.sin(tilt);
    const tipZ = dy * Math.sin(tilt) + zf * Math.cos(tilt);
    horizonFrac = Math.max(0.12, Math.min(0.8, 0.5 - (tipY * camZ) / (camZ - tipZ) / height));

    // The backdrops, behind all of it, filling the frame exactly.
    const place = (m: THREE.Mesh, depth: number): void => {
      const gz = -camZ * depth;
      const gk = (camZ - gz) / camZ;
      m.position.set(0, 0, gz);
      m.scale.set(width * gk, height * gk, 1);
    };
    place(sky, 2.75);
    place(hills, 2.7);
    skyW = 384;
    skyH = Math.max(160, Math.min(768, Math.round((skyW * height) / Math.max(1, width))));
    if (skyPaper) {
      skyPaper.c.width = skyW;
      skyPaper.c.height = skyH;
      skyTex?.dispose();
      skyTex = makeTexture(skyPaper.c);
      skyMat.map = skyTex;
      skyMat.needsUpdate = true;
      // The open lake's sky never changes with the clip: painted here, once per resize.
      if (open) paintOpenSky(skyPaper.g, skyW, skyH, horizonFrac * skyH, (width * skyH) / Math.max(1, height * skyW));
      skySx = (width * skyH) / Math.max(1, height * skyW);
    }
    const cw = 1024;
    const ch = Math.max(256, Math.min(1536, Math.round((cw * height) / Math.max(1, width))));
    /** How much wider on screen than tall a canvas pixel of the hills' sheets lands (1 unless the sheet's height was clamped). */
    const sheetSx = (width * ch) / Math.max(1, height * cw);
    // Hari Parbat stands just outside the canopy's right-hand front post on screen (so the post never cuts the fort), narrower on a tall frame.
    const fortHalf = HARI_PARBAT.halfWidth * Math.min(1, (1.2 * width) / Math.max(1, height));
    const postU = 0.5 + (0.64 * metre * camZ) / (camZ + 1.0 * metre * Math.cos(tilt)) / Math.max(1, width);
    const fortU = Math.max(0.7, Math.min(0.86, postU + (fortHalf * height) / Math.max(1, width) + 0.03));
    if (hillPaper) {
      hillPaper.c.width = cw;
      hillPaper.c.height = ch;
      if (open) paintOpenHills(hillPaper.g, cw, ch, horizonFrac * ch, sheetSx, { u: fortU, halfWidth: fortHalf });
      else if (market) paintMarketHills(hillPaper.g, cw, ch, horizonFrac * ch, sheetSx, MARKET_SHRINE_U);
      else paintHills(hillPaper.g, cw, ch, horizonFrac * ch);
      hillTex?.dispose();
      hillTex = makeTexture(hillPaper.c);
      hillMat.map = hillTex;
      hillMat.needsUpdate = true;
    }
    if (open) {
      place(clouds, 2.72);
      place(rainbow, 2.69);
      if (cloudPaper) {
        cloudPaper.c.width = cw;
        cloudPaper.c.height = ch;
        paintCumulus(cloudPaper.g, cw, ch, horizonFrac * ch, sheetSx);
        cloudTex?.dispose();
        cloudTex = makeTexture(cloudPaper.c, true);
        cloudMat.map = cloudTex;
        cloudMat.needsUpdate = true;
      }
      if (bowPaper) {
        const bw = 512;
        const bh = Math.max(128, Math.min(1024, Math.round((bw * height) / Math.max(1, width))));
        bowPaper.c.width = bw;
        bowPaper.c.height = bh;
        paintRainbow(bowPaper.g, bw, bh, horizonFrac * bh, (width * bh) / Math.max(1, height * bw), Math.min(0.72, fortU - 0.08));
        bowTex?.dispose();
        bowTex = makeTexture(bowPaper.c);
        bowMat.map = bowTex;
        bowMat.needsUpdate = true;
      }
    }

    // The sun's column on the water, from just behind her out to the far edge, under the sun's place across the frame.
    const gp = glintGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let j = 0; j <= GLINT_ROWS; j += 1) {
      const t = j / GLINT_ROWS;
      const z = -1.2 + (zFar + 0.4 + 1.2) * Math.pow(t, 0.8);
      const depth = (camZ - z * metre * Math.cos(tilt)) / camZ;
      const cx = (sunU - 0.5) * width * depth / metre;
      const hw = (width * (0.14 - 0.1 * t) * depth) / metre;
      gp.setXYZ(j * 2, cx - hw, 0, z);
      gp.setXYZ(j * 2 + 1, cx + hw, 0, z);
    }
    gp.needsUpdate = true;

    if (market) {
      place(nightSheet, 2.74);
      if (nightPaper) {
        nightPaper.c.width = cw;
        nightPaper.c.height = ch;
        paintMarketNight(nightPaper.g, cw, ch, horizonFrac * ch, sheetSx);
        nightTex?.dispose();
        nightTex = makeTexture(nightPaper.c);
        nightMat.map = nightTex;
        nightMat.needsUpdate = true;
      }
      place(snowSheet, 2.698);
      place(lightsSheet, 2.696);
      if (snowPaper) {
        const sw = 512;
        const sh = Math.round(ch / 2);
        snowPaper.c.width = sw;
        snowPaper.c.height = sh;
        paintMarketSnow(snowPaper.g, sw, sh, horizonFrac * sh);
        snowTex?.dispose();
        snowTex = makeTexture(snowPaper.c);
        snowMat.map = snowTex;
        snowMat.needsUpdate = true;
      }
      if (lightsPaper) {
        lightsPaper.c.width = cw;
        lightsPaper.c.height = ch;
        paintMarketLights(lightsPaper.g, cw, ch, horizonFrac * ch, sheetSx, MARKET_SHRINE_U);
        lightsTex?.dispose();
        lightsTex = makeTexture(lightsPaper.c);
        lightsMat.map = lightsTex;
        lightsMat.needsUpdate = true;
      }
    }

    layOutBanks();
    if (open) applyOpen();
    else if (market) applyMarket(paintedP < 0 ? 0 : paintedP);
    else applyPhase(paintedP < 0 ? 0 : paintedP);
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  /** Modulo that stays positive for a negative clock. */
  const wrap = (x: number, m: number): number => ((x % m) + m) % m;

  /**
   * The open lake at free-clock `s` and clip time `clipMs`, from those two
   * alone: the wind (water, whitecaps, spray, reeds, pennant, cloth, leaves,
   * the far boats riding the chop) and, from `rainbowFrom` to `rainbowTo`, its
   * dropping and the rainbow coming in.
   */
  const updateOpen = (s: number, clipMs: number): void => {
    const calm = smooth(bowFrom, bowTo, clipMs);
    const wind = 1 - 0.75 * calm;
    if (waterTex) waterTex.offset.set(s * 0.011, s * 0.0075);
    if (capsTex) capsTex.offset.set(s * 0.019, s * 0.012);
    capsMat.opacity = (0.5 + 0.1 * Math.sin(s * 1.3)) * (1 - 0.85 * calm);
    // The glitter rolls gently from side to side as it runs toward her.
    glintMat.map?.offset.set(0.035 * Math.sin(s * 0.7), -s * 0.035);
    glintMat.opacity = 0.5 + 0.08 * Math.sin(s * 1.1 + 0.6);
    wakeMat.opacity = 0.5 + 0.06 * Math.sin(s * 0.7);
    if (cloudTex) cloudTex.offset.x = s * 0.0016;
    bowMat.opacity = 0.85 * calm;
    rainbow.visible = !!bowTex && calm > 0.001;

    // The far boats ride the chop (about their keels, never her boat).
    for (const st of standees) {
      if (st.bob === undefined) continue;
      st.mesh.position.y = WATER_Y - (st.mesh.userData.drop as number) + 0.022 * wind * Math.sin(s * 2.2 + st.bob);
      st.mesh.rotation.z = 0.05 * wind * Math.sin(s * 2.2 + st.bob + 0.8);
    }

    // The reeds bend down-wind (-X), more toward their tips, in gusts.
    if (reeds && reedsBase) {
      const attr = reeds.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const bend = -(0.1 + 0.05 * Math.sin(s * 1.9) + 0.03 * Math.sin(s * 3.7 + 1)) * wind * REEDS_H * 0.35;
      for (let i = 0; i < attr.count; i += 1) {
        const t = reedsBase[i * 3 + 1] / REEDS_H;
        attr.setX(i, reedsBase[i * 3] + bend * t * t);
      }
      attr.needsUpdate = true;
    }

    // The pennant streams and snaps; as the wind drops it shortens a little and droops.
    if (pennant && pennantBase) {
      const attr = pennant.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i += 1) {
        const bx = pennantBase[i * 3];
        const by = pennantBase[i * 3 + 1];
        const u = -bx / PENNANT_L;
        const flap = Math.sin(s * 8.5 - u * 6.5);
        attr.setXYZ(
          i,
          bx * (0.86 + 0.14 * wind),
          by * (1 - 0.7 * u) + u * PENNANT_L * (0.012 * flap * wind - 0.04 - 0.3 * calm),
          0.06 * u * wind * Math.sin(s * 7 - u * 5.5),
        );
      }
      attr.needsUpdate = true;
    }

    // The curtains' ties swing down-wind; the valance's tassels sway sideways at a constant height.
    for (const t of ties) {
      t.pivot.rotation.z = -wind * (0.1 + 0.08 * Math.sin(s * 2.6 + t.phase));
      t.pivot.rotation.x = 0.06 * wind * Math.sin(s * 1.9 + t.phase * 1.7);
    }
    if (valanceBase) {
      const attr = valance.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 1; i < attr.count; i += 2) {
        attr.setX(i, valanceBase[i * 3] - 0.022 * wind * (0.6 + 0.4 * Math.sin(s * 2.3 + i * 0.2)));
      }
      attr.needsUpdate = true;
    }

    // Spray drifts across behind her, fading in and out at the frame's edges, thinning as the wind drops.
    for (const p of sprays) {
      const travel = wrap(s * p.def.speed + p.def.phase * p.span, p.span);
      const u = travel / p.span;
      p.mesh.position.set(p.span / 2 - travel, WATER_Y - 0.03 + p.def.y + 0.02 * Math.sin(s * 1.7 + p.def.phase * 6), p.def.z);
      p.mat.opacity = 0.42 * smooth(0, 0.12, u) * smooth(1, 0.88, u) * (1 - 0.85 * calm) * (0.85 + 0.15 * Math.sin(s * 2.1 + p.def.phase * 9));
    }

    // A chinar leaf now and then, tumbling across behind her (none once the wind has dropped, none without motion).
    leaves.forEach((l, i) => {
      const cycle = wrap(s + l.def.at, l.def.every);
      const travel = cycle * l.def.speed;
      const show = travel < l.span && !ctx.reducedMotion ? 1 - calm : 0;
      l.mesh.visible = l.hasTex && show > 0.02;
      if (!l.mesh.visible) return;
      l.mesh.position.set(l.span / 2 - travel, l.def.y + 0.18 * Math.sin(cycle * 2.2 + i) - 0.25 * (travel / l.span), l.def.z);
      l.mesh.rotation.set(0.6 * Math.sin(cycle * 3 + i), cycle * 2.4 + i, cycle * 4.1 + i);
      l.mesh.scale.setScalar(show);
    });
  };

  /**
   * The market at free-clock `s` and clip time `clipMs`, from those two alone:
   * the sunrise from `sunFrom` to `sunTo` (the sky, the water, the light on
   * everything, the lanterns paling), and on the free clock the ripples, the
   * mist, the lanterns' flicker and the boat's lantern swinging, the crowd's
   * boats riding the swell, the petals turning.
   */
  const lampScale = new THREE.Vector3();
  const updateMarket = (s: number, clipMs: number): void => {
    const p = smooth(sunFrom, sunTo, clipMs);
    if (Math.abs(p - paintedP) >= 0.01 || (p === 0 && paintedP !== 0) || (p === 1 && paintedP !== 1)) applyMarket(p);
    if (waterTex) waterTex.offset.set(s * 0.003, s * 0.002);
    glintMat.map?.offset.set(0, -s * 0.02);
    wakeMat.opacity = 0.3 + 0.04 * Math.sin(s * 0.7);
    for (const m of mists) m.mesh.position.x = m.x * 1.4 + Math.sin(s * m.speed + m.phase) * 0.9;
    for (const st of standees) {
      if (st.bob !== undefined) st.mesh.position.y = WATER_Y - (st.mesh.userData.drop as number) + 0.008 * Math.sin(s * 1.2 + st.bob);
    }
    // The lanterns: each flickers on its own; all pale as the sun comes up.
    const glow = 1 - 0.72 * smooth(0.05, 1, p);
    const swing = 0.05 * Math.sin(s * 1.6);
    if (lanternPivot) lanternPivot.rotation.z = swing;
    lamps.forEach((l, i) => {
      const bob = l.st && l.st.bob !== undefined ? 0.008 * Math.sin(s * 1.2 + l.st.bob) : 0;
      const f = 0.9 + 0.06 * Math.sin(s * 6.3 + l.phase) + 0.04 * Math.sin(s * 11.7 + l.phase * 2.3);
      m4.compose(lampAt(l, bob, lampPos, swing), quat.identity(), lampScale.set(l.size * f, l.size * f, 1));
      halos.setMatrixAt(i, m4);
      const at = streakAt[i];
      m4.compose(at.pos, quat, lampScale.set(at.w * (0.85 + 0.3 * (0.5 + 0.5 * Math.sin(s * 1.9 + l.phase))), 1, at.len));
      streaks.setMatrixAt(i, m4);
    });
    halos.instanceMatrix.needsUpdate = true;
    streaks.instanceMatrix.needsUpdate = true;
    haloMat.opacity = glow;
    streakMat.opacity = 0.8 * glow;
    glassMat.color.set(mix('#C89A5C', '#FFD884', glow));
    // The petals turn slowly where they float.
    petalAt.forEach((pt, i) => {
      m4.compose(
        lampPos.set(pt.x + 0.03 * Math.sin(s * 0.23 + pt.ph), WATER_Y + 0.006, pt.z + 0.04 * Math.sin(s * 0.17 + pt.ph * 1.3)),
        quat.setFromAxisAngle(yAxis, pt.ph + s * 0.12),
        lampScale.set(pt.r, 1, pt.r * 0.68),
      );
      petals.setMatrixAt(i, m4);
    });
    if (PETALS) petals.instanceMatrix.needsUpdate = true;
  };

  return {
    update(seconds: number, clipMs: number): void {
      if (open) {
        updateOpen(ctx.reducedMotion ? 0 : seconds, clipMs);
        return;
      }
      if (market) {
        updateMarket(ctx.reducedMotion ? 0 : seconds, clipMs);
        return;
      }
      const p = smooth(SUN_FROM, SUN_TO, clipMs);
      if (Math.abs(p - paintedP) >= 0.01 || (p === 0 && paintedP !== 0) || (p === 1 && paintedP !== 1)) applyPhase(p);
      const s = ctx.reducedMotion ? 0 : seconds;
      if (waterTex) waterTex.offset.set(s * 0.004, s * 0.0025);
      glintMat.map?.offset.set(0, -s * 0.02);
      wakeMat.opacity = 0.5 + 0.06 * Math.sin(s * 0.7);
      for (let i = 0; i < mists.length; i += 1) {
        const m = mists[i];
        m.mesh.position.x = m.x * 1.4 + Math.sin(s * m.speed + m.phase) * 0.9;
      }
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

/** Colours the room leans on, for tests and the harness. */
export const SHIKARA_LAKE_COLOURS = Object.freeze({ canopy: CANOPY_RED, fringe: FRINGE_GOLD });
