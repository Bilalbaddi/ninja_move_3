/**
 * stapu-lane — the Stapu Champion's room: a quiet lane in the summer
 * holidays, where the whole lane is playing stapu. Shared by all three
 * levels, one `variant` each: Level 1's `'afternoon'`, Level 2's
 * `'golden'` and Level 3's `'dusk'` (each of the last two with its own
 * layout, after the afternoon's). Adding one leaves the others untouched.
 *
 * The afternoon matches what the player sees in the activity
 * (`stapu-lane-art.tsx`): warm sun from the top right through a neem, a
 * teal-painted house wall with its stone step (otla) and two friends sitting
 * on it, an electric pole with the lane champion leaning on it, arms folded,
 * a little gold crown; paper bunting in the kite colours and a paper kite
 * caught in the branch. Old stone paving underfoot, pale enough for chalk.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as every other room in this kit: no family film has a
 * shot of an empty lane to cut a plate from. Canvas textures and a few
 * primitives only; nothing is fetched.
 *
 * ── IN THE STAGE, SO IT TILTS WITH HER ──
 *
 * Everything on the ground stands in the world's stage group, whose local
 * space is the untilted world with the floor at `floorY`. Only the sky stands
 * in the scene itself. The far wall stays well inside the camera's far plane
 * (4 x camZ), or it would be clipped silently.
 *
 * ── THE CHAIR IS HERS ──
 *
 * The chair stands a little behind her on her left (the tapping-foot side of
 * the first leg), its backrest toward her at hip height, within arm's reach
 * (`STAPU_CHAIR`, in her frame; the pose check measures her legs against the
 * same numbers). It is never touched.
 *
 * ── NOTHING OVER HER ──
 *
 * The house, the step, the friends, the pole and the champion stand well
 * back and to the sides; nothing stands between her and the reader, so the
 * room never hides a leg, the tapping foot's path or the chalk court.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import {
  STAPU_DUSK_INDIGO, STAPU_KITE_BLUE, STAPU_KITE_GREEN, STAPU_KITE_PINK, STAPU_MARIGOLD, STAPU_TERRACOTTA,
} from '@/lib/stapu/stapu-palette';

/** The lane's variants, one per level. */
export type StapuLaneVariant = 'afternoon' | 'golden' | 'dusk';

/** One variant's look. */
interface LaneLook {
  readonly skyTop: string;
  readonly skyLow: string;
  readonly sun: string;
  readonly paving: string;
  readonly pavingJoint: string;
  readonly wall: string;
  readonly wallShade: string;
  readonly plinth: string;
  readonly limewash: string;
  readonly stepTop: string;
  readonly stepFront: string;
  readonly pole: string;
  readonly leaf: readonly string[];
  readonly bark: string;
  /** Dappled leaf light on the paving: alpha of the sunlit spots. */
  readonly dapple: number;
}

/** `stapu-lane-art.tsx`'s afternoon colours. */
export const LANE_LOOKS: Readonly<Record<StapuLaneVariant, LaneLook>> = Object.freeze({
  afternoon: Object.freeze({
    skyTop: '#9cc9e6',
    skyLow: '#fbe9c2',
    sun: 'rgba(255,246,214,0.95)',
    paving: '#b99c72',
    pavingJoint: 'rgba(95,72,42,0.35)',
    wall: '#78B9B2',
    wallShade: '#5E9F99',
    plinth: '#B3AA98',
    limewash: '#efe6d2',
    stepTop: '#E6D7B8',
    stepFront: '#C9B48F',
    pole: '#B9B3A6',
    leaf: Object.freeze(['#2E6B3A', '#3D8546', '#56A04E', '#78B85A']),
    bark: '#6B4630',
    dapple: 0.11,
  }),
  // `stapu-lane-golden.tsx`'s golden hour (Level 2): the same lane in a deep amber grade.
  golden: Object.freeze({
    skyTop: '#ef9d52',
    skyLow: '#ffe3a8',
    sun: 'rgba(255,240,196,0.98)',
    paving: '#c79b66',
    pavingJoint: 'rgba(104,62,30,0.35)',
    wall: '#8DB49B',
    wallShade: '#6E957F',
    plinth: '#BCA27E',
    limewash: '#f4dcb2',
    stepTop: '#EBCF9E',
    stepFront: '#CBA574',
    pole: '#C1A887',
    leaf: Object.freeze(['#3E6B2E', '#4F8536', '#6A9F45', '#8DB85A']),
    bark: '#6B4630',
    dapple: 0.16,
  }),
  // `stapu-lane-dusk.tsx`'s night of the final (Level 3): the afternoon's own
  // surfaces (the same lane), which `buildDuskLaneRoom` washes in the night
  // indigo; the sky is the night's, and there is no sun to dapple the paving.
  dusk: Object.freeze({
    skyTop: '#12112b',
    skyLow: '#6b4a62',
    sun: 'rgba(255,241,207,0.95)',
    paving: '#b99c72',
    pavingJoint: 'rgba(95,72,42,0.35)',
    wall: '#78B9B2',
    wallShade: '#5E9F99',
    plinth: '#B3AA98',
    limewash: '#efe6d2',
    stepTop: '#E6D7B8',
    stepFront: '#C9B48F',
    pole: '#B9B3A6',
    leaf: Object.freeze(['#2E6B3A', '#3D8546', '#56A04E', '#78B85A']),
    bark: '#6B4630',
    dapple: 0,
  }),
});

/**
 * The chair, in metres, in HER frame (her left +X, anterior +Z, floor y = 0):
 * a plain wooden chair a little behind her on her left, its backrest toward
 * her, the top of the backrest at hip height.
 */
export const STAPU_CHAIR = Object.freeze({
  /** Centre of the backrest's top rail. */
  x: 0.6,
  z: -0.3,
  /** Height of the backrest's top. */
  top: 0.9,
  /** Half the chair's width, along X. */
  halfWidth: 0.22,
  /** The seat runs this far behind the backrest, away from her. */
  depth: 0.42,
  seatY: 0.45,
});

function rand(i: number): number {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function canvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  return g ? { c, g } : null;
}

function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A summer afternoon sky, the sun high on the right. */
function skyTexture(look: LaneLook): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, look.skyTop);
  grad.addColorStop(1, look.skyLow);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const sun = g.createRadialGradient(430, 80, 4, 430, 80, 220);
  sun.addColorStop(0, look.sun);
  sun.addColorStop(0.25, 'rgba(255,236,190,0.45)');
  sun.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, 512, 512);
  return texture(c);
}

