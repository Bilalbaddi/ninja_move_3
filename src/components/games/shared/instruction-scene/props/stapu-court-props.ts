/**
 * stapu-court-props — the Stapu court drawn on the lane, shared by all three
 * levels (a factory per level: Level 1's, then Level 2's growing court and
 * Level 3's hop court at the end of this file). Drawn in the shapes
 * and colours the activity draws them (`src/lib/stapu/stapu-fx.ts`): a chalk
 * centre mark round the standing foot, the side and cross boxes in chalk,
 * the called box glowing marigold, the flat stone that slides into a box on
 * every clean tap with a puff of chalk, and a chalk scoreboard, "You" against
 * the lane champion.
 *
 * ── WHERE THE BOXES ARE ──
 *
 * Where the engine puts them, never where the foot lands: `stapuCourt` takes
 * the demonstrator's landmarks in the two-foot start, sees them the way the
 * phone does (`phoneView`: upright, 3 m in front, at hip height), measures LL
 * exactly as `bodySizes` does (hip-knee plus knee-ankle, both legs averaged)
 * and centres each box `L1_BOX_DISTANCE` leg lengths from the standing ankle
 * in that view, `2 x L1_BOX_HALF_LL` wide and `L1_BOX_DEPTH_LL` deep. The
 * clip's taps were solved to land inside those boxes, and the pose check
 * measures them against this same function.
 *
 * ── WHEN THINGS HAPPEN ──
 *
 * Read off the clip's own taps (`STAPU_L1_TAPS`): the box lights at the tap's
 * LIT, flashes as the toes arrive, and dims once the tap is filed. A tap is
 * filed `HOME_SETTLE_MS` after the foot is home, as in the engine; that is
 * when the stone slides into the box and the chalk puffs. The next box
 * lighting sends the stone home (the engine's `fxStoneReset`).
 *
 * ── THE CARD HIGHLIGHTS ──
 *
 * Card 3 glows on the standing hip and seat, the muscles that keep the pelvis
 * level on one leg. Card 4 draws a faint chalk arrow along the cross path, in
 * front of the standing foot. Card 5 hangs a plumb line from the standing
 * ankle up through the hips, drawn over her from just behind her, with a ring
 * that follows her hip mid-point.
 *
 * The engine's numbers are copied here, not imported, so the engine never
 * enters this lazily loaded chunk; the anatomy test asserts every copy.
 */

import * as THREE from 'three';

import {
  STAPU_L1_CHAPTERS, STAPU_L1_TAPS,
} from '../clips/stapu-champion-l1';
import {
  DEMO_L2_BOX_HALF_LL, DEMO_STAIR_START_LL, STAPU_L2_ATTEMPTS, STAPU_L2_CHAPTERS, STAPU_L2_SEGMENTS, type StapuL2Attempt,
} from '../clips/stapu-champion-l2';
import { STAPU_L3_ATTEMPTS, STAPU_L3_CHAPTERS, type StapuHopBox, type StapuL3Attempt } from '../clips/stapu-champion-l3';
import { DUSK_PIVOTS, GOLDEN_PIVOTS } from '../stapu-lane';
import {
  STAPU_PHONE, STAPU_RIG, phoneView, phoneX, type StapuBox, type StapuSide, type StapuTap,
} from '../clips/stapu-shared';
import type { PropContext, PropFrame, StageProps, StagePropsFactory } from '../stage-props';
import type { JointId } from '../rig-map';
import {
  STAPU_CHALK, STAPU_MARIGOLD, STAPU_STONE_DARK, STAPU_STONE_LIGHT,
} from '@/lib/stapu/stapu-palette';

/** `stapu-taps.ts` `L1_BOX_DISTANCE`. */
export const DEMO_L1_BOX_DISTANCE = 0.5;
/** `stapu-taps.ts` `L1_BOX_HALF_LL`. */
export const DEMO_L1_BOX_HALF_LL = 0.14;
/** `activity.ts` `L1_BOX_DEPTH_LL`. */
export const DEMO_L1_BOX_DEPTH_LL = 0.22;
/** `activity.ts` `L1_COURT_BOLD`. */
export const DEMO_L1_COURT_BOLD = 1.6;
/** `stapu-taps.ts` `HOME_SETTLE_MS`: a tap is filed once the foot has been home this long. */
export const DEMO_HOME_SETTLE_MS = 150;
/** `stapu-taps.ts` `RELIGHT_MS`. */
export const DEMO_RELIGHT_MS = 500;
/** `activity.ts` `GAME.ATTEMPTS_PER_LEG`. */
export const DEMO_ATTEMPTS_PER_LEG = 10;
/** `activity.ts` `GAME.STANDING`. */
export const DEMO_STANDING: readonly ('right' | 'left')[] = Object.freeze(['right', 'left']);
/** `stapu-taps.ts` `L1_SEQUENCE`. */
export const DEMO_L1_SEQUENCE: readonly StapuBox[] = Object.freeze(Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? 'side' : 'cross') as StapuBox));

/** How far in front of the standing ankle each box is centred, metres: where the solved toes land. */
export const STAPU_BOX_AHEAD: Readonly<Record<StapuBox, number>> = Object.freeze({ side: 0.087, cross: 0.257 });

/** Stone slide and chalk puff, ms (`stapu-fx.ts`'s timings). */
const STONE_SLIDE_MS = 260;
const PUFF_MS = 450;
const PUFF_COUNT = 14;

/** A box on the floor, in her frame, metres. */
export interface CourtBox {
  readonly x: number;
  readonly z: number;
  readonly halfW: number;
  readonly halfD: number;
}

/** A court for one standing leg, in her frame, metres. */
export interface StapuCourt {
  readonly standing: StapuSide;
  /** The planted standing ankle. */
  readonly anchor: { readonly x: number; readonly z: number };
  readonly side: CourtBox;
  readonly cross: CourtBox;
  /** LL in the phone's view (focal units) and in metres. */
  readonly LL2: number;
  readonly LL: number;
}

type V3 = { x: number; y: number; z: number };

/**
 * The court the engine draws for `standing`, from the demonstrator's
 * landmarks in the two-foot start (her frame, metres).
 */
