/**
 * shikara-dal-lake-l1-props — the game's own elements on the boat, around the
 * demonstrator: the heart-shaped walnut paddle between her wrists, the gold
 * arrow that calls each stroke, the flower baskets, lotus beds and boats that
 * float up on the called side, the water the blade bites, the ring at the
 * chest that fills while the paddle is held, the kingfisher on the bow after a
 * steady stretch, and the little plate that counts the stretch, the strokes and
 * the baskets. Drawn the way the activity draws them (`shikara-fx.ts`,
 * `shikara-boat.tsx`, `shikara-hud.ts`), in its palette.
 *
 * ── THE PADDLE ──
 *
 * It is held between the wrists (the middle of the two wrist joints is the
 * grip) and leans to the side of the last stroke, as the game's does between
 * strokes. Resting, it lies across her lap with the blade out over the
 * gunwale, her hands on it; held at the chest it leans 40 degrees out, the
 * blade hovering above the water beyond the hull; at the dip it leans 30
 * degrees and the blade touches the lake. Between a stroke on one side and one
 * on the other the blade is carried forward over her lap, clear of her knees,
 * as paddlers feather it, never through her legs. Its length is such that the
 * blade just reaches the water at the dip.
 *
 * ── THE CALL ──
 *
 * The arrow is the activity's guide (`drawGuide`): a dashed gold sweep from
 * the chest, out and down to the glowing ring of water beside the hip, on the
 * called side, from the call until the stroke is made. It sits in front of her
 * and is drawn on top, as the live overlay is. Each call also floats up its
 * thing on that side: a flower basket (collected into the foredeck when the
 * stroke is made: "Basket aboard!"), a lotus bed or a boat (slipped past).
 *
 * ── EVERYTHING IS A FUNCTION OF CLIP TIME ──
 *
 * Nothing here keeps state between frames: a card restarts its chapter, and
 * the dev harness scrubs, so every prop is placed from `frame.tMs` alone, off
 * the clip's own exported beats (`SHIKARA_L1_CUES` and the moments), as the
 * Zanskar and Monsoon prop layers do.
 */

import * as THREE from 'three';

import {
  SHIKARA_L1_CHAPTERS, SHIKARA_L1_CUES, SHIKARA_L1_MOMENTS, SHIKARA_L1_STRETCHES, SHIKARA_ROUND, SHIKARA_STROKE,
  type ShikaraCueBeat, type ShikaraSide, type ShikaraStretchBeat,
} from '../clips/shikara-dal-lake-l1';
import type { ClipChapter } from '../clip-types';
import { SHIKARA_LAYOUT as L } from '../shikara-layout';
import type { PropContext, PropFrame, StageProps, StagePropsFactory } from '../stage-props';

/** `shikara-palette.ts`'s colours, as THREE hex. */
const WALNUT = 0x5a3420;
const WALNUT_LIGHT = 0x8a5a36;
const WALNUT_DEEP = 0x2e1a12;
const CARVED_GOLD = 0xd9a548;
const STEADY_GOLD = 0xffd27a;
const CANOPY_RED = 0x9e1f2e;
const LOTUS_PINK = 0xf29bb4;
const LOTUS_DEEP = 0xd2547a;
const LOTUS_LEAF = 0x3e7a4a;
const LOTUS_LEAF_DEEP = 0x22512f;
const MARIGOLD = 0xf7a41d;
const ROSE = 0xd6304f;
const KINGFISHER_BLUE = 0x1c9bd6;
const KINGFISHER_ORANGE = 0xf07c26;
const PAPIER_TEAL = '#0F4A52';
const PAPIER_TEAL_DEEP = '#08333A';
const CREAM = '#FFF6E5';
const GOLD = '#FFD27A';
const MARIGOLD_CSS = '#F7A41D';

/** The body frame the engine reads the hands in (the rig measured: shoulder width, trunk, shoulder height), metres. */
export const SHIKARA_BODY = Object.freeze({ SW: 0.3322, TR: 0.4447, shoulderY: 0.9697 });
/** `shikara-rig.ts`'s RIG: where the paddle is held at the chest, and where a stroke dips (each side), in the body frame. */
const HOME = { u: 0, v: 0.38 };
const DIP = { u: 0.74, v: 0.92 };

/** The paddle, metres: the knob above the grip, the grip to the blade's end, the blade within that. */
export const PADDLE = Object.freeze({ up: 0.1, toEnd: 0.92, neck: 0.52, width: 0.21 });
/** How far the paddle leans from vertical (degrees): lying in her lap, held at the chest, at the dip. */
export const PADDLE_LEAN = Object.freeze({ lap: 70, home: 40, dip: 30 });
/** Carrying the blade over her lap from one side to the other: how long it takes, and how far forward it is lifted (degrees). */
const FLIP_MS = 600;
const FLIP_LIFT_DEG = 60;
/** Things float up this far ahead, then drift back along the hull. Metres, and metres a second. */
const ITEM = Object.freeze({ x: 0.8, zStart: 1.2, speed: 0.42, life: 5200, steer: 0.1 });
/** The collected basket's flight to the foredeck, from this long after the stroke is made. */
const PICKUP = Object.freeze({ after: 150, ms: 800 });
/** The kingfisher's flight in. */
const KINGFISHER_FLY_MS = 800;
/** Splash rings and drops after the blade bites. */
const BITE = Object.freeze({ ringMs: 1400, drops: 10, dropMs: 800 });

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

function hump(t: number, a: number, b: number, edge = 220): number {
  return smooth((t - a) / edge) * (1 - smooth((t - (b - edge)) / edge));
}