/** Old stone paving, pale and dusty, worn joints, chalk-friendly. */
function pavingTexture(look: LaneLook): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = look.paving;
  g.fillRect(0, 0, 512, 512);
  // Slabs in staggered courses, each a slightly different tone.
  for (let row = 0; row < 4; row += 1) {
    const off = (row % 2) * 64;
    for (let col = -1; col < 4; col += 1) {
      const x = col * 128 + off;
      const y = row * 128;
      const tone = rand(row * 7 + col * 3 + 11);
      g.fillStyle = tone > 0.5 ? 'rgba(255,248,230,0.10)' : 'rgba(120,95,60,0.08)';
      g.fillRect(x + 3, y + 3, 122, 122);
      g.strokeStyle = look.pavingJoint;
      g.lineWidth = 3;
      g.strokeRect(x + 1.5, y + 1.5, 125, 125);
    }
  }
  // Grit and wear.
  for (let i = 0; i < 2600; i += 1) {
    g.fillStyle = rand(i * 2 + 3) > 0.5 ? 'rgba(90,70,40,0.10)' : 'rgba(255,250,235,0.12)';
    g.fillRect(rand(i * 2 + 1) * 512, rand(i * 2 + 2) * 512, 1.6, 1.6);
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Dappled leaf light: soft sunlit spots, alpha only, laid over the paving. */
function dappleTexture(look: LaneLook): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i += 1) {
    const x = rand(i * 5 + 1) * 512;
    const y = rand(i * 5 + 2) * 512;
    const r = 10 + rand(i * 5 + 3) * 26;
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, `rgba(255,244,205,${look.dapple})`);
    grad.addColorStop(1, 'rgba(255,244,205,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.6, rand(i) * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The house front: teal wall, a dark door with marigold toran, a window, a plinth. */
function houseTexture(look: LaneLook): THREE.CanvasTexture | null {
  const k = canvas(1024, 512);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, look.wallShade);
  grad.addColorStop(0.5, look.wall);
  grad.addColorStop(1, look.wall);
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 512);
  // Weathered paint.
  for (let i = 0; i < 900; i += 1) {
    g.fillStyle = rand(i) > 0.5 ? 'rgba(40,80,76,0.07)' : 'rgba(255,255,255,0.06)';
    g.beginPath();
    g.arc(rand(i * 2 + 1) * 1024, rand(i * 2 + 2) * 512, 2 + rand(i + 3) * 9, 0, Math.PI * 2);
    g.fill();
  }
  // Coping along the top.
  g.fillStyle = '#D9D1C1';
  g.fillRect(0, 0, 1024, 22);
  g.fillStyle = look.plinth;
  g.fillRect(0, 22, 1024, 8);
  // The plinth band at the foot.
  g.fillStyle = look.plinth;
  g.fillRect(0, 456, 1024, 56);
  // A door with a marigold toran.
  g.fillStyle = '#3A2418';
  g.fillRect(140, 150, 170, 306);
  g.strokeStyle = '#7A4A2A';
  g.lineWidth = 10;
  g.strokeRect(140, 150, 170, 306);
  g.fillStyle = '#5C3A26';
  g.fillRect(152, 168, 70, 280);
  for (let i = 0; i <= 12; i += 1) {
    const x = 132 + i * 15.5;
    const y = 146 + Math.sin((i / 12) * Math.PI) * 18;
    g.fillStyle = i % 2 ? STAPU_MARIGOLD : '#E8862A';
    g.beginPath();
    g.arc(x, y, 6, 0, Math.PI * 2);
    g.fill();
    if (i % 3 === 0) {
      g.fillStyle = look.leaf[2];
      g.beginPath();
      g.ellipse(x, y + 10, 3, 7, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // A shuttered window.
  g.fillStyle = '#2b5a56';
  g.fillRect(560, 160, 150, 130);
  g.strokeStyle = '#e9e1cf';
  g.lineWidth = 8;
  g.strokeRect(560, 160, 150, 130);
  g.beginPath();
  g.moveTo(635, 160);
  g.lineTo(635, 290);
  g.stroke();
  // A kolam of chalk dots by the door.
  g.fillStyle = 'rgba(244,239,230,0.75)';
  for (let i = 0; i < 9; i += 1) {
    g.beginPath();
    g.arc(360 + (i % 3) * 14, 470 + Math.floor(i / 3) * 12, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  const t = texture(c);
  return t;
}

/** A neighbour's lime-washed house with a terracotta band. */
function neighbourTexture(look: LaneLook): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = look.limewash;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i += 1) {
    g.fillStyle = rand(i + 40) > 0.5 ? 'rgba(150,120,80,0.06)' : 'rgba(255,255,255,0.08)';
    g.beginPath();
    g.arc(rand(i * 3 + 1) * 512, rand(i * 3 + 2) * 512, 2 + rand(i) * 8, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = STAPU_TERRACOTTA;
  g.fillRect(0, 430, 512, 82);
  g.fillStyle = '#7a4a2a';
  g.fillRect(170, 150, 120, 110);
  g.strokeStyle = '#efe6d2';
  g.lineWidth = 6;
  g.strokeRect(170, 150, 120, 110);
  return texture(c);
}

/** A neem branch with drooping fronds and the caught paper kite, on transparent ground. */
function neemTexture(look: LaneLook): THREE.CanvasTexture | null {
  const k = canvas(1024, 384);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 1024, 384);
  // The branch, from the top-left corner out across.
  g.strokeStyle = look.bark;
  g.lineCap = 'round';
  g.lineWidth = 26;
  g.beginPath();
  g.moveTo(-20, 40);
  g.quadraticCurveTo(360, 70, 760, 40);
  g.stroke();
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(420, 62);
  g.quadraticCurveTo(560, 120, 700, 150);
  g.stroke();
  // Fronds: drooping stalks with paired leaflets.
  for (let f = 0; f < 14; f += 1) {
    const bx = 30 + f * 52 + rand(f) * 24;
    const by = 48 + Math.sin((bx / 760) * Math.PI) * 20;
    const len = 60 + rand(f + 9) * 90;
    const ex = bx + (rand(f + 3) - 0.3) * 60;
    const ey = by + len;
    g.strokeStyle = '#3B5A2A';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo((bx + ex) / 2 + 10, (by + ey) / 2, ex, ey);
    g.stroke();
    for (let l = 0; l < 7; l += 1) {
      const u = (l + 1) / 8;
      const x = bx + (ex - bx) * u + 2;
      const y = by + (ey - by) * u;
      for (const s of [-1, 1]) {
        g.fillStyle = look.leaf[(l + f + (s > 0 ? 1 : 0)) % look.leaf.length];
        g.beginPath();
        g.ellipse(x + s * 10, y + 4, 4.5, 13, s * 0.9, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // The paper kite, caught near the end of the branch.
  g.save();
  g.translate(830, 120);
  g.rotate(0.25);
  g.fillStyle = STAPU_KITE_PINK;
  g.beginPath(); g.moveTo(0, -60); g.lineTo(44, 0); g.lineTo(0, 60); g.lineTo(-44, 0); g.closePath(); g.fill();
  g.fillStyle = STAPU_MARIGOLD;
  g.beginPath(); g.moveTo(0, -60); g.lineTo(44, 0); g.lineTo(0, 0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(80,50,30,0.7)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -60); g.lineTo(0, 60); g.moveTo(-44, 0); g.lineTo(44, 0); g.stroke();
  g.fillStyle = STAPU_KITE_GREEN;
  g.beginPath(); g.moveTo(0, 60); g.lineTo(-8, 76); g.lineTo(8, 76); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(244,239,230,0.85)';
  g.beginPath(); g.moveTo(0, 76); g.quadraticCurveTo(20, 130, -10, 180); g.stroke();
  g.restore();
  return texture(c);
}

/** Paper bunting in the kite colours, strung in two swags. */
function buntingTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 128);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 1024, 128);
  const colours = [STAPU_KITE_PINK, STAPU_MARIGOLD, STAPU_KITE_GREEN, STAPU_KITE_BLUE];
  const sag = (x: number): number => 16 + Math.sin(((x % 512) / 512) * Math.PI) * 38;
  g.strokeStyle = 'rgba(70,50,35,0.8)';
  g.lineWidth = 2;
  g.beginPath();
  for (let x = 0; x <= 1024; x += 8) g.lineTo(x, sag(x));
  g.stroke();
  for (let i = 0; i < 36; i += 1) {
    const x = 14 + i * 28;
    const y = sag(x);
    g.fillStyle = colours[i % colours.length];
    g.beginPath();
    g.moveTo(x - 11, y);
    g.lineTo(x + 11, y);
    g.lineTo(x + 1, y + 26);
    g.closePath();
    g.fill();
  }
  return texture(c);
}

const box = (w: number, h: number, d: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const std = (color: THREE.ColorRepresentation, roughness = 0.85): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ fog: false, color, roughness, metalness: 0 });

/**
 * The chair, in metres, in HER frame (her left +X, anterior +Z, floor y = 0),
 * from `STAPU_CHAIR` (or a level's own placement of the same chair): backrest
 * toward her, seat beyond it.
 */
function buildChair(C: { readonly [K in keyof typeof STAPU_CHAIR]: number } = STAPU_CHAIR): THREE.Group {
  const chair = new THREE.Group();
  const wood = std(0x8a5a32, 0.7);
  const dark = std(0x5e3a1e, 0.75);
  const post = 0.034;
  const zBack = C.z;
  const zFar = C.z - C.depth;
  // The backrest: two posts rising to a top rail, a mid slat.
  for (const sx of [-1, 1]) {
    const back = box(post, C.top, post, dark);
    back.position.set(C.x + sx * C.halfWidth, C.top / 2, zBack);
    chair.add(back);
    const far = box(post, C.seatY, post, dark);
    far.position.set(C.x + sx * C.halfWidth, C.seatY / 2, zFar);
    chair.add(far);
    const side = box(0.02, 0.022, C.depth, wood);
    side.position.set(C.x + sx * C.halfWidth, 0.16, (zBack + zFar) / 2);
    chair.add(side);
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
  return chair;
}

/** A low-detail seated or standing figure: torso, head, hair, limbs, flat colours. */
function figure(opts: { shirt: number; legs: number; skin: number; seated: boolean; foldedArms?: boolean; crown?: boolean }): THREE.Group {
  const g = new THREE.Group();
  const shirt = std(opts.shirt);
  const legs = std(opts.legs);
  const skin = std(opts.skin, 0.7);
  const hair = std(0x1f1a24, 0.6);
  const torsoY = opts.seated ? 0.62 : 1.02;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.26, 4, 10), shirt);
  torso.position.set(0, torsoY, 0);
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), skin);
  head.position.set(0, torsoY + 0.3, 0.01);
  g.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hair);
  cap.position.copy(head.position).add(new THREE.Vector3(0, 0.012, -0.008));
  g.add(cap);
  if (opts.seated) {
    // Thighs forward, shins down over the step's edge.
    for (const sx of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8), legs);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(sx * 0.07, torsoY - 0.17, 0.16);
      g.add(thigh);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.3, 4, 8), skin);
      shin.position.set(sx * 0.07, torsoY - 0.38, 0.31);
      g.add(shin);
    }
  } else {
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.7, 4, 8), legs);
      leg.position.set(sx * 0.07, 0.42, 0);
      g.add(leg);
    }
  }
  if (opts.foldedArms) {
    const arms = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.22, 4, 8), shirt);
    arms.rotation.z = Math.PI / 2;
    arms.position.set(0, torsoY + 0.04, 0.11);
    g.add(arms);
  } else {
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.28, 4, 8), shirt);
      arm.position.set(sx * 0.15, torsoY - 0.02, 0.04);
      arm.rotation.z = sx * 0.25;
      g.add(arm);
    }
  }
  if (opts.crown) {
    const gold = new THREE.MeshStandardMaterial({ fog: false, color: STAPU_MARIGOLD, emissive: new THREE.Color(STAPU_MARIGOLD), emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.3 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.04, 16, 1, true), gold);
    band.position.set(0, torsoY + 0.4, 0.01);
    g.add(band);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), gold);
      pt.position.set(Math.cos(a) * 0.075, torsoY + 0.44, 0.01 + Math.sin(a) * 0.075);
      g.add(pt);
    }
  }
  return g;
}

export interface StapuLaneRoom {
  update(seconds: number): void;
  resize(width: number, height: number): void;
  /**
   * Stand the chair (and her contact shadow) in her frame.
   *
   * @param origin Stage point on the floor at her holder's origin, unshifted.
   * @param heading Her heading about the vertical, radians (the view's yaw).
   * @param metre World units per metre of her 1.70 m body.
   */
  setBody(origin: THREE.Vector3, heading: number, metre: number): void;
}

/**
 * Build the lane into `stage`, with the sky in the scene behind it.
 *
 * @param floorFraction The setting's `floor`: how far below the container's
 *        centre the floor sits, as a fraction of its height.
 * @param bodyFraction The setting's `bodyHeight`: her height as a fraction of
 *        the container's, which sets the room's scale.
 */
