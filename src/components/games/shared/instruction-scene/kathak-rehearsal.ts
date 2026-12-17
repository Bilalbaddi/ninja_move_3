/**
 * kathak-rehearsal — Kathak Chakkar Level 2's room: the rehearsal hall of the
 * same Lucknow school in the late afternoon, the room the player sees in the
 * activity (`kathak-stage.tsx`'s `rehearsal`, the brief's section 7.3), built
 * around the demonstrator.
 *
 * The rehearsal floor of a real auditorium: dark polished stage boards; a
 * dusk-gold backcloth with a painted cusped arch in gold; deep maroon velvet
 * curtains half drawn at both sides, tied back with gold rope, under a maroon
 * valance with a gold fringe; a black work-light batten above the stage with
 * five bare rehearsal lamps (the prop layer flickers them on in sequence
 * during "ankle bells on"); a warm amber wash from the upper right, as from
 * high windows behind the hall, in faint shafts across the boards.
 *
 * Six figures watch, against the classroom's four (the brief's "the audience
 * grows"): the teacher STANDING at her left (the reader's right), arms folded,
 * a maroon shawl with a gold edge over the shoulders; the tabla player seated
 * in front of the teacher; three fellow dancers in costume waiting in the
 * wings at her right (the reader's left), flared skirts, dupattas, tiny glints
 * of their own ankle bells; and the harmonium player seated at their feet. A
 * plain wooden chair stands within her reach, outside the circle she turns in
 * (Level 1's `KATHAK_CHAIR`).
 *
 * ── DRAWN, NOT A PLATE; IN THE STAGE; NOTHING OVER HER ──
 *
 * As `kathak-classroom.ts`: canvas textures and primitives, nothing fetched;
 * everything in the world's stage group, inside the camera's far plane; every
 * figure back and to the sides, so nothing hides a foot, a step or the
 * painted circle. Heads, hands, the bellows, the dancers and the work lights
 * carry names (`KATHAK_REHEARSAL_PIVOTS`) the prop layer moves on the clip's
 * own clock.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import { KATHAK } from '@/lib/kathak/kathak-palette';
import {
  KATHAK_CHAIR, KATHAK_PIVOTS, box, buildChair, canvas, cap, cuspedArch, durrieTexture, floorTexture, rand,
  seatedFigure, shaftTexture, std, tablaPair, texture, type KathakClassroomRoom,
} from './kathak-classroom';

/** The standing teacher, metres in her frame (the reader's right, back). */
export const KATHAK_REHEARSAL_TEACHER = Object.freeze({ x: 0.74, z: -2.1 });
/** The tabla player, seated in front of the teacher. */
export const KATHAK_REHEARSAL_TABLA = Object.freeze({ x: 0.86, z: -1.28 });
/** The harmonium player, seated at the dancers' feet (the reader's left). */
export const KATHAK_REHEARSAL_HARMONIUM = Object.freeze({ x: -0.72, z: -1.45 });
/** The three fellow dancers waiting in the wings, each turned toward her. */
export const KATHAK_REHEARSAL_DANCERS = Object.freeze([
  Object.freeze({ x: -1.04, z: -2.12, skirt: KATHAK.rose, top: KATHAK.marigold, dupatta: KATHAK.lampGold, skin: 0xb07a52 }),
  Object.freeze({ x: -1.36, z: -1.9, skirt: KATHAK.teal, top: KATHAK.vermilion, dupatta: KATHAK.rose, skin: 0xc28a60 }),
  Object.freeze({ x: -0.7, z: -2.26, skirt: KATHAK.vermilion, top: '#3a3f7a', dupatta: KATHAK.marigold, skin: 0x9a6440 }),
]);
/** The work-light batten: height, depth and the five lamps' x, metres in her frame. */
export const KATHAK_BATTEN = Object.freeze({ y: 2.3, z: -1.6, lampsX: Object.freeze([-1.3, -0.65, 0, 0.65, 1.3]) });