function rand(i: number): number {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const sideSign = (s: ShikaraSide): number => (s === 'left' ? 1 : -1);

// ── The beats, from the clip ──

/**
 * What a level's clip tells this layer: its calls, stretches and chapters, and
 * the moments the paddle, the ring, the kingfisher and the plate follow. Level
 * 1's is `L1_SPEC` below; Level 2 (`shikara-dal-lake-l2-props.ts`) adds `feet`;
 * Level 3 (`shikara-dal-lake-l3-props.ts`) adds `sit`, and has no lap.
 */
export interface ShikaraPropsSpec {
  readonly cues: readonly ShikaraCueBeat[];
  readonly stretches: readonly ShikaraStretchBeat[];
  readonly chapters: readonly ClipChapter[];
  /** The ring at the chest: shown from `from`, filling from `fillFrom`, until `to`. */
  readonly rings: readonly { from: number; fillFrom: number; to: number }[];
  /** The hands' way up from her lap, and down to it, [from, to] each, in order. */
  readonly rises: readonly (readonly [number, number])[];
  readonly lowers: readonly (readonly [number, number])[];
  /** The kingfisher lands at each `kingfisherAt` and stays until the matching `kingfisherUntil`. */
  readonly kingfisherAt: readonly number[];
  readonly kingfisherUntil: readonly number[];
  /** The plate: the second stretch's ready starts here, and the clip cuts to the third stretch here. */
  readonly ready2From: number;
  readonly cut3: number;
  /** The card that shows the shoulder line level with the hip line, if any. */
  readonly cardTall: number | null;
  readonly plateText: { readonly ending: string; readonly ready: string; readonly stretch: string; readonly rest: string; readonly endingSub: string };
  /** Level 2: both feet lifted off the floor for each stretch. */
  readonly feet?: ShikaraFeetSpec;
  /** Level 3: no chair, a sitting position held in the air for each stretch. */
  readonly sit?: ShikaraSitSpec;
  /** Her shoulders' height while she paddles, metres (the arrow and the ring are placed from it); Level 1's seat by default. */
  readonly shoulderY?: number;
}

export interface ShikaraFeetSpec {
  /** 0 feet flat, 1 lifted. */
  upAt(t: number): number;
  /** The card that marks the lift: a hand's width between the floor and her soles. */
  readonly cardFeet: number;
  /** Waves slopping over the gunwale into the foot well, clip ms. */
  readonly splashes: readonly number[];
  /** Water lies in the foot well from here (the first wave) on. */
  readonly wellFrom: number;
}

export interface ShikaraSitSpec {
  /** 0 standing tall, 1 low in the held sit. */
  lowAt(t: number): number;
  /** The card that marks the sit: the hips' drop toward knee height, the engine's own read. */
  readonly cardSit: number;
}

const M = SHIKARA_L1_MOMENTS;
const L1_SPEC: ShikaraPropsSpec = {
  cues: SHIKARA_L1_CUES,
  stretches: SHIKARA_L1_STRETCHES,
  chapters: SHIKARA_L1_CHAPTERS,
  rings: [
    { from: M.intro.gripFrom, fillFrom: M.intro.ringFrom, to: M.intro.go },
    { from: M.ready2.gripFrom, fillFrom: M.ready2.ringFrom, to: SHIKARA_L1_STRETCHES[1].start },
  ],
  rises: [[M.intro.riseFrom, M.intro.gripFrom], [M.ready2.riseFrom, M.ready2.gripFrom]],
  lowers: [[M.rest1.lowerFrom, M.rest1.lapAt], [M.end3.lowerFrom, M.end3.lapAt]],
  kingfisherAt: M.kingfisherAt,
  kingfisherUntil: [SHIKARA_L1_STRETCHES[1].start, Number.POSITIVE_INFINITY],
  ready2From: M.ready2.riseFrom,
  cut3: M.cut3,
  cardTall: 2,
  plateText: { ending: 'Quiet Canals', ready: 'Paddle at your chest', stretch: 'Follow the arrow', rest: 'Hands in your lap', endingSub: 'Sun over the hills' },
};

export interface PaddleState {
  /** Signed lean from vertical, degrees, + toward her left. */
  readonly lean: number;
  /** Forward lift while the blade is carried over her lap, degrees. */
  readonly lift: number;
}

export interface ShikaraBeats {
  /** 1 with the hands in her lap, 0 with them raised; eased across the way up and down. */
  lapnessAt(t: number): number;
  /** How the paddle leans, and whether it is being carried over her lap, at `t`. */
  paddleAt(t: number): PaddleState;
  /** Baskets aboard at `t`: all collected, and not counting one still on its way. */
  basketsAboardAt(t: number): number;
}

/** The paddle's and the baskets' state as functions of clip time, for one level's beats. */
export function shikaraBeats(spec: ShikaraPropsSpec): ShikaraBeats {
  const CUES = spec.cues;

  /** The cue whose stroke has started (the last), and the next to be called, at `t`. */
  const cuesAround = (t: number): { cur: ShikaraCueBeat | null; nxt: ShikaraCueBeat | null } => {
    let cur: ShikaraCueBeat | null = null;
    let nxt: ShikaraCueBeat | null = null;
    for (const c of CUES) {
      if (c.start <= t) cur = c;
      else if (!nxt) nxt = c;
    }
    return { cur, nxt };
  };

  const lapnessAt = (t: number): number => {
    // Level 3 never rests the paddle in her lap: standing, she keeps it at her chest.
    if (spec.rises.length === 0) return 0;
    for (const [a, b] of spec.rises) if (t >= a && t <= b) return 1 - smooth((t - a) / (b - a));
    for (const [a, b] of spec.lowers) if (t >= a && t <= b) return smooth((t - a) / (b - a));
    // Before the first rise, between a lowering and the next rise, and after the last lowering: in her lap.
    if (t < spec.rises[0][0]) return 1;
    for (let i = 0; i < spec.lowers.length; i += 1) {
      const nextRise = spec.rises[i + 1]?.[0] ?? Number.POSITIVE_INFINITY;
      if (t > spec.lowers[i][1] && t < nextRise) return 1;
    }
    return 0;
  };

  const paddleAt = (t: number): PaddleState => {
    const { cur, nxt } = cuesAround(t);
    const lap = lapnessAt(t);
    const base = PADDLE_LEAN.home + (PADDLE_LEAN.lap - PADDLE_LEAN.home) * lap;
    // The side it leans to until the next stroke starts: the side of the stroke before that one.
    const idle = nxt ? nxt.prevSide : cur ? cur.side : 'left';
    if (!cur) return { lean: sideSign(idle) * base, lift: 0 };
    const sinceStart = t - cur.start;
    const flips = cur.prevSide !== cur.side;
    if (flips && sinceStart < FLIP_MS) {
      // Lifted clear of her knees first, swung across while it is up, then lowered to the new side.
      const u = sinceStart / FLIP_MS;
      const from = sideSign(cur.prevSide) * PADDLE_LEAN.home;
      const to = sideSign(cur.side) * PADDLE_LEAN.home;
      return { lean: from + (to - from) * smooth((u - 0.2) / 0.6), lift: FLIP_LIFT_DEG * smooth(u / 0.3) * (1 - smooth((u - 0.7) / 0.3)) };
    }
    // Out to the dip and back: 40 degrees at the chest, 30 at the dip.
    const out = smooth((t - cur.start) / SHIKARA_STROKE.OUT_MS) - smooth((t - cur.lift) / SHIKARA_STROKE.BACK_MS);
    const inStroke = t >= cur.start && t <= cur.home;
    if (inStroke) return { lean: sideSign(cur.side) * (PADDLE_LEAN.home + (PADDLE_LEAN.dip - PADDLE_LEAN.home) * out), lift: 0 };
    // After it is home: the side of the last stroke, or of the one before the next when the clip has cut away.
    const side = t >= cur.home ? idle : cur.side;
    return { lean: sideSign(side) * base, lift: 0 };
  };

  const basketsAboardAt = (t: number): number => {
    const { cur, nxt } = cuesAround(t);
    const flying = !!cur && cur.kind === 'basket' && t < cur.made + PICKUP.after + PICKUP.ms;
    if (nxt) return nxt.baskets - (nxt.kind === 'basket' ? 1 : 0) - (flying ? 1 : 0);
    return (cur ? cur.baskets : 0) - (flying ? 1 : 0);
  };

  return { lapnessAt, paddleAt, basketsAboardAt };
}

const L1_BEATS = shikaraBeats(L1_SPEC);
/** Level 1's beats (the pose check reads these). */
export const lapnessAt = L1_BEATS.lapnessAt;
export const paddleAt = L1_BEATS.paddleAt;
export const basketsAboardAt = L1_BEATS.basketsAboardAt;

/** The direction from the grip toward the blade's end. */
export function paddleDirection(p: PaddleState, into = new THREE.Vector3()): THREE.Vector3 {
  const lean = (p.lean * Math.PI) / 180;
  const lift = (p.lift * Math.PI) / 180;
  const c = Math.cos(lean);
  return into.set(Math.sin(lean), -c * Math.cos(lift), c * Math.sin(lift)).normalize();
}

/** Where a stroke dips, her frame, metres: [x, y, z] of the middle of the sweep's end, used for the arrow's ring. */
function bodyPoint(u: number, v: number, side: number, z: number, into = new THREE.Vector3(), shoulderY: number = SHIKARA_BODY.shoulderY): THREE.Vector3 {
  return into.set(side * u * SHIKARA_BODY.SW, shoulderY - v * SHIKARA_BODY.TR, z);
}

// ── Canvas helpers ──

function canvasOf(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  return g ? { c, g } : null;
}

function texOf(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A sprite drawn into a canvas, redrawn on demand. Null without a DOM. */
function canvasSprite(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): { sprite: THREE.Sprite; redraw: () => void } | null {
  const k = canvasOf(w, h);
  if (!k) return null;
  const texture = texOf(k.c);
  const redraw = (): void => {
    k.g.clearRect(0, 0, w, h);
    draw(k.g);
    texture.needsUpdate = true;
  };
  redraw();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  sprite.renderOrder = 10;
  return { sprite, redraw };
}

function glowTexture(rgb: string): THREE.CanvasTexture | null {
  const k = canvasOf(64, 64);
  if (!k) return null;
  const grad = k.g.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0, `rgba(${rgb},0.95)`);
  grad.addColorStop(0.45, `rgba(${rgb},0.35)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  k.g.fillStyle = grad;
  k.g.fillRect(0, 0, 64, 64);
  return texOf(k.c);
}

function popLabel(text: string, color: string, size: number): ReturnType<typeof canvasSprite> {
  return canvasSprite(512, 112, (g) => {
    g.font = `700 ${size}px Georgia, 'Times New Roman', serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = Math.min(500, g.measureText(text).width + 56);
    g.fillStyle = 'rgba(8,51,58,0.86)';
    g.beginPath();
    g.roundRect(256 - w / 2, 12, w, 88, 44);
    g.fill();
    g.strokeStyle = 'rgba(240,194,90,0.9)';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = color;
    g.fillText(text, 256, 58);
  });
}

// ── Meshes ──

const std = (color: number, roughness = 0.7, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness, fog: false, ...extra });