export function buildStapuLaneRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  floorFraction: number,
  bodyFraction: number,
  variant: StapuLaneVariant,
): StapuLaneRoom {
  if (variant === 'golden') return buildGoldenLaneRoom(ctx, stage, floorFraction, bodyFraction);
  if (variant === 'dusk') return buildDuskLaneRoom(ctx, stage, floorFraction, bodyFraction);
  const { scene } = ctx;
  const look = LANE_LOOKS[variant];

  const skyTex = skyTexture(look);
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: skyTex ?? undefined, color: skyTex ? 0xffffff : 0x9cc9e6, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -6;
  scene.add(sky);

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const pavingTex = pavingTexture(look);
  const ground = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: pavingTex ?? undefined, color: pavingTex ? 0xffffff : 0xd9c7a6, roughness: 0.97, metalness: 0,
  }));
  ground.renderOrder = -3;
  stage.add(ground);

  const dappleTex = dappleTexture(look);
  const dapple = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: dappleTex ?? undefined, transparent: true, opacity: dappleTex ? 1 : 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  dapple.renderOrder = -2;
  stage.add(dapple);

  const houseTex = houseTexture(look);
  const house = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
    fog: false, map: houseTex ?? undefined, color: houseTex ? 0xffffff : 0x78b9b2, roughness: 0.95, metalness: 0,
  }));
  house.renderOrder = -4;
  stage.add(house);

  const neighbourTex = neighbourTexture(look);
  const neighbour = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
    fog: false, map: neighbourTex ?? undefined, color: neighbourTex ? 0xffffff : 0xefe6d2, roughness: 0.95, metalness: 0,
  }));
  neighbour.renderOrder = -4;
  stage.add(neighbour);

  // The otla: a stone step along the foot of the house.
  const step = new THREE.Group();
  const stepTop = std(look.stepTop, 0.9);
  const stepFront = std(look.stepFront, 0.9);
  const stepBlock = box(1, 1, 1, stepFront);
  step.add(stepBlock);
  const stepCap = box(1, 0.06, 1, stepTop);
  step.add(stepCap);
  stage.add(step);

  // The two friends on the step, and the champion at the pole.
  const friendA = figure({ shirt: 0x2f8f8b, legs: 0x2b2f55, skin: 0xb97a52, seated: true });
  const friendB = figure({ shirt: new THREE.Color(STAPU_KITE_PINK).getHex(), legs: 0x8c2f4e, skin: 0xc98b5e, seated: true });
  const champion = figure({ shirt: 0xb8402e, legs: 0x2b2f55, skin: 0xa86b45, seated: false, foldedArms: true, crown: true });
  stage.add(friendA, friendB, champion);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 1, 14), std(look.pole, 0.6));
  stage.add(pole);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), std(STAPU_KITE_BLUE, 0.9));
  stage.add(poster);

  const neemTex = neemTexture(look);
  const neem = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: neemTex ?? undefined, transparent: true, opacity: neemTex ? 1 : 0, depthWrite: false, fog: false, side: THREE.DoubleSide,
  }));
  neem.renderOrder = -1;
  stage.add(neem);

  const buntTex = buntingTexture();
  const bunting = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: buntTex ?? undefined, transparent: true, opacity: buntTex ? 1 : 0, depthWrite: false, fog: false, side: THREE.DoubleSide,
  }));
  bunting.renderOrder = -1;
  stage.add(bunting);

  const chair = buildChair();
  chair.visible = false;
  stage.add(chair);

  // Soft contact shadows under her and the chair.
  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(70,50,30,0.5)');
    grad.addColorStop(1, 'rgba(70,50,30,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadowOf = (): THREE.Mesh => {
    const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined, color: 0xffffff, transparent: true, opacity: shadowTex ? 0.75 : 0, depthWrite: false, fog: false,
    }));
    m.renderOrder = 0;
    stage.add(m);
    return m;
  };
  const feetShadow = shadowOf();
  const chairShadow = shadowOf();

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

  /** Stand a piece at her-frame (x, z) on the floor, facing the reader. */
  const standAt = (o: THREE.Object3D, x: number, z: number, scale: number, yaw = 0): void => {
    if (!placed) return;
    her(x, 0, z, o.position);
    o.rotation.set(0, placed.heading + yaw, 0);
    o.scale.setScalar(scale);
  };

  const layOut = (): void => {
    if (!placed) return;
    const { heading, metre } = placed;
    chair.visible = true;
    her(0, 0, 0, chair.position);
    chair.rotation.set(0, heading, 0);
    chair.scale.setScalar(metre);
    her(0, 0, 0.12, feetShadow.position).setY(floorY + metre * 0.002);
    feetShadow.rotation.set(0, heading, 0);
    feetShadow.scale.set(metre * 0.6, 1, metre * 0.5);
    her(STAPU_CHAIR.x, 0, STAPU_CHAIR.z - STAPU_CHAIR.depth / 2, chairShadow.position).setY(floorY + metre * 0.002);
    chairShadow.rotation.set(0, heading, 0);
    chairShadow.scale.set(metre * 0.75, 1, metre * 0.65);

    // Behind her: the house on the left of the frame (her right), the pole on the right.
    const backZ = -2.4;
    const houseW = 3.6;
    const houseH = 2.7;
    her(-1.15, houseH / 2, backZ, house.position);
    house.rotation.set(0, heading, 0);
    house.scale.set(houseW * metre, houseH * metre, 1);
    her(2.3, 1.4, backZ - 0.05, neighbour.position);
    neighbour.rotation.set(0, heading, 0);
    neighbour.scale.set(2.4 * metre, 2.8 * metre, 1);
    // The otla along the house front, the friends sitting on it.
    const stepH = 0.42;
    her(-0.95, stepH / 2, backZ + 0.35, step.position);
    step.rotation.set(0, heading, 0);
    stepBlock.scale.set(1.8 * metre, stepH * metre, 0.7 * metre);
    stepCap.scale.set(1.84 * metre, metre, 0.74 * metre);
    stepCap.position.set(0, (stepH / 2) * metre, 0);
    standAt(friendA, -1.3, backZ + 0.45, metre, 0.25);
    friendA.position.y = floorY + (stepH - 0.36) * metre;
    standAt(friendB, -0.85, backZ + 0.45, metre, 0.1);
    friendB.position.y = floorY + (stepH - 0.36) * metre;
    // The pole and the champion leaning on it, well to her left and back.
    her(1.6, 1.6, backZ + 0.35, pole.position);
    pole.scale.set(metre, 3.2 * metre, metre);
    her(1.6, 1.15, backZ + 0.44, poster.position);
    poster.rotation.set(0, heading, 0);
    poster.scale.set(0.18 * metre, 0.26 * metre, 1);
    standAt(champion, 1.38, backZ + 0.5, metre, -0.35);
    champion.rotation.z = 0.08;
    // Overhead: the neem branch with the kite, the bunting strung below it.
    her(-0.4, 2.55, backZ + 0.6, neem.position);
    neem.rotation.set(0, heading, 0);
    neem.scale.set(4.2 * metre, 1.6 * metre, 1);
    her(0.3, 2.25, backZ + 0.3, bunting.position);
    bunting.rotation.set(0, heading, 0);
    bunting.scale.set(4.4 * metre, 0.55 * metre, 1);
  };

  const fit = (width: number, height: number): void => {
    floorY = -height * floorFraction;
    const metre = (height * bodyFraction) / 1.7;
    const camZ = ctx.rig.screenPlaneDistance;

    const skyZ = -height * 3.2;
    const k = (camZ - skyZ) / camZ;
    const skyW = width * k * 1.4;
    const skyH = height * k * 1.4;
    sky.position.set(0, height * 0.2, skyZ);
    sky.scale.set(skyW, skyH, 1);
    if (skyTex) {
      const a = skyW / skyH;
      if (a >= 1) { skyTex.repeat.set(1, 1 / a); skyTex.offset.set(0, (1 - 1 / a) / 2); }
      else { skyTex.repeat.set(a, 1); skyTex.offset.set((1 - a) / 2, 0); }
    }

    // The paving, from under the reader to the far houses.
    const groundDepth = height * 3;
    const backZ = -metre * 2.4;
    ground.position.set(0, floorY, backZ + groundDepth / 2);
    ground.scale.set(width * 8, 1, groundDepth);
    if (pavingTex) pavingTex.repeat.set((width * 8) / (metre * 1.2), groundDepth / (metre * 1.2));
    dapple.position.set(0, floorY + metre * 0.001, backZ + groundDepth / 2);
    dapple.scale.set(width * 8, 1, groundDepth);
    if (dappleTex) dappleTex.repeat.set((width * 8) / (metre * 2.4), groundDepth / (metre * 2.4));

    layOut();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      // The leaf light drifts a little, the only thing in the lane that moves.
      if (dappleTex) dappleTex.offset.set(Math.sin(seconds * 0.25) * 0.01, Math.cos(seconds * 0.2) * 0.008);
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

// ── Level 2: the same lane at golden hour ──────────────────────────────

/**
 * The golden variant (`stapu-lane-golden.tsx`'s scene): the same lane later in
 * the day, and the story has moved on. A low evening sun at the top left with
 * long rays; a marigold garland (genda) swagged across the top, mango leaves
 * at the ties; bougainvillea spilling magenta over the house wall; an evening
 * kite flying, its string running down to a friend's spool. The champion is
 * down on one knee with a stick of chalk at her right-hand side, the box of
 * chalk beside them, drawing the court out; the two friends stand at the
 * other side, one with the kite's spool (charkhi), one perched on a bicycle.
 * The same paving, walls, step and chair as the afternoon, in a deep amber
 * grade, with long soft shadows.
 *
 * The figures stand well back at the edges, behind her and behind the court,
 * so nothing they do covers her legs, the reach path, the court or the stone.
 * Each one carries named pivots the court props move (`GOLDEN_PIVOTS`): the
 * champion nods when a box closes and sweeps the chalk as a box moves out;
 * the friends cheer each new farthest reach and lean in at a miss.
 */
export const GOLDEN_PIVOTS = Object.freeze({
  championHead: 'stapu-golden-champion-head',
  championChalk: 'stapu-golden-champion-chalk',
  spoolBody: 'stapu-golden-spool-body',
  spoolArms: 'stapu-golden-spool-arms',
  bikeBody: 'stapu-golden-bike-body',
  bikeArm: 'stapu-golden-bike-arm',
});

/** A golden-hour sky: amber above, pale gold at the horizon, the sun low at the top left with long rays. */
function goldenSkyTexture(look: LaneLook): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, look.skyTop);
  grad.addColorStop(0.6, '#fbc983');
  grad.addColorStop(1, look.skyLow);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const sx = 96;
  const sy = 120;
  // Long rays slanting down to the right.
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i += 1) {
    const a = 0.12 + i * 0.13 + (rand(i + 300) - 0.5) * 0.05;
    const w = 0.03 + rand(i + 310) * 0.025;
    g.fillStyle = `rgba(255,236,190,${0.07 + rand(i + 320) * 0.05})`;
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(sx + Math.cos(a - w) * 760, sy + Math.sin(a - w) * 760);
    g.lineTo(sx + Math.cos(a + w) * 760, sy + Math.sin(a + w) * 760);
    g.closePath();
    g.fill();
  }
  g.restore();
  const sun = g.createRadialGradient(sx, sy, 6, sx, sy, 230);
  sun.addColorStop(0, look.sun);
  sun.addColorStop(0.12, 'rgba(255,226,160,0.85)');
  sun.addColorStop(0.4, 'rgba(255,200,120,0.35)');
  sun.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, 512, 512);
  // A few warm streaks of cloud.
  for (let i = 0; i < 5; i += 1) {
    g.fillStyle = `rgba(255,214,170,${0.18 + rand(i + 340) * 0.12})`;
    g.beginPath();
    g.ellipse(200 + rand(i + 350) * 280, 60 + rand(i + 360) * 160, 70 + rand(i + 370) * 60, 6 + rand(i + 380) * 5, -0.05, 0, Math.PI * 2);
    g.fill();
  }
  return texture(c);
}

/** A marigold garland in swags, mango leaves at the ties, on transparent ground. */
function garlandTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 192);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 1024, 192);
  const ties = [0, 256, 512, 768, 1024];
  for (let s = 0; s < ties.length - 1; s += 1) {
    const x0 = ties[s];
    const x1 = ties[s + 1];
    const cx = (x0 + x1) / 2;
    const cy = 120;
    const at = (u: number): [number, number] => [(1 - u) ** 2 * x0 + 2 * (1 - u) * u * cx + u * u * x1, (1 - u) ** 2 * 26 + 2 * (1 - u) * u * cy + u * u * 26];
    g.strokeStyle = 'rgba(90,60,30,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 30; i += 1) { const [x, y] = at(i / 30); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    for (let i = 1; i < 22; i += 1) {
      const [x, y] = at(i / 22);
      g.fillStyle = i % 2 ? STAPU_MARIGOLD : '#E8862A';
      g.beginPath();
      g.arc(x, y + 4, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(200,100,30,0.45)';
      g.beginPath();
      g.arc(x + 2, y + 6, 4, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Mango leaves where the swags are tied.
  for (const x of ties) {
    for (const [dx, a] of [[-14, 0.5], [0, 0], [14, -0.5]] as const) {
      g.fillStyle = '#3E7A2E';
      g.beginPath();
      g.ellipse(x + dx, 46, 6, 22, a, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(30,60,20,0.6)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x + dx - Math.sin(a) * 20, 46 - Math.cos(a) * 20);
      g.lineTo(x + dx + Math.sin(a) * 20, 46 + Math.cos(a) * 20);
      g.stroke();
    }
  }
  return texture(c);
}

/** Bougainvillea spilling over a wall top: magenta bracts among dark leaves, hanging from the top. */
function bougainvilleaTexture(seed: number): THREE.CanvasTexture | null {
  const k = canvas(512, 256);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 512, 256);
  const pink = ['#C2185B', '#D63384', '#E05599', '#B0124E'];
  for (let i = 0; i < 26; i += 1) {
    const x = 20 + rand(seed + i + 400) * 470;
    const len = 60 + rand(seed + i + 410) * 170 * (1 - Math.abs(x - 300) / 420);
    g.strokeStyle = '#4A3320';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + 16, len * 0.5, x + (rand(seed + i + 420) - 0.5) * 30, len);
    g.stroke();
    for (let l = 0; l < 9; l += 1) {
      const u = (l + 0.5) / 9;
      const px = x + (rand(seed + i * 9 + l + 430) - 0.5) * 34;
      const py = u * len;
      g.fillStyle = l % 3 === 0 ? '#2F5A26' : pink[(i + l) % pink.length];
      g.beginPath();
      g.ellipse(px, py, l % 3 === 0 ? 7 : 9, l % 3 === 0 ? 4 : 7, rand(seed + i + l) * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  return texture(c);
}

/** The evening kite, flying: a diamond in the kite colours with a ribbon tail. */
function kiteTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 384);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 256, 384);
  g.save();
  g.translate(128, 120);
  g.rotate(-0.25);
  g.fillStyle = STAPU_KITE_PINK;
  g.beginPath(); g.moveTo(0, -100); g.lineTo(76, 0); g.lineTo(0, 100); g.lineTo(-76, 0); g.closePath(); g.fill();
  g.fillStyle = STAPU_MARIGOLD;
  g.beginPath(); g.moveTo(0, -100); g.lineTo(76, 0); g.lineTo(0, 0); g.closePath(); g.fill();
  g.fillStyle = STAPU_KITE_BLUE;
  g.beginPath(); g.moveTo(0, 100); g.lineTo(-76, 0); g.lineTo(0, 0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(80,50,30,0.75)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, -100); g.lineTo(0, 100); g.moveTo(-76, 0); g.lineTo(76, 0); g.stroke();
  g.fillStyle = STAPU_KITE_GREEN;
  g.beginPath(); g.moveTo(0, 100); g.lineTo(-12, 124); g.lineTo(12, 124); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(244,239,230,0.9)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 124); g.bezierCurveTo(30, 170, -30, 210, 10, 260); g.stroke();
  for (let i = 0; i < 4; i += 1) {
    g.fillStyle = [STAPU_KITE_PINK, STAPU_MARIGOLD, STAPU_KITE_GREEN, STAPU_KITE_BLUE][i];
    g.beginPath(); g.ellipse(8 - i * 4, 150 + i * 28, 9, 4, 0.6, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  return texture(c);
}

/** A pivot group, named, so a prop layer can turn it. */
function pivot(name: string, x: number, y: number, z: number): THREE.Group {
  const p = new THREE.Group();
  p.name = name;
  p.position.set(x, y, z);
  return p;
}

const cap = (r: number, len: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 8), m);

/** A head with hair, centred on its group's origin. */
function head(skin: THREE.Material, crown: boolean): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), skin));
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x1f1a24, 0.6));
  hair.position.set(0, 0.012, -0.008);
  g.add(hair);
  if (crown) {
    const gold = new THREE.MeshStandardMaterial({ fog: false, color: STAPU_MARIGOLD, emissive: new THREE.Color(STAPU_MARIGOLD), emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.3 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.04, 16, 1, true), gold);
    band.position.set(0, 0.1, 0);
    g.add(band);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), gold);
      pt.position.set(Math.cos(a) * 0.075, 0.14, Math.sin(a) * 0.075);
      g.add(pt);
    }
  }
  return g;
}

/**
 * The champion down on one knee, chalk in the right hand reaching to the
 * floor in front, the left forearm on the raised knee, the little gold crown.
 * Faces +Z of its own group.
 */