/** Named parts the prop layer moves. */
export const KATHAK_REHEARSAL_PIVOTS = Object.freeze({
  /** The teacher's head (the slow nod); Level 1's name, so the same lookup serves both. */
  teacherHead: KATHAK_PIVOTS.teacherHead,
  tablaHead: 'kathak-tabla-player-head',
  tablaHandL: 'kathak-tabla-player-hand-l',
  tablaHandR: 'kathak-tabla-player-hand-r',
  harmoniumHead: 'kathak-harmonium-head',
  bellows: 'kathak-harmonium-bellows',
  dancer: (i: number): string => `kathak-dancer-${i}`,
  bulb: (i: number): string => `kathak-worklight-bulb-${i}`,
  halo: (i: number): string => `kathak-worklight-halo-${i}`,
});

const BACK_Z = -2.35;
const WALL_W = 7.4;
const WALL_H = 4.2;
const RIG_ANKLE_Z = 0.1134;

/** The back of the stage: dusk-gold backcloth, gold arch, maroon curtains half drawn, the valance. */
function wallTexture(): THREE.CanvasTexture | null {
  const W = 2048;
  const H = Math.round((2048 * WALL_H) / WALL_W);
  const k = canvas(W, H);
  if (!k) return null;
  const { c, g } = k;
  const px = W / WALL_W;
  const yOf = (m: number): number => H - m * px;
  const xOf = (m: number): number => W / 2 + m * px;

  // The backcloth: deep plum at the edges, dusk gold where the stage light falls.
  g.fillStyle = '#3d1f2c';
  g.fillRect(0, 0, W, H);
  const cloth = g.createRadialGradient(xOf(0.2), yOf(1.5), 30, xOf(0), yOf(1.4), W * 0.42);
  cloth.addColorStop(0, '#e2a861');
  cloth.addColorStop(0.45, '#b06a43');
  cloth.addColorStop(1, 'rgba(61,31,44,0)');
  g.fillStyle = cloth;
  g.fillRect(0, 0, W, H);
  // Faint vertical seams of the cloth.
  for (let x = 0; x < W; x += 96) {
    g.fillStyle = `rgba(40,15,20,${0.05 + rand(x) * 0.05})`;
    g.fillRect(x, 0, 3, H);
  }
  // The painted cusped arch, gold on the cloth, and a faint lotus medallion in it.
  g.save();
  g.strokeStyle = 'rgba(240,196,110,0.75)';
  g.lineWidth = 10;
  cuspedArch(g, xOf(0), yOf(1.7), 0.6 * px, 0.45 * px, yOf(0.12));
  g.stroke();
  g.strokeStyle = 'rgba(240,196,110,0.35)';
  g.lineWidth = 4;
  cuspedArch(g, xOf(0), yOf(1.7), 0.53 * px, 0.4 * px, yOf(0.12));
  g.stroke();
  g.restore();
  for (let p = 0; p < 12; p += 1) {
    const a = (p / 12) * Math.PI * 2;
    g.fillStyle = 'rgba(255,214,140,0.13)';
    g.beginPath();
    g.ellipse(xOf(0) + Math.cos(a) * 0.22 * px, yOf(1.95) + Math.sin(a) * 0.22 * px, 0.12 * px, 0.045 * px, a, 0, Math.PI * 2);
    g.fill();
  }
  // The amber wash from the upper right, as from the hall's high windows.
  const wash = g.createRadialGradient(xOf(2.6), yOf(4.0), 20, xOf(2.0), yOf(3.2), W * 0.5);
  wash.addColorStop(0, 'rgba(255,196,110,0.6)');
  wash.addColorStop(1, 'rgba(255,196,110,0)');
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);

  // The curtains, half drawn and tied back, deep maroon velvet with soft folds and a gold edge.
  const curtain = (side: number): void => {
    const inner = (m: number): number => {
      // Inner edge (metres from centre) at height m: tied back at 1.15 m.
      const tie = 1.15;
      if (m >= tie) return 0.68 + 0.34 * Math.max(0, 1 - (m - tie) / (2.6 - tie)) ** 1.6;
      return 1.02 - 0.14 * ((tie - m) / tie);
    };
    g.save();
    g.beginPath();
    const steps = 60;
    const edge = side > 0 ? W : 0;
    g.moveTo(edge, yOf(2.7));
    for (let i = 0; i <= steps; i += 1) {
      const m = 2.7 - (2.7 * i) / steps;
      g.lineTo(xOf(side * inner(m)), yOf(m));
    }
    g.lineTo(edge, H);
    g.closePath();
    g.clip();
    const x0 = side > 0 ? xOf(0.6) : 0;
    const x1 = side > 0 ? W : xOf(-0.6);
    g.fillStyle = '#5a1420';
    g.fillRect(x0, 0, x1 - x0, H);
    for (let x = x0; x < x1; x += 34) {
      const fold = g.createLinearGradient(x, 0, x + 34, 0);
      fold.addColorStop(0, 'rgba(25,4,8,0.55)');
      fold.addColorStop(0.45, 'rgba(160,50,60,0.35)');
      fold.addColorStop(1, 'rgba(25,4,8,0.55)');
      g.fillStyle = fold;
      g.fillRect(x, 0, 34, H);
    }
    g.restore();
    // The gold edge along the inner side.
    g.strokeStyle = KATHAK.brass;
    g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const m = 2.7 - (2.7 * i) / steps;
      if (i === 0) g.moveTo(xOf(side * inner(m)), yOf(m)); else g.lineTo(xOf(side * inner(m)), yOf(m));
    }
    g.stroke();
    // The gold rope tie-back.
    g.strokeStyle = '#e3b04a';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(xOf(side * 1.03), yOf(1.18));
    g.quadraticCurveTo(xOf(side * 1.4), yOf(1.05), xOf(side * 1.9), yOf(1.2));
    g.stroke();
    g.fillStyle = '#e3b04a';
    g.beginPath();
    g.ellipse(xOf(side * 1.07), yOf(1.08), 10, 26, 0, 0, Math.PI * 2);
    g.fill();
  };
  curtain(-1);
  curtain(1);

  // The valance across the top: maroon, a gold braid and a scalloped gold fringe.
  const vTop = yOf(3.0);
  const vBot = yOf(2.6);
  g.fillStyle = '#1a0c10';
  g.fillRect(0, 0, W, vTop);
  g.fillStyle = '#5a1420';
  g.fillRect(0, vTop, W, vBot - vTop);
  for (let x = 0; x < W; x += 60) {
    g.fillStyle = 'rgba(25,4,8,0.35)';
    g.fillRect(x, vTop, 18, vBot - vTop);
  }
  g.fillStyle = KATHAK.brass;
  g.fillRect(0, vBot - 14, W, 8);
  for (let x = 0; x < W; x += 40) {
    g.fillStyle = '#e3b04a';
    g.beginPath();
    g.arc(x + 20, vBot, 20, 0, Math.PI);
    g.fill();
    for (let f = 0; f < 5; f += 1) g.fillRect(x + 6 + f * 7, vBot + 8, 2, 22);
  }
  // The stage's back edge: a dark skirting where cloth meets boards.
  g.fillStyle = '#24130e';
  g.fillRect(0, yOf(0.08), W, H - yOf(0.08));
  return texture(c);
}

