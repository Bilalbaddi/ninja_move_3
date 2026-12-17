/**
 * Tea Garden of Darjeeling Level 1's props: what the playing screen draws
 * round the player, drawn round the demonstrator in the game's own colours
 * (`src/lib/tea-garden/tea-palette.ts`), placed off her real pose.
 *
 *   sprigs   "two leaves and a bud" on the bushes' tables either side, where
 *            her fingertips close at the pluck (measured off the clip, so the
 *            hand and the leaves always meet). They glow gold from the call
 *            (the game: "Leaves glow on a bush to my left or right") until
 *            the sprig comes away in her fingers, a sparkle as it does
 *   held     the sprig in her fingers from the snap to the toss, between the
 *            thumb and the index finger, pointing out of the pinch
 *   toss     at the toss the leaves fly back over her shoulder into the
 *            basket's mouth, a little puff of leaves where they land
 *   basket   a woven bamboo doko on her back, its straps over her shoulders,
 *            following a third of the turn of her shoulders (it rests on her
 *            back and hips); the leaves heap up in it with each clean pluck
 *   feet     the ring round her feet the camera check fills (where they must
 *            stay); it glows steady, brighter on the "keep your feet still"
 *            card, and never breaks: every pluck here is clean
 *   tally    a small estate label at the top left: ten leaf pips, one lit for
 *            each pluck in the basket (the cuts carry the game's count)
 *
 * Everything is a function of the clip's time; a card scrubbed or replayed
 * draws the same picture. Nothing re-poses the body after `init`.
 */

import * as THREE from 'three';

import {
  BAMBOO, BAMBOO_DARK, CREAM, FLUSH, FLUSH_BRIGHT, FOIL_GOLD, LABEL_GREEN, LEAF_GOLD, TEA, TEA_DEEP, TEA_LIGHT,
} from '@/lib/tea-garden/tea-palette';

import type { PropContext, PropFrame, StagePropsFactory } from '../stage-props';
import {
  TEA_L1_MOMENTS, TEA_L1_PLUCKS, teaBasketAt, type TeaPluckBeat, type TeaSide,
} from '../clips/tea-garden-darjeeling-l1';

/** The clip times a level's props read: its plucks, the camera check's ring, the basket's count, the feet card. */
export interface TeaPropsTimeline {
  readonly plucks: readonly TeaPluckBeat[];
  readonly intro: { readonly ringFrom: number; readonly ringTo: number };
  readonly basketAt: (t: number) => number;
  /** The card on which the feet ring pulses gold. */
  readonly feetCard: number;
}

const TEA_L1_TIMELINE: TeaPropsTimeline = {
  plucks: TEA_L1_PLUCKS, intro: TEA_L1_MOMENTS.intro, basketAt: teaBasketAt, feetCard: 3,
};

// ── The basket, in her frame (metres): the doko hangs on her back ──

/** Her chest turns about this vertical line (`Bip01_Spine2`), and so does the basket, by `FOLLOW` of the turn. */
export const PIVOT_Z = 0.1498;
export const FOLLOW = 0.3;
/** The doko: bottom and rim, centre heights and depths (behind her back), radii; its axis leans back a little. */
export const DOKO = Object.freeze({ bottomY: 0.78, bottomZ: -0.19, rimY: 1.4, rimZ: -0.25, rBottom: 0.12, rRim: 0.25 });
const DOKO_H = DOKO.rimY - DOKO.bottomY;
const DOKO_TILT = Math.atan2(DOKO.rimZ - DOKO.bottomZ, DOKO_H);

// ── Small helpers ──

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** 0 before `a`, up to 1 over `fade`, 1 until `b`, down to 0 over `fade`. */
function hump(t: number, a: number, b: number, fade: number): number {
  if (t <= a || t >= b) return 0;
  return Math.min(smooth((t - a) / fade), smooth((b - t) / fade));
}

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