function kneelingChampion(): THREE.Group {
  const root = new THREE.Group();
  const shirt = std(0xb8402e);
  const legs = std(0x2b2f55);
  const skin = std(0xa86b45, 0.7);
  // The right knee down, its shin back along the floor; the left foot forward, knee up.
  const downThigh = cap(0.055, 0.3, legs);
  downThigh.position.set(-0.08, 0.3, 0.02);
  root.add(downThigh);
  const downShin = cap(0.045, 0.3, legs);
  downShin.rotation.x = Math.PI / 2;
  downShin.position.set(-0.08, 0.06, -0.15);
  root.add(downShin);
  const upThigh = cap(0.055, 0.28, legs);
  upThigh.rotation.x = Math.PI / 2;
  upThigh.position.set(0.09, 0.47, 0.17);
  root.add(upThigh);
  const upShin = cap(0.045, 0.34, legs);
  upShin.position.set(0.09, 0.24, 0.33);
  root.add(upShin);
  // The trunk, leaning a little forward toward the chalk.
  const body = new THREE.Group();
  body.position.set(0, 0.47, 0);
  body.rotation.x = 0.28;
  root.add(body);
  const torso = cap(0.11, 0.26, shirt);
  torso.position.set(0, 0.24, 0);
  body.add(torso);
  const neck = pivot(GOLDEN_PIVOTS.championHead, 0, 0.47, 0.02);
  body.add(neck);
  const h = head(skin, true);
  h.position.set(0, 0.07, 0.01);
  neck.add(h);
  // The left forearm on the raised knee.
  const restArm = cap(0.04, 0.28, shirt);
  restArm.position.set(0.16, 0.24, 0.1);
  restArm.rotation.set(0.9, 0, 0.2);
  body.add(restArm);
  // The chalk arm, pivoting at the right shoulder, reaching down and forward.
  const shoulder = pivot(GOLDEN_PIVOTS.championChalk, -0.15, 0.38, 0.02);
  body.add(shoulder);
  const arm = cap(0.04, 0.42, shirt);
  arm.position.set(0, -0.24, 0);
  shoulder.add(arm);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), skin);
  hand.position.set(0, -0.49, 0);
  shoulder.add(hand);
  const chalk = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 8), std(0xf4efe6, 0.9));
  chalk.position.set(0, -0.54, 0.02);
  chalk.rotation.x = 0.6;
  shoulder.add(chalk);
  shoulder.rotation.set(-0.95, 0, 0.12);
  return root;
}

/** A box of chalk sticks. */
function chalkBox(): THREE.Group {
  const g = new THREE.Group();
  const b = box(0.16, 0.06, 0.1, std(0xb58a54));
  b.position.y = 0.03;
  g.add(b);
  for (let i = 0; i < 6; i += 1) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), std(i % 3 === 0 ? STAPU_KITE_PINK : 0xf4efe6, 0.9));
    s.position.set(-0.05 + (i % 3) * 0.05, 0.08, -0.02 + Math.floor(i / 3) * 0.04);
    s.rotation.z = (rand(i + 500) - 0.5) * 0.4;
    g.add(s);
  }
  return g;
}

/** A friend standing with the kite's spool (charkhi) held at the chest. */
function spoolFriend(): THREE.Group {
  const root = new THREE.Group();
  const shirt = std(0x2f8f8b);
  const legs = std(0x2b2f55);
  const skin = std(0xb97a52, 0.7);
  for (const sx of [-1, 1]) {
    const leg = cap(0.055, 0.7, legs);
    leg.position.set(sx * 0.07, 0.42, 0);
    root.add(leg);
  }
  const body = pivot(GOLDEN_PIVOTS.spoolBody, 0, 0.8, 0);
  root.add(body);
  const torso = cap(0.11, 0.26, shirt);
  torso.position.set(0, 0.22, 0);
  body.add(torso);
  const h = head(skin, false);
  h.position.set(0, 0.52, 0.01);
  body.add(h);
  const arms = pivot(GOLDEN_PIVOTS.spoolArms, 0, 0.36, 0.04);
  body.add(arms);
  for (const sx of [-1, 1]) {
    const arm = cap(0.04, 0.26, shirt);
    arm.position.set(sx * 0.12, -0.12, 0.08);
    arm.rotation.set(-0.9, 0, sx * -0.35);
    arms.add(arm);
  }
  const spool = new THREE.Group();
  spool.position.set(0, -0.18, 0.24);
  const wood = std(0xb9822a, 0.6);
  for (const dx of [-0.035, 0.035]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 16), wood);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = dx;
    spool.add(disc);
  }
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 16), std(0xf3d9a0, 0.8));
  thread.rotation.z = Math.PI / 2;
  spool.add(thread);
  arms.add(spool);
  return root;
}

/** A friend perched on a bicycle, one foot down, one hand on the bars. The bicycle runs along X. */
function bikeFriend(): THREE.Group {
  const root = new THREE.Group();
  const frame = std(0x2b2a3e, 0.5);
  const wheelM = std(0x222033, 0.6);
  for (const x of [-0.42, 0.42]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 28), wheelM);
    w.position.set(x, 0.32, 0);
    root.add(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8), std(0xbdb6a8));
    hub.rotation.x = Math.PI / 2;
    hub.position.set(x, 0.32, 0);
    root.add(hub);
  }
  const bar = (x0: number, y0: number, x1: number, y1: number): void => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, len, 8), frame);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    m.rotation.z = Math.atan2(x0 - x1, y1 - y0);
    root.add(m);
  };
  bar(-0.42, 0.32, -0.08, 0.32);
  bar(-0.08, 0.32, -0.2, 0.68);
  bar(-0.2, 0.68, 0.3, 0.68);
  bar(-0.08, 0.32, 0.3, 0.68);
  bar(0.3, 0.68, 0.42, 0.32);
  bar(0.3, 0.68, 0.34, 0.86);
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 8), frame);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(0.34, 0.86, 0);
  root.add(handlebar);
  const saddle = box(0.18, 0.04, 0.1, std(0x3a384f));
  saddle.position.set(-0.22, 0.73, 0);
  root.add(saddle);
  // The rider, sitting on the saddle facing +X, one foot down on the near side.
  const shirt = std(STAPU_KITE_PINK);
  const legs = std(0x8c2f4e);
  const skin = std(0xc98b5e, 0.7);
  const body = pivot(GOLDEN_PIVOTS.bikeBody, -0.22, 0.76, 0);
  root.add(body);
  const torso = cap(0.11, 0.26, shirt);
  torso.position.set(0.02, 0.24, 0);
  body.add(torso);
  const h = head(skin, false);
  h.position.set(0.04, 0.54, 0);
  body.add(h);
  const thigh = cap(0.05, 0.3, legs);
  thigh.rotation.z = Math.PI / 2 - 0.3;
  thigh.position.set(0.14, -0.02, 0.09);
  body.add(thigh);
  const shin = cap(0.045, 0.36, legs);
  shin.position.set(0.3, -0.28, 0.09);
  body.add(shin);
  const down = cap(0.05, 0.6, legs);
  down.position.set(0.0, -0.38, -0.16);
  down.rotation.x = -0.25;
  body.add(down);
  const bars = cap(0.04, 0.42, shirt);
  bars.rotation.z = Math.PI / 2 - 0.5;
  bars.position.set(0.3, 0.2, 0.1);
  body.add(bars);
  // The free arm: raised to cheer by the court props.
  const arm = pivot(GOLDEN_PIVOTS.bikeArm, 0.02, 0.38, -0.12);
  body.add(arm);
  const fore = cap(0.04, 0.3, shirt);
  fore.position.set(0, -0.17, 0);
  arm.add(fore);
  arm.rotation.z = -0.2;
  return root;
}