/** The amber pool the windows lay on the boards: a soft warm decal. */
function poolTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 256);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 126);
  grad.addColorStop(0, 'rgba(255,196,120,0.6)');
  grad.addColorStop(1, 'rgba(255,196,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return texture(c);
}

/** A soft round glow, for the work lights' halos. */
function glowTexture(): THREE.CanvasTexture | null {
  const k = canvas(128, 128);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}

/**
 * A standing figure, built facing +Z, feet at y 0: the teacher (a saree's
 * straight skirt, a shawl round the shoulders, arms folded) or a dancer
 * (a flared anarkali, a dupatta across the chest, arms relaxed, a braid, the
 * glint of ankle bells below the hem). The head is named for the prop layer.
 */
export function standingFigure(opts: {
  kind: 'teacher' | 'dancer'; skirt: THREE.ColorRepresentation; top: THREE.ColorRepresentation;
  drape: THREE.ColorRepresentation; skin: THREE.ColorRepresentation; scale: number; headName?: string;
}): THREE.Group {
  const g = new THREE.Group();
  const teacher = opts.kind === 'teacher';
  const skirtM = std(opts.skirt, 0.9);
  const topM = std(opts.top, 0.85);
  const skin = std(opts.skin, 0.7);
  const drape = std(opts.drape, 0.95);
  const hair = std(0x1b1418, 0.6);
  const gold = new THREE.MeshStandardMaterial({
    fog: false, color: KATHAK.lampGold, emissive: new THREE.Color(KATHAK.brass), emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.8,
  });
  // Legs below the hem (a dancer's churidar; the teacher's saree reaches the floor).
  if (!teacher) {
    for (const sx of [-1, 1]) {
      const shin = cap(0.04, 0.12, std(KATHAK.ivory, 0.9));
      shin.position.set(sx * 0.065, 0.1, 0);
      g.add(shin);
      const foot = box(0.07, 0.04, 0.14, skin);
      foot.position.set(sx * 0.07, 0.02, 0.04);
      g.add(foot);
      // The glint of her own ankle bells.
      for (let b = 0; b < 7; b += 1) {
        const a = (b / 7) * Math.PI * 2;
        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), gold);
        bell.position.set(sx * 0.065 + Math.cos(a) * 0.046, 0.07, Math.sin(a) * 0.046);
        g.add(bell);
      }
    }
  }
  const hemY = teacher ? 0.02 : 0.15;
  const waistY = 0.9;
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(teacher ? 0.15 : 0.12, teacher ? 0.23 : 0.33, waistY - hemY, 24),
    skirtM,
  );
  skirt.position.y = (waistY + hemY) / 2;
  g.add(skirt);
  // A gold border at the hem.
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(teacher ? 0.226 : 0.325, teacher ? 0.232 : 0.335, 0.04, 24, 1, true), gold);
  hem.position.y = hemY + 0.025;
  g.add(hem);
  const torso = cap(0.12, 0.3, topM);
  torso.position.y = 1.13;
  torso.scale.set(1, 1, 0.8);
  g.add(torso);
  const neck = cap(0.038, 0.05, skin);
  neck.position.y = 1.42;
  g.add(neck);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.46, 0);
  if (opts.headName) headGroup.name = opts.headName;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), skin);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.set(0, 0.07, 0.01);
  headGroup.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.094, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  hairCap.position.set(0, 0.085, -0.004);
  hairCap.rotation.x = -0.25;
  headGroup.add(hairCap);
  if (teacher) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), hair);
    bun.position.set(0, 0.07, -0.1);
    headGroup.add(bun);
  } else {
    const braid = cap(0.028, 0.32, hair);
    braid.position.set(0, -0.12, -0.1);
    braid.rotation.x = 0.12;
    headGroup.add(braid);
  }
  g.add(headGroup);

  if (teacher) {
    // The shawl round the shoulders, a gold edge at its hem.
    const shawl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.215, 0.4, 20, 1, true),
      new THREE.MeshStandardMaterial({ fog: false, color: opts.drape, roughness: 0.95, side: THREE.DoubleSide }),
    );
    shawl.position.y = 1.18;
    shawl.scale.set(1, 1, 0.82);
    g.add(shawl);
    const shawlTop = new THREE.Mesh(new THREE.SphereGeometry(0.172, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), drape);
    shawlTop.position.y = 1.37;
    shawlTop.scale.set(1, 0.3, 0.82);
    g.add(shawlTop);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.007, 6, 32), gold);
    edge.rotation.x = Math.PI / 2;
    edge.position.y = 0.985;
    edge.scale.set(1, 0.82, 1);
    g.add(edge);
    // Arms folded: forearms across the front of the shawl, one over the other, hands at the elbows.
    for (const [sx, y, z] of [[1, 1.1, 0.19], [-1, 1.13, 0.205]] as const) {
      const fore = cap(0.036, 0.26, drape);
      fore.rotation.z = Math.PI / 2;
      fore.rotation.y = sx * 0.12;
      fore.position.set(sx * 0.01, y, z);
      g.add(fore);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 8), skin);
      hand.position.set(-sx * 0.15, y + 0.01, z - 0.01);
      g.add(hand);
    }
  } else {
    // The dupatta across the chest and hanging behind.
    const sash = box(0.09, 0.4, 0.02, drape);
    sash.position.set(0.02, 1.15, 0.1);
    sash.rotation.set(0.1, 0, 0.6);
    g.add(sash);
    const hang = box(0.12, 0.6, 0.02, drape);
    hang.position.set(0.1, 1.0, -0.11);
    hang.rotation.set(-0.08, 0, 0.08);
    g.add(hang);
    // Arms relaxed at the sides.
    for (const sx of [-1, 1]) {
      const upper = cap(0.038, 0.2, topM);
      upper.position.set(sx * 0.165, 1.2, 0);
      upper.rotation.z = sx * 0.16;
      g.add(upper);
      const fore = cap(0.032, 0.2, skin);
      fore.position.set(sx * 0.2, 0.97, 0.02);
      fore.rotation.z = sx * 0.12;
      g.add(fore);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), skin);
      hand.position.set(sx * 0.215, 0.84, 0.03);
      g.add(hand);
    }
  }
  g.scale.setScalar(opts.scale);
  return g;
}