function heartBlade(len: number, wid: number): THREE.Shape {
  // The game's `bladePath`, pointing down -y from its neck at y = 0.
  const hw = wid / 2;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(hw * 0.25, -len * 0.02, hw * 1.05, -len * 0.08, hw * 1.0, -len * 0.38);
  s.bezierCurveTo(hw * 0.95, -len * 0.66, hw * 0.4, -len * 0.86, 0, -len);
  s.bezierCurveTo(-hw * 0.4, -len * 0.86, -hw * 0.95, -len * 0.66, -hw * 1.0, -len * 0.38);
  s.bezierCurveTo(-hw * 1.05, -len * 0.08, -hw * 0.25, -len * 0.02, 0, 0);
  return s;
}

/** The paddle, in metres, the grip at the origin, the blade's end along -y. */
function buildPaddle(): THREE.Group {
  const g = new THREE.Group();
  const wood = std(WALNUT_LIGHT, 0.45);
  const dark = std(WALNUT, 0.55);
  const gold = std(CARVED_GOLD, 0.35, { metalness: 0.5 });
  const shaftLen = PADDLE.up + PADDLE.neck;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, shaftLen, 14), wood);
  shaft.position.y = -(PADDLE.neck - PADDLE.up) / 2;
  g.add(shaft);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), dark);
  knob.scale.set(1, 0.75, 1);
  knob.position.y = PADDLE.up;
  g.add(knob);
  for (const y of [PADDLE.up * 0.4, -0.17, -PADDLE.neck + 0.03]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.014, 14), gold);
    band.position.y = y;
    g.add(band);
  }
  const bladeLen = PADDLE.toEnd - PADDLE.neck;
  const shape = heartBlade(bladeLen, PADDLE.width);
  // A gold rim behind a walnut face: the rim shows round the edge.
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }), gold);
  rim.scale.set(1.07, 1.045, 1);
  rim.position.set(0, -PADDLE.neck + 0.012, -0.006);
  g.add(rim);
  const face = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelEnabled: false }), std(0x7a4a28, 0.5));
  face.position.set(0, -PADDLE.neck, -0.008);
  g.add(face);
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(shape), std(0xa87346, 0.5));
  inner.scale.set(0.8, 0.84, 1);
  inner.position.set(0, -PADDLE.neck - bladeLen * 0.03, 0.0095);
  g.add(inner);
  // The painted chinar leaf, red with a gold vein, as the boatmen paint theirs.
  const leaf = new THREE.Shape();
  const r = bladeLen * 0.2;
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i - 2) * 0.62;
    const rr = i === 2 ? r : r * 0.78;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) leaf.moveTo(x, y); else leaf.lineTo(x, y);
    leaf.lineTo(Math.cos(a + 0.31) * rr * 0.45, Math.sin(a + 0.31) * rr * 0.45);
  }
  leaf.lineTo(0, 0);
  const leafMesh = new THREE.Mesh(new THREE.ShapeGeometry(leaf), new THREE.MeshBasicMaterial({ color: 0xd6463c, fog: false }));
  leafMesh.position.set(0, -PADDLE.neck - bladeLen * 0.46, 0.011);
  leafMesh.scale.y = -1;
  g.add(leafMesh);
  return g;
}

function wickerTexture(): THREE.CanvasTexture | null {
  const k = canvasOf(128, 64);
  if (!k) return null;
  k.g.fillStyle = '#B07A3E';
  k.g.fillRect(0, 0, 128, 64);
  for (let y = 0; y < 64; y += 8) {
    k.g.fillStyle = y % 16 === 0 ? 'rgba(60,32,10,0.35)' : 'rgba(255,220,150,0.25)';
    k.g.fillRect(0, y, 128, 4);
  }
  for (let x = 0; x < 128; x += 12) {
    k.g.fillStyle = 'rgba(60,32,10,0.28)';
    k.g.fillRect(x + (Math.floor(x / 12) % 2) * 4, 0, 2, 64);
  }
  const t = texOf(k.c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A woven basket heaped with marigolds and roses. Metres, the base at y = 0. */
function buildBasket(): THREE.Group {
  const g = new THREE.Group();
  const tex = wickerTexture();
  const wicker = new THREE.MeshStandardMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0xb07a3e, roughness: 0.9, fog: false });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.115, 0.15, 20, 1, true), wicker);
  body.position.y = 0.075;
  g.add(body);
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.115, 20).rotateX(-Math.PI / 2), wicker);
  base.position.y = 0.002;
  g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.01, 6, 24).rotateX(Math.PI / 2), std(0x7a4a22, 0.8));
  rim.position.y = 0.15;
  g.add(rim);
  const flower = [std(MARIGOLD, 0.7), std(ROSE, 0.7), std(0xffd27a, 0.7)];
  for (let i = 0; i < 16; i += 1) {
    const a = rand(i * 3 + 1) * Math.PI * 2;
    const rr = Math.sqrt(rand(i * 3 + 2)) * 0.12;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.036 + rand(i + 9) * 0.014, 10, 8), flower[i % 3]);
    f.position.set(Math.cos(a) * rr, 0.16 + (0.12 - rr) * 0.45 + rand(i + 4) * 0.02, Math.sin(a) * rr);
    f.scale.y = 0.7;
    g.add(f);
  }
  return g;
}

/** A lotus bed: leaf pads on the water and a few blooms. Metres, on the water at y = 0. */
function buildLotusBed(): THREE.Group {
  const g = new THREE.Group();
  const leafA = std(LOTUS_LEAF, 0.7, { side: THREE.DoubleSide });
  const leafB = std(LOTUS_LEAF_DEEP, 0.7, { side: THREE.DoubleSide });
  const pads = [[0, 0, 0.17], [0.26, 0.08, 0.13], [-0.24, 0.12, 0.15], [0.1, -0.24, 0.12], [-0.12, -0.2, 0.11], [0.3, -0.18, 0.09], [-0.34, -0.06, 0.09]] as const;
  pads.forEach(([x, z, r], i) => {
    // A pad with a notch cut out of it, lying on the water.
    const pad = new THREE.Mesh(new THREE.CircleGeometry(r, 22, rand(i) * 6, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2), i % 2 ? leafB : leafA);
    pad.position.set(x, 0.004 + i * 0.0006, z);
    g.add(pad);
  });
  const petal = std(LOTUS_PINK, 0.6, { side: THREE.DoubleSide });
  const petalDeep = std(LOTUS_DEEP, 0.6, { side: THREE.DoubleSide });
  const bloom = (x: number, z: number, s: number): void => {
    const b = new THREE.Group();
    for (let ring = 0; ring < 2; ring += 1) {
      const n = ring === 0 ? 8 : 5;
      for (let i = 0; i < n; i += 1) {
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 8, 1, true), ring === 0 ? petalDeep : petal);
        p.scale.set(1, 1, 0.35);
        const a = (i / n) * Math.PI * 2 + ring * 0.4;
        p.position.set(Math.cos(a) * (0.05 - ring * 0.02), 0.07 + ring * 0.025, Math.sin(a) * (0.05 - ring * 0.02));
        p.rotation.set(Math.sin(a) * (0.55 - ring * 0.25), 0, -Math.cos(a) * (0.55 - ring * 0.25));
        b.add(p);
      }
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), std(0xf7d36a, 0.6));
    core.position.y = 0.06;
    b.add(core);
    b.position.set(x, 0.005, z);
    b.scale.setScalar(s);
    g.add(b);
  };
  bloom(0.04, 0.02, 1.1);
  bloom(-0.22, 0.14, 0.85);
  bloom(0.22, -0.14, 0.9);
  return g;
}