function buildGoldenLaneRoom(ctx: SceneWorldContext, stage: THREE.Object3D, floorFraction: number, bodyFraction: number): StapuLaneRoom {
  const { scene } = ctx;
  const look = LANE_LOOKS.golden;

  const skyTex = goldenSkyTexture(look);
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: skyTex ?? undefined, color: skyTex ? 0xffffff : 0xf2a65a, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -6;
  scene.add(sky);

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const pavingTex = pavingTexture(look);
  const ground = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: pavingTex ?? undefined, color: pavingTex ? 0xfff1dc : 0xc79b66, roughness: 0.97, metalness: 0,
  }));
  ground.renderOrder = -3;
  stage.add(ground);

  const dappleTex = dappleTexture(look);
  const dapple = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: dappleTex ?? undefined, transparent: true, opacity: dappleTex ? 1 : 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  dapple.renderOrder = -2;
  stage.add(dapple);

  const houseTex = houseTexture(look);
  const house = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
    fog: false, map: houseTex ?? undefined, color: houseTex ? 0xffe9c8 : 0x8db49b, roughness: 0.95, metalness: 0,
  }));
  house.renderOrder = -4;
  stage.add(house);

  const neighbourTex = neighbourTexture(look);
  const neighbour = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
    fog: false, map: neighbourTex ?? undefined, color: neighbourTex ? 0xffe4bf : 0xf4dcb2, roughness: 0.95, metalness: 0,
  }));
  neighbour.renderOrder = -4;
  stage.add(neighbour);

  const step = new THREE.Group();
  const stepBlock = box(1, 1, 1, std(look.stepFront, 0.9));
  step.add(stepBlock);
  const stepCap = box(1, 0.06, 1, std(look.stepTop, 0.9));
  step.add(stepCap);
  stage.add(step);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 1, 14), std(look.pole, 0.6));
  stage.add(pole);

  const cutout = (tex: THREE.CanvasTexture | null): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: tex ?? undefined, transparent: true, opacity: tex ? 1 : 0, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    m.renderOrder = -1;
    stage.add(m);
    return m;
  };
  const garland = cutout(garlandTexture());
  const bougain = cutout(bougainvilleaTexture(0));
  const bougain2 = cutout(bougainvilleaTexture(77));
  const kite = cutout(kiteTexture());

  const champion = kneelingChampion();
  const chalks = chalkBox();
  const spool = spoolFriend();
  const bike = bikeFriend();
  stage.add(champion, chalks, spool, bike);

  // The kite string, from the spool up to the kite.
  const kiteString = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]),
    new THREE.LineBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.7, fog: false }),
  );
  stage.add(kiteString);

  const chair = buildChair();
  chair.visible = false;
  stage.add(chair);

  // Long soft shadows, falling away from the low sun at the top left.
  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(80,40,16,0.5)');
    grad.addColorStop(1, 'rgba(80,40,16,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadowOf = (opacity: number): THREE.Mesh => {
    const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined, color: 0xffffff, transparent: true, opacity: shadowTex ? opacity : 0, depthWrite: false, fog: false,
    }));
    m.renderOrder = 0;
    stage.add(m);
    return m;
  };
  const feetShadow = shadowOf(0.6);
  const chairShadow = shadowOf(0.65);
  const figureShadows = [shadowOf(0.55), shadowOf(0.55), shadowOf(0.55)];

  // Gold dust drifting in the light, high on the left.
  let moteTex: THREE.CanvasTexture | null = null;
  const moteCanvas = canvas(32, 32);
  if (moteCanvas) {
    const grad = moteCanvas.g.createRadialGradient(16, 16, 1, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,236,180,0.9)');
    grad.addColorStop(1, 'rgba(255,236,180,0)');
    moteCanvas.g.fillStyle = grad;
    moteCanvas.g.fillRect(0, 0, 32, 32);
    moteTex = texture(moteCanvas.c);
  }
  const motes = Array.from({ length: 22 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moteTex ?? undefined, transparent: true, opacity: moteTex ? 0.5 : 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    }));
    s.userData.seed = i;
    stage.add(s);
    return s;
  });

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
  const standAt = (o: THREE.Object3D, x: number, z: number, scale: number, yaw = 0): void => {
    if (!placed) return;
    her(x, 0, z, o.position);
    o.rotation.set(0, placed.heading + yaw, 0);
    o.scale.setScalar(scale);
  };
  const plane = (m: THREE.Object3D, x: number, y: number, z: number, w: number, h: number): void => {
    if (!placed) return;
    her(x, y, z, m.position);
    m.rotation.set(0, placed.heading, 0);
    m.scale.set(w * placed.metre, h * placed.metre, 1);
  };
  const shadowAt = (m: THREE.Mesh, x: number, z: number, w: number, d: number): void => {
    if (!placed) return;
    her(x, 0, z, m.position).setY(floorY + placed.metre * 0.002);
    // Long, slanting away from the sun: to the right and a little toward the reader.
    m.rotation.set(0, placed.heading - 0.25, 0);
    m.scale.set(w * placed.metre, 1, d * placed.metre);
  };

  // Where the figures stand, in her frame (m): well back, at the edges.
  const CHAMPION = { x: -1.02, z: -0.95 };
  const CHALK_BOX = { x: -1.3, z: -0.78 };
  const SPOOL = { x: 1.12, z: -1.15 };
  const BIKE = { x: 1.75, z: -1.6 };
  const KITE = { x: 1.55, y: 2.85, z: -2.05 };

  const layOut = (): void => {
    if (!placed) return;
    const { heading, metre } = placed;
    chair.visible = true;
    her(0, 0, 0, chair.position);
    chair.rotation.set(0, heading, 0);
    chair.scale.setScalar(metre);
    shadowAt(feetShadow, 0.12, 0.1, 0.8, 0.42);
    shadowAt(chairShadow, STAPU_CHAIR.x + 0.2, STAPU_CHAIR.z - STAPU_CHAIR.depth / 2, 0.95, 0.6);

    const backZ = -2.4;
    plane(house, -1.15, 2.7 / 2, backZ, 3.6, 2.7);
    plane(neighbour, 2.3, 1.4, backZ - 0.05, 2.4, 2.8);
    const stepH = 0.42;
    her(-0.95, stepH / 2, backZ + 0.35, step.position);
    step.rotation.set(0, heading, 0);
    stepBlock.scale.set(1.8 * metre, stepH * metre, 0.7 * metre);
    stepCap.scale.set(1.84 * metre, metre, 0.74 * metre);
    stepCap.position.set(0, (stepH / 2) * metre, 0);
    her(1.6, 1.6, backZ + 0.35, pole.position);
    pole.scale.set(metre, 3.2 * metre, metre);
    // Overhead: the garland swagged across; bougainvillea over the house and the neighbour's wall.
    plane(garland, 0.2, 2.3, backZ + 0.55, 4.6, 0.86);
    plane(bougain, 0.15, 2.4, backZ + 0.04, 1.7, 0.85);
    plane(bougain2, 1.75, 2.62, backZ - 0.02, 1.2, 0.6);
    plane(kite, KITE.x, KITE.y, KITE.z, 0.5, 0.75);

    // The champion kneels at her right, behind the court, turned toward it; the chalk box beside.
    standAt(champion, CHAMPION.x, CHAMPION.z, metre, 0.75);
    standAt(chalks, CHALK_BOX.x, CHALK_BOX.z, metre, 0.3);
    // The friends at the other side, further back.
    standAt(spool, SPOOL.x, SPOOL.z, metre, -0.55);
    // The bicycle points back toward her, the rider facing the court.
    standAt(bike, BIKE.x, BIKE.z, metre, Math.PI + 0.35);
    shadowAt(figureShadows[0], CHAMPION.x + 0.3, CHAMPION.z, 0.9, 0.36);
    shadowAt(figureShadows[1], SPOOL.x + 0.35, SPOOL.z, 1.0, 0.3);
    shadowAt(figureShadows[2], BIKE.x + 0.3, BIKE.z, 1.4, 0.4);
    // The kite string: from the spool (chest height) up to the kite's nose.
    const a = her(SPOOL.x + 0.12, 0.98, SPOOL.z + 0.18);
    const b = her(KITE.x - 0.05, KITE.y - 0.22, KITE.z + 0.02);
    const pos = kiteString.geometry.getAttribute('position') as THREE.BufferAttribute;
    pos.setXYZ(0, a.x, a.y, a.z);
    pos.setXYZ(1, b.x, b.y, b.z);
    pos.needsUpdate = true;
    kiteString.geometry.computeBoundingSphere();
  };

  const placeMotes = (seconds: number): void => {
    if (!placed) return;
    for (const s of motes) {
      const i = s.userData.seed as number;
      const x = -1.6 + rand(i + 600) * 1.6 + Math.sin(seconds * 0.3 + i) * 0.05;
      const y = 1.4 + rand(i + 610) * 1.2 + ((seconds * 0.04 + rand(i + 620)) % 1) * 0.15;
      her(x, y, -1.6 + rand(i + 630) * 0.8, s.position);
      const sc = (0.02 + rand(i + 640) * 0.02) * placed.metre;
      s.scale.set(sc, sc, 1);
    }
  };

  const fit = (width: number, height: number): void => {
    floorY = -height * floorFraction;
    const metre = (height * bodyFraction) / 1.7;
    const camZ = ctx.rig.screenPlaneDistance;
    const skyZ = -height * 3.2;
    const k = (camZ - skyZ) / camZ;
    const skyW = width * k * 1.4;
    const skyH = height * k * 1.4;
    sky.position.set(0, height * 0.2, skyZ);
    sky.scale.set(skyW, skyH, 1);
    if (skyTex) {
      const a = skyW / skyH;
      // The sun sits at the top left: on a narrow screen keep the texture's left side in view.
      if (a >= 1) { skyTex.repeat.set(1, 1 / a); skyTex.offset.set(0, (1 - 1 / a) / 2); }
      else { skyTex.repeat.set(a, 1); skyTex.offset.set((1 - a) * 0.15, 0); }
    }
    const groundDepth = height * 3;
    const backZ = -metre * 2.4;
    ground.position.set(0, floorY, backZ + groundDepth / 2);
    ground.scale.set(width * 8, 1, groundDepth);
    if (pavingTex) pavingTex.repeat.set((width * 8) / (metre * 1.2), groundDepth / (metre * 1.2));
    dapple.position.set(0, floorY + metre * 0.001, backZ + groundDepth / 2);
    dapple.scale.set(width * 8, 1, groundDepth);
    if (dappleTex) dappleTex.repeat.set((width * 8) / (metre * 2.4), groundDepth / (metre * 2.4));
    layOut();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      if (dappleTex) dappleTex.offset.set(Math.sin(seconds * 0.25) * 0.01, Math.cos(seconds * 0.2) * 0.008);
      placeMotes(seconds);
      if (placed) {
        // The kite rides the evening breeze.
        her(KITE.x + Math.sin(seconds * 0.7) * 0.05, KITE.y + Math.sin(seconds * 1.1) * 0.04, KITE.z, kite.position);
        kite.rotation.set(0, placed.heading, Math.sin(seconds * 0.9) * 0.08);
      }
    },
    resize(width: number, height: number): void {
      fit(width, height);
    },
    setBody(origin: THREE.Vector3, heading: number, metre: number): void {
      placed = { origin: origin.clone(), heading, metre };
      layOut();
      placeMotes(0);
    },
  };
}

// ── Level 3: the same lane on the night of the final ────────────────────

/**
 * The dusk variant (`stapu-lane-dusk.tsx`'s scene): the same lane after dark,
 * and everyone has come out. A deep indigo sky with a crescent moon and a few
 * stars, seen down the lane past the house; fairy-light swags strung across
 * the lane, twinkling out of step; the old cast-iron street lamp, its warm
 * cone falling on the court like a stage spotlight; the whole lane round the
 * edges, low-detail figures set well back: dadi on her charpai with a little
 * girl beside her and a boy with a sparkler (phuljhadi) on the otla behind
 * them, a boy with a steel thali and spoon, the lane champion standing arms
 * folded, crowned, under the lamp. Clay diyas flicker along the kerb. The same
 * paving, walls, step and chair as the afternoon, washed in the night indigo.
 *
 * ── NIGHT IS NOT DARK ──
 *
 * She is lit by the same bright preset as Levels 1 and 2 (`instruction-world`
 * picks it). The night is the ROOM's: its surfaces are unlit (`MeshBasic`)
 * and painted in their night colours, so no light the kit adds can turn the
 * lane back into day, and the lamp's pool on the court is the room's own warm
 * additive decal under the chalk. The crowd's lit materials are graded dark,
 * as if they stood at the edge of the lamp's light.
 *
 * ── NOTHING OVER HER, THE COURT OR THE HOP PATH ──
 *
 * The hop court spans about ±0.55 m sideways of her standing foot and ~10 cm
 * in front of it. Every figure stands at least 1.4 m behind her (most of them
 * about 2 m, on or at the otla, as Level 1's friends sit); the lamp's
 * beam is a flat sheet that meets the floor 0.42 m behind her heels, so it is
 * always BEHIND her (depth-tested against her) and only adds a warm haze. The
 * floor decals (the pool, the hush's dimming) lie under the chalk (render
 * order below the court props').
 *
 * ── THE CHAIR STAYS BEHIND HER, NOT BESIDE HER ──
 *
 * Level 3 hops ~0.4 m to each side with the free foot hanging behind the
 * standing calf, so the Level 1 spot (0.6 m to her left, 0.3 m back) would
 * stand right where the free foot hangs at the box on her left. The same
 * chair stands centred behind her instead (`STAPU_DUSK_CHAIR`), its backrest
 * 0.5 m back at hip height: within arm's reach from the centre mark and from
 * both boxes, and clear of the free foot at every box.
 *
 * ── THE LANE REACTS (`DUSK_PIVOTS`) ──
 *
 * As Level 2's `GOLDEN_PIVOTS`: the court props find the named objects with
 * `stage.getObjectByName` and move them. The room's own `update(seconds)`
 * runs every frame BEFORE the props' and keeps the idle life going: it
 * REWRITES every frame the bulbs' opacity and scale (out-of-step twinkle),
 * the pool's and beam's opacity and the pool's scale (a faint flicker), the
 * lantern glow's scale, the diya flames' and halos' scale, the sparks inside
 * the sparkler and the sparkler arm's wave. A prop layer may therefore
 * multiply or lerp those from their current value each frame (the hush:
 * `opacity = lerp(opacity, 0.8, h)`) without anything accumulating. Every
 * other pivot is set once at layout and is the props' to move from its rest
 * value (read it at init, as Level 2 does).
 */
export const DUSK_PIVOTS = Object.freeze({
  /** Group: the three swags. */
  fairyLights: 'stapu-dusk-fairy-lights',
  /** Group per swag, left to right; its children are the bulb Sprites only. */
  swag0: 'stapu-dusk-swag-0',
  swag1: 'stapu-dusk-swag-1',
  swag2: 'stapu-dusk-swag-2',
  /** Mesh: the lamp's warm pool on the court (additive floor decal). */
  lampPool: 'stapu-dusk-lamp-pool',
  /** Mesh: the beam from the lantern down to the floor behind her (additive). */
  lampBeam: 'stapu-dusk-lamp-beam',
  /** Sprite: the glow round the lantern (additive). */
  lampGlow: 'stapu-dusk-lamp-glow',
  /** Mesh: the hush's dimming of the lane round the pool; opacity 0 until the props raise it. */
  hushDim: 'stapu-dusk-hush-dim',
  /** Group: the sparkler boy, a pivot at his waist. */
  sparklerBody: 'stapu-dusk-sparkler-body',
  /** Group: his raised right arm, a pivot at the shoulder (rotation.z waves it). */
  sparklerArm: 'stapu-dusk-sparkler-arm',
  /** Group: the spray at the sparkler's tip (glow, core and spark Sprites); scale it to flare. */
  sparkler: 'stapu-dusk-sparkler',
  /** Group: the thali boy, a pivot at his waist. */
  thaliBody: 'stapu-dusk-thali-body',
  /** Group: the thali, a pivot at his left hand (rotation.z / .x shakes it as it rings). */
  thali: 'stapu-dusk-thali',
  /** Sprite: the glint on the thali's steel; opacity 0 until the props raise it. */
  thaliGlint: 'stapu-dusk-thali-glint',
  /** Group: the spoon arm, a pivot at his right shoulder (rotation.x bangs it). */
  spoonArm: 'stapu-dusk-spoon-arm',
  /** Group: the champion's head and crown, a pivot at the neck (rotation.x nods). */
  championHead: 'stapu-dusk-champion-head',
  /** Group: the champion's folded arms, a pivot at the shoulders (rotation.x lifts them). */
  championArms: 'stapu-dusk-champion-arms',
  /** Group: dadi above the charpai, a pivot at her seat (position.y bobs, rotation.x rocks). */
  dadiBody: 'stapu-dusk-dadi-body',
  /** Group: the little girl, a pivot at her waist. */
  girlBody: 'stapu-dusk-girl-body',
  /** Groups: her arms, pivots at the shoulders (rotation.z raises them: +z the left, -z the right). */
  girlArmL: 'stapu-dusk-girl-arm-l',
  girlArmR: 'stapu-dusk-girl-arm-r',
  /** Group: every diya's flame Sprite. */
  diyaFlames: 'stapu-dusk-diya-flames',
  /** Group: every diya's glow Sprite. */
  diyaGlow: 'stapu-dusk-diya-glow',
});