export function stapuCourt(
  lm: { hipL: V3; kneeL: V3; ankleL: V3; hipR: V3; kneeR: V3; ankleR: V3 },
  standing: StapuSide,
): StapuCourt {
  const d2 = (a: V3, b: V3): number => { const p = phoneView(a); const q = phoneView(b); return Math.hypot(p.x - q.x, p.y - q.y); };
  const d3 = (a: V3, b: V3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const LL2 = (d2(lm.hipL, lm.kneeL) + d2(lm.kneeL, lm.ankleL) + d2(lm.hipR, lm.kneeR) + d2(lm.kneeR, lm.ankleR)) / 2;
  const LL = (d3(lm.hipL, lm.kneeL) + d3(lm.kneeL, lm.ankleL) + d3(lm.hipR, lm.kneeR) + d3(lm.kneeR, lm.ankleR)) / 2;
  const stand = standing === 'R' ? lm.ankleR : lm.ankleL;
  // The free foot's own side along x (her left is +x).
  const own = standing === 'R' ? 1 : -1;
  const sx = phoneView(stand).x;
  const camZ = STAPU_RIG.hipZ + STAPU_PHONE.distance;
  const boxAt = (g: number, ahead: number): CourtBox => {
    const z = stand.z + ahead;
    return { x: phoneX(sx + g * LL2 * own, z), z, halfW: DEMO_L1_BOX_HALF_LL * LL2 * (camZ - z), halfD: (DEMO_L1_BOX_DEPTH_LL * LL) / 2 };
  };
  return {
    standing,
    anchor: { x: stand.x, z: stand.z },
    side: boxAt(DEMO_L1_BOX_DISTANCE, STAPU_BOX_AHEAD.side),
    cross: boxAt(-DEMO_L1_BOX_DISTANCE, STAPU_BOX_AHEAD.cross),
    LL2,
    LL,
  };
}

/** When a tap is filed: the foot home for `HOME_SETTLE_MS`. */
export const tapFiledAt = (tap: StapuTap): number => tap.home + DEMO_HOME_SETTLE_MS;

/** The chapter (card) a clip time is in. */
function cardAt(t: number): number {
  let found = 0;
  for (let i = 0; i < STAPU_L1_CHAPTERS.length; i += 1) if (t >= STAPU_L1_CHAPTERS[i].fromMs) found = i;
  return found;
}

/** Taps on `t`'s card filed by `t`: each one slid a stone in. */
export function stonesAt(t: number): { card: number; filed: StapuTap[]; shown: number } {
  const card = cardAt(t);
  const onCard = STAPU_L1_TAPS.filter((q) => q.card === card);
  return { card, filed: onCard.filter((q) => tapFiledAt(q) <= t), shown: onCard.length };
}

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

function rand(i: number): number {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A hand-drawn chalk rectangle outline, white on transparent: two jittered passes and a dust pass. */
function chalkBoxTexture(seed: number, aspect: number): THREE.CanvasTexture | null {
  const W = 256;
  const H = Math.max(64, Math.round(256 / aspect));
  return canvasTex(W, H, (g) => {
    const m = 20;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass += 1) {
      g.strokeStyle = `rgba(255,255,255,${pass === 0 ? 0.95 : 0.7})`;
      g.lineWidth = 9 * DEMO_L1_COURT_BOLD;
      g.beginPath();
      const j = (k: number): number => (rand(seed * 13 + pass * 7 + k) - 0.5) * 5;
      g.moveTo(m + j(1), m + j(2));
      g.lineTo(W - m + j(3), m + j(4));
      g.lineTo(W - m + j(5), H - m + j(6));
      g.lineTo(m + j(7), H - m + j(8));
      g.closePath();
      g.stroke();
    }
    g.setLineDash([1, 7]);
    g.lineWidth = 14;
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.strokeRect(m, m, W - 2 * m, H - 2 * m);
  });
}

/** A soft rounded glow, white on transparent (tinted by the material). */
function glowTexture(): THREE.CanvasTexture | null {
  return canvasTex(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

/** A chalk ring, for the centre mark and the hip marker. */
function chalkRingTexture(): THREE.CanvasTexture | null {
  return canvasTex(256, 256, (g) => {
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass += 1) {
      g.strokeStyle = `rgba(255,255,255,${pass === 0 ? 0.9 : 0.6})`;
      g.lineWidth = 12;
      g.beginPath();
      for (let i = 0; i <= 64; i += 1) {
        const a = (i / 64) * Math.PI * 2;
        const r = 104 + (rand(i + pass * 70) - 0.5) * 5;
        const x = 128 + Math.cos(a) * r;
        const y = 128 + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

/** The chalk scoreboard: a blackboard in a wooden frame, You against the Champion. */
function drawBoard(g: CanvasRenderingContext2D, you: number, cap: number): void {
  const W = 360;
  const H = 150;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#7a4a2a';
  g.beginPath();
  g.roundRect(2, 2, W - 4, H - 4, 16);
  g.fill();
  g.fillStyle = '#1f3a2e';
  g.beginPath();
  g.roundRect(12, 12, W - 24, H - 24, 10);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.fillRect(18, 18, W - 36, 30);
  const font = (size: number): string => `700 ${size}px Kalam, "Comic Sans MS", "Space Grotesk", cursive`;
  const row = (label: string, y: number, n: number, crown: boolean): void => {
    g.font = font(28);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = STAPU_CHALK;
    g.fillText(label, 30, y);
    if (crown) {
      g.fillStyle = STAPU_MARIGOLD;
      g.beginPath();
      const cx = 30 + g.measureText(label).width + 16;
      g.moveTo(cx - 10, y + 6); g.lineTo(cx - 10, y - 6); g.lineTo(cx - 5, y); g.lineTo(cx, y - 9);
      g.lineTo(cx + 5, y); g.lineTo(cx + 10, y - 6); g.lineTo(cx + 10, y + 6); g.closePath();
      g.fill();
    }
    for (let i = 0; i < cap; i += 1) {
      const x = 196 + i * (Math.min(26, 140 / Math.max(1, cap - 1)));
      const on = i < n;
      g.beginPath();
      g.ellipse(x, y, 10, 7, -0.2, 0, Math.PI * 2);
      g.fillStyle = on ? STAPU_STONE_LIGHT : 'rgba(244,239,230,0.08)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = on ? STAPU_STONE_DARK : 'rgba(244,239,230,0.45)';
      g.stroke();
    }
  };
  row('You', 58, you, false);
  row('Champion', 104, cap, true);
}

type BoxMesh = { outline: THREE.Mesh; glow: THREE.Mesh; outlineMat: THREE.MeshBasicMaterial; glowMat: THREE.MeshBasicMaterial };

function stapuL1Props(): StageProps {
  let ctxRef: PropContext | null = null;
  let parent: THREE.Object3D | null = null;
  const courts: Partial<Record<StapuSide, StapuCourt>> = {};
  const marigold = new THREE.Color(STAPU_MARIGOLD);
  const chalk = new THREE.Color(STAPU_CHALK);

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const glowTex = glowTexture();
  const ringTex = chalkRingTexture();

  const makeBox = (seed: number): BoxMesh => {
    const outlineMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, color: chalk.clone() });
    const outline = new THREE.Mesh(flat(), outlineMat);
    outline.renderOrder = 2;
    outline.userData.seed = seed;
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false, color: marigold.clone(), blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Mesh(flat(), glowMat);
    glow.renderOrder = 1;
    return { outline, glow, outlineMat, glowMat };
  };
  const boxes: Record<StapuBox, BoxMesh> = { side: makeBox(1), cross: makeBox(2) };

  const centreMat = new THREE.MeshBasicMaterial({ map: ringTex ?? undefined, transparent: true, depthWrite: false, fog: false, color: chalk.clone(), opacity: 0.85 });
  const centre = new THREE.Mesh(flat(), centreMat);
  centre.renderOrder = 2;

  // The stone: a flat, worn pebble.
  const stone = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 20),
    [
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_DARK, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_LIGHT, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_DARK, roughness: 0.9 }),
    ],
  );

  const puffMat = new THREE.SpriteMaterial({ map: glowTex ?? undefined, color: chalk.clone(), transparent: true, depthWrite: false, fog: false });
  const puffs = Array.from({ length: PUFF_COUNT }, () => { const s = new THREE.Sprite(puffMat.clone()); s.renderOrder = 6; s.visible = false; return s; });

  // Card 3: the standing hip and seat glow.
  const work = [0, 1].map(() => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex ?? undefined, color: 0xff9a4a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false,
    }));
    sp.renderOrder = 9;
    return sp;
  });

  // Card 4: a faint chalk arrow along the cross path, in front of the standing foot.
  const arrowMat = new THREE.MeshBasicMaterial({ color: chalk.clone(), transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const arrow = new THREE.Mesh(new THREE.BufferGeometry(), arrowMat);
  arrow.renderOrder = 3;

  // Card 5: the plumb line and the ring that follows the hips.
  const plumbMat = new THREE.MeshBasicMaterial({ color: STAPU_MARIGOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false });
  const plumb = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), plumbMat);
  plumb.renderOrder = 9;
  const bob = new THREE.Mesh(new THREE.ConeGeometry(1, 2, 12), plumbMat);
  bob.rotation.x = Math.PI;
  bob.renderOrder = 9;
  const hipRingMat = new THREE.MeshBasicMaterial({ map: ringTex ?? undefined, color: STAPU_MARIGOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const hipRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hipRingMat);
  hipRing.renderOrder = 9;

  // The scoreboard, top right of the screen.
  let boardYou = -1;
  let boardCap = -1;
  let board: { sprite: THREE.Sprite; redraw: () => void } | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 360;
    c.height = 150;
    const g = c.getContext('2d');
    if (g) {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      sprite.renderOrder = 10;
      board = { sprite, redraw: () => { drawBoard(g, boardYou, boardCap); tex.needsUpdate = true; } };
    }
  }

  /** Her frame (metres) to the parent's space. */
  const fromHer = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 =>
    ctxRef ? ctxRef.fromCamera(new THREE.Vector3(x / 1.7, y / 1.7, z / 1.7), into) : into.set(x, y, z);
  /** The parent's space to her frame (metres). */
  const toHer = (p: THREE.Vector3): THREE.Vector3 => (ctxRef ? ctxRef.toCamera(p, new THREE.Vector3()).multiplyScalar(1.7) : p.clone());
  const toParent = (w: THREE.Vector3): THREE.Vector3 => (ctxRef?.stage ? ctxRef.stage.worldToLocal(w.clone()) : w.clone());
  const jointHer = (id: JointId): THREE.Vector3 | null => {
    const o = ctxRef?.joint(id);
    return o ? toHer(toParent(o.getWorldPosition(new THREE.Vector3()))) : null;
  };
  let metre = 1;
  /** Her heading in the parent's space (the view's yaw). */
  let heading = 0;

  const placeBoard = (width: number): void => {
    if (!board || !ctxRef) return;
    // Narrow enough to stay clear of her head at phone width, on either leg.
    const cssW = Math.min(125, width * 0.32);
    const cssH = cssW * (150 / 360);
    ctxRef.rig.pixelToWorld(width - 12 - cssW / 2, 76 + cssH / 2, 0, board.sprite.position);
    board.sprite.scale.set(cssW, cssH, 1);
  };

  const measure = (ctx: PropContext): void => {
    ctxRef = ctx;
    parent = ctx.stage ?? ctx.scene;
    metre = ctx.bodyHeight() / 1.7;
    { const v = fromHer(1, 0, 0).sub(fromHer(0, 0, 0)); heading = Math.atan2(-v.z, v.x); }
    // The two-foot start: where calibration measures her.
    ctx.poseAt(0);
    const lm = {
      hipL: jointHer('hipL'), kneeL: jointHer('kneeL'), ankleL: jointHer('ankleL'),
      hipR: jointHer('hipR'), kneeR: jointHer('kneeR'), ankleR: jointHer('ankleR'),
    };
    if (Object.values(lm).some((v) => !v)) return;
    const l = lm as { hipL: THREE.Vector3; kneeL: THREE.Vector3; ankleL: THREE.Vector3; hipR: THREE.Vector3; kneeR: THREE.Vector3; ankleR: THREE.Vector3 };
    courts.R = stapuCourt(l, 'R');
    courts.L = stapuCourt(l, 'L');
    // Box outlines need a texture of their own shape.
    for (const b of ['side', 'cross'] as const) {
      const cb = courts.R[b];
      const tex = chalkBoxTexture(boxes[b].outline.userData.seed as number, cb.halfW / cb.halfD);
      if (tex) { boxes[b].outlineMat.map?.dispose(); boxes[b].outlineMat.map = tex; boxes[b].outlineMat.needsUpdate = true; }
    }
    // The arrow: home, forward, across in front of the standing foot, into the cross box.
    const c = courts.R;
    const pts: [number, number][] = [
      [c.anchor.x + 0.19, c.anchor.z + 0.2], [c.anchor.x + 0.12, c.anchor.z + 0.36], [c.anchor.x - 0.02, c.anchor.z + 0.42],
      [c.anchor.x - 0.17, c.anchor.z + 0.38], [c.cross.x + 0.07, c.cross.z + 0.05],
    ];
    const pos: number[] = [];
    const idx: number[] = [];
    const w = 0.012;
    let vi = 0;
    for (let i = 0; i + 1 < pts.length; i += 1) {
      // Dashes: the first 60% of each segment.
      const [x0, z0] = pts[i]; const [x1, z1] = pts[i + 1];
      for (let d = 0; d < 3; d += 1) {
        const a = d / 3; const b2 = a + 0.2;
        const ax = x0 + (x1 - x0) * a; const az = z0 + (z1 - z0) * a;
        const bx = x0 + (x1 - x0) * b2; const bz = z0 + (z1 - z0) * b2;
        const nx = -(bz - az); const nz = bx - ax; const nl = Math.hypot(nx, nz) || 1;
        for (const [px, pz, s] of [[ax, az, 1], [ax, az, -1], [bx, bz, 1], [bx, bz, -1]] as const) {
          const p = fromHer(px + (nx / nl) * w * s, 0.003, pz + (nz / nl) * w * s);
          pos.push(p.x, p.y, p.z);
        }
        idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
        vi += 4;
      }
    }
    // The arrowhead.
    const [hx, hz] = pts[pts.length - 1]; const [px0, pz0] = pts[pts.length - 2];
    const dx = hx - px0; const dz = hz - pz0; const dl = Math.hypot(dx, dz);
    const ux = dx / dl; const uz = dz / dl;
    for (const [x, z] of [[hx + ux * 0.05, hz + uz * 0.05], [hx - uz * 0.035, hz + ux * 0.035], [hx + uz * 0.035, hz - ux * 0.035]]) {
      const p = fromHer(x, 0.003, z);
      pos.push(p.x, p.y, p.z);
    }
    idx.push(vi, vi + 1, vi + 2);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    arrow.geometry.dispose();
    arrow.geometry = geo;
    placeBoard(ctx.rig.viewport.width);
  };

  /** Lay a floor plane at her-frame (x, z), w x d metres. */
  const layFlat = (m: THREE.Object3D, x: number, z: number, w: number, d: number, lift: number): void => {
    fromHer(x, lift, z, m.position);
    m.rotation.set(0, heading, 0);
    m.scale.set(w * metre, 1, d * metre);
  };

  return {
    init(ctx: PropContext): void {
      measure(ctx);
      const p = parent ?? ctx.scene;
      for (const b of Object.values(boxes)) p.add(b.glow, b.outline);
      p.add(centre, stone, arrow, plumb, bob, hipRing);
      for (const s of puffs) p.add(s);
      for (const w of work) p.add(w);
      if (board) ctx.scene.add(board.sprite);
    },

    update(frame: PropFrame): void {
      const t = frame.tMs;
      const card = frame.card ?? cardAt(t);
      const ch = STAPU_L1_CHAPTERS[Math.min(STAPU_L1_CHAPTERS.length - 1, card)];
      const inCard = Math.max(0, t - ch.fromMs);
      // The leg the court is drawn for: the tap under way or next on this card, else the card's first.
      const onCard = STAPU_L1_TAPS.filter((q) => q.card === card);
      const current = onCard.find((q) => t < tapFiledAt(q) + 900) ?? onCard[onCard.length - 1] ?? null;
      const standing: StapuSide = current?.standing ?? 'R';
      const court = courts[standing];
      if (!court) return;
      const fade = smooth(inCard / 300);

      // The centre mark round the standing foot.
      layFlat(centre, court.anchor.x, court.anchor.z + 0.08, 0.2, 0.34, 0.002);
      centreMat.opacity = 0.75 * fade;

      // The boxes: chalk, the called one marigold.
      for (const b of ['side', 'cross'] as const) {
        const cb = court[b];
        const mesh = boxes[b];
        const pad = 1 + 36 / 256;
        layFlat(mesh.outline, cb.x, cb.z, cb.halfW * 2 * pad, cb.halfD * 2 * pad, 0.002);
        layFlat(mesh.glow, cb.x, cb.z, cb.halfW * 2.6, cb.halfD * 2.6, 0.0025);
        let lit = 0;
        let flash = 0;
        for (const q of onCard) {
          if (q.box !== b) continue;
          const filed = tapFiledAt(q);
          if (t >= q.lit && t < filed) lit = Math.max(lit, smooth((t - q.lit) / 150));
          else if (t >= filed && t < filed + 400) lit = Math.max(lit, 1 - (t - filed) / 400);
          const ft = t - q.touch;
          if (ft >= 0 && ft < 260) flash = Math.max(flash, 1 - ft / 260);
        }
        const pulse = frame.still ? 1 : 0.85 + 0.15 * Math.sin(t / 140);
        mesh.outlineMat.color.copy(chalk).lerp(marigold, lit);
        mesh.outlineMat.opacity = fade * (0.8 + 0.2 * lit);
        mesh.glowMat.opacity = fade * (lit * 0.55 * pulse + flash * 0.45);
      }

      // The stone: home in front of the standing toes; slides into a box as a tap is filed.
      const home = { x: court.anchor.x, z: court.anchor.z + 0.33 };
      let sx = home.x;
      let sz = home.z;
      let arrived: { t: number; x: number; z: number } | null = null;
      for (const q of onCard) {
        const filed = tapFiledAt(q);
        if (t < filed) continue;
        const next = onCard.find((n) => n.lit > q.lit);
        if (next && t >= next.lit) continue;
        const cb = court[q.box];
        const u = smooth((t - filed) / STONE_SLIDE_MS);
        sx = home.x + (cb.x - home.x) * u;
        sz = home.z + (cb.z - home.z) * u;
        arrived = { t: filed + STONE_SLIDE_MS, x: cb.x, z: cb.z };
      }
      fromHer(sx, 0.007, sz, stone.position);
      stone.scale.set(0.034 * metre, 0.012 * metre, 0.028 * metre);
      stone.visible = fade > 0.01;

      // The chalk puff as the stone lands.
      const age = arrived ? t - arrived.t : Infinity;
      puffs.forEach((s, i) => {
        const on = age >= 0 && age < PUFF_MS && !!arrived;
        s.visible = on;
        if (!on || !arrived) return;
        const u = age / PUFF_MS;
        const a = (i / PUFF_COUNT) * Math.PI * 2 + rand(i) * 0.5;
        const r = (0.03 + 0.09 * smooth(u)) * (0.7 + 0.6 * rand(i + 5));
        fromHer(arrived.x + Math.cos(a) * r, 0.01 + 0.06 * u * rand(i + 9), arrived.z + Math.sin(a) * r * 0.7, s.position);
        const sc = (0.025 + 0.03 * u) * metre;
        s.scale.set(sc, sc, 1);
        s.material.opacity = 0.85 * (1 - u);
      });

      // The scoreboard: stones on this card.
      const { filed, shown } = stonesAt(t);
      if (board && (filed.length !== boardYou || shown !== boardCap)) {
        boardYou = filed.length;
        boardCap = shown;
        board.redraw();
      }
      if (board) board.sprite.visible = shown > 0;

      const breathe = frame.still ? 1 : 0.8 + 0.2 * Math.sin(t / 380);
      // Card 3: the standing hip and seat.
      const workOn = card === 2 ? smooth(inCard / 400) : 0;
      const hipId: JointId = standing === 'R' ? 'hipR' : 'hipL';
      const hip = jointHer(hipId);
      const outward = standing === 'R' ? -1 : 1;
      work.forEach((w, i) => {
        w.visible = workOn > 0.01 && !!hip;
        if (!hip) return;
        // The side of the hip, then the seat behind and below it.
        fromHer(hip.x + outward * (i === 0 ? 0.09 : 0.05), hip.y - (i === 0 ? 0.0 : 0.06), hip.z - (i === 0 ? 0.0 : 0.12), w.position);
        const sc = (i === 0 ? 0.2 : 0.24) * metre;
        w.scale.set(sc, sc, 1);
        w.material.opacity = 0.6 * workOn * breathe;
      });

      // Card 4: the arrow along the cross path.
      arrowMat.opacity = card === 3 ? 0.55 * smooth(inCard / 400) : 0;
      arrow.visible = arrowMat.opacity > 0.01;

      // Card 5: the plumb line from the standing ankle, just behind her, and the hip ring.
      const plumbOn = card === 4 ? smooth(inCard / 400) : 0;
      plumbMat.opacity = 0.75 * plumbOn;
      hipRingMat.opacity = 0.85 * plumbOn;
      plumb.visible = bob.visible = hipRing.visible = plumbOn > 0.01;
      if (plumbOn > 0.01) {
        const zBehind = -0.16;
        const top = 1.3;
        fromHer(court.anchor.x, top / 2 + 0.02, zBehind, plumb.position);
        plumb.scale.set(0.006 * metre, (top - 0.04) * metre, 0.006 * metre);
        fromHer(court.anchor.x, 0.02, zBehind, bob.position);
        bob.scale.set(0.012 * metre, 0.012 * metre, 0.012 * metre);
        const pelvis = jointHer('pelvis');
        const hl = jointHer('hipL'); const hr = jointHer('hipR');
        if (pelvis && hl && hr) {
          fromHer((hl.x + hr.x) / 2, (hl.y + hr.y) / 2, zBehind, hipRing.position);
          hipRing.rotation.set(0, heading, 0);
          hipRing.scale.set(0.07 * metre, 0.07 * metre, 1);
        }
      }
    },

    resize(width: number): void {
      if (ctxRef) measure(ctxRef);
      placeBoard(width);
    },
  };
}