/** A vegetable seller's boat: low walnut hull, a striped awning, a heap of produce and a lantern. Metres, the keel at y = 0, long axis z. */
function buildSellerBoat(): THREE.Group {
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -0.55);
  hullShape.bezierCurveTo(0.2, -0.38, 0.26, 0, 0.2, 0.34);
  hullShape.bezierCurveTo(0.16, 0.5, 0.08, 0.58, 0, 0.62);
  hullShape.bezierCurveTo(-0.08, 0.58, -0.16, 0.5, -0.2, 0.34);
  hullShape.bezierCurveTo(-0.26, 0, -0.2, -0.38, 0, -0.55);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 0.12, bevelEnabled: false }).rotateX(Math.PI / 2), std(WALNUT, 0.7));
  hull.position.y = 0.12;
  g.add(hull);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.01, 6, 24, Math.PI).rotateX(Math.PI / 2), std(CARVED_GOLD, 0.4, { metalness: 0.4 }));
  trim.scale.set(1, 1.35, 1);
  trim.position.set(0, 0.125, 0.2);
  g.add(trim);
  const awning = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), std(CANOPY_RED, 0.8, { side: THREE.DoubleSide }));
  awning.rotation.x = 0;
  awning.position.set(0, 0.34, -0.12);
  awning.scale.set(1, 0.7, 1);
  g.add(awning);
  const produce = [std(0xd6304f, 0.7), std(0x5ea94a, 0.7), std(0xf7a41d, 0.7), std(0xf0e0b0, 0.7)];
  for (let i = 0; i < 12; i += 1) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), produce[i % 4]);
    m.position.set((rand(i + 20) - 0.5) * 0.22, 0.17 + rand(i + 5) * 0.03, 0.18 + rand(i + 40) * 0.28);
    g.add(m);
  }
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd98a, fog: false }));
  lantern.position.set(0, 0.34, 0.6);
  g.add(lantern);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), std(WALNUT_DEEP, 0.8));
  post.position.set(0, 0.25, 0.6);
  g.add(post);
  return g;
}

/** The kingfisher: electric blue back, orange breast, a long dark beak. About 16 cm. */
function buildKingfisher(): { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; head: THREE.Group } {
  const group = new THREE.Group();
  const blue = std(KINGFISHER_BLUE, 0.5);
  const orange = std(KINGFISHER_ORANGE, 0.6);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), blue);
  body.scale.set(0.9, 1.0, 1.35);
  group.add(body);
  const breast = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), orange);
  breast.scale.set(0.85, 0.9, 1.0);
  breast.position.set(0, -0.012, 0.03);
  group.add(breast);
  const head = new THREE.Group();
  head.position.set(0, 0.045, 0.06);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), blue);
  head.add(skull);
  const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), orange);
  cheek.position.set(0.026, -0.004, 0.014);
  head.add(cheek);
  const cheekR = cheek.clone();
  cheekR.position.x = -0.026;
  head.add(cheekR);
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), std(0xfff6e5, 0.6));
  throat.position.set(0, -0.022, 0.026);
  head.add(throat);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.07, 8).rotateX(Math.PI / 2), std(0x1c1a1a, 0.5));
  beak.position.set(0, -0.004, 0.065);
  head.add(beak);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), new THREE.MeshBasicMaterial({ color: 0x050505, fog: false }));
  eye.position.set(0.026, 0.01, 0.026);
  head.add(eye);
  const eyeR = eye.clone();
  eyeR.position.x = -0.026;
  head.add(eyeR);
  group.add(head);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 8).rotateX(-Math.PI / 2), blue);
  tail.position.set(0, -0.012, -0.09);
  group.add(tail);
  const wingGeo = new THREE.SphereGeometry(0.04, 10, 8);
  const mkWing = (side: number): THREE.Mesh => {
    const w = new THREE.Mesh(wingGeo, std(0x1580b8, 0.5));
    w.scale.set(0.35, 0.8, 1.5);
    w.position.set(side * 0.04, 0.005, -0.01);
    group.add(w);
    return w;
  };
  return { group, wingL: mkWing(1), wingR: mkWing(-1), head };
}

/** Level 2's foot well: the shallow water lying on the floorboards in front of the chair, metres in her frame. */
const WELL = Object.freeze({ w: 0.56, d: 0.7, z: 0.62, y: 0.006 });
/** A wave slopping over the gunwale into the well: how long its spray flies, and how many drops. */
const SLOSH = Object.freeze({ ms: 1100, drops: 14 });
/** Where the soles are with the feet lifted, metres above the floorboards (`clips/shikara-dal-lake-l2.ts`). */
const SOLE_UP = 0.09;