/** The dusk lane's chair: the Level 1 chair, centred behind her (see above). */
export const STAPU_DUSK_CHAIR = Object.freeze({
  /** Centre of the backrest's top rail: straight behind her. */
  x: 0,
  z: -0.5,
  top: 0.9,
  halfWidth: 0.22,
  depth: 0.42,
  seatY: 0.45,
});

/** The night wash multiplied over the afternoon's own surfaces. */
const DUSK_WASH = '#7270a8';
const DUSK_INDIGO = new THREE.Color(STAPU_DUSK_INDIGO);

/** Wash a painted canvas texture in the night indigo, in place (multiply). */
function nightWash(t: THREE.CanvasTexture | null, wash = DUSK_WASH): void {
  if (!t) return;
  const c = t.image as HTMLCanvasElement;
  const g = c.getContext('2d');
  if (!g) return;
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = wash;
  g.fillRect(0, 0, c.width, c.height);
  g.restore();
  t.needsUpdate = true;
}

/** A lit material colour graded for the night: toward the indigo and darker. */
function nightHex(hex: THREE.ColorRepresentation, k = 0.5): number {
  return new THREE.Color(hex).lerp(DUSK_INDIGO, 0.28).multiplyScalar(k).getHex();
}

/** A night sky: deep indigo, warmer at the horizon, stars, and a crescent moon right of centre. */
function duskSkyTexture(look: LaneLook): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, look.skyTop);
  grad.addColorStop(0.42, STAPU_DUSK_INDIGO);
  grad.addColorStop(0.78, '#463a68');
  grad.addColorStop(1, look.skyLow);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  // A few stars, the brightest with a soft glow.
  for (let i = 0; i < 44; i += 1) {
    const x = rand(i + 700) * 512;
    const y = 8 + rand(i + 710) * 300;
    const r = 0.7 + rand(i + 720) * 1.2;
    if (rand(i + 730) > 0.8) {
      const glow = g.createRadialGradient(x, y, 0, x, y, r * 5);
      glow.addColorStop(0, 'rgba(255,246,222,0.45)');
      glow.addColorStop(1, 'rgba(255,246,222,0)');
      g.fillStyle = glow;
      g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    }
    g.fillStyle = `rgba(255,246,222,${0.55 + rand(i + 740) * 0.45})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // The crescent moon, where a phone sees the sky down the lane (right of centre, high).
  const mx = 306;
  const my = 128;
  const halo = g.createRadialGradient(mx, my, 4, mx, my, 50);
  halo.addColorStop(0, 'rgba(255,240,210,0.42)');
  halo.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = halo;
  g.fillRect(mx - 50, my - 50, 100, 100);
  const m = canvas(64, 64);
  if (m) {
    m.g.fillStyle = look.sun;
    m.g.beginPath();
    m.g.arc(32, 32, 13, 0, Math.PI * 2);
    m.g.fill();
    m.g.globalCompositeOperation = 'destination-out';
    m.g.beginPath();
    m.g.arc(38, 27, 11, 0, Math.PI * 2);
    m.g.fill();
    g.drawImage(m.c, mx - 32, my - 32);
  }
  return texture(c);
}

/** The lane going on past the house: dark rooftops, water tanks, a few lit windows, on transparent ground. */
function skylineTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 256);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 1024, 256);
  const roofs = ['#1d1b38', '#232043', '#191733'];
  let x = 0;
  let i = 0;
  while (x < 1024) {
    const w = 90 + rand(i + 800) * 130;
    const top = 60 + rand(i + 810) * 110;
    g.fillStyle = roofs[i % roofs.length];
    g.fillRect(x, top, w + 2, 256 - top);
    // A parapet, and now and then a water tank on the roof.
    g.fillRect(x - 4, top - 6, w + 10, 8);
    if (rand(i + 820) > 0.6) {
      g.fillRect(x + w * 0.3, top - 34, 30, 28);
      g.fillRect(x + w * 0.3 + 4, top - 38, 22, 6);
    }
    // Lit windows, warm.
    for (let wv = 0; wv < 3; wv += 1) {
      if (rand(i * 7 + wv + 830) > 0.55) {
        g.fillStyle = 'rgba(255,206,130,0.85)';
        g.fillRect(x + 14 + wv * 30, top + 24 + (wv % 2) * 34, 14, 18);
      }
    }
    x += w;
    i += 1;
  }
  return texture(c);
}

/** Paint the afternoon house's window and door lit from inside, after the night wash. */
function lightTheHouse(t: THREE.CanvasTexture | null): void {
  if (!t) return;
  const c = t.image as HTMLCanvasElement;
  const g = c.getContext('2d');
  if (!g) return;
  const glow = g.createLinearGradient(0, 160, 0, 290);
  glow.addColorStop(0, 'rgba(255,214,140,0.95)');
  glow.addColorStop(1, 'rgba(240,168,90,0.9)');
  g.fillStyle = glow;
  g.fillRect(566, 166, 138, 118);
  g.strokeStyle = '#4b4a6a';
  g.lineWidth = 8;
  g.strokeRect(560, 160, 150, 130);
  g.beginPath();
  g.moveTo(635, 160);
  g.lineTo(635, 290);
  g.stroke();
  // A warm spill under the window, and a sliver of light at the door.
  const spill = g.createRadialGradient(635, 300, 4, 635, 300, 160);
  spill.addColorStop(0, 'rgba(255,200,120,0.28)');
  spill.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = spill;
  g.fillRect(470, 200, 330, 260);
  g.fillStyle = 'rgba(255,206,130,0.8)';
  g.fillRect(222, 168, 8, 280);
  t.needsUpdate = true;
}

/** A soft round glow, white, for sprites tinted per use. */
function glowTexture(): THREE.CanvasTexture | null {
  const k = canvas(64, 64);
  if (!k) return null;
  const grad = k.g.createRadialGradient(32, 32, 1, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  k.g.fillStyle = grad;
  k.g.fillRect(0, 0, 64, 64);
  return texture(k.c);
}

/** A diya's flame: a marigold teardrop with a pale core, on transparent ground. */
function flameTexture(): THREE.CanvasTexture | null {
  const k = canvas(32, 64);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, 32, 64);
  g.fillStyle = STAPU_MARIGOLD;
  g.beginPath();
  g.moveTo(16, 62);
  g.bezierCurveTo(2, 50, 10, 24, 16, 2);
  g.bezierCurveTo(22, 24, 30, 50, 16, 62);
  g.fill();
  g.fillStyle = '#FFF6D8';
  g.beginPath();
  g.moveTo(16, 60);
  g.bezierCurveTo(9, 52, 13, 38, 16, 28);
  g.bezierCurveTo(19, 38, 23, 52, 16, 60);
  g.fill();
  return texture(c);
}

/** The lamp's pool of light on the court: warm, brightest in the middle, soft edged. */
function poolTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 256);
  if (!k) return null;
  const grad = k.g.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,214,150,0.5)');
  grad.addColorStop(0.45, 'rgba(255,206,140,0.42)');
  grad.addColorStop(0.8, 'rgba(255,190,120,0.14)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  k.g.fillStyle = grad;
  k.g.fillRect(0, 0, 256, 256);
  return texture(k.c);
}

/** The hush's dimming: clear in the middle, night round it. */
function dimTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 256);
  if (!k) return null;
  const grad = k.g.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, 'rgba(6,4,20,0)');
  grad.addColorStop(0.3, 'rgba(6,4,20,0)');
  grad.addColorStop(0.62, 'rgba(6,4,20,0.75)');
  grad.addColorStop(1, 'rgba(6,4,20,0.9)');
  k.g.fillStyle = grad;
  k.g.fillRect(0, 0, 256, 256);
  return texture(k.c);
}

/** The lamp's beam: warm at the lantern, fading to nothing at the floor and at its edges. */
function beamTexture(): THREE.CanvasTexture | null {
  const k = canvas(128, 256);
  if (!k) return null;
  const { c, g } = k;
  const down = g.createLinearGradient(0, 0, 0, 256);
  down.addColorStop(0, 'rgba(255,220,150,0.5)');
  down.addColorStop(0.6, 'rgba(255,206,130,0.22)');
  down.addColorStop(1, 'rgba(255,206,130,0)');
  g.fillStyle = down;
  g.fillRect(0, 0, 128, 256);
  // Soft sides.
  g.globalCompositeOperation = 'destination-in';
  const side = g.createLinearGradient(0, 0, 128, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.3, 'rgba(0,0,0,1)');
  side.addColorStop(0.7, 'rgba(0,0,0,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = side;
  g.fillRect(0, 0, 128, 256);
  return texture(c);
}

/**
 * A child standing, low detail, faces +Z: a waist pivot (`body`) carrying the
 * trunk, head and arms, and an arm pivot at each shoulder, the arm hanging
 * down -Y from it (rotation.z raises it sideways: + the left, - the right).
 */
function duskKid(names: { body: string; armL: string; armR: string }, opts: {
  shirt: number; legs: number; skin: number; ponytail?: boolean;
}): { root: THREE.Group; body: THREE.Group; armL: THREE.Group; armR: THREE.Group } {
  const root = new THREE.Group();
  const shirt = std(nightHex(opts.shirt));
  const legs = std(nightHex(opts.legs));
  const skin = std(nightHex(opts.skin), 0.7);
  for (const sx of [-1, 1]) {
    const leg = cap(0.055, 0.7, legs);
    leg.position.set(sx * 0.07, 0.42, 0);
    root.add(leg);
  }
  const body = pivot(names.body, 0, 0.8, 0);
  root.add(body);
  const torso = cap(0.11, 0.26, shirt);
  torso.position.set(0, 0.22, 0);
  body.add(torso);
  const h = head(skin, false);
  h.position.set(0, 0.52, 0.01);
  body.add(h);
  if (opts.ponytail) {
    const tail = cap(0.03, 0.12, std(0x1f1a24, 0.6));
    tail.position.set(0, 0.5, -0.11);
    tail.rotation.x = 0.5;
    body.add(tail);
  }
  const arm = (name: string, sx: number): THREE.Group => {
    const p = pivot(name, sx * 0.15, 0.37, 0.02);
    const a = cap(0.04, 0.28, shirt);
    a.position.set(0, -0.17, 0);
    p.add(a);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), skin);
    hand.position.set(0, -0.36, 0);
    p.add(hand);
    p.rotation.z = sx * 0.12;
    body.add(p);
    return p;
  };
  return { root, body, armL: arm(names.armL, 1), armR: arm(names.armR, -1) };
}

/**
 * The lane champion standing, arms folded, crowned, faces +Z: the folded arms
 * on a pivot at the shoulders, the head and crown on a pivot at the neck.
 */
function duskChampion(): THREE.Group {
  const root = new THREE.Group();
  const shirt = std(nightHex(0xb8402e));
  const sleeve = std(nightHex(0xa33828));
  const legs = std(nightHex(0x2b2f55));
  const skin = std(nightHex(0xa86b45), 0.7);
  for (const sx of [-1, 1]) {
    const leg = cap(0.055, 0.7, legs);
    leg.position.set(sx * 0.07, 0.42, 0);
    root.add(leg);
  }
  const torso = cap(0.11, 0.26, shirt);
  torso.position.set(0, 1.02, 0);
  root.add(torso);
  const neck = pivot(DUSK_PIVOTS.championHead, 0, 1.2, 0.01);
  root.add(neck);
  const h = head(skin, true);
  h.position.set(0, 0.12, 0);
  neck.add(h);
  // The folded arms: the upper arms down from the shoulders, the forearms crossed in front of the chest.
  const arms = pivot(DUSK_PIVOTS.championArms, 0, 1.17, 0.02);
  root.add(arms);
  for (const sx of [-1, 1]) {
    const upper = cap(0.042, 0.16, sx > 0 ? shirt : sleeve);
    upper.position.set(sx * 0.15, -0.09, 0.03);
    upper.rotation.x = -0.35;
    arms.add(upper);
  }
  const fold = cap(0.045, 0.22, shirt);
  fold.rotation.z = Math.PI / 2;
  fold.position.set(0, -0.15, 0.1);
  arms.add(fold);
  const fold2 = cap(0.043, 0.2, sleeve);
  fold2.rotation.z = Math.PI / 2;
  fold2.position.set(0.01, -0.11, 0.115);
  arms.add(fold2);
  for (const sx of [-1, 1]) {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), skin);
    hand.position.set(sx * 0.16, -0.12 - (sx > 0 ? 0.03 : 0), 0.1);
    arms.add(hand);
  }
  return root;
}

/** Dadi's charpai: a wooden frame on four legs, a rope weave. Long along X, centred on its group's origin. */
function charpai(): THREE.Group {
  const g = new THREE.Group();
  const L = 1.0;
  const W = 0.55;
  const H = 0.36;
  const wood = std(nightHex(0x7a5232), 0.8);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = box(0.05, H, 0.05, wood);
      leg.position.set(sx * (L / 2 - 0.03), H / 2, sz * (W / 2 - 0.03));
      g.add(leg);
    }
    const end = box(0.05, 0.05, W, wood);
    end.position.set(sx * (L / 2 - 0.03), H, 0);
    g.add(end);
  }
  for (const sz of [-1, 1]) {
    const rail = box(L, 0.05, 0.05, wood);
    rail.position.set(0, H, sz * (W / 2 - 0.03));
    g.add(rail);
  }
  const weave = box(L - 0.08, 0.02, W - 0.08, std(nightHex(0xc9a26a), 0.95));
  weave.position.set(0, H + 0.005, 0);
  g.add(weave);
  return g;
}

function buildDuskLaneRoom(ctx: SceneWorldContext, stage: THREE.Object3D, floorFraction: number, bodyFraction: number): StapuLaneRoom {
  const { scene } = ctx;
  const look = LANE_LOOKS.dusk;
  const unlit = (tex: THREE.CanvasTexture | null, fallback: number, transparent = false): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({
      fog: false, map: tex ?? undefined, color: tex ? 0xffffff : fallback, transparent, opacity: transparent && !tex ? 0 : 1, depthWrite: !transparent,
    });
  const named = <T extends THREE.Object3D>(o: T, name: string): T => {
    o.name = name;
    return o;
  };

  const skyTex = duskSkyTexture(look);
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: skyTex ?? undefined, color: skyTex ? 0xffffff : 0x2b2f55, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -6;
  scene.add(sky);

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  // The lane's own surfaces, washed in the night.
  const pavingTex = pavingTexture(look);
  nightWash(pavingTex);
  const ground = new THREE.Mesh(flat(), unlit(pavingTex, 0x4f4148));
  ground.renderOrder = -3;
  stage.add(ground);

  const skylineTex = skylineTexture();
  const skyline = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), unlit(skylineTex, 0x1d1b38, true));
  skyline.renderOrder = -5;
  stage.add(skyline);

  const houseTex = houseTexture(look);
  nightWash(houseTex);
  lightTheHouse(houseTex);
  const house = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), unlit(houseTex, 0x334d6f));
  house.renderOrder = -4;
  stage.add(house);

  const neighbourTex = neighbourTexture(look);
  nightWash(neighbourTex);
  const neighbour = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), unlit(neighbourTex, 0x6a6684));
  neighbour.renderOrder = -4;
  stage.add(neighbour);

  // The otla, unlit in its night colours.
  const wash = new THREE.Color(DUSK_WASH);
  const step = new THREE.Group();
  const stepBlock = box(1, 1, 1, new THREE.MeshBasicMaterial({ fog: false, color: new THREE.Color(look.stepFront).multiply(wash) }));
  step.add(stepBlock);
  const stepCap = box(1, 0.06, 1, new THREE.MeshBasicMaterial({ fog: false, color: new THREE.Color(look.stepTop).multiply(wash) }));
  step.add(stepCap);
  stage.add(step);

  // The street lamp: a cast-iron post with a collar, a scroll arm reaching in over the lane (-X of its
  // group), the lantern hanging from it.
  const iron = std(0x2e2c40, 0.55);
  const lamp = new THREE.Group();
  const POST_H = 2.35;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, POST_H, 12), iron);
  post.position.set(0, POST_H / 2, 0);
  lamp.add(post);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 12), iron);
  plinth.position.set(0, 0.09, 0);
  lamp.add(plinth);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), iron);
  collar.position.set(0, 0.62, 0);
  lamp.add(collar);
  const ARM_R = 0.22;
  const bend = new THREE.Mesh(new THREE.TorusGeometry(ARM_R, 0.018, 6, 18, Math.PI / 2), iron);
  bend.position.set(-ARM_R, POST_H - 0.02, 0);
  lamp.add(bend);
  const reach = box(0.2, 0.03, 0.03, iron);
  reach.position.set(-ARM_R - 0.1, POST_H + ARM_R - 0.02, 0);
  lamp.add(reach);
  const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI * 1.5), iron);
  scroll.position.set(-0.08, POST_H - 0.12, 0);
  lamp.add(scroll);
  const LANTERN_X = -ARM_R - 0.18;
  const LANTERN_Y = POST_H + ARM_R - 0.5;
  const hanger = box(0.012, 0.36, 0.012, iron);
  hanger.position.set(LANTERN_X, POST_H + ARM_R - 0.2, 0);
  lamp.add(hanger);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 4), iron);
  hood.position.set(LANTERN_X, LANTERN_Y + 0.12, 0);
  hood.rotation.y = Math.PI / 4;
  lamp.add(hood);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.17, 4), new THREE.MeshBasicMaterial({ fog: false, color: 0xffe6a8 }));
  glass.position.set(LANTERN_X, LANTERN_Y, 0);
  glass.rotation.y = Math.PI / 4;
  lamp.add(glass);
  const cup = box(0.1, 0.02, 0.1, iron);
  cup.position.set(LANTERN_X, LANTERN_Y - 0.095, 0);
  lamp.add(cup);
  stage.add(lamp);

  const glowTex = glowTexture();
  const sprite = (color: THREE.ColorRepresentation, opacity: number, tex = glowTex): THREE.Sprite => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex ?? undefined, color, transparent: true, opacity: tex ? opacity : 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    }));
    s.renderOrder = -1;
    return s;
  };
  const lanternGlow = named(sprite(0xffd690, 0.85), DUSK_PIVOTS.lampGlow);
  stage.add(lanternGlow);

  // The beam, from the lantern down to the floor behind her.
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  beamGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
  beamGeo.setIndex([0, 2, 1, 1, 2, 3]);
  const beamTex = beamTexture();
  const beam = named(new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
    map: beamTex ?? undefined, transparent: true, opacity: beamTex ? 0.5 : 0, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  })), DUSK_PIVOTS.lampBeam);
  beam.renderOrder = -1;
  beam.frustumCulled = false;
  stage.add(beam);

  // The pool of lamp light on the court, and the hush's dimming round it, both under the chalk.
  const poolTex = poolTexture();
  const pool = named(new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: poolTex ?? undefined, transparent: true, opacity: poolTex ? 0.88 : 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  })), DUSK_PIVOTS.lampPool);
  pool.renderOrder = -1;
  stage.add(pool);
  const dimTex = dimTexture();
  const dim = named(new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: dimTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false,
  })), DUSK_PIVOTS.hushDim);
  dim.renderOrder = -2;
  stage.add(dim);

  // The fairy lights: three swags across the lane, in her frame (x, y) at z = SWAG_Z.
  const SWAG_Z = -1.85;
  const TIES: readonly (readonly [number, number])[] = [[-2.3, 2.0], [-0.95, 2.1], [0.4, 2.02], [1.75, 2.12]];
  const SAG = 0.36;
  const marigold = new THREE.Color(STAPU_MARIGOLD).getHex();
  const BULB_COLORS = [0xffe7b0, marigold, 0xff8fb8, 0xffe7b0, 0x9be3a8, marigold, 0x8fd0ff];
  const swagPoint = (s: number, u: number): [number, number] => {
    const [x0, y0] = TIES[s];
    const [x1, y1] = TIES[s + 1];
    return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - SAG * 4 * u * (1 - u)];
  };
  const PER_SWAG = 9;
  const fairy = named(new THREE.Group(), DUSK_PIVOTS.fairyLights);
  stage.add(fairy);
  const swagNames = [DUSK_PIVOTS.swag0, DUSK_PIVOTS.swag1, DUSK_PIVOTS.swag2];
  const bulbs: { s: THREE.Sprite; x: number; y: number; k: number; rate: number; phase: number }[] = [];
  const wires: THREE.Line[] = [];
  for (let s = 0; s < TIES.length - 1; s += 1) {
    const wire = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 21 }, () => new THREE.Vector3())),
      new THREE.LineBasicMaterial({ color: 0x1e1828, transparent: true, opacity: 0.85, fog: false }),
    );
    wire.renderOrder = -1;
    wire.frustumCulled = false;
    stage.add(wire);
    wires.push(wire);
    const swag = named(new THREE.Group(), swagNames[s]);
    fairy.add(swag);
    for (let i = 0; i < PER_SWAG; i += 1) {
      const k = s * PER_SWAG + i;
      const [x, y] = swagPoint(s, (i + 0.5) / PER_SWAG);
      const color = BULB_COLORS[k % BULB_COLORS.length];
      const b = sprite(color, 0.9);
      b.userData.index = k;
      b.userData.color = color;
      swag.add(b);
      // Out of step: every bulb its own rate and phase.
      bulbs.push({ s: b, x, y: y - 0.03, k, rate: 1.8 + ((k * 5) % 7) * 0.45, phase: ((k * 7) % 13) * 0.48 });
    }
  }

  // Clay diyas at the kerb: along the otla's front edge and at the foot of the neighbour's wall.
  const flameTex = flameTexture();
  const clay = std(nightHex(0xa9532c, 0.9), 0.85);
  const DIYAS: readonly (readonly [number, number, number])[] = [
    [-1.7, 0.42, -1.73], [-1.25, 0.42, -1.73], [-0.8, 0.42, -1.73], [-0.35, 0.42, -1.73],
    [0.75, 0, -1.75], [1.6, 0, -2.25], [2.05, 0, -2.25], [2.5, 0, -2.25],
  ];
  const flames = named(new THREE.Group(), DUSK_PIVOTS.diyaFlames);
  const halos = named(new THREE.Group(), DUSK_PIVOTS.diyaGlow);
  stage.add(flames, halos);
  const diyas = DIYAS.map(([x, y, z], i) => {
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), clay);
    stage.add(bowl);
    const flame = sprite(0xffffff, 1, flameTex);
    flame.center.set(0.5, 0);
    flames.add(flame);
    const halo = sprite(0xffb85a, 0.45);
    halos.add(halo);
    return { bowl, flame, halo, x, y, z, seed: i };
  });

  // The lane round the edges.
  const cot = charpai();
  const dadi = new THREE.Group();
  // Seated as the afternoon's friends sit (seat at 0.36 of the figure), on a pivot at her seat.
  const dadiBody = pivot(DUSK_PIVOTS.dadiBody, 0, 0.36, 0);
  dadi.add(dadiBody);
  const sari = nightHex(0xf1e9d8, 0.7);
  const dadiFigure = figure({ shirt: sari, legs: sari, skin: nightHex(0x9c6a48), seated: true });
  dadiFigure.position.y = -0.36;
  dadiBody.add(dadiFigure);
  // Her pallu over her head.
  const pallu = new THREE.Mesh(new THREE.SphereGeometry(0.108, 16, 8, 0, Math.PI * 2, 0, Math.PI / 1.7), std(sari));
  pallu.position.set(0, 0.935 - 0.36, -0.012);
  dadiBody.add(pallu);
  const girl = duskKid(
    { body: DUSK_PIVOTS.girlBody, armL: DUSK_PIVOTS.girlArmL, armR: DUSK_PIVOTS.girlArmR },
    { shirt: new THREE.Color(STAPU_KITE_BLUE).getHex(), legs: 0xc98b5e, skin: 0xc98b5e, ponytail: true },
  );
  const sparklerBoy = duskKid(
    { body: DUSK_PIVOTS.sparklerBody, armL: 'stapu-dusk-sparkler-arm-l', armR: DUSK_PIVOTS.sparklerArm },
    { shirt: new THREE.Color(STAPU_KITE_GREEN).getHex(), legs: 0x2b2f55, skin: 0xb97a52 },
  );
  const thaliBoy = duskKid(
    { body: DUSK_PIVOTS.thaliBody, armL: 'stapu-dusk-thali-arm', armR: DUSK_PIVOTS.spoonArm },
    { shirt: marigold, legs: 0x2b2f55, skin: 0xc98b5e },
  );
  const champion = duskChampion();
  stage.add(cot, dadi, girl.root, sparklerBoy.root, thaliBoy.root, champion);

  // The sparkler, in the boy's raised right hand: a wire, and at its tip the spray of sparks.
  const sparkWire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 5), std(0x6b6470, 0.5));
  sparkWire.position.set(0, -0.5, 0);
  sparklerBoy.armR.add(sparkWire);
  const spray = pivot(DUSK_PIVOTS.sparkler, 0, -0.66, 0);
  sparklerBoy.armR.add(spray);
  const sparkGlow = sprite(0xffdc8c, 0.8);
  sparkGlow.scale.set(0.16, 0.16, 1);
  spray.add(sparkGlow);
  const sparkCore = sprite(0xffffff, 1);
  sparkCore.scale.set(0.035, 0.035, 1);
  spray.add(sparkCore);
  const sparks = Array.from({ length: 8 }, (_, i) => {
    const s = sprite(i % 3 ? 0xfff2c4 : marigold, 0.9);
    s.scale.set(0.03, 0.03, 1);
    spray.add(s);
    return s;
  });

  // The thali, held up in the boy's left hand, the glint on its steel; the spoon in his right.
  thaliBoy.armL.rotation.set(-1.1, 0, 0.25);
  thaliBoy.armR.rotation.set(-1.0, 0, -0.35);
  const steel = new THREE.MeshStandardMaterial({ fog: false, color: nightHex(0xc9cdd6, 0.75), roughness: 0.35, metalness: 0.3 });
  const thaliPivot = pivot(DUSK_PIVOTS.thali, 0, -0.36, 0);
  thaliBoy.armL.add(thaliPivot);
  const thali = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.012, 24), steel);
  thali.rotation.x = Math.PI / 2;
  thali.position.set(0, -0.02, 0.07);
  thaliPivot.add(thali);
  const glint = named(sprite(0xffffff, 0), DUSK_PIVOTS.thaliGlint);
  glint.position.set(-0.04, 0.03, 0.09);
  glint.scale.set(0.14, 0.14, 1);
  thaliPivot.add(glint);
  const spoon = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), steel);
  spoon.position.set(0, -0.4, 0.05);
  spoon.rotation.x = 1.2;
  thaliBoy.armR.add(spoon);

  const chair = buildChair(STAPU_DUSK_CHAIR);
  chair.visible = false;
  stage.add(chair);

  // Soft contact shadows, cool at night.
  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(14,10,30,0.55)');
    grad.addColorStop(1, 'rgba(14,10,30,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadowOf = (opacity: number): THREE.Mesh => {
    const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined, color: 0xffffff, transparent: true, opacity: shadowTex ? opacity : 0, depthWrite: false, fog: false,
    }));
    m.renderOrder = 0;
    stage.add(m);
    return m;
  };
  const feetShadow = shadowOf(0.7);
  const chairShadow = shadowOf(0.6);
  const figureShadows = [shadowOf(0.5), shadowOf(0.5), shadowOf(0.5), shadowOf(0.5), shadowOf(0.5)];

  let floorY = 0;
  let placed: { origin: THREE.Vector3; heading: number; metre: number } | null = null;
  let clock = 0;

  /** Her frame (metres, left +X, anterior +Z) to stage space. */
  const her = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 => {
    if (!placed) return into.set(0, floorY, 0);
    const { origin, heading, metre } = placed;
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    return into.set(origin.x + (x * c + z * s) * metre, floorY + y * metre, origin.z + (-x * s + z * c) * metre);
  };
  const standAt = (o: THREE.Object3D, x: number, z: number, scale: number, yaw = 0): void => {
    if (!placed) return;
    her(x, 0, z, o.position);
    o.rotation.set(0, placed.heading + yaw, 0);
    o.scale.setScalar(scale);
  };
  const plane = (m: THREE.Object3D, x: number, y: number, z: number, w: number, h: number): void => {
    if (!placed) return;
    her(x, y, z, m.position);
    m.rotation.set(0, placed.heading, 0);
    m.scale.set(w * placed.metre, h * placed.metre, 1);
  };
  const floorAt = (m: THREE.Object3D, x: number, z: number, w: number, d: number, lift: number): void => {
    if (!placed) return;
    her(x, 0, z, m.position).setY(floorY + placed.metre * lift);
    m.rotation.set(0, placed.heading, 0);
    m.scale.set(w * placed.metre, 1, d * placed.metre);
  };

  // Where everything stands, in her frame (m): well back, at the edges.
  const BACK_Z = -2.4;
  const COT = { x: -1.5, z: -1.42 };
  const DADI = { x: -1.66, z: -1.47 };
  const GIRL = { x: -0.95, z: -1.95 };
  const SPARKLER = { x: -1.45, z: -2.0 };
  const THALI = { x: 0.98, z: -1.85 };
  const CHAMPION = { x: 1.32, z: -2.0 };
  const LAMP = { x: 1.6, z: -2.15 };
  const STEP_H = 0.42;
  /** The pool of lamp light, metres across and deep, centred on the court. */
  const POOL = { x: 0, z: -0.05, w: 2.5, d: 1.7 };

  const layOut = (): void => {
    if (!placed) return;
    const { heading, metre } = placed;
    chair.visible = true;
    her(0, 0, 0, chair.position);
    chair.rotation.set(0, heading, 0);
    chair.scale.setScalar(metre);
    floorAt(feetShadow, 0, 0.1, 0.6, 0.5, 0.002);
    floorAt(chairShadow, STAPU_DUSK_CHAIR.x, STAPU_DUSK_CHAIR.z - STAPU_DUSK_CHAIR.depth / 2, 0.75, 0.62, 0.002);
    floorAt(dim, POOL.x, POOL.z, 7, 5, 0.0012);

    // The house on her right, a little narrower than the afternoon's so the lane opens on the sky past it.
    plane(house, -1.35, 2.7 / 2, BACK_Z, 3.2, 2.7);
    plane(neighbour, 2.45, 1.4, BACK_Z - 0.05, 2.4, 2.8);
    plane(skyline, 0.9, 0.55, BACK_Z - 0.6, 4.2, 1.7);
    her(-1.05, STEP_H / 2, BACK_Z + 0.35, step.position);
    step.rotation.set(0, heading, 0);
    stepBlock.scale.set(1.6 * metre, STEP_H * metre, 0.7 * metre);
    stepCap.scale.set(1.64 * metre, metre, 0.74 * metre);
    stepCap.position.set(0, (STEP_H / 2) * metre, 0);

    // The lamp at her left, its arm reaching in over the lane, the champion under it.
    standAt(lamp, LAMP.x, LAMP.z, metre);
    her(LAMP.x + LANTERN_X, LANTERN_Y, LAMP.z, lanternGlow.position);
    const beamPos = beam.geometry.getAttribute('position') as THREE.BufferAttribute;
    const corners: readonly (readonly [number, number, number])[] = [
      [LAMP.x + LANTERN_X - 0.07, LANTERN_Y - 0.1, LAMP.z],
      [LAMP.x + LANTERN_X + 0.07, LANTERN_Y - 0.1, LAMP.z],
      [-1.05, 0.004, -0.42],
      [1.05, 0.004, -0.42],
    ];
    const v = new THREE.Vector3();
    corners.forEach(([x, y, z], i) => { her(x, y, z, v); beamPos.setXYZ(i, v.x, v.y, v.z); });
    beamPos.needsUpdate = true;
    beam.geometry.computeBoundingSphere();

    // The left: dadi on her charpai, the little girl at its end, the sparkler boy on the otla behind.
    standAt(cot, COT.x, COT.z, metre, 0.12);
    standAt(dadi, DADI.x, DADI.z, metre, 0.35);
    dadi.position.y = floorY + (0.38 - 0.36) * metre;
    // The little girl stands on the otla too, at its near end.
    standAt(girl.root, GIRL.x, GIRL.z, metre * 0.68, 0.4);
    girl.root.position.y = floorY + STEP_H * metre;
    standAt(sparklerBoy.root, SPARKLER.x, SPARKLER.z, metre * 0.82, 0.3);
    sparklerBoy.root.position.y = floorY + STEP_H * metre;
    // The right: the thali boy, the champion under the lamp.
    standAt(thaliBoy.root, THALI.x, THALI.z, metre * 0.8, -0.4);
    standAt(champion, CHAMPION.x, CHAMPION.z, metre * 0.95, -0.3);
    floorAt(figureShadows[0], COT.x, COT.z, 1.25, 0.75, 0.002);
    floorAt(figureShadows[1], GIRL.x, GIRL.z, 0.4, 0.3, STEP_H + 0.032);
    floorAt(figureShadows[2], THALI.x, THALI.z, 0.45, 0.32, 0.002);
    floorAt(figureShadows[3], CHAMPION.x, CHAMPION.z, 0.55, 0.36, 0.002);
    floorAt(figureShadows[4], LAMP.x, LAMP.z, 0.4, 0.3, 0.002);

    // The fairy-light wires and bulbs.
    wires.forEach((w, s) => {
      const pos = w.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= 20; i += 1) {
        const [x, y] = swagPoint(s, i / 20);
        her(x, y, SWAG_Z, v);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
      w.geometry.computeBoundingSphere();
    });
    for (const b of bulbs) her(b.x, b.y, SWAG_Z + 0.01, b.s.position);
    for (const d of diyas) {
      her(d.x, d.y, d.z, d.bowl.position);
      d.bowl.position.y += 0.028 * metre;
      d.bowl.scale.set(metre, 0.55 * metre, metre);
      her(d.x + 0.03, d.y + 0.03, d.z, d.flame.position);
      her(d.x + 0.03, d.y + 0.06, d.z, d.halo.position);
    }
    idle();
  };

  /** The lane's idle life at the room's clock: rewritten every frame, before the props move anything. */
  const idle = (): void => {
    if (!placed) return;
    const { metre } = placed;
    const t = clock;
    // The bulbs twinkle out of step.
    for (const b of bulbs) {
      const tw = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * b.rate + b.phase));
      (b.s.material as THREE.SpriteMaterial).opacity = glowTex ? tw : 0;
      const sc = 0.085 * metre;
      b.s.scale.set(sc, sc, 1);
    }
    // The lamp flickers faintly.
    const flick = 1 + 0.03 * Math.sin(t * 7.3) + 0.02 * Math.sin(t * 13.1 + 1.3);
    floorAt(pool, POOL.x, POOL.z, POOL.w, POOL.d, 0.0015);
    (pool.material as THREE.MeshBasicMaterial).opacity = poolTex ? 0.88 * flick : 0;
    (beam.material as THREE.MeshBasicMaterial).opacity = beamTex ? 0.5 * flick : 0;
    const lg = 0.55 * metre * flick;
    lanternGlow.scale.set(lg, lg, 1);
    // The diyas flicker, each its own way.
    for (const d of diyas) {
      const f = 1 + 0.16 * Math.sin(t * (9 + d.seed) + d.seed * 1.7) + 0.08 * Math.sin(t * (17 + d.seed * 0.7) + d.seed);
      d.flame.scale.set(0.035 * (2 - f) * metre, 0.07 * f * metre, 1);
      const hs = 0.22 * (0.9 + 0.1 * f) * metre;
      d.halo.scale.set(hs, hs, 1);
    }
    // The sparkler boy waves it slowly over his head; the sparks fizz at its tip.
    sparklerBoy.armR.rotation.set(0, 0, -2.55 + 0.18 * Math.sin(t * 2.6));
    const fizz = Math.floor(t * 18);
    sparkGlow.scale.setScalar(0.16 * (0.9 + 0.1 * Math.sin(t * 31)));
    sparks.forEach((s, i) => {
      const a = (i / sparks.length) * Math.PI * 2 + fizz * 0.7;
      const r = 0.05 + 0.04 * rand(i + fizz);
      s.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    });
  };

  const fit = (width: number, height: number): void => {
    floorY = -height * floorFraction;
    const metre = (height * bodyFraction) / 1.7;
    const camZ = ctx.rig.screenPlaneDistance;
    const skyZ = -height * 3.2;
    const k = (camZ - skyZ) / camZ;
    const skyW = width * k * 1.4;
    const skyH = height * k * 1.4;
    sky.position.set(0, height * 0.2, skyZ);
    sky.scale.set(skyW, skyH, 1);
    if (skyTex) {
      const a = skyW / skyH;
      if (a >= 1) { skyTex.repeat.set(1, 1 / a); skyTex.offset.set(0, (1 - 1 / a) / 2); }
      else { skyTex.repeat.set(a, 1); skyTex.offset.set((1 - a) / 2, 0); }
    }
    const groundDepth = height * 3;
    const backZ = -metre * 2.4;
    ground.position.set(0, floorY, backZ + groundDepth / 2);
    ground.scale.set(width * 8, 1, groundDepth);
    if (pavingTex) pavingTex.repeat.set((width * 8) / (metre * 1.2), groundDepth / (metre * 1.2));
    layOut();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      clock = seconds;
      idle();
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