/** Level 1's court, stone, scoreboard and highlights. */
export function stapuChampionL1StageProps(): StagePropsFactory {
  return () => stapuL1Props();
}

// ── Level 2: the growing court ─────────────────────────────────────────

/** `activity.ts` (Level 2) `L2_BOX_DEPTH_LL`: drawn only, never tested. */
export const DEMO_L2_BOX_DEPTH_LL = 0.24;
/** `activity.ts` (Level 2) `L2_COURT_BOLD`. */
export const DEMO_L2_COURT_BOLD = 1.6;
/** `activity.ts` (Level 2) `LINE_FURTHER`: the voice line as a box steps out. */
export const DEMO_LINE_FURTHER = 'Further out.';

/**
 * How far in front of the standing ankle Level 2's boxes are centred, metres.
 * The side line is Level 1's. The cross line is 5 cm further forward: her
 * farthest cross tap lands further out in front (`STAPU_REACH_PATHS.cross52`),
 * and the line keeps both it and Level 1's cross tap at half a leg inside the
 * box's depth. Depth is drawn only; the engine never tests it.
 */
export const STAPU_L2_BOX_AHEAD: Readonly<Record<StapuBox, number>> = Object.freeze({ side: 0.087, cross: 0.31 });

/**
 * A Level 2 box at `distance` LL from the standing ankle, placed the way the
 * engine places it (`stapuCourt`'s rule): centred `distance` leg lengths out in
 * the phone's view, `2 x DEMO_L2_BOX_HALF_LL` wide, `DEMO_L2_BOX_DEPTH_LL` deep,
 * on Level 2's floor line for that kind of box (`STAPU_L2_BOX_AHEAD`).
 */
export function stapuBoxAt(court: StapuCourt, box: StapuBox, distance: number): CourtBox {
  const own = court.standing === 'R' ? 1 : -1;
  const camZ = STAPU_RIG.hipZ + STAPU_PHONE.distance;
  const sx = court.anchor.x / (camZ - court.anchor.z);
  const z = court.anchor.z + STAPU_L2_BOX_AHEAD[box];
  const g = box === 'side' ? distance : -distance;
  return {
    x: phoneX(sx + g * court.LL2 * own, z),
    z,
    halfW: DEMO_L2_BOX_HALF_LL * court.LL2 * (camZ - z),
    halfD: (DEMO_L2_BOX_DEPTH_LL * court.LL) / 2,
  };
}

/** A chalk cross, two strokes corner to corner, white on transparent. */
function chalkCrossTexture(aspect: number): THREE.CanvasTexture | null {
  const W = 256;
  const H = Math.max(64, Math.round(256 / aspect));
  return canvasTex(W, H, (g) => {
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass += 1) {
      g.strokeStyle = `rgba(255,255,255,${pass === 0 ? 0.9 : 0.6})`;
      g.lineWidth = 11 * DEMO_L2_COURT_BOLD;
      const j = (k: number): number => (rand(900 + pass * 7 + k) - 0.5) * 6;
      g.beginPath();
      g.moveTo(30 + j(1), 26 + j(2)); g.lineTo(W - 30 + j(3), H - 26 + j(4));
      g.moveTo(W - 30 + j(5), 26 + j(6)); g.lineTo(30 + j(7), H - 26 + j(8));
      g.stroke();
    }
  });
}

/** Chalk handwriting on transparent, for the "Further out" pop. */
function chalkWordTexture(text: string): THREE.CanvasTexture | null {
  return canvasTex(512, 128, (g) => {
    g.font = '700 64px Kalam, "Comic Sans MS", "Space Grotesk", cursive';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(60,40,24,0.55)';
    g.lineWidth = 10;
    g.strokeText(text, 256, 66);
    g.fillStyle = STAPU_CHALK;
    g.fillText(text, 256, 64);
  });
}

/** The champion's chalk board for Level 2: the farthest box tapped cleanly on each side, against the champion's. */
function drawReachBoard(g: CanvasRenderingContext2D, side: number | null, cross: number | null, closed: { side: boolean; cross: boolean }): void {
  const W = 360;
  const H = 170;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#7a4a2a';
  g.beginPath();
  g.roundRect(2, 2, W - 4, H - 4, 16);
  g.fill();
  g.fillStyle = '#1f3a2e';
  g.beginPath();
  g.roundRect(12, 12, W - 24, H - 24, 10);
  g.fill();
  const font = (size: number): string => `700 ${size}px Kalam, "Comic Sans MS", "Space Grotesk", cursive`;
  g.font = font(24);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = STAPU_CHALK;
  g.fillText('Farthest', 28, 38);
  const rungs = [0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
  const row = (label: string, y: number, you: number | null, champ: number, shut: boolean): void => {
    g.font = font(24);
    g.fillStyle = STAPU_CHALK;
    g.fillText(label, 28, y);
    const x0 = 118;
    const step = 38;
    g.strokeStyle = 'rgba(244,239,230,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0 - 8, y + 12);
    g.lineTo(x0 + step * (rungs.length - 1) + 8, y + 12);
    g.stroke();
    rungs.forEach((d, i) => {
      const x = x0 + i * step;
      const on = you !== null && d <= you + 1e-6;
      g.beginPath();
      g.ellipse(x, y, 9, 9, 0, 0, Math.PI * 2);
      g.fillStyle = on ? STAPU_MARIGOLD : 'rgba(244,239,230,0.07)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = on ? '#B9822A' : 'rgba(244,239,230,0.45)';
      g.stroke();
      if (Math.abs(d - champ) < 1e-6) {
        // The champion's mark: a little crown above the rung.
        g.fillStyle = STAPU_MARIGOLD;
        g.beginPath();
        const cy = y - 20;
        g.moveTo(x - 9, cy + 5); g.lineTo(x - 9, cy - 5); g.lineTo(x - 4, cy); g.lineTo(x, cy - 8);
        g.lineTo(x + 4, cy); g.lineTo(x + 9, cy - 5); g.lineTo(x + 9, cy + 5); g.closePath();
        g.fill();
      }
    });
    if (shut) {
      const x = x0 + step * (rungs.length - 1) + 30;
      g.strokeStyle = 'rgba(244,239,230,0.8)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); g.moveTo(x + 7, y - 7); g.lineTo(x - 7, y + 7);
      g.stroke();
    }
  };
  row('Side', 84, side, 1.0, closed.side);
  row('Cross', 134, cross, 0.8, closed.cross);
}

/** What the court shows for one box at clip time `t`. */
export interface L2BoxState {
  /** The distance drawn now, LL (between two steps while it moves out). */
  readonly distance: number;
  /** How far through the step out it is (0..1), and the distances it moves between; null when still. */
  readonly step: { readonly u: number; readonly from: number; readonly to: number; readonly age: number } | null;
  /** 0..1 lit, and the flash as the toes arrive. */
  readonly lit: number;
  readonly flash: number;
  /** Closed: ms since it closed, else null. */
  readonly closedFor: number | null;
  /** The farthest clean |g| so far and ms since it last moved; null before the first clean tap. */
  readonly tick: { readonly g: number; readonly from: number; readonly age: number } | null;
  /** The last miss on this box: the attempt, ms since her limit; shown until the box lights again. */
  readonly miss: { readonly a: StapuL2Attempt; readonly age: number } | null;
}

/** The leg the court is drawn for at `t`: the left once the left leg's weight shift begins. */
export function l2LegAt(t: number): StapuSide {
  const left = STAPU_L2_SEGMENTS.find((s) => s.standing === 'L');
  return left && t >= left.t0 ? 'L' : 'R';
}

/** When an attempt is filed: the foot home for `HOME_SETTLE_MS`. */
export const l2FiledAt = (a: StapuL2Attempt): number => a.home + DEMO_HOME_SETTLE_MS;

/** How long a box takes to step out, ms. */
const STEP_OUT_MS = 520;

/** The court's state for `box` on `standing` at clip time `t`, read off the clip's own attempts. */
export function l2BoxAt(t: number, standing: StapuSide, box: StapuBox): L2BoxState {
  const list = STAPU_L2_ATTEMPTS.filter((a) => a.standing === standing && a.box === box);
  let distance = DEMO_STAIR_START_LL;
  let step: L2BoxState['step'] = null;
  let closedFor: number | null = null;
  let tick = null as { g: number; from: number; at: number } | null;
  let miss: L2BoxState['miss'] = null;
  let lit = 0;
  let flash = 0;
  for (const a of list) {
    const filed = l2FiledAt(a);
    if (t >= a.lit && t < filed) lit = Math.max(lit, smooth((t - a.lit) / 150));
    else if (t >= filed && t < filed + 400) lit = Math.max(lit, 1 - (t - filed) / 400);
    if (a.outcome === 'clean') {
      const ft = t - a.touch;
      if (ft >= 0 && ft < 260) flash = Math.max(flash, 1 - ft / 260);
    }
    if (a.outcome === 'missed' && t >= a.touch) miss = { a, age: t - a.touch };
    if (t >= a.lit && miss && miss.a !== a) miss = null;
    if (t < filed) continue;
    const prev: { g: number } | null = tick;
    if (a.outcome === 'clean' && (!prev || a.g > prev.g)) tick = { g: a.g, from: prev ? prev.g : DEMO_STAIR_START_LL - DEMO_L2_BOX_HALF_LL, at: filed };
    if (a.next !== null && a.next !== distance) {
      const u = Math.min(1, (t - filed) / STEP_OUT_MS);
      step = u < 1 || t - filed < 1600 ? { u: smooth(u), from: distance, to: a.next, age: t - filed } : null;
      distance = a.next;
    } else if (a.next === null) {
      closedFor = t - filed;
    }
  }
  if (step && step.u < 1) distance = step.from + (step.to - step.from) * step.u;
  return {
    distance, step, lit, flash, closedFor, miss,
    tick: tick ? { g: tick.g, from: tick.from, age: t - tick.at } : null,
  };
}

/** Times the friends cheer: a clean tap that is a new farthest reach for its box. */
export const L2_CHEERS: readonly number[] = Object.freeze(STAPU_L2_ATTEMPTS.filter((a) => {
  if (a.outcome !== 'clean') return false;
  const before = STAPU_L2_ATTEMPTS.filter((b) => b.standing === a.standing && b.box === a.box && b.outcome === 'clean' && b.home < a.home);
  return before.every((b) => b.g < a.g);
}).map(l2FiledAt));

const bump = (t: number, at: number, ms: number): number => {
  const u = (t - at) / ms;
  return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u);
};