function glowTexture(rgb: string): THREE.CanvasTexture | null {
  const k = canvasOf(64, 64);
  if (!k) return null;
  const grad = k.g.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0, `rgba(${rgb},0.95)`);
  grad.addColorStop(0.4, `rgba(${rgb},0.38)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  k.g.fillStyle = grad;
  k.g.fillRect(0, 0, 64, 64);
  return texOf(k.c);
}

function rgbOf(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/** The woven bamboo of the doko: diagonal strips over and under, warm in the light. */
function weaveTexture(): THREE.CanvasTexture | null {
  const k = canvasOf(128, 128);
  if (!k) return null;
  const { g } = k;
  g.fillStyle = BAMBOO_DARK;
  g.fillRect(0, 0, 128, 128);
  const strip = (dir: 1 | -1, shade: string): void => {
    g.strokeStyle = shade;
    g.lineWidth = 9;
    for (let i = -128; i <= 256; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + dir * 128, 128);
      g.stroke();
    }
  };
  strip(1, BAMBOO);
  g.globalAlpha = 0.85;
  strip(-1, '#B48E50');
  g.globalAlpha = 1;
  // The over-and-under: every other crossing, the first strip back on top.
  g.strokeStyle = BAMBOO;
  g.lineWidth = 9;
  for (let i = -128; i <= 256; i += 32) {
    for (let j = 0; j < 128; j += 32) {
      g.beginPath();
      g.moveTo(i + j - 4, j - 4);
      g.lineTo(i + j + 4, j + 4);
      g.stroke();
    }
  }
  g.globalAlpha = 0.18;
  g.fillStyle = '#000';
  for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 128, 2);
  g.globalAlpha = 1;
  const t = texOf(k.c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 3);
  return t;
}

/** Fresh leaves heaped in the basket. */
function leafHeapTexture(): THREE.CanvasTexture | null {
  const k = canvasOf(128, 128);
  if (!k) return null;
  const { g } = k;
  g.fillStyle = TEA_DEEP;
  g.fillRect(0, 0, 128, 128);
  let s = 7;
  const r = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 220; i += 1) {
    g.fillStyle = [TEA, TEA_LIGHT, FLUSH, FLUSH_BRIGHT][Math.floor(r() * 4)];
    g.save();
    g.translate(r() * 128, r() * 128);
    g.rotate(r() * Math.PI);
    g.beginPath();
    g.ellipse(0, 0, 6 + r() * 4, 2.5 + r() * 1.5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const t = texOf(k.c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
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

// ── The sprig: two leaves and a bud ──

interface Sprig {
  group: THREE.Group;
  leafMat: THREE.MeshStandardMaterial;
}

/** A tea leaf: pointed oval, a little cupped, its base at the origin, along +Y. */
function leafGeometry(len: number, wid: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(wid * 0.9, len * 0.2, wid * 0.7, len * 0.75, 0, len);
  shape.bezierCurveTo(-wid * 0.7, len * 0.75, -wid * 0.9, len * 0.2, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 8);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    pos.setZ(i, (x * x) / (wid * 1.4));
  }
  geo.computeVertexNormals();
  return geo;
}

/** About 7 cm tall, its base at the origin, standing up +Y. */
function buildSprig(): Sprig {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(TEA_LIGHT), roughness: 0.6 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(FLUSH), emissive: new THREE.Color(FLUSH_BRIGHT), emissiveIntensity: 0.15,
    roughness: 0.45, side: THREE.DoubleSide,
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.003, 0.058, 6), stemMat);
  stem.position.y = 0.029;
  group.add(stem);
  const leaf = leafGeometry(0.044, 0.019);
  for (const [y, yaw, tip] of [[0.026, 0, 0.75], [0.04, Math.PI, 0.6]] as const) {
    const m = new THREE.Mesh(leaf, leafMat);
    m.position.y = y;
    m.rotation.set(0, yaw, -tip);
    group.add(m);
  }
  const bud = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.03, 8), new THREE.MeshStandardMaterial({
    color: new THREE.Color(FLUSH_BRIGHT), emissive: new THREE.Color(FLUSH_BRIGHT), emissiveIntensity: 0.25, roughness: 0.5,
  }));
  bud.position.y = 0.07;
  group.add(bud);
  return { group, leafMat };
}

// ── The layer ──

interface TossPath {
  from: THREE.Vector3;
  mid: THREE.Vector3;
  to: THREE.Vector3;
}

export function teaGardenDarjeelingL1StageProps(timeline: TeaPropsTimeline = TEA_L1_TIMELINE): StagePropsFactory {
  const { plucks, intro, basketAt, feetCard: feetCardAt } = timeline;
  return () => {
    let ctxRef: PropContext | null = null;
    let parent: THREE.Object3D | null = null;
    let bodyH = 1;
    let floorY = 0;
    let metre = 1 / 1.7;

    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const v3 = new THREE.Vector3();
    const qa = new THREE.Quaternion();
    const qb = new THREE.Quaternion();
    const UP = new THREE.Vector3(0, 1, 0);
    const FWD = new THREE.Vector3(0, 0, 1);

    /** Her frame (metres) to stage space: she is never turned (on one leg her hips shift a little; the basket follows them). */
    const her = (x: number, y: number, z: number, into: THREE.Vector3): THREE.Vector3 => into.set(x * metre, floorY + y * metre, z * metre);
    const toHer = (p: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 => into.set(p.x / metre, (p.y - floorY) / metre, p.z / metre);
    const toStage = (w: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 => {
      into.copy(w);
      return ctxRef?.stage ? ctxRef.stage.worldToLocal(into) : into;
    };
    const boneStage = (name: string, into: THREE.Vector3): boolean => {
      const o = ctxRef?.bone(name);
      if (!o) return false;
      toStage(o.getWorldPosition(v3), into);
      return true;
    };
    const boneQuatStage = (name: string, into: THREE.Quaternion): boolean => {
      const o = ctxRef?.bone(name);
      if (!o) return false;
      o.getWorldQuaternion(into);
      if (ctxRef?.stage) into.premultiply(ctxRef.stage.getWorldQuaternion(qb).invert());
      return true;
    };
    const finger = (side: TeaSide, n: string): string => `Bip01_${side === 'left' ? 'L' : 'R'}_Finger${n}`;
    /** The pinch, her frame: between the thumb's tip and the index finger's. */
    const pinchHer = (side: TeaSide, into: THREE.Vector3): boolean => {
      if (!boneStage(finger(side, '02'), v1) || !boneStage(finger(side, '12'), v2)) return false;
      toHer(v1.add(v2).multiplyScalar(0.5), into);
      return true;
    };

    // ── Sprigs ──
    const sprigs: Record<TeaSide, Sprig> = { left: buildSprig(), right: buildSprig() };
    const held = buildSprig();
    const sprigAt: Record<TeaSide, THREE.Vector3> = { left: new THREE.Vector3(0.535, 0.9, 0.24), right: new THREE.Vector3(-0.535, 0.9, 0.24) };
    const glowGold = glowTexture(rgbOf(LEAF_GOLD));
    const glowGreen = glowTexture(rgbOf(FLUSH_BRIGHT));
    const halo = (tex: THREE.Texture | null): THREE.Sprite => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex ?? undefined, color: tex ? 0xffffff : 0xf5d36b, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      }));
      s.renderOrder = 5;
      return s;
    };
    const halos: Record<TeaSide, THREE.Sprite> = { left: halo(glowGold), right: halo(glowGold) };
    const sparks: THREE.Sprite[] = Array.from({ length: 9 }, () => halo(glowGold));
    const puffs: THREE.Sprite[] = Array.from({ length: 7 }, () => halo(glowGreen));
    /** Where each pluck's leaves leave the hand and land, her frame, measured at `init`. */
    const toss = new Map<number, TossPath>();

    // ── The basket ──
    const basketRoot = new THREE.Group();
    const doko = new THREE.Group();
    basketRoot.add(doko);
    const weave = weaveTexture();
    const wickerMat = new THREE.MeshStandardMaterial({
      map: weave ?? undefined, color: weave ? 0xffffff : new THREE.Color(BAMBOO), roughness: 0.9, side: THREE.DoubleSide,
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(BAMBOO_DARK), roughness: 0.75 });
    {
      const profile: THREE.Vector2[] = [];
      for (let i = 0; i <= 12; i += 1) {
        const u = i / 12;
        // A doko widens fast near the bottom, then nearly straight to the rim.
        profile.push(new THREE.Vector2(DOKO.rBottom + (DOKO.rRim - DOKO.rBottom) * Math.pow(u, 0.8), u * DOKO_H));
      }
      const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), wickerMat);
      doko.add(body);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(DOKO.rRim, 0.013, 6, 36), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = DOKO_H;
      doko.add(rim);
      for (const f of [0.33, 0.66]) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(DOKO.rBottom + (DOKO.rRim - DOKO.rBottom) * Math.pow(f, 0.8) + 0.004, 0.006, 4, 32), rimMat,
        );
        band.rotation.x = Math.PI / 2;
        band.position.y = f * DOKO_H;
        doko.add(band);
      }
      // The square foot it stands on when it is set down.
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.2), rimMat);
      foot.position.y = -0.008;
      doko.add(foot);
    }
    const heapTex = leafHeapTexture();
    const heap = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: heapTex ?? undefined, color: heapTex ? 0xffffff : new THREE.Color(TEA), roughness: 0.7 }),
    );
    doko.add(heap);

    // The straps: two flat ribbons, from the rim over each shoulder to her chest.
    const STRAP_N = 14;
    const strapMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#6E3B24'), roughness: 0.85, side: THREE.DoubleSide });
    const strap = (): THREE.Mesh => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((STRAP_N + 1) * 2 * 3), 3));
      const idx: number[] = [];
      for (let i = 0; i < STRAP_N; i += 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      geo.setIndex(idx);
      const m = new THREE.Mesh(geo, strapMat);
      m.frustumCulled = false;
      return m;
    };
    const straps: Record<TeaSide, THREE.Mesh> = { left: strap(), right: strap() };
    /** The strap's points on her body, in the chest bone's own frame (measured at rest), per side. */
    const strapLocal: Record<TeaSide, THREE.Vector3[]> = { left: [], right: [] };
    const chestRestInv = new THREE.Quaternion();
    /** Her chest at rest, her frame: the basket rides with it when her hips shift over a standing foot. */
    const chestRest = new THREE.Vector3();
    const chestMat = new THREE.Matrix4();
    const chestMatInv = new THREE.Matrix4();
    const stageInv = new THREE.Matrix4();
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);

    // ── The feet ring ──
    const RING_N = 44;
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(LEAF_GOLD), transparent: true, opacity: 0, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const ringRoot = new THREE.Group();
    const ringBits: THREE.Mesh[] = [];
    {
      const seg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      for (let i = 0; i < RING_N; i += 1) {
        const a = (i / RING_N) * Math.PI * 2 - Math.PI / 2;
        const m = new THREE.Mesh(seg, ringMat);
        m.position.set(Math.cos(a) * 0.19, 0.008, 0.12 + Math.sin(a) * 0.14);
        m.rotation.y = -a;
        m.scale.set(0.012, 1, 0.024);
        m.renderOrder = 2;
        ringRoot.add(m);
        ringBits.push(m);
      }
    }

    // ── The tally ──
    let tallyN = -1;
    const tally = canvasSprite(400, 128, (g) => {
      g.fillStyle = LABEL_GREEN;
      g.beginPath();
      g.roundRect(4, 4, 392, 120, 22);
      g.fill();
      g.strokeStyle = FOIL_GOLD;
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(12, 12, 376, 104, 16);
      g.stroke();
      g.fillStyle = CREAM;
      g.font = "600 30px Georgia, 'Times New Roman', serif";
      g.textBaseline = 'middle';
      g.fillText('Basket', 30, 44);
      g.fillStyle = FOIL_GOLD;
      g.font = "italic 22px Georgia, 'Times New Roman', serif";
      g.fillText('two leaves and a bud', 150, 46);
      const n = Math.max(0, tallyN);
      for (let i = 0; i < 10; i += 1) {
        const x = 40 + i * 34;
        const y = 90;
        g.save();
        g.translate(x, y);
        g.rotate(-0.6);
        g.beginPath();
        g.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2);
        g.fillStyle = i < n ? FLUSH : 'rgba(251,245,230,0.16)';
        g.fill();
        if (i < n) {
          g.strokeStyle = TEA_DEEP;
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(-11, 0);
          g.lineTo(11, 0);
          g.stroke();
        }
        g.restore();
      }
    });

    const placeTally = (): void => {
      if (!tally || !ctxRef) return;
      const cssW = 156;
      const cssH = cssW * (128 / 400);
      ctxRef.rig.pixelToWorld(16 + cssW / 2, 84 + cssH / 2, 0, tally.sprite.position);
      tally.sprite.scale.set(cssW, cssH, 1);
    };

    /** The basket's mouth, her frame, with the chest turned `yaw` degrees. */
    const mouthAt = (yaw: number, into: THREE.Vector3): THREE.Vector3 => {
      const a = THREE.MathUtils.degToRad(yaw * FOLLOW);
      const z = DOKO.rimZ - PIVOT_Z;
      return into.set(z * Math.sin(a), DOKO.rimY - 0.04, PIVOT_Z + z * Math.cos(a));
    };

    /** How far her chest is turned now, degrees, positive toward her left. */
    const chestYaw = (): number => {
      if (!boneQuatStage('Bip01_Spine2', qa)) return 0;
      qa.multiply(chestRestInv);
      v1.copy(FWD).applyQuaternion(qa);
      return THREE.MathUtils.radToDeg(Math.atan2(v1.x, v1.z));
    };

    const measure = (ctx: PropContext): void => {
      ctxRef = ctx;
      parent = ctx.stage ?? ctx.scene;
      bodyH = ctx.bodyHeight();
      floorY = ctx.floorY();
      metre = bodyH / 1.7;
      // Standing, at rest: the chest's own frame, for the turn and the straps.
      ctx.poseAt(0);
      boneQuatStage('Bip01_Spine2', qa);
      chestRestInv.copy(qa).invert();
      if (boneStage('Bip01_Spine2', v1)) toHer(v1, chestRest);
      const chest = ctx.bone('Bip01_Spine2');
      if (chest) {
        chestMat.copy(chest.matrixWorld);
        if (ctx.stage) chestMat.premultiply(new THREE.Matrix4().copy(ctx.stage.matrixWorld).invert());
        chestMatInv.copy(chestMat).invert();
      }
      for (const side of ['left', 'right'] as const) {
        const k = side === 'left' ? 1 : -1;
        strapLocal[side] = [
          [0.135, 1.425, 0.03], [0.13, 1.455, 0.11], [0.112, 1.36, 0.235], [0.1, 1.27, 0.258],
        ].map(([x, y, z]) => her(x * k, y, z, new THREE.Vector3()).applyMatrix4(chestMatInv));
      }
      // Where her fingertips close on each side's sprig, and each pluck's toss.
      for (const p of plucks) {
        ctx.poseAt(p.leaves);
        const at = new THREE.Vector3();
        if (pinchHer(p.side, at)) sprigAt[p.side].set(at.x, 0.9, at.z);
        ctx.poseAt(p.release);
        const from = new THREE.Vector3();
        if (!pinchHer(p.side, from)) continue;
        const to = mouthAt(chestYaw(), new THREE.Vector3());
        to.x += (p.side === 'left' ? 1 : -1) * 0.05;
        const mid = from.clone().lerp(to, 0.5);
        mid.y = Math.max(from.y, to.y) + 0.12;
        toss.set(p.n, { from, mid, to });
      }
      // The world poses the body again for the first frame; nothing to restore.
    };

    const placeSprig = (s: Sprig, side: TeaSide): void => {
      const p = sprigAt[side];
      her(p.x, p.y, p.z, s.group.position);
      s.group.scale.setScalar(metre);
      s.group.rotation.set(0, side === 'left' ? 0.5 : -0.5, (side === 'left' ? -1 : 1) * 0.12);
    };

    return {
      init(ctx: PropContext): void {
        measure(ctx);
        const p = parent ?? ctx.scene;
        p.add(sprigs.left.group, sprigs.right.group, held.group, halos.left, halos.right, basketRoot, ringRoot, straps.left, straps.right);
        for (const s of [...sparks, ...puffs]) p.add(s);
        held.group.visible = false;
        if (tally) ctx.scene.add(tally.sprite);
        placeTally();
      },

      update(frame: PropFrame): void {
        const ctx = ctxRef;
        if (!ctx) return;
        const t = frame.tMs;
        const card = frame.card ?? 0;
        bodyH = ctx.bodyHeight();
        floorY = ctx.floorY();
        metre = bodyH / 1.7;
        const live = frame.still ? 0 : t;

        // ── The sprigs on the bushes, and their glow ──
        for (const side of ['left', 'right'] as const) {
          const s = sprigs[side];
          placeSprig(s, side);
          const p = plucks.find((q) => q.side === side && t >= q.call - 250 && t < q.snap) ?? null;
          s.group.visible = p !== null;
          const g = p ? hump(t, p.call - 250, p.snap + 60, 260) : 0;
          const pulse = 0.85 + 0.15 * Math.sin(live / 260);
          // On one leg, steady: "Two leaves and a bud" glow brighter.
          const steady = p?.oneLeg ? hump(t, p.oneLeg[0], p.oneLeg[1], 300) : 0;
          s.leafMat.emissiveIntensity = 0.15 + 0.9 * g * pulse * (1 + 0.5 * steady);
          const h = halos[side];
          h.visible = g > 0.01;
          if (h.visible) {
            const sp = sprigAt[side];
            her(sp.x, sp.y + 0.045, sp.z, h.position);
            h.scale.setScalar(0.26 * metre * (0.92 + 0.08 * pulse) * (1 + 0.35 * steady));
            (h.material as THREE.SpriteMaterial).opacity = 0.9 * g;
          }
        }

        // ── The sparkle as the sprig comes away ──
        const snapP = plucks.find((q) => t >= q.snap && t < q.snap + 650) ?? null;
        sparks.forEach((s, i) => {
          if (!snapP) { s.visible = false; return; }
          const u = (t - snapP.snap) / 650;
          const a = (i / sparks.length) * Math.PI * 2 + 0.4;
          const sp = sprigAt[snapP.side];
          her(sp.x + Math.cos(a) * 0.09 * smooth(u), sp.y + 0.05 + Math.sin(a) * 0.07 * smooth(u) + 0.03 * u, sp.z + 0.02, s.position);
          s.scale.setScalar(0.05 * metre * (1 - 0.5 * u));
          (s.material as THREE.SpriteMaterial).opacity = 0.95 * (1 - u);
          s.visible = true;
        });

        // ── The sprig in her fingers, then the toss ──
        const inHand = plucks.find((q) => t >= q.snap && t < q.release) ?? null;
        const flying = plucks.find((q) => t >= q.release && t < q.inBasket) ?? null;
        held.group.visible = false;
        if (inHand && pinchHer(inHand.side, v1)) {
          her(v1.x, v1.y, v1.z, held.group.position);
          // Out of the pinch, along the fingers.
          const hand = inHand.side === 'left' ? 'Bip01_L_Hand' : 'Bip01_R_Hand';
          if (boneStage(hand, v2) && boneStage(finger(inHand.side, '22'), v3)) {
            v3.sub(v2).normalize();
            held.group.quaternion.setFromUnitVectors(UP, v3);
          }
          held.group.scale.setScalar(metre);
          held.leafMat.emissiveIntensity = 0.35;
          held.group.visible = true;
        } else if (flying) {
          const path = toss.get(flying.n);
          if (path) {
            const u = smooth((t - flying.release) / (flying.inBasket - flying.release));
            const a = path.from;
            const b = path.mid;
            const c = path.to;
            her(
              (1 - u) * (1 - u) * a.x + 2 * u * (1 - u) * b.x + u * u * c.x,
              (1 - u) * (1 - u) * a.y + 2 * u * (1 - u) * b.y + u * u * c.y,
              (1 - u) * (1 - u) * a.z + 2 * u * (1 - u) * b.z + u * u * c.z,
              held.group.position,
            );
            held.group.rotation.set(u * 5.5, u * 2, (flying.side === 'left' ? 1 : -1) * u * 3);
            held.group.scale.setScalar(metre * (1 - 0.25 * u));
            held.leafMat.emissiveIntensity = 0.35;
            held.group.visible = true;
          }
        }

        // ── The basket, following a third of her turn ──
        const yaw = chestYaw();
        if (boneStage('Bip01_Spine2', v1)) toHer(v1, v2).sub(chestRest);
        else v2.set(0, 0, 0);
        her(v2.x, v2.y, PIVOT_Z + v2.z, basketRoot.position);
        basketRoot.rotation.set(0, THREE.MathUtils.degToRad(yaw * FOLLOW), 0);
        basketRoot.scale.setScalar(metre);
        doko.position.set(0, DOKO.bottomY, DOKO.bottomZ - PIVOT_Z);
        doko.rotation.set(DOKO_TILT, 0, 0);
        // The leaves heap up: each one settles in over a moment.
        const n = basketAt(t);
        const landed = plucks.find((q) => t >= q.inBasket && t < q.inBasket + 350) ?? null;
        const shown = landed ? n - 1 + smooth((t - landed.inBasket) / 350) : n;
        heap.visible = shown > 0.02;
        if (heap.visible) {
          const f = Math.min(1, shown / 10);
          const top = 0.18 + (DOKO_H - 0.18 + 0.03) * f;
          const r = DOKO.rBottom + (DOKO.rRim - DOKO.rBottom) * Math.pow(Math.min(1, top / DOKO_H), 0.8) - 0.012;
          heap.position.set(0, top - 0.05, 0);
          heap.scale.set(r, 0.05 + 0.04 * f, r);
        }

        // The puff where the leaves land.
        puffs.forEach((s, i) => {
          if (!landed) { s.visible = false; return; }
          const u = (t - landed.inBasket) / 350;
          const a = (i / puffs.length) * Math.PI * 2;
          const path = toss.get(landed.n);
          const c = path ? path.to : mouthAt(yaw, v2);
          her(c.x + Math.cos(a) * 0.08 * u, c.y + 0.03 + 0.06 * u, c.z + Math.sin(a) * 0.06 * u, s.position);
          s.scale.setScalar(0.06 * metre);
          (s.material as THREE.SpriteMaterial).opacity = 0.8 * (1 - u);
          s.visible = true;
        });

        // ── The straps: rim, over the shoulder, down her chest ──
        const chest = ctx.bone('Bip01_Spine2');
        if (chest) {
          chestMat.copy(chest.matrixWorld);
          if (ctx.stage) chestMat.premultiply(stageInv.copy(ctx.stage.matrixWorld).invert());
          basketRoot.updateMatrixWorld(true);
          for (const side of ['left', 'right'] as const) {
            const k = side === 'left' ? 1 : -1;
            // The rim's point toward her, on this side, from the basket's own frame.
            const rimLocal = v1.set(k * 0.14, DOKO_H - 0.01, DOKO.rRim * 0.8);
            doko.localToWorld(rimLocal);
            if (ctx.stage) ctx.stage.worldToLocal(rimLocal);
            curve.points[0].copy(rimLocal);
            for (let i = 0; i < 4; i += 1) curve.points[i + 1].copy(strapLocal[side][i]).applyMatrix4(chestMat);
            const pos = (straps[side].geometry.getAttribute('position') as THREE.BufferAttribute);
            const w = 0.019 * metre;
            for (let i = 0; i <= STRAP_N; i += 1) {
              curve.getPoint(i / STRAP_N, v2);
              curve.getTangent(i / STRAP_N, v3);
              // Flat across her shoulder: the width runs along her shoulder line.
              const across = v1.set(1 - v3.x * v3.x, -v3.y * v3.x, -v3.z * v3.x).normalize().multiplyScalar(w);
              pos.setXYZ(i * 2, v2.x + across.x, v2.y + across.y, v2.z + across.z);
              pos.setXYZ(i * 2 + 1, v2.x - across.x, v2.y - across.y, v2.z - across.z);
            }
            pos.needsUpdate = true;
            straps[side].geometry.computeVertexNormals();
          }
        }

        // ── The feet ring: filled by the camera check, steady after ──
        her(0, 0, 0, ringRoot.position);
        ringRoot.scale.setScalar(metre);
        const I = intro;
        const fill = t < I.ringFrom ? 0 : t >= I.ringTo ? 1 : (t - I.ringFrom) / (I.ringTo - I.ringFrom);
        const lit = Math.round(fill * RING_N);
        ringBits.forEach((m, i) => { m.visible = i < lit; });
        const feetCard = card === feetCardAt ? 0.25 + 0.15 * Math.sin(live / 300) : 0;
        ringMat.opacity = t < I.ringTo + 300 ? 0.9 : 0.5 + feetCard;
        ringMat.color.set(t < I.ringTo + 300 || card === feetCardAt ? LEAF_GOLD : FLUSH_BRIGHT);

        // ── The tally ──
        if (tally && n !== tallyN) {
          tallyN = n;
          tally.redraw();
        }
      },

      resize(): void {
        if (!ctxRef) return;
        bodyH = ctxRef.bodyHeight();
        floorY = ctxRef.floorY();
        metre = bodyH / 1.7;
        placeTally();
      },
    };
  };
}