/** The harmonium: a wooden box, ivory keys on top, the bellows at the back (named, hinged at the bottom). */
export function harmonium(): THREE.Group {
  const g = new THREE.Group();
  const wood = std(0x6b3a1e, 0.55);
  const body = box(0.38, 0.15, 0.22, wood);
  body.position.y = 0.075;
  g.add(body);
  const keys = box(0.32, 0.014, 0.07, std(KATHAK.ivory, 0.5));
  keys.position.set(0, 0.155, 0.06);
  g.add(keys);
  for (let i = 0; i < 14; i += 1) {
    if ([2, 6, 9, 13].includes(i)) continue;
    const k = box(0.012, 0.012, 0.04, std(0x141012, 0.5));
    k.position.set(-0.15 + i * 0.023, 0.165, 0.045);
    g.add(k);
  }
  const trim = box(0.39, 0.012, 0.225, std(KATHAK.brass, 0.4));
  trim.position.y = 0.15;
  g.add(trim);
  const bellows = new THREE.Group();
  bellows.name = KATHAK_REHEARSAL_PIVOTS.bellows;
  const flap = box(0.36, 0.13, 0.015, std(0x8a5a32, 0.7));
  flap.position.set(0, 0.065, 0);
  bellows.add(flap);
  bellows.position.set(0, 0.01, -0.118);
  g.add(bellows);
  return g;
}