type L2BoxMesh = BoxMesh & { cross: THREE.Mesh; crossMat: THREE.MeshBasicMaterial; streak: THREE.Mesh; streakMat: THREE.MeshBasicMaterial; tick: THREE.Mesh; tickMat: THREE.MeshBasicMaterial; missLine: THREE.Mesh; missMat: THREE.MeshBasicMaterial; word: THREE.Sprite };

function stapuL2Props(): StageProps {
  let ctxRef: PropContext | null = null;
  let parent: THREE.Object3D | null = null;
  const courts: Partial<Record<StapuSide, StapuCourt>> = {};
  /** Her toe tip at each attempt's touch (or limit), her frame. */
  const tips = new Map<StapuL2Attempt, THREE.Vector3>();
  const marigold = new THREE.Color(STAPU_MARIGOLD);
  const chalk = new THREE.Color(STAPU_CHALK);
  const dim = new THREE.Color('#b9ad9a');

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const glowTex = glowTexture();
  const ringTex = chalkRingTexture();
  const wordTex = chalkWordTexture('Further out');

  const makeBox = (seed: number): L2BoxMesh => {
    const outlineMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, color: chalk.clone() });
    const outline = new THREE.Mesh(flat(), outlineMat);
    outline.renderOrder = 2;
    outline.userData.seed = seed;
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false, color: marigold.clone(), blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Mesh(flat(), glowMat);
    glow.renderOrder = 1;
    const crossMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, color: chalk.clone() });
    const cross = new THREE.Mesh(flat(), crossMat);
    cross.renderOrder = 3;
    const streakMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, color: chalk.clone() });
    const streak = new THREE.Mesh(flat(), streakMat);
    streak.renderOrder = 3;
    const tickMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, color: new THREE.Color('#fff2cf') });
    const tick = new THREE.Mesh(flat(), tickMat);
    tick.renderOrder = 3;
    const missMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, color: chalk.clone() });
    const missLine = new THREE.Mesh(flat(), missMat);
    missLine.renderOrder = 3;
    const word = new THREE.Sprite(new THREE.SpriteMaterial({ map: wordTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    word.renderOrder = 8;
    return { outline, glow, outlineMat, glowMat, cross, crossMat, streak, streakMat, tick, tickMat, missLine, missMat, word };
  };
  const boxes: Record<StapuBox, L2BoxMesh> = { side: makeBox(3), cross: makeBox(4) };

  const centreMat = new THREE.MeshBasicMaterial({ map: ringTex ?? undefined, transparent: true, depthWrite: false, fog: false, color: chalk.clone(), opacity: 0.85 });
  const centre = new THREE.Mesh(flat(), centreMat);
  centre.renderOrder = 2;

  const stone = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 20),
    [
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_DARK, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_LIGHT, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_DARK, roughness: 0.9 }),
    ],
  );
  const puffMat = new THREE.SpriteMaterial({ map: glowTex ?? undefined, color: chalk.clone(), transparent: true, depthWrite: false, fog: false });
  const puffs = Array.from({ length: PUFF_COUNT }, () => { const s = new THREE.Sprite(puffMat.clone()); s.renderOrder = 6; s.visible = false; return s; });

  // Card 3: the standing hip, the seat and the front of the thigh glow.
  const work = [0, 1, 2].map(() => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex ?? undefined, color: 0xff9a4a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false,
    }));
    sp.renderOrder = 9;
    return sp;
  });

  // Card 5: the plumb line from the standing ankle up through the hips, and the ring at her hip mid-point.
  const plumbMat = new THREE.MeshBasicMaterial({ color: STAPU_MARIGOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false });
  const plumb = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), plumbMat);
  plumb.renderOrder = 9;
  const bob = new THREE.Mesh(new THREE.ConeGeometry(1, 2, 12), plumbMat);
  bob.rotation.x = Math.PI;
  bob.renderOrder = 9;
  const hipRingMat = new THREE.MeshBasicMaterial({ map: ringTex ?? undefined, color: STAPU_MARIGOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const hipRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hipRingMat);
  hipRing.renderOrder = 9;

  // The chalk board, top right of the screen.
  let boardKey = '';
  let board: { sprite: THREE.Sprite; redraw: (side: number | null, cross: number | null, closed: { side: boolean; cross: boolean }) => void } | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 360;
    c.height = 170;
    const g = c.getContext('2d');
    if (g) {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      sprite.renderOrder = 10;
      board = { sprite, redraw: (s, x, cl) => { drawReachBoard(g, s, x, cl); tex.needsUpdate = true; } };
    }
  }

  // The room's figures (`stapu-lane.ts`'s golden variant), found by name.
  const figures: Partial<Record<keyof typeof GOLDEN_PIVOTS, { o: THREE.Object3D; base: THREE.Euler; y: number }>> = {};

  const fromHer = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 =>
    ctxRef ? ctxRef.fromCamera(new THREE.Vector3(x / 1.7, y / 1.7, z / 1.7), into) : into.set(x, y, z);
  const toHer = (p: THREE.Vector3): THREE.Vector3 => (ctxRef ? ctxRef.toCamera(p, new THREE.Vector3()).multiplyScalar(1.7) : p.clone());
  const toParent = (w: THREE.Vector3): THREE.Vector3 => (ctxRef?.stage ? ctxRef.stage.worldToLocal(w.clone()) : w.clone());
  const jointHer = (id: JointId): THREE.Vector3 | null => {
    const o = ctxRef?.joint(id);
    return o ? toHer(toParent(o.getWorldPosition(new THREE.Vector3()))) : null;
  };
  let metre = 1;
  let heading = 0;

  const placeBoard = (width: number): void => {
    if (!board || !ctxRef) return;
    const cssW = Math.min(130, width * 0.33);
    const cssH = cssW * (170 / 360);
    ctxRef.rig.pixelToWorld(width - 12 - cssW / 2, 76 + cssH / 2, 0, board.sprite.position);
    board.sprite.scale.set(cssW, cssH, 1);
  };

  const measure = (ctx: PropContext): void => {
    ctxRef = ctx;
    parent = ctx.stage ?? ctx.scene;
    metre = ctx.bodyHeight() / 1.7;
    { const v = fromHer(1, 0, 0).sub(fromHer(0, 0, 0)); heading = Math.atan2(-v.z, v.x); }
    ctx.poseAt(0);
    const lm = {
      hipL: jointHer('hipL'), kneeL: jointHer('kneeL'), ankleL: jointHer('ankleL'),
      hipR: jointHer('hipR'), kneeR: jointHer('kneeR'), ankleR: jointHer('ankleR'),
    };
    if (Object.values(lm).some((v) => !v)) return;
    const l = lm as { hipL: THREE.Vector3; kneeL: THREE.Vector3; ankleL: THREE.Vector3; hipR: THREE.Vector3; kneeR: THREE.Vector3; ankleR: THREE.Vector3 };
    courts.R = stapuCourt(l, 'R');
    courts.L = stapuCourt(l, 'L');
    for (const b of ['side', 'cross'] as const) {
      const cb = stapuBoxAt(courts.R, b, DEMO_STAIR_START_LL);
      const tex = chalkBoxTexture(boxes[b].outline.userData.seed as number, cb.halfW / cb.halfD);
      if (tex) { boxes[b].outlineMat.map?.dispose(); boxes[b].outlineMat.map = tex; boxes[b].outlineMat.needsUpdate = true; }
      const xt = chalkCrossTexture(cb.halfW / cb.halfD);
      if (xt) { boxes[b].crossMat.map?.dispose(); boxes[b].crossMat.map = xt; boxes[b].crossMat.needsUpdate = true; }
    }
    // Where her toes reach on every attempt: the ticks and the miss lines sit there.
    for (const a of STAPU_L2_ATTEMPTS) {
      ctx.poseAt(a.outcome === 'clean' ? (a.touch + a.leave) / 2 : a.touch);
      const toe = ctx.bone(`Bip01_${a.standing === 'R' ? 'L' : 'R'}_Toe0`);
      if (toe) tips.set(a, toHer(toParent(toe.getWorldPosition(new THREE.Vector3()))));
    }
    placeBoard(ctx.rig.viewport.width);
  };

  const layFlat = (m: THREE.Object3D, x: number, z: number, w: number, d: number, lift: number): void => {
    fromHer(x, lift, z, m.position);
    m.rotation.set(0, heading, 0);
    m.scale.set(w * metre, 1, d * metre);
  };

  /** Her-frame x at which the phone sees `g` (an ankle gap) for `court`, at depth `z`. */
  const xAtG = (court: StapuCourt, g: number, z: number): number => {
    const camZ = STAPU_RIG.hipZ + STAPU_PHONE.distance;
    const own = court.standing === 'R' ? 1 : -1;
    return phoneX(court.anchor.x / (camZ - court.anchor.z) + g * court.LL2 * own, z);
  };

  return {
    init(ctx: PropContext): void {
      measure(ctx);
      const p = parent ?? ctx.scene;
      for (const b of Object.values(boxes)) p.add(b.glow, b.outline, b.cross, b.streak, b.tick, b.missLine, b.word);
      p.add(centre, stone, plumb, bob, hipRing);
      for (const s of puffs) p.add(s);
      for (const w of work) p.add(w);
      if (board) ctx.scene.add(board.sprite);
      const root = ctx.stage ?? ctx.scene;
      for (const [k, name] of Object.entries(GOLDEN_PIVOTS) as [keyof typeof GOLDEN_PIVOTS, string][]) {
        const o = root.getObjectByName(name);
        if (o) figures[k] = { o, base: o.rotation.clone(), y: o.position.y };
      }
    },

    update(frame: PropFrame): void {
      const t = frame.tMs;
      const card = frame.card ?? 0;
      const ch = STAPU_L2_CHAPTERS[Math.min(STAPU_L2_CHAPTERS.length - 1, card)];
      const inCard = Math.max(0, t - ch.fromMs);
      const standing = l2LegAt(t);
      const court = courts[standing];
      if (!court) return;
      // The court is redrawn small for the left leg: the old one fades, the new one sweeps in.
      const leftStart = STAPU_L2_SEGMENTS.find((s) => s.standing === 'L')?.t0 ?? Infinity;
      const fade = standing === 'L' ? smooth((t - leftStart) / 500) : smooth(t / 300);

      layFlat(centre, court.anchor.x, court.anchor.z + 0.08, 0.2, 0.34, 0.002);
      centreMat.opacity = 0.75 * fade;

      const pulse = frame.still ? 1 : 0.85 + 0.15 * Math.sin(t / 140);
      for (const b of ['side', 'cross'] as const) {
        const st = l2BoxAt(t, standing, b);
        const cb = stapuBoxAt(court, b, st.distance);
        const mesh = boxes[b];
        const pad = 1 + 36 / 256;
        layFlat(mesh.outline, cb.x, cb.z, cb.halfW * 2 * pad, cb.halfD * 2 * pad, 0.002);
        layFlat(mesh.glow, cb.x, cb.z, cb.halfW * 2.6, cb.halfD * 2.6, 0.0025);
        const closedU = st.closedFor === null ? 0 : smooth(st.closedFor / 500);
        mesh.outlineMat.color.copy(chalk).lerp(marigold, st.lit * (1 - closedU)).lerp(dim, closedU);
        mesh.outlineMat.opacity = fade * (0.8 + 0.2 * st.lit) * (1 - 0.55 * closedU);
        mesh.glowMat.opacity = fade * (st.lit * 0.55 * pulse + st.flash * 0.45) * (1 - closedU);
        // A closed box: a chalk cross drawn through it.
        layFlat(mesh.cross, cb.x, cb.z, cb.halfW * 2 * pad, cb.halfD * 2 * pad, 0.003);
        mesh.crossMat.opacity = st.closedFor === null ? 0 : 0.85 * fade * smooth(st.closedFor / 400);
        mesh.cross.visible = mesh.crossMat.opacity > 0.01;
        // Stepping out: a fresh chalk line sweeps outward from the old box to the new one, and "Further out".
        const own = (standing === 'R' ? 1 : -1) * (b === 'side' ? 1 : -1);
        if (st.step) {
          const a0 = stapuBoxAt(court, b, st.step.from);
          const a1 = stapuBoxAt(court, b, st.step.to);
          const x0 = a0.x;
          const x1 = a1.x + own * a1.halfW;
          const len = Math.abs(x1 - x0) * Math.min(1, st.step.age / 380);
          layFlat(mesh.streak, x0 + (own * len) / 2, cb.z + cb.halfD * 0.98, Math.max(0.001, len), 0.014, 0.003);
          mesh.streakMat.opacity = fade * 0.9 * (1 - smooth((st.step.age - 600) / 700));
          const wAge = st.step.age;
          const wOn = wAge < 1500 ? Math.min(1, wAge / 160) * (1 - smooth((wAge - 1050) / 450)) : 0;
          fromHer(a1.x, 0.2 + 0.06 * smooth(wAge / 400), a1.z, mesh.word.position);
          const sc = (0.36 + 0.06 * Math.sin(Math.min(1, wAge / 260) * Math.PI)) * metre;
          mesh.word.scale.set(sc, sc / 4, 1);
          mesh.word.material.opacity = fade * wOn;
        } else {
          mesh.streakMat.opacity = 0;
          mesh.word.material.opacity = 0;
        }
        mesh.streak.visible = mesh.streakMat.opacity > 0.01;
        mesh.word.visible = mesh.word.material.opacity > 0.01;
        // The farthest-reach tick: in front of the box, where the toes landed, moving out with each new reach.
        if (st.tick) {
          const g = st.tick.from + (st.tick.g - st.tick.from) * smooth(st.tick.age / 450);
          const zT = cb.z + cb.halfD + 0.05;
          layFlat(mesh.tick, xAtG(court, g, zT), zT, 0.016, 0.07, 0.003);
          mesh.tickMat.opacity = fade * 0.95;
        } else mesh.tickMat.opacity = 0;
        mesh.tick.visible = mesh.tickMat.opacity > 0.01;
        // A miss: a faint chalk line at the toe's farthest point, how close she got.
        const tip = st.miss ? tips.get(st.miss.a) : null;
        if (st.miss && tip) {
          layFlat(mesh.missLine, tip.x, cb.z, 0.012, cb.halfD * 1.6, 0.003);
          mesh.missMat.opacity = fade * 0.5 * Math.min(1, st.miss.age / 200) * (1 - smooth((st.miss.age - 2600) / 800));
        } else mesh.missMat.opacity = 0;
        mesh.missLine.visible = mesh.missMat.opacity > 0.01;
      }

      // The stone: home in front of the standing toes; slides into a box as a clean tap is filed.
      const home = { x: court.anchor.x, z: court.anchor.z + 0.33 };
      let sx = home.x;
      let sz = home.z;
      let arrived: { t: number; x: number; z: number } | null = null;
      const onLeg = STAPU_L2_ATTEMPTS.filter((a) => a.standing === standing);
      for (const a of onLeg) {
        if (a.outcome !== 'clean') continue;
        const filed = l2FiledAt(a);
        if (t < filed) continue;
        const next = onLeg.find((n) => n.lit > a.lit);
        if (next && t >= next.lit) continue;
        const cb = stapuBoxAt(court, a.box, a.distance);
        const u = smooth((t - filed) / STONE_SLIDE_MS);
        sx = home.x + (cb.x - home.x) * u;
        sz = home.z + (cb.z - home.z) * u;
        arrived = { t: filed + STONE_SLIDE_MS, x: cb.x, z: cb.z };
      }
      fromHer(sx, 0.007, sz, stone.position);
      stone.scale.set(0.034 * metre, 0.012 * metre, 0.028 * metre);
      stone.visible = fade > 0.01;
      const age = arrived ? t - arrived.t : Infinity;
      puffs.forEach((s, i) => {
        const on = age >= 0 && age < PUFF_MS && !!arrived;
        s.visible = on;
        if (!on || !arrived) return;
        const u = age / PUFF_MS;
        const a = (i / PUFF_COUNT) * Math.PI * 2 + rand(i) * 0.5;
        const r = (0.03 + 0.09 * smooth(u)) * (0.7 + 0.6 * rand(i + 5));
        fromHer(arrived.x + Math.cos(a) * r, 0.01 + 0.06 * u * rand(i + 9), arrived.z + Math.sin(a) * r * 0.7, s.position);
        const sc = (0.025 + 0.03 * u) * metre;
        s.scale.set(sc, sc, 1);
        s.material.opacity = 0.85 * (1 - u);
      });

      // The board: the farthest box tapped cleanly on each side so far, on this leg.
      const far = (b: StapuBox): number | null => {
        const done = onLeg.filter((a) => a.box === b && a.outcome === 'clean' && l2FiledAt(a) <= t);
        return done.length ? Math.max(...done.map((a) => a.distance)) : null;
      };
      const closed = { side: l2BoxAt(t, standing, 'side').closedFor !== null, cross: l2BoxAt(t, standing, 'cross').closedFor !== null };
      const key = `${standing}${far('side')}${far('cross')}${closed.side}${closed.cross}`;
      if (board && key !== boardKey) { boardKey = key; board.redraw(far('side'), far('cross'), closed); }
      if (board) board.sprite.visible = true;

      const breathe = frame.still ? 1 : 0.8 + 0.2 * Math.sin(t / 380);
      // Card 3: the standing hip, the seat and the front of the thigh, the muscles that lower and steady her.
      const workOn = card === 2 ? smooth(inCard / 400) : 0;
      const hip = jointHer(standing === 'R' ? 'hipR' : 'hipL');
      const knee = jointHer(standing === 'R' ? 'kneeR' : 'kneeL');
      const outward = standing === 'R' ? -1 : 1;
      work.forEach((w, i) => {
        w.visible = workOn > 0.01 && !!hip && !!knee;
        if (!hip || !knee) return;
        if (i === 0) fromHer(hip.x + outward * 0.09, hip.y, hip.z, w.position);
        else if (i === 1) fromHer(hip.x + outward * 0.05, hip.y - 0.06, hip.z - 0.12, w.position);
        else fromHer((hip.x + knee.x) / 2, (hip.y + knee.y) / 2 + 0.02, (hip.z + knee.z) / 2 + 0.07, w.position);
        const sc = (i === 0 ? 0.2 : i === 1 ? 0.24 : 0.22) * metre;
        w.scale.set(sc, sc, 1);
        w.material.opacity = 0.6 * workOn * breathe;
      });

      // Card 5: the plumb line from the standing ankle, just behind her, and the ring at her hips.
      const plumbOn = card === 4 ? smooth(inCard / 400) : 0;
      plumbMat.opacity = 0.75 * plumbOn;
      hipRingMat.opacity = 0.85 * plumbOn;
      plumb.visible = bob.visible = hipRing.visible = plumbOn > 0.01;
      if (plumbOn > 0.01) {
        const zBehind = -0.16;
        const top = 1.3;
        fromHer(court.anchor.x, top / 2 + 0.02, zBehind, plumb.position);
        plumb.scale.set(0.006 * metre, (top - 0.04) * metre, 0.006 * metre);
        fromHer(court.anchor.x, 0.02, zBehind, bob.position);
        bob.scale.set(0.012 * metre, 0.012 * metre, 0.012 * metre);
        const hl = jointHer('hipL'); const hr = jointHer('hipR');
        if (hl && hr) {
          fromHer((hl.x + hr.x) / 2, (hl.y + hr.y) / 2, zBehind, hipRing.position);
          hipRing.rotation.set(0, heading, 0);
          hipRing.scale.set(0.07 * metre, 0.07 * metre, 1);
        }
      }

      // The room's figures. The friends cheer each new farthest reach and lean in at a miss;
      // the champion sweeps the chalk as a box moves out, and looks up and nods when one closes.
      let cheer = 0;
      for (const c of L2_CHEERS) cheer = Math.max(cheer, bump(t, c, 1100));
      let lean = 0;
      for (const a of STAPU_L2_ATTEMPTS) if (a.outcome === 'missed') lean = Math.max(lean, smooth((t - a.reach) / 400) * (1 - smooth((t - a.home - 200) / 400)));
      let sweep = 0;
      let nod = 0;
      for (const a of STAPU_L2_ATTEMPTS) {
        const filed = l2FiledAt(a);
        if (a.next !== null && a.outcome === 'clean') sweep = Math.max(sweep, bump(t, filed, 620));
        if (a.closes) nod = Math.max(nod, bump(t, filed + 150, 1000));
      }
      const set = (k: keyof typeof GOLDEN_PIVOTS, rx: number, ry: number, rz: number, dy = 0): void => {
        const f = figures[k];
        if (!f) return;
        f.o.rotation.set(f.base.x + rx, f.base.y + ry, f.base.z + rz);
        f.o.position.y = f.y + dy;
      };
      set('spoolBody', 0.22 * lean, 0, 0, 0.04 * cheer);
      set('spoolArms', -1.5 * cheer, 0, 0);
      set('bikeBody', 0, 0, -0.18 * lean, 0.02 * cheer);
      set('bikeArm', 0, 0, 2.6 * cheer);
      set('championChalk', 0, 0.9 * sweep, 0);
      set('championHead', -0.35 * nod + 0.22 * Math.sin(Math.min(1, Math.max(0, nod)) * Math.PI * 2) * nod, 0, 0);
    },

    resize(width: number): void {
      if (ctxRef) measure(ctxRef);
      placeBoard(width);
    },
  };
}