/** Shallow lake water over planks: a teal sheen, a few short bright ripple glints. Tiles. */
function paintWellWater(): THREE.CanvasTexture | null {
  const s = canvasOf(256, 256);
  if (!s) return null;
  const { c, g } = s;
  g.fillStyle = 'rgba(38,128,146,0.62)';
  g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  for (let i = 0; i < 26; i += 1) {
    const x = rand(i * 4 + 1) * 256;
    const y = rand(i * 4 + 2) * 256;
    const len = 18 + rand(i * 4 + 3) * 34;
    g.strokeStyle = `rgba(226,246,244,${(0.35 + rand(i * 4 + 4) * 0.4).toFixed(2)})`;
    g.lineWidth = 1.5 + rand(i + 40) * 1.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len / 2, y - 4, x + len, y);
    g.stroke();
  }
  const t = texOf(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A dashed gold stripe, tiling along its length. */
function dashTexture(): THREE.CanvasTexture | null {
  const k = canvasOf(64, 16);
  if (!k) return null;
  k.g.fillStyle = '#FFD67A';
  k.g.beginPath();
  k.g.roundRect(2, 3, 34, 10, 5);
  k.g.fill();
  const t = texOf(k.c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ── The prop layer ──

function shikaraProps(spec: ShikaraPropsSpec): StageProps {
  const CUES = spec.cues;
  const SHOULDER_Y = spec.shoulderY ?? SHIKARA_BODY.shoulderY;
  const { paddleAt, basketsAboardAt } = shikaraBeats(spec);
  let ctxRef: PropContext | null = null;
  let parent: THREE.Object3D | null = null;
  let bodyH = 1;
  let floorY = 0;
  let metre = 1 / 1.7;

  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const v3 = new THREE.Vector3();
  const wl = new THREE.Vector3();
  const wr = new THREE.Vector3();
  const q1 = new THREE.Quaternion();
  const DOWN = new THREE.Vector3(0, -1, 0);

  /** Her frame (metres) to stage space. Her origin is the stage origin: she is not shifted or turned. */
  const her = (x: number, y: number, z: number, into: THREE.Vector3): THREE.Vector3 => into.set(x * metre, floorY + y * metre, z * metre);
  const toStage = (w: THREE.Vector3): THREE.Vector3 => (ctxRef?.stage ? ctxRef.stage.worldToLocal(w.clone()) : w.clone());
  const jointStage = (id: Parameters<PropContext['joint']>[0], into: THREE.Vector3): boolean => {
    const o = ctxRef?.joint(id);
    if (!o) return false;
    into.copy(toStage(o.getWorldPosition(v3)));
    return true;
  };
  const toHer = (p: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 => into.set(p.x / metre, (p.y - floorY) / metre, p.z / metre);

  // The paddle.
  const paddle = buildPaddle();

  // Where the blade meets the water at each side's dip, her frame, measured on the real pose.
  const biteAt: Record<ShikaraSide, THREE.Vector3> = { left: new THREE.Vector3(0.5, L.waterY, 0.33), right: new THREE.Vector3(-0.5, L.waterY, 0.33) };

  // The arrow and its ring, one pair per side.
  const dash = dashTexture();
  if (dash) dash.repeat.set(10, 1);
  const guideMat = new THREE.MeshBasicMaterial({
    map: dash ?? undefined, color: dash ? 0xffffff : STEADY_GOLD, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  interface GuideParts { band: THREE.Mesh; head: THREE.Mesh; ring: ReturnType<typeof canvasSprite>; end: THREE.Vector3 }
  const guides = {} as Record<ShikaraSide, GuideParts>;
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffe296, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const dipRing = (): ReturnType<typeof canvasSprite> => canvasSprite(160, 100, (g) => {
    const grad = g.createRadialGradient(80, 50, 2, 80, 50, 74);
    grad.addColorStop(0, 'rgba(255,226,150,0.55)');
    grad.addColorStop(0.55, 'rgba(255,200,110,0.2)');
    grad.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 160, 100);
    g.strokeStyle = 'rgba(255,236,190,0.9)';
    g.lineWidth = 4;
    g.setLineDash([9, 7]);
    g.beginPath();
    g.ellipse(80, 50, 52, 32, 0, 0, Math.PI * 2);
    g.stroke();
  });

  const buildGuide = (side: ShikaraSide): void => {
    const k = sideSign(side);
    const a = bodyPoint(HOME.u + 0.12, HOME.v, k, 0.5, undefined, SHOULDER_Y);
    const c = bodyPoint(DIP.u + 0.18, HOME.v + 0.06, k, 0.5, undefined, SHOULDER_Y);
    const d = bodyPoint(DIP.u, DIP.v, k, 0.5, undefined, SHOULDER_Y);
    const rr = 0.2 * SHIKARA_BODY.TR;
    d.y += rr * 0.6;
    const curve = new THREE.QuadraticBezierCurve3(a, c, d);
    const n = 28;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const nx = -tan.y;
      const ny = tan.x;
      const w = 0.016;
      pos.push(p.x + nx * w, p.y + ny * w, p.z, p.x - nx * w, p.y - ny * w, p.z);
      uv.push(t, 0, t, 1);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const band = new THREE.Mesh(geo, guideMat);
    band.renderOrder = 9;
    band.matrixAutoUpdate = false;
    // The arrowhead at the end, pointing along the sweep.
    const tipT = curve.getTangent(1);
    const hs = 0.04;
    const tri = new THREE.BufferGeometry();
    const tp = curve.getPoint(1);
    const ang = Math.atan2(tipT.y, tipT.x);
    const P = (da: number, r: number): number[] => [tp.x + Math.cos(ang + da) * r, tp.y + Math.sin(ang + da) * r, tp.z];
    tri.setAttribute('position', new THREE.Float32BufferAttribute([...P(0, hs * 0.6), ...P(2.5, hs), ...P(-2.5, hs)], 3));
    const head = new THREE.Mesh(tri, headMat);
    head.renderOrder = 9;
    head.matrixAutoUpdate = false;
    guides[side] = { band, head, ring: dipRing(), end: bodyPoint(DIP.u, DIP.v, k, 0.5, undefined, SHOULDER_Y).clone() };
  };
  buildGuide('left');
  buildGuide('right');
  // Each guide lives in a group placed at her origin, so it sits in her frame.
  const guideRoot = new THREE.Group();

  // The ring at the chest that fills while the paddle is held.
  let ringFill = -1;
  const homeRing = canvasSprite(256, 256, (g) => {
    const r = 100;
    g.strokeStyle = 'rgba(255,246,229,0.7)';
    g.lineWidth = 12;
    g.setLineDash([22, 17]);
    g.beginPath();
    g.arc(128, 128, r, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    if (ringFill > 0) {
      g.strokeStyle = GOLD;
      g.shadowColor = 'rgba(255,200,100,0.9)';
      g.shadowBlur = 18;
      g.lineWidth = 18;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(128, 128, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ringFill));
      g.stroke();
    }
  });

  // The things that float up: a pool of two of each kind, and the baskets aboard.
  const lotus = [buildLotusBed(), buildLotusBed()];
  const boats = [buildSellerBoat(), buildSellerBoat()];
  const floatingBasket = [buildBasket(), buildBasket()];
  const aboard = Array.from({ length: 9 }, () => buildBasket());
  const items: THREE.Group[] = [...lotus, ...boats, ...floatingBasket, ...aboard];
  // The foredeck's stack: three across, up to three deep.
  const slotAt = (i: number, into: THREE.Vector3): THREE.Vector3 => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    return into.set((col - 1) * 0.115, L.foredeck.y, L.foredeck.zFrom + 0.12 + row * 0.24);
  };

  // The kingfisher.
  const kf = buildKingfisher();

  // Splash rings, drops and sparkles.
  const ringGeo = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
  const ringMats = Array.from({ length: 3 }, () => new THREE.MeshBasicMaterial({ color: 0xe8f6f4, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  const rings = ringMats.map((m) => { const r = new THREE.Mesh(ringGeo, m); r.visible = false; r.renderOrder = 4; return r; });
  const dropTex = glowTexture('232,246,244');
  const goldTex = glowTexture('255,210,110');
  const drops = Array.from({ length: BITE.drops }, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: dropTex ?? undefined, transparent: true, depthTest: false, depthWrite: false, fog: false })));
  const sparks = Array.from({ length: 12 }, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: goldTex ?? undefined, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false })));
  for (const s of [...drops, ...sparks]) { s.visible = false; s.renderOrder = 10; }

  // The plate: stretch, strokes, baskets.
  const plateState = { kind: 'ready', stretch: 1, made: 0, baskets: 0 };
  let plateKey = '';
  const plate = canvasSprite(380, 150, (g) => {
    g.fillStyle = PAPIER_TEAL;
    g.beginPath();
    g.roundRect(4, 4, 372, 142, 26);
    g.fill();
    g.strokeStyle = 'rgba(240,194,90,0.9)';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = PAPIER_TEAL_DEEP;
    g.beginPath();
    g.roundRect(14, 14, 352, 122, 18);
    g.fill();
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = CREAM;
    g.font = '700 32px Georgia, "Times New Roman", serif';
    const title = plateState.kind === 'rest' ? 'Rest' : plateState.kind === 'ending' ? spec.plateText.ending : `Stretch ${plateState.stretch} of 3`;
    g.fillText(title, 30, 46);
    g.font = '600 22px Georgia, "Times New Roman", serif';
    g.fillStyle = 'rgba(255,246,229,0.82)';
    const P = spec.plateText;
    const sub = plateState.kind === 'ready' ? P.ready : plateState.kind === 'rest' ? P.rest : plateState.kind === 'ending' ? P.endingSub : P.stretch;
    g.fillText(sub, 30, 78);
    // The six strokes, a bud each.
    for (let i = 0; i < 6; i += 1) {
      const x = 42 + i * 34;
      const on = plateState.kind === 'stretch' ? i < plateState.made : plateState.kind === 'ending' || plateState.kind === 'rest';
      g.beginPath();
      g.arc(x, 112, 11, 0, Math.PI * 2);
      g.fillStyle = on ? GOLD : 'rgba(255,246,229,0.16)';
      g.fill();
      g.strokeStyle = on ? '#FFFFFF' : 'rgba(255,246,229,0.4)';
      g.lineWidth = 2.5;
      g.stroke();
    }
    // The baskets collected.
    g.fillStyle = '#B07A3E';
    g.beginPath();
    g.moveTo(262, 98);
    g.lineTo(306, 98);
    g.lineTo(298, 128);
    g.lineTo(270, 128);
    g.closePath();
    g.fill();
    g.fillStyle = MARIGOLD_CSS;
    g.beginPath();
    g.arc(276, 96, 9, 0, Math.PI * 2);
    g.arc(292, 94, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = CREAM;
    g.font = '700 34px Georgia, "Times New Roman", serif';
    g.textAlign = 'left';
    g.fillText(`${plateState.baskets}`, 320, 113);
  });

  const popBasket = popLabel('Basket aboard!', '#FFD27A', 52);
  const popSmooth = popLabel('Smooth stroke', '#FFF6E5', 52);
  const tallChip = popLabel('Shoulders level', '#FFD27A', 46);

  // Level 2: the water slopped into the foot well, the waves that bring it,
  // and the card's marker of a hand's width between the floor and her soles.
  const FEET = spec.feet ?? null;
  const wellTex = FEET ? paintWellWater() : null;
  if (wellTex) wellTex.repeat.set(1, 1.25);
  const wellMat = new THREE.MeshBasicMaterial({
    map: wellTex ?? undefined, color: wellTex ? 0xffffff : 0x6fb7c0, transparent: true, opacity: 0, depthWrite: false, fog: false,
  });
  const well = new THREE.Mesh(new THREE.PlaneGeometry(WELL.w, WELL.d).rotateX(-Math.PI / 2), wellMat);
  well.renderOrder = 3;
  well.visible = false;
  const slosh = Array.from({ length: SLOSH.drops }, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: dropTex ?? undefined, transparent: true, depthTest: false, depthWrite: false, fog: false })));
  for (const s of slosh) { s.visible = false; s.renderOrder = 10; }
  const markMat = new THREE.MeshBasicMaterial({ color: STEADY_GOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const markParts = [
    new THREE.Mesh(new THREE.PlaneGeometry(1, 1), markMat), // the floor tick
    new THREE.Mesh(new THREE.PlaneGeometry(1, 1), markMat), // the sole tick
    new THREE.Mesh(new THREE.PlaneGeometry(1, 1), markMat), // the upright between them
  ];
  for (const m of markParts) { m.visible = false; m.renderOrder = 9; }
  const handChip = FEET ? popLabel('A hand’s width', '#FFD27A', 46) : null;
  const dryChip = FEET ? popLabel('Feet up, feet dry', '#FFF6E5', 46) : null;

  // Level 3: the card's marker of the hips sinking toward knee height (Level
  // 2's floor and sole ticks double as the hip and knee ticks), and the chip
  // once she is low with the paddle held.
  const SIT = spec.sit ?? null;
  const kneeChip = SIT ? popLabel('Hips to knee height', '#FFD27A', 40) : null;
  const lowChip = SIT ? popLabel('Sit low, paddle held', '#FFF6E5', 40) : null;

  // Card 3's level lines: the shoulder line and the hip line, both level.
  const levelMat = new THREE.MeshBasicMaterial({ color: STEADY_GOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const levelGeo = (): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    return g;
  };
  const levelShoulders = new THREE.Mesh(levelGeo(), levelMat);
  const levelHips = new THREE.Mesh(levelGeo(), levelMat);
  for (const m of [levelShoulders, levelHips]) { m.renderOrder = 9; m.frustumCulled = false; m.visible = false; }

  const setLevel = (mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, halfWidth: number): void => {
    // Extend the line a little past each joint; a thin ribbon facing the viewer.
    v1.copy(b).sub(a);
    const len = v1.length();
    v1.normalize();
    const ext = len * 0.55;
    const p0 = a.clone().addScaledVector(v1, -ext);
    const p1 = b.clone().addScaledVector(v1, ext);
    const nx = -v1.y * halfWidth;
    const ny = v1.x * halfWidth;
    const arr = (mesh.geometry.getAttribute('position') as THREE.BufferAttribute);
    arr.setXYZ(0, p0.x + nx, p0.y + ny, p0.z);
    arr.setXYZ(1, p0.x - nx, p0.y - ny, p0.z);
    arr.setXYZ(2, p1.x + nx, p1.y + ny, p1.z);
    arr.setXYZ(3, p1.x - nx, p1.y - ny, p1.z);
    arr.needsUpdate = true;
  };

  const measure = (ctx: PropContext): void => {
    ctxRef = ctx;
    parent = ctx.stage ?? ctx.scene;
    bodyH = ctx.bodyHeight();
    floorY = ctx.floorY();
    metre = bodyH / 1.7;
    // Where the blade bites the water on each side, from the real pose at the dip.
    for (const side of ['left', 'right'] as const) {
      const c = CUES.find((q) => q.side === side);
      if (!c) continue;
      ctx.poseAt(c.dip);
      const l = new THREE.Vector3();
      const r = new THREE.Vector3();
      if (!jointStage('wristL', l) || !jointStage('wristR', r)) continue;
      const grip = toHer(l.add(r).multiplyScalar(0.5), new THREE.Vector3());
      const d = paddleDirection({ lean: sideSign(side) * PADDLE_LEAN.dip, lift: 0 }, new THREE.Vector3());
      const s = (grip.y - L.waterY) / -d.y;
      biteAt[side].copy(grip).addScaledVector(d, s);
      biteAt[side].y = L.waterY;
    }
    // The pose for the first frame is posed again by the world; nothing to restore.
    guideRoot.position.copy(her(0, 0, 0, v1));
    guideRoot.scale.setScalar(metre);
  };

  const placePlate = (width: number): void => {
    if (!plate || !ctxRef) return;
    const cssW = 150;
    const cssH = cssW * (150 / 380);
    ctxRef.rig.pixelToWorld(16 + cssW / 2, 84 + cssH / 2, 0, plate.sprite.position);
    plate.sprite.scale.set(cssW, cssH, 1);
    void width;
  };

  return {
    init(ctx: PropContext): void {
      measure(ctx);
      const p = parent ?? ctx.scene;
      p.add(paddle, guideRoot, kf.group);
      for (const side of ['left', 'right'] as const) {
        const g = guides[side];
        guideRoot.add(g.band, g.head);
        if (g.ring) p.add(g.ring.sprite);
      }
      for (const it of items) { it.visible = false; p.add(it); }
      for (const r of rings) p.add(r);
      for (const s of [...drops, ...sparks]) p.add(s);
      kf.group.visible = false;
      p.add(levelShoulders, levelHips);
      if (FEET) {
        p.add(well, ...markParts);
        for (const s of slosh) p.add(s);
      }
      if (SIT) p.add(...markParts);
      for (const s of [homeRing, popBasket, popSmooth, tallChip, handChip, dryChip, kneeChip, lowChip]) {
        if (s) { s.sprite.visible = false; p.add(s.sprite); }
      }
      if (plate) ctx.scene.add(plate.sprite);
      placePlate(ctx.rig.viewport.width);
    },

    update(frame: PropFrame): void {
      const ctx = ctxRef;
      if (!ctx) return;
      const t = frame.tMs;
      const card = frame.card ?? 0;
      bodyH = ctx.bodyHeight();
      floorY = ctx.floorY();
      metre = bodyH / 1.7;
      guideRoot.position.copy(her(0, 0, 0, v1));
      guideRoot.scale.setScalar(metre);

      // ── The paddle, between the wrists ──
      if (jointStage('wristL', wl) && jointStage('wristR', wr)) {
        const grip = wl.add(wr).multiplyScalar(0.5);
        const ps = paddleAt(t);
        paddleDirection(ps, v2);
        q1.setFromUnitVectors(DOWN, v2);
        paddle.quaternion.copy(q1);
        paddle.position.copy(grip);
        paddle.scale.setScalar(metre);
        paddle.visible = true;
      }

      // ── The call: the arrow and its ring ──
      const calling = CUES.find((c) => t >= c.call && t < c.made + 250) ?? null;
      for (const side of ['left', 'right'] as const) {
        const g = guides[side];
        const on = calling && calling.side === side ? hump(t, calling.call, calling.made + 250, 260) : 0;
        g.band.visible = on > 0.01;
        g.head.visible = on > 0.01;
        if (dash) dash.offset.x = frame.still ? 0 : -(t / 600) % 1;
        if (on > 0.01) {
          guideMat.opacity = 0.95 * on;
          headMat.opacity = on;
        }
        if (g.ring) {
          g.ring.sprite.visible = on > 0.01;
          if (on > 0.01) {
            const e = her(g.end.x, g.end.y + 0.02, g.end.z + 0.05, v1);
            g.ring.sprite.position.copy(e);
            const pulse = frame.still ? 1 : 1 + 0.08 * Math.sin(t / 260);
            g.ring.sprite.scale.set(0.34 * metre * pulse, 0.21 * metre * pulse, 1);
            g.ring.sprite.material.opacity = on;
          }
        }
      }
      if (!calling) { guideMat.opacity = 0; }

      // ── The ring at the chest ──
      if (homeRing) {
        const w = spec.rings.find((r) => t >= r.from && t <= r.to) ?? null;
        homeRing.sprite.visible = !!w;
        if (w) {
          const fill = Math.max(0, Math.min(1, (t - w.fillFrom) / SHIKARA_ROUND.READY_HOME_MS));
          const q = Math.round(fill * 20) / 20;
          if (q !== ringFill) { ringFill = q; homeRing.redraw(); }
          const r = 0.4 * SHIKARA_BODY.TR * metre;
          homeRing.sprite.position.copy(her(0, SHOULDER_Y - HOME.v * SHIKARA_BODY.TR, 0.52, v1));
          homeRing.sprite.scale.set(r * 2, r * 2, 1);
          homeRing.sprite.material.opacity = hump(t, w.from, w.to, 300);
        }
      }

      // ── The things that float up ──
      for (const it of items) it.visible = false;
      for (const c of CUES) {
        if (t < c.call || t > c.call + ITEM.life) continue;
        const k = sideSign(c.side);
        const age = t - c.call;
        const fadeIn = smooth(age / 350);
        const fadeOut = 1 - smooth((age - (ITEM.life - 900)) / 900);
        const alpha = fadeIn * fadeOut;
        let x = k * ITEM.x;
        const z = ITEM.zStart - (ITEM.speed * age) / 1000;
        let y = L.waterY;
        let scale = 1;
        let mesh: THREE.Group;
        if (c.kind === 'basket') {
          mesh = floatingBasket[c.n % 2];
          const bob = frame.still ? 0 : 0.012 * Math.sin(t / 420 + c.n);
          y += 0.0 + bob;
          const fly = smooth((t - (c.made + PICKUP.after)) / PICKUP.ms);
          if (fly >= 1) continue;
          const slot = slotAt(c.baskets - 1, v3);
          if (fly > 0) {
            const startZ = ITEM.zStart - (ITEM.speed * (c.made + PICKUP.after - c.call)) / 1000;
            const fx = k * ITEM.x * (1 - fly) + slot.x * fly;
            const fz = startZ * (1 - fly) + slot.z * fly;
            x = fx;
            y = L.waterY * (1 - fly) + slot.y * fly + 0.42 * Math.sin(Math.PI * fly);
            her(x, y, fz, mesh.position);
            mesh.scale.setScalar(metre * (1 - 0.15 * fly));
            mesh.rotation.y = fly * 1.6;
            mesh.visible = true;
            continue;
          }
          her(x, y, z, mesh.position);
          mesh.rotation.y = c.n * 0.7;
          mesh.scale.setScalar(metre * (0.6 + 0.4 * alpha));
          mesh.visible = alpha > 0.02;
          continue;
        }
        // A lotus bed or a boat: it slips past, a little further out once the stroke is made.
        const steer = smooth((t - c.made) / 900) * ITEM.steer * k;
        x += steer;
        if (c.kind === 'lotus') {
          mesh = lotus[c.n % 2];
          scale = 1.0;
          mesh.rotation.y = c.n * 1.3;
        } else {
          mesh = boats[c.n % 2];
          scale = 0.72;
          mesh.rotation.y = k * 0.12;
          y += frame.still ? 0 : 0.008 * Math.sin(t / 500 + c.n);
        }
        her(x, y, z, mesh.position);
        mesh.scale.setScalar(metre * scale * (0.6 + 0.4 * alpha));
        mesh.visible = alpha > 0.02;
      }
      // The baskets aboard.
      const nAboard = Math.min(aboard.length, Math.max(0, basketsAboardAt(t)));
      for (let i = 0; i < nAboard; i += 1) {
        const b = aboard[i];
        slotAt(i, v3);
        her(v3.x, v3.y, v3.z, b.position);
        b.rotation.y = i * 0.9;
        b.scale.setScalar(metre * 0.85);
        b.visible = true;
      }

      // ── The water the blade bites ──
      const bite = CUES.find((c) => t >= c.dip - 140 && t < c.dip - 140 + BITE.ringMs) ?? null;
      rings.forEach((r, i) => {
        const cue = bite;
        const k = i % 3;
        const age = cue ? t - (cue.dip - 140) - k * 160 : -1;
        const on = !!cue && age > 0 && age < BITE.ringMs;
        r.visible = on;
        if (on && cue) {
          const u = age / BITE.ringMs;
          const bp = biteAt[cue.side];
          her(bp.x, L.waterY + 0.004, bp.z, r.position);
          const rad = (0.05 + 0.26 * smooth(u)) * metre;
          r.scale.set(rad, 1, rad * 0.8);
          ringMats[i].opacity = 0.6 * (1 - u);
        }
      });
      drops.forEach((s, i) => {
        const cue = bite;
        const age = cue ? t - (cue.dip - 140) : -1;
        const on = !!cue && age >= 0 && age < BITE.dropMs;
        s.visible = on;
        if (on && cue) {
          const sec = age / 1000;
          const bp = biteAt[cue.side];
          const a = rand(i * 5 + 1) * Math.PI * 2;
          const vh = 0.1 + rand(i * 5 + 2) * 0.16;
          const vy = 0.9 + rand(i * 5 + 3) * 0.8;
          const x = bp.x + Math.cos(a) * vh * sec;
          const z = bp.z + Math.sin(a) * vh * sec;
          const y = L.waterY + vy * sec - 4.9 * sec * sec;
          if (y < L.waterY) { s.visible = false; return; }
          her(x, y, z, s.position);
          const sz = (0.022 + rand(i + 9) * 0.016) * metre;
          s.scale.set(sz, sz * 1.3, 1);
          s.material.opacity = 0.9 * (1 - age / BITE.dropMs);
        }
      });
      // Sparkles where a basket lands aboard.
      const landed = CUES.find((c) => c.kind === 'basket' && t >= c.made + PICKUP.after + PICKUP.ms && t < c.made + PICKUP.after + PICKUP.ms + 1000) ?? null;
      sparks.forEach((s, i) => {
        const age = landed ? t - (landed.made + PICKUP.after + PICKUP.ms) : -1;
        s.visible = !!landed && age >= 0;
        if (landed && age >= 0) {
          const sec = age / 1000;
          const slot = slotAt(landed.baskets - 1, v3);
          const a = rand(i * 7 + 1) * Math.PI * 2;
          const sp = 0.12 + rand(i * 7 + 2) * 0.22;
          her(slot.x + Math.cos(a) * sp * sec, slot.y + 0.2 + sec * 0.25 * rand(i + 3) - 0.1 * sec * sec, slot.z + Math.sin(a) * sp * sec, s.position);
          const sz = (0.035 + rand(i * 7 + 4) * 0.035) * metre * (1 - sec);
          s.scale.set(sz, sz, 1);
          s.material.opacity = 1 - sec;
        }
      });

      // ── Pops ──
      const popAt = her(0.5, 1.12, 0.6, v1);
      if (popBasket) {
        const c = CUES.find((q) => q.kind === 'basket' && t >= q.made + PICKUP.after + 100 && t < q.made + PICKUP.after + 1100) ?? null;
        popBasket.sprite.visible = !!c;
        if (c) {
          const u = (t - (c.made + PICKUP.after + 100)) / 1000;
          popBasket.sprite.position.copy(popAt).y += u * 0.04 * metre;
          popBasket.sprite.material.opacity = hump(u * 1000, 0, 1000, 180);
          popBasket.sprite.scale.set(0.62 * metre, 0.136 * metre, 1);
        }
      }
      if (popSmooth) {
        const c = CUES.find((q) => q.kind !== 'basket' && t >= q.made && t < q.made + 1000) ?? null;
        popSmooth.sprite.visible = !!c;
        if (c) {
          const u = (t - c.made) / 1000;
          popSmooth.sprite.position.copy(popAt).y += u * 0.04 * metre;
          popSmooth.sprite.material.opacity = hump(u * 1000, 0, 1000, 180);
          popSmooth.sprite.scale.set(0.62 * metre, 0.136 * metre, 1);
        }
      }

      // ── The kingfisher ──
      const landAt = spec.kingfisherAt;
      let kfOn = false;
      for (let i = 0; i < landAt.length; i += 1) {
        const from = landAt[i];
        const to = spec.kingfisherUntil[i] ?? Number.POSITIVE_INFINITY;
        if (t < from || t > to) continue;
        kfOn = true;
        const u = smooth((t - from) / KINGFISHER_FLY_MS);
        const sit = her(L.perch.x, L.perch.y + 0.07, L.perch.z, v1);
        // In from the right, over the water, in an arc that ends on the perch.
        const sx = -1.0 * (1 - u);
        const sy = 0.22 * Math.sin(Math.PI * u) + 0.62 * (1 - u);
        const sz = -0.95 * (1 - u);
        kf.group.position.set(sit.x + sx * metre, sit.y + sy * metre, sit.z + sz * metre);
        kf.group.scale.setScalar(metre * 1.5);
        kf.group.rotation.set(0, (1 - u) * 0.9, 0);
        const flap = u < 1 && !frame.still ? Math.sin(t / 40) * 0.9 : 0.15;
        kf.wingL.rotation.z = -0.3 - flap;
        kf.wingR.rotation.z = 0.3 + flap;
        kf.head.rotation.y = u >= 1 && !frame.still ? 0.5 * Math.sin(t / 700) : 0;
      }
      kf.group.visible = kfOn;

      // ── Card 3: the shoulder line and the hip line, level ──
      const CARD_TALL = spec.cardTall;
      const ch = CARD_TALL === null ? null : spec.chapters[CARD_TALL];
      const levelOn = ch && card === CARD_TALL && t >= ch.fromMs ? smooth((t - ch.fromMs) / 500) : 0;
      levelShoulders.visible = levelOn > 0.01;
      levelHips.visible = levelOn > 0.01;
      if (tallChip) tallChip.sprite.visible = levelOn > 0.01;
      if (levelOn > 0.01) {
        levelMat.opacity = 0.6 * levelOn;
        const a = new THREE.Vector3();
        const b = new THREE.Vector3();
        const hw = 0.0035 * bodyH;
        if (jointStage('shoulderL', a) && jointStage('shoulderR', b)) setLevel(levelShoulders, a, b, hw);
        // The shoulder line is drawn in front of her, the hip line too.
        if (jointStage('hipL', a) && jointStage('hipR', b)) setLevel(levelHips, a, b, hw);
        if (tallChip) {
          tallChip.sprite.position.copy(her(0, 1.52, 0.6, v1));
          tallChip.sprite.scale.set(0.5 * metre, 0.11 * metre, 1);
          tallChip.sprite.material.opacity = levelOn;
        }
      }

      // ── Level 2: the foot well, the waves, a hand's width ──
      if (FEET) {
        const wellOn = smooth((t - FEET.wellFrom) / 400);
        well.visible = wellOn > 0.01;
        if (well.visible) {
          her(0, WELL.y, WELL.z, well.position);
          well.scale.setScalar(metre);
          wellMat.opacity = 0.85 * wellOn;
          if (wellTex && !frame.still) wellTex.offset.set((t / 5200) % 1, (t / 3100) % 1);
        }
        // Each wave slops over the gunwale, the sides in turn, and its spray falls into the well.
        const wave = FEET.splashes.findIndex((s) => t >= s && t < s + SLOSH.ms);
        slosh.forEach((s, i) => {
          if (wave < 0) { s.visible = false; return; }
          const k = wave % 2 === 0 ? 1 : -1;
          const sec = (t - FEET.splashes[wave] - rand(i * 3 + 7) * 180) / 1000;
          if (sec < 0) { s.visible = false; return; }
          const x0 = k * (L.hull.halfBeam + 0.02);
          const z0 = WELL.z - 0.2 + rand(i * 3 + 1) * 0.45;
          const vx = -k * (0.35 + rand(i * 3 + 2) * 0.35);
          const vy = 0.9 + rand(i * 3 + 5) * 0.7;
          const y = L.hull.gunwaleY + 0.02 + vy * sec - 4.9 * sec * sec;
          if (y < WELL.y) { s.visible = false; return; }
          her(x0 + vx * sec, y, z0, s.position);
          const sz = (0.02 + rand(i + 11) * 0.018) * metre;
          s.scale.set(sz, sz * 1.3, 1);
          s.material.opacity = 0.9;
          s.visible = true;
        });
        // The card that marks the lift: a gold bracket from the floor to her soles, beside her left foot.
        const up = FEET.upAt(t);
        const markOn = card === FEET.cardFeet ? smooth((up - 0.5) / 0.5) : 0;
        for (const m of markParts) m.visible = markOn > 0.01;
        if (handChip) handChip.sprite.visible = markOn > 0.01;
        if (markOn > 0.01) {
          markMat.opacity = 0.9 * markOn;
          const mx = 0.27;
          const mz = 0.56;
          const sole = SOLE_UP * up;
          her(mx, 0.004, mz, markParts[0].position);
          markParts[0].scale.set(0.08 * metre, 0.007 * metre, 1);
          her(mx, sole, mz, markParts[1].position);
          markParts[1].scale.set(0.08 * metre, 0.007 * metre, 1);
          her(mx, sole / 2, mz, markParts[2].position);
          markParts[2].scale.set(0.007 * metre, Math.max(0.001, sole) * metre, 1);
          if (handChip) {
            handChip.sprite.position.copy(her(mx + 0.24, 0.06, mz, v1));
            handChip.sprite.scale.set(0.5 * metre, 0.11 * metre, 1);
            handChip.sprite.material.opacity = markOn;
          }
        }
        // Paddle held and both feet up: the stretch can start.
        if (dryChip) {
          const r = spec.rings.find((w) => t >= w.fillFrom + SHIKARA_ROUND.READY_HOME_MS && t <= w.to + 400) ?? null;
          const on = r ? hump(t, r.fillFrom + SHIKARA_ROUND.READY_HOME_MS, r.to + 400, 200) : 0;
          dryChip.sprite.visible = on > 0.01;
          if (on > 0.01) {
            dryChip.sprite.position.copy(her(0, 1.52, 0.6, v1));
            dryChip.sprite.scale.set(0.5 * metre, 0.11 * metre, 1);
            dryChip.sprite.material.opacity = on;
          }
        }
      }

      // ── Level 3: the hips toward knee height, and low with the paddle held ──
      if (SIT) {
        const low = SIT.lowAt(t);
        const ch = spec.chapters[SIT.cardSit];
        const markOn = card === SIT.cardSit && ch && t >= ch.fromMs ? smooth((t - ch.fromMs) / 500) : 0;
        const hip = v2;
        const knee = wl;
        const shown = markOn > 0.01 && jointStage('hipL', hip) && jointStage('kneeL', knee);
        for (const m of markParts) m.visible = shown;
        if (kneeChip) kneeChip.sprite.visible = shown;
        if (shown) {
          markMat.opacity = 0.9 * markOn;
          // A bracket beside her left thigh, from the hip's height down to the knee's: it closes as she sinks.
          const hh = toHer(hip, new THREE.Vector3());
          const kk = toHer(knee, new THREE.Vector3());
          const mx = Math.max(hh.x, kk.x) + 0.2;
          const mz = kk.z + 0.08;
          her(mx, hh.y, mz, markParts[0].position);
          markParts[0].scale.set(0.09 * metre, 0.007 * metre, 1);
          her(mx, kk.y, mz, markParts[1].position);
          markParts[1].scale.set(0.09 * metre, 0.007 * metre, 1);
          her(mx, (hh.y + kk.y) / 2, mz, markParts[2].position);
          markParts[2].scale.set(0.007 * metre, Math.max(0.001, Math.abs(hh.y - kk.y)) * metre, 1);
          if (kneeChip) {
            kneeChip.sprite.position.copy(her(mx + 0.08, kk.y - 0.12, mz, v1));
            kneeChip.sprite.scale.set(0.5 * metre, 0.11 * metre, 1);
            kneeChip.sprite.material.opacity = markOn * smooth((low - 0.3) / 0.4);
          }
        }
        // Paddle held and the hips low: the stretch can start.
        if (lowChip) {
          const r = spec.rings.find((w) => t >= w.fillFrom + SHIKARA_ROUND.READY_HOME_MS && t <= w.to + 400) ?? null;
          const on = r ? hump(t, r.fillFrom + SHIKARA_ROUND.READY_HOME_MS, r.to + 400, 200) : 0;
          lowChip.sprite.visible = on > 0.01;
          if (on > 0.01) {
            lowChip.sprite.position.copy(her(0, 1.42, 0.6, v1));
            lowChip.sprite.scale.set(0.5 * metre, 0.11 * metre, 1);
            lowChip.sprite.material.opacity = on;
          }
        }
      }

      // ── The plate ──
      if (plate) {
        const s1 = spec.stretches[0];
        const s2 = spec.stretches[1];
        const s3 = spec.stretches[2];
        let kind = 'ready';
        let stretch = 1;
        if (t < s1.start) { kind = 'ready'; stretch = 1; }
        else if (t < s1.end) { kind = 'stretch'; stretch = 1; }
        else if (t < spec.ready2From) { kind = 'rest'; stretch = 2; }
        else if (t < s2.start) { kind = 'ready'; stretch = 2; }
        else if (t < spec.cut3) { kind = 'stretch'; stretch = 2; }
        else if (t < s3.end) { kind = 'stretch'; stretch = 3; }
        else { kind = 'ending'; stretch = 3; }
        // Strokes made in this stretch, in the game's order: those before the clip's first are already made.
        const inStretch = CUES.filter((c) => c.stretch === stretch - 1);
        let made = 0;
        if (kind === 'stretch') {
          const firstIdx = inStretch.length ? inStretch[0].idx : 0;
          made = firstIdx + inStretch.filter((c) => c.made <= t).length;
        }
        const baskets = Math.max(0, basketsAboardAt(t));
        const key = `${kind}|${stretch}|${made}|${baskets}`;
        if (key !== plateKey) {
          plateKey = key;
          plateState.kind = kind;
          plateState.stretch = stretch;
          plateState.made = made;
          plateState.baskets = baskets;
          plate.redraw();
        }
      }
    },

    resize(width: number): void {
      if (ctxRef) measure(ctxRef);
      placePlate(width);
    },
  };
}

export function shikaraDalLakeL1StageProps(): StagePropsFactory {
  return () => shikaraProps(L1_SPEC);
}

/** A level's prop layer from its own beats (Level 2: `shikara-dal-lake-l2-props.ts`; Level 3: `shikara-dal-lake-l3-props.ts`). */
export function shikaraStageProps(spec: ShikaraPropsSpec): StagePropsFactory {
  return () => shikaraProps(spec);
}