/**
 * Build the rehearsal hall into `stage`.
 *
 * @param floorFraction The setting's `floor`.
 * @param bodyFraction The setting's `bodyHeight`, which sets the room's scale.
 */
export function buildKathakRehearsalRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  floorFraction: number,
  bodyFraction: number,
): KathakClassroomRoom {
  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const floorTex = floorTexture();
  if (floorTex) floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  // Stage boards: the classroom's polished wood, a shade darker under the stage light.
  const floor = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: floorTex ?? undefined, color: floorTex ? 0xd2b8a2 : 0x5a3520, roughness: 0.4, metalness: 0.05,
  }));
  floor.renderOrder = -3;
  stage.add(floor);

  const wallTex = wallTexture();
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    fog: false, map: wallTex ?? undefined, color: wallTex ? 0xf2e6d6 : 0x5a1420,
  }));
  wall.renderOrder = -4;
  stage.add(wall);

  const poolTex = poolTexture();
  const pool = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: poolTex ?? undefined, transparent: true, opacity: poolTex ? 0.7 : 0, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending,
  }));
  pool.renderOrder = -2;
  stage.add(pool);

  const shaftTex = shaftTexture();
  const shafts: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: shaftTex ?? undefined, color: 0xffc27a, transparent: true, opacity: shaftTex ? 0.22 - i * 0.04 : 0,
      depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    m.renderOrder = 5;
    stage.add(m);
    shafts.push(m);
  }

  // The work-light batten: a black bar, five lamp housings, bare bulbs and their halos.
  const glowTex = glowTexture();
  const batten = new THREE.Group();
  const black = std(0x121010, 0.6);
  const bar = box(3.0, 0.05, 0.05, black);
  batten.add(bar);
  const bulbs: THREE.Mesh[] = [];
  const halos: THREE.Sprite[] = [];
  KATHAK_BATTEN.lampsX.forEach((x, i) => {
    const clamp = box(0.03, 0.06, 0.03, black);
    clamp.position.set(x, -0.05, 0);
    batten.add(clamp);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.09, 16, 1, true),
      new THREE.MeshStandardMaterial({ fog: false, color: 0x1a1716, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
    housing.position.set(x, -0.115, 0.01);
    housing.rotation.x = 0.25;
    batten.add(housing);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), new THREE.MeshStandardMaterial({
      fog: false, color: 0xfff1cf, emissive: new THREE.Color(0xffc46a), emissiveIntensity: 0.05, roughness: 0.3,
    }));
    bulb.name = KATHAK_REHEARSAL_PIVOTS.bulb(i);
    bulb.position.set(x, -0.165, 0.025);
    batten.add(bulb);
    bulbs.push(bulb);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex ?? undefined, color: 0xffc46a, transparent: true, opacity: 0, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending,
    }));
    halo.name = KATHAK_REHEARSAL_PIVOTS.halo(i);
    halo.position.set(x, -0.165, 0.04);
    halo.scale.set(0.42, 0.42, 1);
    halo.renderOrder = 6;
    batten.add(halo);
    halos.push(halo);
  });
  stage.add(batten);

  const durrieTex = durrieTexture();
  const durrieMat = new THREE.MeshStandardMaterial({ fog: false, map: durrieTex ?? undefined, color: durrieTex ? 0xffffff : 0x8a6a4a, roughness: 1 });
  const durrieTabla = new THREE.Mesh(flat(), durrieMat);
  const durrieHarm = new THREE.Mesh(flat(), durrieMat);
  stage.add(durrieTabla, durrieHarm);

  // The teacher, standing, arms folded.
  const teacher = standingFigure({
    kind: 'teacher', skirt: KATHAK.ivory, top: KATHAK.ivory, drape: KATHAK.maroon, skin: 0xa86e48, scale: 1.02,
    headName: KATHAK_REHEARSAL_PIVOTS.teacherHead,
  });
  const teacherGroup = new THREE.Group();
  teacherGroup.add(teacher);
  stage.add(teacherGroup);

  // The tabla player behind the drums.
  const tablaPlayer = seatedFigure({
    shirt: '#2c3566', legs: KATHAK.ivory, drape: KATHAK.sandstone, skin: 0x8f5e3c, scale: 0.98,
    headName: KATHAK_REHEARSAL_PIVOTS.tablaHead, handNames: [KATHAK_REHEARSAL_PIVOTS.tablaHandL, KATHAK_REHEARSAL_PIVOTS.tablaHandR],
    handsForward: 0.24,
  });
  const tabla = tablaPair();
  const tablaGroup = new THREE.Group();
  tablaGroup.add(tablaPlayer);
  tabla.position.set(0, 0, 0.34);
  tablaGroup.add(tabla);
  stage.add(tablaGroup);

  // The harmonium player at the dancers' feet.
  const harmPlayer = seatedFigure({
    shirt: KATHAK.ivory, legs: '#2c3566', drape: KATHAK.teal, skin: 0xb07a52, scale: 0.96,
    headName: KATHAK_REHEARSAL_PIVOTS.harmoniumHead, handsForward: 0.2,
  });
  const harm = harmonium();
  const harmGroup = new THREE.Group();
  harmGroup.add(harmPlayer);
  harm.position.set(0, 0, 0.33);
  harmGroup.add(harm);
  stage.add(harmGroup);

  // Three fellow dancers in the wings; each figure is named so the prop layer can sway it.
  const dancers = KATHAK_REHEARSAL_DANCERS.map((d, i) => {
    const f = standingFigure({ kind: 'dancer', skirt: d.skirt, top: d.top, drape: d.dupatta, skin: d.skin, scale: 0.97 - i * 0.02 });
    f.name = KATHAK_REHEARSAL_PIVOTS.dancer(i);
    const outer = new THREE.Group();
    outer.add(f);
    stage.add(outer);
    return outer;
  });

  const chair = buildChair();
  chair.visible = false;
  stage.add(chair);

  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(20,8,4,0.6)');
    grad.addColorStop(1, 'rgba(20,8,4,0)');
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
  const tablaShadow = shadowOf();
  const harmShadow = shadowOf();
  const dancerShadows = KATHAK_REHEARSAL_DANCERS.map(() => shadowOf());

  let floorY = 0;
  let placed: { origin: THREE.Vector3; heading: number; metre: number } | null = null;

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
    const toward = Math.atan2(0 - x, RIG_ANKLE_Z - z);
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

    her(0, KATHAK_BATTEN.y, KATHAK_BATTEN.z, batten.position);
    batten.rotation.set(0, heading, 0);
    batten.scale.setScalar(metre);

    // The windows' amber light: shafts from the upper right down across the boards at her
    // left (the reader's right), and the warm pool where they land, clear of her circle.
    lay(pool, 1.05, -0.5, 1.7, 1.3, 0.003);
    for (let i = 0; i < shafts.length; i += 1) {
      const s = shafts[i];
      const from = her(2.1 - i * 0.3, 3.0, BACK_Z + 0.05);
      const to = her(1.25 - i * 0.28, 0, -0.35 + i * 0.1);
      s.position.copy(from).add(to).multiplyScalar(0.5);
      const yAxis = from.clone().sub(to);
      const len = yAxis.length();
      yAxis.normalize();
      const xAxis = new THREE.Vector3().crossVectors(yAxis, new THREE.Vector3(0, 0, 1)).normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
      s.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
      s.scale.set(0.36 * metre, len, 1);
    }

    seat(teacherGroup, KATHAK_REHEARSAL_TEACHER.x, KATHAK_REHEARSAL_TEACHER.z);
    lay(teacherShadow, KATHAK_REHEARSAL_TEACHER.x, KATHAK_REHEARSAL_TEACHER.z, 0.6, 0.45);
    seat(tablaGroup, KATHAK_REHEARSAL_TABLA.x, KATHAK_REHEARSAL_TABLA.z);
    lay(durrieTabla, KATHAK_REHEARSAL_TABLA.x, KATHAK_REHEARSAL_TABLA.z + 0.12, 0.9, 0.72, 0.004);
    lay(tablaShadow, KATHAK_REHEARSAL_TABLA.x, KATHAK_REHEARSAL_TABLA.z + 0.05, 0.85, 0.65);
    seat(harmGroup, KATHAK_REHEARSAL_HARMONIUM.x, KATHAK_REHEARSAL_HARMONIUM.z);
    lay(durrieHarm, KATHAK_REHEARSAL_HARMONIUM.x, KATHAK_REHEARSAL_HARMONIUM.z + 0.12, 0.85, 0.7, 0.004);
    lay(harmShadow, KATHAK_REHEARSAL_HARMONIUM.x, KATHAK_REHEARSAL_HARMONIUM.z + 0.05, 0.8, 0.6);
    KATHAK_REHEARSAL_DANCERS.forEach((d, i) => {
      seat(dancers[i], d.x, d.z);
      lay(dancerShadows[i], d.x, d.z, 0.85, 0.6);
    });
  };

  const fit = (width: number, height: number): void => {
    floorY = -height * floorFraction;
    const metre = (height * bodyFraction) / 1.7;
    const depth = height * 3;
    const backZ = BACK_Z * metre;
    floor.position.set(0, floorY, backZ + depth / 2);
    floor.scale.set(width * 8, 1, depth);
    if (floorTex) floorTex.repeat.set((width * 8) / metre, depth / metre);
    layOut();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      // The window light breathes very slowly.
      for (let i = 0; i < shafts.length; i += 1) {
        const m = shafts[i].material as THREE.MeshBasicMaterial;
        m.opacity = (0.22 - i * 0.04) * (0.85 + 0.15 * Math.sin(seconds * 0.4 + i));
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