/** Level 2's growing court, stone, chalk board, card highlights and the room's reactions. */
export function stapuChampionL2StageProps(): StagePropsFactory {
  return () => stapuL2Props();
}

// ── Level 3: the hop court ─────────────────────────────────────────────
//
// The real stapu at night (`stapu-fx.ts`'s Level 3 section): the centre mark
// where the hopping ankle stands, a box half a leg either side as wide as its
// landing zone, the lit box glowing marigold with a dotted hop-arc and a
// spark running along it, the stone hopping into the box with a chalk puff on
// each landing and rolling home once she is back, the hold dial of twenty
// chalk ticks filling round the box over the two seconds from touchdown and
// turning marigold once she is steady, a chalk star under the box and a burst
// of marigold petals for each clean landing, and a petal shower when a round
// (both boxes) is clean. Card 3 glows on the hopping calf, thigh and seat;
// card 5 rings the free ankle in the air and hangs a plumb line from the
// hopping ankle up through the hips. The court is placed exactly as the
// engine places it (`stapuHopCourt`); she hops to it, it never moves to her.

/** `stapu-hops.ts` `HOP_BOX_LL`. */
export const DEMO_HOP_BOX_LL = 0.5;
/** `stapu-hops.ts` `HOP_ZONE_HALF_LL`. */
export const DEMO_HOP_ZONE_HALF_LL = 0.18;
/** `stapu-hops.ts` `HOP_CENTRE_HALF_LL`. */
export const DEMO_HOP_CENTRE_HALF_LL = 0.15;
/** `stapu-hops.ts` `HOP_READY_MS`. */
export const DEMO_HOP_READY_MS = 400;
/** `stapu-hops.ts` `HOP_LAND_FLOOR_LL`. */
export const DEMO_HOP_LAND_FLOOR_LL = 0.05;
/** `stapu-hops.ts` `HOP_LAND_MS`. */
export const DEMO_HOP_LAND_MS = 80;
/** `stapu-hops.ts` `HOP_HOLD_MS`. */
export const DEMO_HOP_HOLD_MS = 2000;
/** `stapu-hops.ts` `HOP_BACK_MS`. */
export const DEMO_HOP_BACK_MS = 500;
/** `stapu-hops.ts` `EXTRA_HOP_GRACE_MS`. */
export const DEMO_EXTRA_HOP_GRACE_MS = 250;
/** `stapu-hops.ts` `EXTRA_HOP_LIFT_LL`. */
export const DEMO_EXTRA_HOP_LIFT_LL = 0.08;
/** `stapu-hops.ts` `EXTRA_HOP_SHIFT_LL`. */
export const DEMO_EXTRA_HOP_SHIFT_LL = 0.1;
/** `stapu-hops.ts` `STEADY_SPEED_LL_S`. */
export const DEMO_STEADY_SPEED_LL_S = 0.2;
/** `stapu-hops.ts` `STEADY_DRIFT_LL`. */
export const DEMO_STEADY_DRIFT_LL = 0.04;
/** `stapu-hops.ts` `STEADY_HOLD_MS`. */
export const DEMO_STEADY_HOLD_MS = 400;
/** `stapu-fx.ts` `HOP_BOX_W_LL`: a box is as wide as its landing zone. */
export const DEMO_HOP_BOX_W_LL = 2 * DEMO_HOP_ZONE_HALF_LL;
/** `stapu-fx.ts` `HOP_BOX_DEPTH_LL` (drawing only, not exported there). */
export const DEMO_HOP_BOX_DEPTH_LL = 0.3;
/** `stapu-fx.ts` `HOP_TICKS`. */
export const DEMO_HOP_TICKS = 20;

/** The hop boxes are centred this far in front of the ankle: under the middle of her foot. */
export const STAPU_HOP_AHEAD = 0.06;

/** A hop court for one standing leg, in her frame, metres. */
export interface StapuHopCourt {
  readonly standing: StapuSide;
  /** The centre mark: the hopping ankle where it stands. */
  readonly centre: CourtBox;
  readonly boxes: Readonly<Record<StapuHopBox, CourtBox>>;
  /** Signed court position (LL, toward the free side) of each box centre. */
  readonly p: Readonly<Record<StapuHopBox, number>>;
  /** +1 when the free side is her left (+x). */
  readonly own: 1 | -1;
  readonly LL2: number;
  readonly LL: number;
}

/**
 * The hop court the engine draws for `standing`, from the demonstrator's
 * landmarks in the two-foot start (her frame, metres): the centre where the
 * hopping ankle stands, and each box `HOP_BOX_LL` from it in the phone's view.
 */
export function stapuHopCourt(
  lm: { hipL: V3; kneeL: V3; ankleL: V3; hipR: V3; kneeR: V3; ankleR: V3 },
  standing: StapuSide,
): StapuHopCourt {
  const base = stapuCourt(lm, standing);
  const stand = standing === 'R' ? lm.ankleR : lm.ankleL;
  const own: 1 | -1 = standing === 'R' ? 1 : -1;
  const sx = phoneView(stand).x;
  const camZ = STAPU_RIG.hipZ + STAPU_PHONE.distance;
  const z = stand.z + STAPU_HOP_AHEAD;
  const at = (p: number, half: number): CourtBox => ({
    x: phoneX(sx + p * base.LL2 * own, z), z, halfW: half * base.LL2 * (camZ - z), halfD: (DEMO_HOP_BOX_DEPTH_LL * base.LL) / 2,
  });
  return {
    standing,
    centre: at(0, DEMO_HOP_CENTRE_HALF_LL),
    boxes: { free: at(DEMO_HOP_BOX_LL, DEMO_HOP_ZONE_HALF_LL), stand: at(-DEMO_HOP_BOX_LL, DEMO_HOP_ZONE_HALF_LL) },
    p: { free: DEMO_HOP_BOX_LL, stand: -DEMO_HOP_BOX_LL },
    own,
    LL2: base.LL2,
    LL: base.LL,
  };
}

/** When the dial turns marigold: the engine's `steady` (still from the end of the sideways stop, confirmed `STEADY_HOLD_MS` later). */
export const l3SteadyAt = (a: StapuL3Attempt): number => a.hopIn.touchdown + 110 + DEMO_STEADY_HOLD_MS;
/** When the hold ends: `HOP_HOLD_MS` from touchdown. */
export const l3HoldEndAt = (a: StapuL3Attempt): number => a.hopIn.touchdown + DEMO_HOP_HOLD_MS;
/** When the attempt is filed: the foot flat in the centre (80 ms after the toes land) for `HOP_BACK_MS`. */
export const l3FiledAt = (a: StapuL3Attempt): number => a.hopBack.touchdown + 80 + DEMO_HOP_BACK_MS;
/** A round is clean once its standing-side attempt (the second of the pair) is filed clean. */
export const L3_ROUND_CHEERS: readonly number[] = Object.freeze(STAPU_L3_ATTEMPTS.filter((a) => a.box === 'stand').map(l3FiledAt));

/**
 * The lane's mood at clip time `t`: `hush` 0..1 while she holds a landing
 * (the lights stop twinkling, the lamp narrows on the court), `cheer` 0..1 as
 * a round ends clean (bulbs chase, the thali rings, the sparkler flares).
 */
export function stapuL3Mood(t: number): { hush: number; cheer: number } {
  let hush = 0;
  for (const a of STAPU_L3_ATTEMPTS) {
    const t0 = a.hopIn.touchdown; const t1 = l3HoldEndAt(a);
    if (t >= t0 - 300 && t <= t1 + 500) hush = Math.max(hush, smooth((t - t0 + 300) / 300) * (1 - smooth((t - t1) / 500)));
  }
  let cheer = 0;
  for (const c of L3_ROUND_CHEERS) if (t >= c && t < c + 1800) cheer = Math.max(cheer, Math.sin(Math.PI * smooth((t - c) / 1800)));
  return { hush, cheer };
}

/** The chapter (card) a Level 3 clip time is in. */
function l3CardAt(t: number): number {
  let found = 0;
  for (let i = 0; i < STAPU_L3_CHAPTERS.length; i += 1) if (t >= STAPU_L3_CHAPTERS[i].fromMs) found = i;
  return found;
}

/** The leg the court is drawn for at `t`: the attempt under way or next, else the last. */
export function l3LegAt(t: number): StapuSide {
  const next = STAPU_L3_ATTEMPTS.find((a) => t < a.end + 1200);
  return (next ?? STAPU_L3_ATTEMPTS[STAPU_L3_ATTEMPTS.length - 1]).standing;
}

/** A five-point chalk star, white on transparent. */
function chalkStarTexture(): THREE.CanvasTexture | null {
  return canvasTex(128, 128, (g) => {
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 9;
    g.beginPath();
    for (let i = 0; i <= 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 52 : 22;
      const x = 64 + Math.cos(a) * r; const y = 64 + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();
  });
}

/** A marigold petal, tinted by the material. */
function petalTexture(): THREE.CanvasTexture | null {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = 'rgba(255,255,255,1)';
    g.beginPath();
    g.ellipse(32, 32, 26, 14, 0.5, 0, Math.PI * 2);
    g.fill();
  });
}

type HopBoxMesh = { outline: THREE.Mesh; glow: THREE.Mesh; outlineMat: THREE.MeshBasicMaterial; glowMat: THREE.MeshBasicMaterial; stars: THREE.Mesh[] };

const HOP_ARC_DOTS = 9;
const HOP_PETAL_COUNT = 14;
const HOP_SHOWER_COUNT = 26;
const HOP_STONE_ARC_MS = 350;
const HOP_STONE_ROLL_MS = 450;
const HOP_RING_FADE_MS = 900;
const HOP_SPARK_MS = 1100;

function stapuL3Props(): StageProps {
  let ctxRef: PropContext | null = null;
  let parent: THREE.Object3D | null = null;
  const courts: Partial<Record<StapuSide, StapuHopCourt>> = {};
  const marigold = new THREE.Color(STAPU_MARIGOLD);
  const chalk = new THREE.Color(STAPU_CHALK);

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const glowTex = glowTexture();
  const ringTex = chalkRingTexture();
  const starTex = chalkStarTexture();
  const petalTex = petalTexture();

  const makeBox = (seed: number): HopBoxMesh => {
    const outlineMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, color: chalk.clone() });
    const outline = new THREE.Mesh(flat(), outlineMat);
    outline.renderOrder = 2;
    outline.userData.seed = seed;
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false, color: marigold.clone(), blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Mesh(flat(), glowMat);
    glow.renderOrder = 1;
    const stars = Array.from({ length: 5 }, () => {
      const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({ map: starTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false, color: chalk.clone() }));
      m.renderOrder = 3;
      return m;
    });
    return { outline, glow, outlineMat, glowMat, stars };
  };
  const boxes: Record<StapuHopBox, HopBoxMesh> = { free: makeBox(3), stand: makeBox(4) };
  const centre = makeBox(5);

  // The hold dial: twenty chalk ticks round the box.
  const tickMats = Array.from({ length: DEMO_HOP_TICKS }, () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, color: chalk.clone() }));
  const ticks = tickMats.map((m) => { const o = new THREE.Mesh(flat(), m); o.renderOrder = 4; return o; });
  const dialGlowMat = new THREE.MeshBasicMaterial({ map: glowTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false, color: marigold.clone(), blending: THREE.AdditiveBlending });
  const dialGlow = new THREE.Mesh(flat(), dialGlowMat);
  dialGlow.renderOrder = 1;

  // The dotted hop-arc and its spark.
  const dotMat = new THREE.SpriteMaterial({ map: glowTex ?? undefined, color: chalk.clone(), transparent: true, opacity: 0, depthWrite: false, fog: false });
  const dots = Array.from({ length: HOP_ARC_DOTS }, () => { const s = new THREE.Sprite(dotMat); s.renderOrder = 5; return s; });
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex ?? undefined, color: marigold.clone(), transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  spark.renderOrder = 6;

  // The stone.
  const stone = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 20),
    [
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_DARK, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_LIGHT, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ fog: false, color: STAPU_STONE_DARK, roughness: 0.9 }),
    ],
  );
  const puffMat = new THREE.SpriteMaterial({ map: glowTex ?? undefined, color: chalk.clone(), transparent: true, depthWrite: false, fog: false });
  const puffs = Array.from({ length: PUFF_COUNT }, () => { const s = new THREE.Sprite(puffMat.clone()); s.renderOrder = 6; s.visible = false; return s; });

  // Petals: a burst from the box on each clean landing, a shower over the court for a clean round.
  const petal = (): THREE.Sprite => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: petalTex ?? undefined, color: marigold.clone(), transparent: true, opacity: 0, depthWrite: false, fog: false }));
    s.renderOrder = 7;
    s.visible = false;
    return s;
  };
  const burst = Array.from({ length: HOP_PETAL_COUNT }, petal);
  const shower = Array.from({ length: HOP_SHOWER_COUNT }, petal);

  // Card 3: the hopping calf, thigh and seat.
  const work = [0, 1, 2].map(() => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex ?? undefined, color: 0xff9a4a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false,
    }));
    sp.renderOrder = 9;
    return sp;
  });

  // Card 5: the free-ankle ring and the plumb line from the hopping ankle.
  const footRingMat = new THREE.MeshBasicMaterial({ map: ringTex ?? undefined, color: STAPU_MARIGOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const footRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), footRingMat);
  footRing.renderOrder = 9;
  const plumbMat = new THREE.MeshBasicMaterial({ color: STAPU_MARIGOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false });
  const plumb = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), plumbMat);
  plumb.renderOrder = 9;
  const bob = new THREE.Mesh(new THREE.ConeGeometry(1, 2, 12), plumbMat);
  bob.rotation.x = Math.PI;
  bob.renderOrder = 9;
  const hipRingMat = new THREE.MeshBasicMaterial({ map: ringTex ?? undefined, color: STAPU_MARIGOLD, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const hipRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hipRingMat);
  hipRing.renderOrder = 9;

  // The chalk scoreboard, top right: her clean landings on this leg against the champion's.
  let boardYou = -1;
  let boardCap = -1;
  let board: { sprite: THREE.Sprite; redraw: () => void } | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 360;
    c.height = 150;
    const g = c.getContext('2d');
    if (g) {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      sprite.renderOrder = 10;
      board = { sprite, redraw: () => { drawBoard(g, boardYou, boardCap); tex.needsUpdate = true; } };
    }
  }

  const fromHer = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 =>
    ctxRef ? ctxRef.fromCamera(new THREE.Vector3(x / 1.7, y / 1.7, z / 1.7), into) : into.set(x, y, z);
  const toHer = (p: THREE.Vector3): THREE.Vector3 => (ctxRef ? ctxRef.toCamera(p, new THREE.Vector3()).multiplyScalar(1.7) : p.clone());
  const toParent = (w: THREE.Vector3): THREE.Vector3 => (ctxRef?.stage ? ctxRef.stage.worldToLocal(w.clone()) : w.clone());
  const jointHer = (id: JointId): THREE.Vector3 | null => {
    const o = ctxRef?.joint(id);
    return o ? toHer(toParent(o.getWorldPosition(new THREE.Vector3()))) : null;
  };
  let metre = 1;
  let heading = 0;

  const placeBoard = (width: number): void => {
    if (!board || !ctxRef) return;
    const cssW = Math.min(125, width * 0.32);
    const cssH = cssW * (150 / 360);
    ctxRef.rig.pixelToWorld(width - 12 - cssW / 2, 76 + cssH / 2, 0, board.sprite.position);
    board.sprite.scale.set(cssW, cssH, 1);
  };

  const measure = (ctx: PropContext): void => {
    ctxRef = ctx;
    parent = ctx.stage ?? ctx.scene;
    metre = ctx.bodyHeight() / 1.7;
    { const v = fromHer(1, 0, 0).sub(fromHer(0, 0, 0)); heading = Math.atan2(-v.z, v.x); }
    ctx.poseAt(0);
    const lm = {
      hipL: jointHer('hipL'), kneeL: jointHer('kneeL'), ankleL: jointHer('ankleL'),
      hipR: jointHer('hipR'), kneeR: jointHer('kneeR'), ankleR: jointHer('ankleR'),
    };
    if (Object.values(lm).some((v) => !v)) return;
    const l = lm as { hipL: THREE.Vector3; kneeL: THREE.Vector3; ankleL: THREE.Vector3; hipR: THREE.Vector3; kneeR: THREE.Vector3; ankleR: THREE.Vector3 };
    courts.R = stapuHopCourt(l, 'R');
    courts.L = stapuHopCourt(l, 'L');
    const shape = (mesh: HopBoxMesh, cb: CourtBox): void => {
      const tex = chalkBoxTexture(mesh.outline.userData.seed as number, cb.halfW / cb.halfD);
      if (tex) { mesh.outlineMat.map?.dispose(); mesh.outlineMat.map = tex; mesh.outlineMat.needsUpdate = true; }
    };
    shape(boxes.free, courts.R.boxes.free);
    shape(boxes.stand, courts.R.boxes.stand);
    shape(centre, courts.R.centre);
    placeBoard(ctx.rig.viewport.width);
  };

  const layFlat = (m: THREE.Object3D, x: number, z: number, w: number, d: number, lift: number, rot = 0): void => {
    fromHer(x, lift, z, m.position);
    m.rotation.set(0, heading + rot, 0);
    m.scale.set(w * metre, 1, d * metre);
  };

  /** The dusk room's pivots (`DUSK_PIVOTS`) and their rest pose. */
  const lane: Partial<Record<keyof typeof DUSK_PIVOTS, { o: THREE.Object3D; rot: THREE.Euler; pos: THREE.Vector3; scale: THREE.Vector3 }>> = {};
  const opacityOf = (o: THREE.Object3D): { opacity: number } | null => {
    const m = (o as THREE.Mesh | THREE.Sprite).material as THREE.Material | THREE.Material[] | undefined;
    return m && !Array.isArray(m) ? m : null;
  };

  /**
   * The lane reacts (the room's own twinkle and flicker run first, every frame):
   * during a hold the bulbs stop twinkling, the lamp's pool narrows and brightens
   * on the court and the lane round it dims; a clean round brings a cheer: the
   * bulbs chase, the sparkler flares, the thali rings, the champion nods, dadi
   * rocks and the little girl throws her arms up.
   */
  const reactLane = (t: number): void => {
    const { hush, cheer } = stapuL3Mood(t);
    const h = hush * (1 - cheer);
    const c = cheer;
    for (const k of ['swag0', 'swag1', 'swag2'] as const) {
      const g = lane[k]?.o;
      if (!g) continue;
      for (const bulb of g.children) {
        const m = opacityOf(bulb);
        if (!m) continue;
        const i = (bulb.userData.index as number | undefined) ?? 0;
        m.opacity += (0.85 - m.opacity) * h;
        const chase = Math.sin(t / 90 - i * 0.8) > 0 ? 1 : 0.25;
        m.opacity += (chase - m.opacity) * c;
      }
    }
    const pool = lane.lampPool;
    if (pool) {
      pool.o.scale.set(pool.o.scale.x * (1 - 0.22 * h), pool.o.scale.y, pool.o.scale.z * (1 - 0.22 * h));
      const m = opacityOf(pool.o);
      if (m) m.opacity += (1 - m.opacity) * h;
    }
    const dim = lane.hushDim ? opacityOf(lane.hushDim.o) : null;
    if (dim) dim.opacity = 0.6 * h;
    const set = (k: keyof typeof DUSK_PIVOTS, rx = 0, rz = 0, dy = 0): void => {
      const p = lane[k];
      if (!p) return;
      p.o.rotation.set(p.rot.x + rx, p.rot.y, p.rot.z + rz);
      p.o.position.y = p.pos.y + dy;
    };
    const sp = lane.sparkler;
    if (sp) sp.o.scale.copy(sp.scale).multiplyScalar(1 + 0.9 * c);
    set('thali', 0.15 * Math.sin(t / 50) * c, 0.35 * Math.sin(t / 45) * c);
    set('spoonArm', 0.6 * Math.sin(t / 70) * c);
    const glint = lane.thaliGlint ? opacityOf(lane.thaliGlint.o) : null;
    if (glint) glint.opacity = c * Math.abs(Math.sin(t / 60));
    set('championHead', -0.25 * c * Math.abs(Math.sin(t / 260)) - 0.08 * h);
    set('dadiBody', 0.08 * Math.sin(t / 150) * c, 0, 0.015 * c * Math.abs(Math.sin(t / 120)));
    set('girlArmL', 0, 2.4 * c);
    set('girlArmR', 0, -2.4 * c);
    set('girlBody', 0, 0, 0.03 * c * Math.abs(Math.sin(t / 110)));
    set('sparklerBody', 0, 0, 0.02 * c * Math.abs(Math.sin(t / 130)));
  };

  /** Clean landings filed by `t` on its leg, and how many attempts that leg has in the clip. */
  const tally = (t: number, standing: StapuSide): { you: number; cap: number } => {
    const leg = STAPU_L3_ATTEMPTS.filter((a) => a.standing === standing);
    return { you: leg.filter((a) => l3FiledAt(a) <= t).length, cap: leg.length };
  };

  return {
    init(ctx: PropContext): void {
      measure(ctx);
      const p = parent ?? ctx.scene;
      for (const b of [boxes.free, boxes.stand, centre]) { p.add(b.glow, b.outline); for (const s of b.stars) p.add(s); }
      for (const tk of ticks) p.add(tk);
      p.add(dialGlow, spark, stone, footRing, plumb, bob, hipRing);
      for (const d of dots) p.add(d);
      for (const s of [...puffs, ...burst, ...shower, ...work]) p.add(s);
      if (board) ctx.scene.add(board.sprite);
      // The lane's figures and lights (`stapu-lane.ts`'s dusk variant), found by name, with their rest pose.
      for (const [k, name] of Object.entries(DUSK_PIVOTS) as [keyof typeof DUSK_PIVOTS, string][]) {
        const o = ctx.scene.getObjectByName(name) ?? ctx.stage?.getObjectByName(name);
        if (o) lane[k] = { o, rot: o.rotation.clone(), pos: o.position.clone(), scale: o.scale.clone() };
      }
    },

    update(frame: PropFrame): void {
      const t = frame.tMs;
      const card = frame.card ?? l3CardAt(t);
      const ch = STAPU_L3_CHAPTERS[Math.min(STAPU_L3_CHAPTERS.length - 1, card)];
      const inCard = Math.max(0, t - ch.fromMs);
      const standing = l3LegAt(t);
      const court = courts[standing];
      if (!court) return;
      const fade = smooth(inCard / 300);
      const leg = STAPU_L3_ATTEMPTS.filter((a) => a.standing === standing);
      const pulse = frame.still ? 1 : 0.85 + 0.15 * Math.sin(t / 140);
      reactLane(t);

      // The centre mark and the two boxes; the lit one marigold until the attempt is filed.
      const pad = 1 + 36 / 256;
      layFlat(centre.outline, court.centre.x, court.centre.z, court.centre.halfW * 2 * pad, court.centre.halfD * 2 * pad, 0.002);
      centre.outlineMat.opacity = 0.8 * fade;
      centre.glowMat.opacity = 0;
      for (const b of ['free', 'stand'] as const) {
        const cb = court.boxes[b];
        const mesh = boxes[b];
        layFlat(mesh.outline, cb.x, cb.z, cb.halfW * 2 * pad, cb.halfD * 2 * pad, 0.002);
        layFlat(mesh.glow, cb.x, cb.z, cb.halfW * 2.6, cb.halfD * 2.6, 0.0025);
        let lit = 0;
        let flash = 0;
        for (const a of leg) {
          if (a.box !== b) continue;
          const filed = l3FiledAt(a);
          if (t >= a.lit && t < filed) lit = Math.max(lit, smooth((t - a.lit) / 150));
          else if (t >= filed && t < filed + 400) lit = Math.max(lit, 1 - (t - filed) / 400);
          const ft = t - a.hopIn.touchdown;
          if (ft >= 0 && ft < 300) flash = Math.max(flash, 1 - ft / 300);
        }
        mesh.outlineMat.color.copy(chalk).lerp(marigold, lit);
        mesh.outlineMat.opacity = fade * (0.85 + 0.15 * lit);
        mesh.glowMat.opacity = fade * (lit * 0.55 * pulse + flash * 0.45);
        // A chalk star under the box for each clean landing in it on this leg.
        const n = leg.filter((a) => a.box === b && l3HoldEndAt(a) <= t).length;
        mesh.stars.forEach((s, i) => {
          const on = i < n;
          s.visible = on && fade > 0.01;
          if (!on) return;
          const sz = 0.05;
          layFlat(s, cb.x + (i - (n - 1) / 2) * sz * 1.15, cb.z + cb.halfD + 0.05, sz, sz, 0.003);
          (s.material as THREE.MeshBasicMaterial).opacity = 0.85 * fade;
        });
      }

      // The attempt under way.
      const cur = leg.find((a) => t >= a.lit && t < a.end) ?? null;

      // The dotted hop-arc and its spark: lit until she takes off.
      const arcOn = cur && t < cur.hopIn.takeoff ? smooth((t - cur.lit) / 200) * fade : 0;
      dotMat.opacity = 0.75 * arcOn;
      spark.visible = arcOn > 0.01;
      if (cur && arcOn > 0.01) {
        const to = court.boxes[cur.box];
        const arcAt = (u: number): THREE.Vector3 => fromHer(court.centre.x + (to.x - court.centre.x) * u, 0.02 + 0.2 * 4 * u * (1 - u), court.centre.z + (to.z - court.centre.z) * u);
        dots.forEach((d, i) => {
          d.position.copy(arcAt((i + 1) / (HOP_ARC_DOTS + 1)));
          d.scale.set(0.018 * metre, 0.018 * metre, 1);
          d.visible = true;
        });
        const u = frame.still ? 0.5 : ((t - cur.lit) % HOP_SPARK_MS) / HOP_SPARK_MS;
        spark.position.copy(arcAt(u));
        spark.scale.set(0.06 * metre, 0.06 * metre, 1);
        spark.material.opacity = 0.9 * arcOn;
      } else for (const d of dots) d.visible = false;

      // The hold dial round the box, from touchdown; marigold once steady.
      const holdA = leg.find((a) => t >= a.hopIn.touchdown && t < l3HoldEndAt(a) + HOP_RING_FADE_MS) ?? null;
      if (holdA) {
        const cb = court.boxes[holdA.box];
        const prog = Math.min(1, (t - holdA.hopIn.touchdown) / DEMO_HOP_HOLD_MS);
        const after = Math.max(0, t - l3HoldEndAt(holdA));
        const out = 1 - after / HOP_RING_FADE_MS;
        const steady = t >= l3SteadyAt(holdA);
        const filled = Math.ceil(prog * DEMO_HOP_TICKS);
        const rx = cb.halfW + 0.07;
        const rz = cb.halfD + 0.06;
        ticks.forEach((tk, i) => {
          const a = -Math.PI / 2 + (i / DEMO_HOP_TICKS) * Math.PI * 2;
          const on = i < filled;
          const r = on ? 1.1 : 1.05;
          // Ticks round an ellipse on the floor, pointing outward, starting at the far side and running clockwise as seen from above.
          const x = cb.x + Math.cos(a) * rx * r;
          const z = cb.z - Math.sin(a) * rz * r;
          layFlat(tk, x, z, on ? 0.016 : 0.01, on ? 0.06 : 0.04, 0.003, Math.PI / 2 - a);
          tk.visible = true;
          tickMats[i].color.copy(on && steady ? marigold : chalk);
          tickMats[i].opacity = (on ? 0.95 : 0.25) * out * fade;
        });
        layFlat(dialGlow, cb.x, cb.z, rx * 2.4, rz * 2.4, 0.0028);
        dialGlowMat.opacity = steady ? 0.35 * out * fade : 0;
      } else {
        for (const tk of ticks) tk.visible = false;
        dialGlowMat.opacity = 0;
      }

      // The stone: at home in front of the centre mark; it hops into the box as she lands,
      // and rolls home once she is back in the centre.
      const home = { x: court.centre.x, z: court.centre.z + court.centre.halfD + 0.09 };
      let sx = home.x; let sy = 0.007; let sz = home.z;
      let arrived: { t: number; x: number; z: number } | null = null;
      for (const a of leg) {
        const into = a.hopIn.touchdown + 80;
        if (t < into) continue;
        const cb = court.boxes[a.box];
        const target = { x: cb.x, z: cb.z + cb.halfD + 0.09 };
        const backAt = a.hopBack.touchdown + 80;
        if (t < backAt) {
          const u = Math.min(1, (t - into) / HOP_STONE_ARC_MS);
          sx = home.x + (target.x - home.x) * u;
          sz = home.z + (target.z - home.z) * u;
          sy = 0.007 + 0.12 * 4 * u * (1 - u);
          arrived = { t: into + HOP_STONE_ARC_MS, x: target.x, z: target.z };
        } else {
          const u = smooth((t - backAt) / HOP_STONE_ROLL_MS);
          sx = target.x + (home.x - target.x) * u;
          sz = target.z + (home.z - target.z) * u;
          sy = 0.007;
        }
      }
      fromHer(sx, sy, sz, stone.position);
      stone.scale.set(0.034 * metre, 0.012 * metre, 0.028 * metre);
      stone.visible = fade > 0.01;
      const age = arrived ? t - arrived.t : Infinity;
      puffs.forEach((s, i) => {
        const on = age >= 0 && age < PUFF_MS && !!arrived;
        s.visible = on;
        if (!on || !arrived) return;
        const u = age / PUFF_MS;
        const a = (i / PUFF_COUNT) * Math.PI * 2 + rand(i) * 0.5;
        const r = (0.03 + 0.09 * smooth(u)) * (0.7 + 0.6 * rand(i + 5));
        fromHer(arrived.x + Math.cos(a) * r, 0.01 + 0.06 * u * rand(i + 9), arrived.z + Math.sin(a) * r * 0.7, s.position);
        const sc = (0.025 + 0.03 * u) * metre;
        s.scale.set(sc, sc, 1);
        s.material.opacity = 0.85 * (1 - u);
      });

      // A burst of petals from the box as a clean hold ends.
      const burstA = leg.find((a) => t >= l3HoldEndAt(a) && t < l3HoldEndAt(a) + HOP_RING_FADE_MS) ?? null;
      burst.forEach((s, i) => {
        s.visible = !!burstA;
        if (!burstA) return;
        const cb = court.boxes[burstA.box];
        const u = (t - l3HoldEndAt(burstA)) / HOP_RING_FADE_MS;
        const a = (i / HOP_PETAL_COUNT) * Math.PI * 2 + rand(i + 31) * 0.4;
        const r = (0.08 + 0.3 * smooth(u)) * (0.6 + 0.6 * rand(i + 17));
        fromHer(cb.x + Math.cos(a) * r, Math.max(0.01, 0.03 + 0.5 * u - 0.6 * u * u + 0.05 * rand(i)), cb.z + Math.sin(a) * r * 0.5, s.position);
        const sc = 0.035 * metre;
        s.scale.set(sc, sc * 0.7, 1);
        s.material.rotation = a + u * 3;
        s.material.opacity = 0.95 * (1 - u);
      });

      // A round clean: petals shower over the court.
      let showerAt: number | null = null;
      for (const c of L3_ROUND_CHEERS) if (t >= c && t < c + 1800) showerAt = c;
      shower.forEach((s, i) => {
        s.visible = showerAt !== null;
        if (showerAt === null) return;
        const u = (t - showerAt) / 1800;
        const x0 = court.centre.x + (rand(i + 50) - 0.5) * 1.6;
        const fall = Math.max(0.01, 1.9 - 1.6 * u - 0.2 * rand(i + 60));
        fromHer(x0 + 0.05 * Math.sin(u * 9 + i), fall, court.centre.z - 0.2 + rand(i + 70) * 0.5, s.position);
        const sc = 0.04 * metre;
        s.scale.set(sc, sc * 0.7, 1);
        s.material.rotation = u * 6 + i;
        s.material.opacity = 0.95 * Math.min(1, (1 - u) * 3);
      });

      // The scoreboard.
      const { you, cap } = tally(t, standing);
      if (board && (you !== boardYou || cap !== boardCap)) {
        boardYou = you;
        boardCap = cap;
        board.redraw();
      }
      if (board) board.sprite.visible = true;

      const breathe = frame.still ? 1 : 0.8 + 0.2 * Math.sin(t / 380);
      const st = standing;
      const fr: StapuSide = st === 'R' ? 'L' : 'R';
      // Card 3: the hopping calf (behind the shin), the front of the thigh, and the seat.
      const workOn = card === 2 ? smooth(inCard / 400) : 0;
      const hip = jointHer(`hip${st}` as JointId);
      const knee = jointHer(`knee${st}` as JointId);
      const ankle = jointHer(`ankle${st}` as JointId);
      work.forEach((w, i) => {
        w.visible = workOn > 0.01 && !!hip && !!knee && !!ankle;
        if (!hip || !knee || !ankle) return;
        if (i === 0) fromHer((knee.x + ankle.x) / 2, (knee.y + ankle.y) / 2 + 0.06, (knee.z + ankle.z) / 2 - 0.05, w.position);
        else if (i === 1) fromHer((hip.x + knee.x) / 2, (hip.y + knee.y) / 2, (hip.z + knee.z) / 2 + 0.06, w.position);
        else fromHer(hip.x + (st === 'R' ? -0.03 : 0.03), hip.y - 0.06, hip.z - 0.12, w.position);
        const sc = (i === 2 ? 0.24 : 0.18) * metre;
        w.scale.set(sc, sc, 1);
        w.material.opacity = 0.6 * workOn * breathe;
      });

      // Card 5: the free ankle ringed in the air, and the plumb line from the hopping ankle through the hips.
      const markOn = card === 4 ? smooth(inCard / 400) : 0;
      footRingMat.opacity = 0.9 * markOn;
      plumbMat.opacity = 0.75 * markOn;
      hipRingMat.opacity = 0.85 * markOn;
      footRing.visible = plumb.visible = bob.visible = hipRing.visible = markOn > 0.01;
      if (markOn > 0.01) {
        const fa = jointHer(`ankle${fr}` as JointId);
        if (fa) {
          fromHer(fa.x, fa.y - 0.02, fa.z + 0.1, footRing.position);
          footRing.rotation.set(0, heading, 0);
          footRing.scale.set(0.16 * metre, 0.16 * metre, 1);
        }
        const zBehind = -0.16;
        const top = 1.3;
        const ax = ankle ? ankle.x : court.centre.x;
        fromHer(ax, top / 2 + 0.02, zBehind, plumb.position);
        plumb.scale.set(0.006 * metre, (top - 0.04) * metre, 0.006 * metre);
        fromHer(ax, 0.02, zBehind, bob.position);
        bob.scale.set(0.012 * metre, 0.012 * metre, 0.012 * metre);
        const hl = jointHer('hipL'); const hr = jointHer('hipR');
        if (hl && hr) {
          fromHer((hl.x + hr.x) / 2, (hl.y + hr.y) / 2, zBehind, hipRing.position);
          hipRing.rotation.set(0, heading, 0);
          hipRing.scale.set(0.07 * metre, 0.07 * metre, 1);
        }
      }
    },

    resize(width: number): void {
      if (ctxRef) measure(ctxRef);
      placeBoard(width);
    },
  };
}

/** Level 3's hop court, stone, hold dial, petals, chalk board and card highlights. */
export function stapuChampionL3StageProps(): StagePropsFactory {
  return () => stapuL3Props();
}
