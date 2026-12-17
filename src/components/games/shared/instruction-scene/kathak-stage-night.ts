/**
 * kathak-stage-night — Kathak Chakkar Level 3's room: a proscenium stage at
 * night with a full hall, the room the player sees in the activity
 * (`kathak-stage.tsx`'s `stage`, the brief's section 7.3), built around the
 * demonstrator.
 *
 * The summit of the story: dark polished stage boards; a deep maroon
 * backcloth with a faint gold arch, warm where the spotlight spills; deep
 * maroon velvet curtains at both sides with a gold fringe at the inner edge
 * (the prop layer parts them a little further during "curtain up"); a swagged
 * maroon valance with gold fringe and tassels under a gold proscenium bar; a
 * warm spotlight from above, its beam and its pool on the boards (the prop
 * layer opens them); a row of small warm footlights along the stage's front
 * edge, the apron dropping to the hall below; and the full hall: three rows
 * of seated head-and-shoulder silhouettes in night indigo from wall to wall,
 * the front row faintly lit by the stage, the back rows almost black, a few
 * tiny saree-border and phone-screen glints.
 *
 * At the side of the stage (the reader's right) the tabla player and the
 * harmonium player sit on a durrie. The teacher stands hidden behind the
 * right curtain; the prop layer brings her silhouette, rim-lit in gold, to the
 * curtain's edge for "from the wings" and takes her back. A plain wooden chair
 * stands within her reach, outside the circle she turns in (`KATHAK_CHAIR`).
 *
 * ── DRAWN, NOT A PLATE; IN THE STAGE; NOTHING OVER HER ──
 *
 * As `kathak-rehearsal.ts`: canvas textures and primitives, nothing fetched;
 * everything in the world's stage group, inside the camera's far plane; the
 * musicians and the teacher back and to the side, the hall in front of and
 * below the stage's edge, so nothing hides a foot, a step or the painted
 * circle. Every part the prop layer moves carries a name
 * (`KATHAK_STAGE_PIVOTS`) and sits in one frame group in her metres.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import { KATHAK } from '@/lib/kathak/kathak-palette';
import {
  KATHAK_CHAIR, buildChair, canvas, cuspedArch, durrieTexture, floorTexture, rand, seatedFigure, std, tablaPair,
  texture, type KathakClassroomRoom,
} from './kathak-classroom';
import { KATHAK_REHEARSAL_PIVOTS, harmonium, standingFigure } from './kathak-rehearsal';

/** The tabla player, seated at the side of the stage (the reader's right). */
export const KATHAK_STAGE_TABLA = Object.freeze({ x: 0.8, z: -1.2 });
/** The harmonium player, beside and behind the tabla player. */
export const KATHAK_STAGE_HARMONIUM = Object.freeze({ x: 0.5, z: -1.95 });
/** The teacher in the wings: hidden behind the right curtain at `hiddenX`, at its edge at `shownX`. */
export const KATHAK_STAGE_TEACHER = Object.freeze({ hiddenX: 1.45, shownX: 1.0, z: -2.12 });
/** The curtains: their plane's depth, and the inner edge before and after "curtain up". */
export const KATHAK_CURTAINS = Object.freeze({ z: -1.78, closedX: 0.86, openX: 0.94 });
/** The stage's front edge, the footlights on it, and the hall below. */
export const KATHAK_STAGE_EDGE = Object.freeze({ z: 1.2, footlightZ: 1.13, drop: 1.05 });
/**
 * The full hall: three rows, front to back, each a depth, a seated head height
 * (stage boards at 0), a size and a light. Drawn smaller than life and close
 * under the stage's lip, so from the phone's height they read as a band of
 * heads just below the footlights, never over the stage.
 */
export const KATHAK_HALL_ROWS = Object.freeze([
  Object.freeze({ z: 1.4, head: -0.07, count: 23, size: 0.55, lit: 1 }),
  Object.freeze({ z: 1.6, head: -0.05, count: 25, size: 0.58, lit: 0.45 }),
  Object.freeze({ z: 1.8, head: -0.03, count: 27, size: 0.61, lit: 0.18 }),
]);

/** Named parts the prop layer moves. */
export const KATHAK_STAGE_PIVOTS = Object.freeze({
  /** The musicians' heads and hands, and the bellows: the rehearsal hall's names, so the same lookups serve. */
  tablaHead: KATHAK_REHEARSAL_PIVOTS.tablaHead,
  tablaHandL: KATHAK_REHEARSAL_PIVOTS.tablaHandL,
  tablaHandR: KATHAK_REHEARSAL_PIVOTS.tablaHandR,
  harmoniumHead: KATHAK_REHEARSAL_PIVOTS.harmoniumHead,
  bellows: KATHAK_REHEARSAL_PIVOTS.bellows,
  curtainL: 'kathak-stage-curtain-l',
  curtainR: 'kathak-stage-curtain-r',
  teacher: 'kathak-stage-teacher',
  teacherRim: 'kathak-stage-teacher-rim',
  beam: 'kathak-stage-spot-beam',
  pool: 'kathak-stage-spot-pool',
  backGlow: 'kathak-stage-back-glow',
  footlight: (i: number): string => `kathak-stage-footlight-${i}`,
  /** One seated figure in the hall: `row`, `i`; its hands are a child group named `…-hands`. */
  seat: (row: number, i: number): string => `kathak-hall-${row}-${i}`,
  hall: 'kathak-hall',
});

const BACK_Z = -2.35;
const WALL_W = 7.4;
const WALL_H = 4.2;
const RIG_ANKLE_Z = 0.1134;
const FOOTLIGHTS = 21;
const HALL_HALF_W = 2.9;

/** The backcloth at night: deep maroon, a faint gold arch, darker toward the top and the sides. */
function backclothTexture(): THREE.CanvasTexture | null {
  const W = 2048;
  const H = Math.round((2048 * WALL_H) / WALL_W);
  const k = canvas(W, H);
  if (!k) return null;
  const { c, g } = k;
  const px = W / WALL_W;
  const yOf = (m: number): number => H - m * px;
  const xOf = (m: number): number => W / 2 + m * px;
  g.fillStyle = '#1e0a12';
  g.fillRect(0, 0, W, H);
  const cloth = g.createRadialGradient(xOf(0), yOf(1.2), 20, xOf(0), yOf(1.3), W * 0.36);
  cloth.addColorStop(0, '#7a2433');
  cloth.addColorStop(0.5, '#4a1220');
  cloth.addColorStop(1, 'rgba(30,10,18,0)');
  g.fillStyle = cloth;
  g.fillRect(0, 0, W, H);
  // Soft vertical folds of the cloth.
  for (let x = 0; x < W; x += 72) {
    const fold = g.createLinearGradient(x, 0, x + 72, 0);
    fold.addColorStop(0, 'rgba(10,2,6,0.22)');
    fold.addColorStop(0.5, `rgba(140,40,56,${0.06 + rand(x) * 0.05})`);
    fold.addColorStop(1, 'rgba(10,2,6,0.22)');
    g.fillStyle = fold;
    g.fillRect(x, 0, 72, H);
  }
  // The painted cusped arch, faint gold at night, and a lotus medallion in it.
  g.save();
  g.strokeStyle = 'rgba(240,196,110,0.42)';
  g.lineWidth = 9;
  cuspedArch(g, xOf(0), yOf(1.75), 0.62 * px, 0.45 * px, yOf(0.12));
  g.stroke();
  g.strokeStyle = 'rgba(240,196,110,0.2)';
  g.lineWidth = 4;
  cuspedArch(g, xOf(0), yOf(1.75), 0.55 * px, 0.4 * px, yOf(0.12));
  g.stroke();
  g.restore();
  for (let p = 0; p < 12; p += 1) {
    const a = (p / 12) * Math.PI * 2;
    g.fillStyle = 'rgba(255,214,140,0.08)';
    g.beginPath();
    g.ellipse(xOf(0) + Math.cos(a) * 0.22 * px, yOf(2.0) + Math.sin(a) * 0.22 * px, 0.12 * px, 0.045 * px, a, 0, Math.PI * 2);
    g.fill();
  }
  // The stage's back edge: a dark skirting where cloth meets boards.
  g.fillStyle = '#12070a';
  g.fillRect(0, yOf(0.08), W, H - yOf(0.08));
  return texture(c);
}

/** One curtain: deep maroon velvet in rich folds, a gold fringe down the inner edge (`inner` 'left' or 'right' of the canvas). */
function curtainTexture(inner: 'left' | 'right'): THREE.CanvasTexture | null {
  const W = 512;
  const H = 512;
  const k = canvas(W, H);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = '#5a1420';
  g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 30) {
    const fold = g.createLinearGradient(x, 0, x + 30, 0);
    fold.addColorStop(0, 'rgba(20,3,7,0.6)');
    fold.addColorStop(0.45, `rgba(${170 + Math.round(rand(x) * 30)},52,64,0.42)`);
    fold.addColorStop(1, 'rgba(20,3,7,0.6)');
    g.fillStyle = fold;
    g.fillRect(x, 0, 30, H);
  }
  // Darker toward the outer edge and the top; the inner folds catch a little of the spotlight.
  const shade = g.createLinearGradient(inner === 'left' ? 0 : W, 0, inner === 'left' ? W : 0, 0);
  shade.addColorStop(0, 'rgba(255,170,110,0.16)');
  shade.addColorStop(0.25, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(8,1,3,0.55)');
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);
  const top = g.createLinearGradient(0, 0, 0, H);
  top.addColorStop(0, 'rgba(8,1,3,0.5)');
  top.addColorStop(0.35, 'rgba(8,1,3,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, W, H);
  // The gold fringe at the inner edge: a braid and hanging threads.
  const ex = inner === 'left' ? 0 : W;
  const s = inner === 'left' ? 1 : -1;
  g.fillStyle = KATHAK.brass;
  g.fillRect(inner === 'left' ? 0 : W - 10, 0, 10, H);
  g.fillStyle = '#e3b04a';
  for (let y = 0; y < H; y += 6) g.fillRect(ex + s * 10, y, s * (8 + rand(y) * 6), 2);
  return texture(c);
}

/** The valance: swags of maroon velvet with gold fringe and tassels under a gold proscenium bar. */
function valanceTexture(): THREE.CanvasTexture | null {
  const W = 2048;
  const H = 300;
  const k = canvas(W, H);
  if (!k) return null;
  const { c, g } = k;
  g.clearRect(0, 0, W, H);
  // The proscenium bar: gold, studded.
  g.fillStyle = '#1a0a0e';
  g.fillRect(0, 0, W, 34);
  const bar = g.createLinearGradient(0, 30, 0, 70);
  bar.addColorStop(0, '#f2cf7a');
  bar.addColorStop(0.5, '#c8902e');
  bar.addColorStop(1, '#8a5a1a');
  g.fillStyle = bar;
  g.fillRect(0, 30, W, 40);
  for (let x = 14; x < W; x += 40) {
    g.fillStyle = '#fff0c0';
    g.beginPath();
    g.arc(x, 50, 4, 0, Math.PI * 2);
    g.fill();
  }
  // The swags: maroon festoons hanging from the bar, each with a gold fringe along its lower curve.
  const swagW = 256;
  for (let x = 0; x < W; x += swagW) {
    g.beginPath();
    g.moveTo(x, 70);
    g.lineTo(x + swagW, 70);
    g.quadraticCurveTo(x + swagW / 2, 230, x, 70);
    const v = g.createLinearGradient(0, 70, 0, 200);
    v.addColorStop(0, '#3a0a14');
    v.addColorStop(0.6, '#7a1c2c');
    v.addColorStop(1, '#5a1420');
    g.fillStyle = v;
    g.fill();
    // Folds along the swag.
    for (let f = 1; f < 4; f += 1) {
      g.strokeStyle = 'rgba(20,3,7,0.45)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x + 10, 70 + f * 10);
      g.quadraticCurveTo(x + swagW / 2, 70 + f * 10 + 120 - f * 22, x + swagW - 10, 70 + f * 10);
      g.stroke();
    }
    // The gold fringe along the lower curve.
    g.strokeStyle = '#e3b04a';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x, 70);
    g.quadraticCurveTo(x + swagW / 2, 230, x + swagW, 70);
    g.stroke();
    for (let i = 1; i < 24; i += 1) {
      const u = i / 24;
      const fx = x + u * swagW;
      const fy = 70 + 2 * (1 - u) * u * 160;
      g.fillStyle = '#e3b04a';
      g.fillRect(fx - 1, fy, 2, 14);
    }
    // The tassel where two swags meet.
    g.fillStyle = '#c8902e';
    g.fillRect(x - 6, 70, 12, 70);
    g.beginPath();
    g.moveTo(x - 12, 140);
    g.lineTo(x + 12, 140);
    g.lineTo(x + 7, 176);
    g.lineTo(x - 7, 176);
    g.closePath();
    g.fillStyle = '#e3b04a';
    g.fill();
    for (let t = -6; t <= 6; t += 3) g.fillRect(x + t, 176, 1.5, 22);
  }
  return texture(c);
}

/** A soft vertical beam: bright at the top, fading toward the floor, the same all the way round. */
function beamTexture(): THREE.CanvasTexture | null {
  const k = canvas(16, 256);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,236,196,0.9)');
  grad.addColorStop(0.6, 'rgba(255,220,170,0.35)');
  grad.addColorStop(1, 'rgba(255,210,150,0.05)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 256);
  return texture(c);
}

/** A soft round warm pool, for the spotlight on the boards and the glow on the backcloth. */
function poolTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 256);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 126);
  grad.addColorStop(0, 'rgba(255,214,150,0.75)');
  grad.addColorStop(0.55, 'rgba(255,190,120,0.35)');
  grad.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return texture(c);
}

/** A soft round glow, for the footlights and the teacher's rim light. */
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
 * One seated audience member seen from behind: head and shoulders in night
 * indigo, built facing -Z (toward the stage), feet on the hall floor at y 0.
 * Two hands, hidden at the lap, are a named child group the prop layer
 * raises to clap.
 */
function hallFigure(name: string, body: THREE.Material, head: THREE.Material, i: number): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), body);
  shoulders.scale.set(1, 0.75 + rand(i) * 0.15, 0.62);
  shoulders.position.y = 0;
  g.add(shoulders);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), head);
  neck.position.y = 0.17;
  g.add(neck);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), head);
  h.scale.set(0.95, 1.08 + rand(i + 9) * 0.08, 1);
  h.position.y = 0.29;
  g.add(h);
  // Some wear a bun, some a cap of short hair: a slightly different outline per seat.
  if (rand(i + 3) > 0.55) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), head);
    bun.position.set(0, 0.3, 0.085);
    g.add(bun);
  }
  const hands = new THREE.Group();
  hands.name = `${name}-hands`;
  for (const sx of [-1, 1]) {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), head);
    hand.scale.set(0.8, 1.2, 0.6);
    hand.position.set(sx * 0.07, 0, 0);
    hand.name = `${name}-hand-${sx < 0 ? 'l' : 'r'}`;
    hands.add(hand);
  }
  hands.position.set(0, -0.15, -0.12);
  g.add(hands);
  return g;
}

/**
 * Build the stage at night into `stage`.
 *
 * @param floorFraction The setting's `floor`.
 * @param bodyFraction The setting's `bodyHeight`, which sets the room's scale.
 */
export function buildKathakStageNightRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  floorFraction: number,
  bodyFraction: number,
): KathakClassroomRoom {
  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  // Everything stands in one frame group in her metres, placed by `setBody`.
  const frame = new THREE.Group();
  frame.visible = false;
  stage.add(frame);

  // The stage boards, from the backcloth to the front edge.
  const floorTex = floorTexture();
  const boardsD = KATHAK_STAGE_EDGE.z - BACK_Z;
  if (floorTex) {
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(WALL_W * 1.6, boardsD);
  }
  const boards = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: floorTex ?? undefined, color: floorTex ? 0x9a7c68 : 0x3a2014, roughness: 0.35, metalness: 0.06,
  }));
  boards.position.set(0, 0, (BACK_Z + KATHAK_STAGE_EDGE.z) / 2);
  boards.scale.set(WALL_W * 1.6, 1, boardsD);
  boards.renderOrder = -3;
  frame.add(boards);

  // The apron: the stage's front face dropping to the hall, a gold lip along its top.
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W * 1.6, KATHAK_STAGE_EDGE.drop), std(0x1f0c0c, 0.6));
  apron.position.set(0, -KATHAK_STAGE_EDGE.drop / 2, KATHAK_STAGE_EDGE.z);
  frame.add(apron);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(WALL_W * 1.6, 0.025, 0.04), new THREE.MeshStandardMaterial({
    fog: false, color: KATHAK.lampGold, emissive: new THREE.Color(KATHAK.brass), emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.7,
  }));
  lip.position.set(0, -0.012, KATHAK_STAGE_EDGE.z + 0.005);
  frame.add(lip);

  // The hall floor below, in the dark.
  const hallFloor = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({ color: 0x0b0a14, fog: false }));
  hallFloor.position.set(0, -KATHAK_STAGE_EDGE.drop, KATHAK_STAGE_EDGE.z + 2);
  hallFloor.scale.set(WALL_W * 1.6, 1, 4);
  frame.add(hallFloor);

  // The backcloth.
  const wallTex = backclothTexture();
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W, WALL_H), new THREE.MeshBasicMaterial({
    fog: false, map: wallTex ?? undefined, color: wallTex ? 0xffffff : 0x3a0f18,
  }));
  wall.position.set(0, WALL_H / 2, BACK_Z);
  wall.renderOrder = -4;
  frame.add(wall);

  const poolTex = poolTexture();
  // The spotlight's spill on the backcloth behind her (opened by the prop layer).
  const backGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({
    map: poolTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  backGlow.name = KATHAK_STAGE_PIVOTS.backGlow;
  backGlow.position.set(0, 1.25, BACK_Z + 0.02);
  frame.add(backGlow);

  // The spotlight: its pool on the boards and its beam from above.
  const pool = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: poolTex ?? undefined, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  pool.name = KATHAK_STAGE_PIVOTS.pool;
  pool.position.set(0, 0.002, RIG_ANKLE_Z);
  pool.scale.set(2.3, 1, 2.0);
  pool.renderOrder = -2;
  frame.add(pool);
  const beamTex = beamTexture();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.92, 3.6, 40, 1, true),
    new THREE.MeshBasicMaterial({
      map: beamTex ?? undefined, color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }),
  );
  beam.name = KATHAK_STAGE_PIVOTS.beam;
  beam.position.set(0, 1.8, RIG_ANKLE_Z);
  beam.renderOrder = 5;
  frame.add(beam);

  // The curtains: a group at each inner edge (the prop layer moves its x), the velvet hanging outward.
  const curtain = (side: 1 | -1): THREE.Group => {
    const grp = new THREE.Group();
    grp.name = side > 0 ? KATHAK_STAGE_PIVOTS.curtainR : KATHAK_STAGE_PIVOTS.curtainL;
    const tex = curtainTexture(side > 0 ? 'left' : 'right');
    if (tex) tex.repeat.set(1, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.3), new THREE.MeshStandardMaterial({
      fog: false, map: tex ?? undefined, color: tex ? 0xffffff : 0x5a1420, roughness: 0.95, side: THREE.DoubleSide,
    }));
    m.position.set(side * 1.7, 1.65, 0);
    grp.add(m);
    grp.position.set(side * KATHAK_CURTAINS.closedX, 0, KATHAK_CURTAINS.z);
    frame.add(grp);
    return grp;
  };
  curtain(-1);
  curtain(1);

  // The valance and the proscenium bar across the top, just in front of the curtains.
  const valTex = valanceTexture();
  const valance = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W, (WALL_W * 300) / 2048), new THREE.MeshBasicMaterial({
    fog: false, map: valTex ?? undefined, transparent: true, color: 0xffffff, opacity: valTex ? 1 : 0, depthWrite: false,
  }));
  valance.position.set(0, 2.66, KATHAK_CURTAINS.z + 0.03);
  valance.renderOrder = 2;
  frame.add(valance);

  // The footlights: a row of small warm lamps along the front edge, glowing upward.
  const glowTex = glowTexture();
  const housing = std(0x141010, 0.5);
  for (let i = 0; i < FOOTLIGHTS; i += 1) {
    const x = -HALL_HALF_W * 0.95 + (i / (FOOTLIGHTS - 1)) * HALL_HALF_W * 1.9;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.03, 12), housing);
    cup.position.set(x, 0.015, KATHAK_STAGE_EDGE.footlightZ);
    frame.add(cup);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshStandardMaterial({
      fog: false, color: 0xfff1cf, emissive: new THREE.Color(0xffc46a), emissiveIntensity: 1.6, roughness: 0.3,
    }));
    bulb.position.set(x, 0.032, KATHAK_STAGE_EDGE.footlightZ);
    frame.add(bulb);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex ?? undefined, color: 0xffc46a, transparent: true, opacity: 0.75, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending,
    }));
    halo.name = KATHAK_STAGE_PIVOTS.footlight(i);
    halo.position.set(x, 0.06, KATHAK_STAGE_EDGE.footlightZ);
    halo.scale.set(0.2, 0.2, 1);
    halo.renderOrder = 6;
    frame.add(halo);
  }

  // The musicians at the side of the stage, on a durrie, turned toward her circle.
  const durrieTex = durrieTexture();
  const durrie = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: durrieTex ?? undefined, color: durrieTex ? 0xb0a090 : 0x6a4a3a, roughness: 1,
  }));
  durrie.position.set((KATHAK_STAGE_TABLA.x + KATHAK_STAGE_HARMONIUM.x) / 2 + 0.05, 0.004, (KATHAK_STAGE_TABLA.z + KATHAK_STAGE_HARMONIUM.z) / 2 + 0.1);
  durrie.scale.set(0.95, 1, 1.35);
  frame.add(durrie);
  const toward = (o: THREE.Object3D, x: number, z: number): void => {
    o.position.set(x, 0, z);
    o.rotation.y = Math.atan2(0 - x, RIG_ANKLE_Z - z);
  };
  const tablaGroup = new THREE.Group();
  tablaGroup.add(seatedFigure({
    shirt: '#2c3566', legs: KATHAK.ivory, drape: KATHAK.sandstone, skin: 0x8f5e3c, scale: 0.98,
    headName: KATHAK_STAGE_PIVOTS.tablaHead, handNames: [KATHAK_STAGE_PIVOTS.tablaHandL, KATHAK_STAGE_PIVOTS.tablaHandR],
    handsForward: 0.24,
  }));
  const tabla = tablaPair();
  tabla.position.set(0, 0, 0.34);
  tablaGroup.add(tabla);
  toward(tablaGroup, KATHAK_STAGE_TABLA.x, KATHAK_STAGE_TABLA.z);
  frame.add(tablaGroup);
  const harmGroup = new THREE.Group();
  harmGroup.add(seatedFigure({
    shirt: KATHAK.ivory, legs: '#2c3566', drape: KATHAK.teal, skin: 0xb07a52, scale: 0.96,
    headName: KATHAK_STAGE_PIVOTS.harmoniumHead, handsForward: 0.2,
  }));
  const harm = harmonium();
  harm.position.set(0, 0, 0.33);
  harmGroup.add(harm);
  toward(harmGroup, KATHAK_STAGE_HARMONIUM.x, KATHAK_STAGE_HARMONIUM.z);
  frame.add(harmGroup);

  // The teacher in the wings: a silhouette behind the right curtain, rim-lit in gold.
  const shadowCol = 0x1a1220;
  const teacher = standingFigure({
    kind: 'teacher', skirt: shadowCol, top: shadowCol, drape: 0x2a1418, skin: 0x22161a, scale: 1.02,
  });
  teacher.name = KATHAK_STAGE_PIVOTS.teacher;
  teacher.position.set(KATHAK_STAGE_TEACHER.hiddenX, 0, KATHAK_STAGE_TEACHER.z);
  teacher.rotation.y = Math.atan2(0 - KATHAK_STAGE_TEACHER.shownX, RIG_ANKLE_Z - KATHAK_STAGE_TEACHER.z);
  frame.add(teacher);
  const rim = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex ?? undefined, color: KATHAK.lampGold, transparent: true, opacity: 0, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending,
  }));
  rim.name = KATHAK_STAGE_PIVOTS.teacherRim;
  rim.scale.set(0.75, 1.9, 1);
  rim.position.set(KATHAK_STAGE_TEACHER.hiddenX, 0.95, KATHAK_STAGE_TEACHER.z - 0.12);
  frame.add(rim);

  // The full hall: three rows of seated silhouettes from wall to wall.
  const hall = new THREE.Group();
  hall.name = KATHAK_STAGE_PIVOTS.hall;
  const rowMats: { body: THREE.MeshStandardMaterial; head: THREE.MeshStandardMaterial; lit: number }[] = [];
  KATHAK_HALL_ROWS.forEach((r, ri) => {
    const lift = r.lit;
    const body = new THREE.MeshStandardMaterial({
      fog: false, color: new THREE.Color(KATHAK.indigo).multiplyScalar(0.6 + 0.4 * lift),
      emissive: new THREE.Color(0x3a2a40), emissiveIntensity: 0.25 * lift, roughness: 0.95,
    });
    const head = new THREE.MeshStandardMaterial({
      fog: false, color: new THREE.Color(0x14121e).multiplyScalar(0.7 + 0.3 * lift),
      emissive: new THREE.Color(0x5a3a2a), emissiveIntensity: 0.22 * lift, roughness: 0.9,
    });
    rowMats.push({ body, head, lit: lift });
    const span = HALL_HALF_W * 2;
    for (let i = 0; i < r.count; i += 1) {
      const name = KATHAK_STAGE_PIVOTS.seat(ri, i);
      const f = hallFigure(name, body, head, ri * 40 + i);
      const jitter = (rand(ri * 31 + i) - 0.5) * 0.06;
      // Each row offset by half a seat from the one in front, so heads show between heads.
      const x = -HALL_HALF_W + ((i + (ri % 2) * 0.5 + 0.25) / r.count) * span + jitter;
      f.position.set(x, r.head - 0.29 * r.size, r.z);
      f.rotation.y = Math.PI + (rand(ri * 7 + i) - 0.5) * 0.2;
      f.scale.setScalar(r.size * (0.94 + rand(ri * 13 + i) * 0.12));
      f.userData.row = ri;
      f.userData.x = x;
      hall.add(f);
    }
  });
  // A few tiny glints: a saree border, a phone screen.
  for (let i = 0; i < 9; i += 1) {
    const ri = i % 3;
    const r = KATHAK_HALL_ROWS[ri];
    const glint = new THREE.Mesh(new THREE.PlaneGeometry(i % 4 === 0 ? 0.03 : 0.05, i % 4 === 0 ? 0.045 : 0.008),
      new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0x9ab8ff : KATHAK.lampGold, transparent: true, opacity: 0.5 - ri * 0.12, fog: false }));
    glint.position.set(-HALL_HALF_W + rand(i * 5 + 2) * HALL_HALF_W * 2, r.head - 0.24 * r.size, r.z - 0.13 * r.size);
    glint.rotation.y = Math.PI;
    hall.add(glint);
  }
  hall.userData.rows = rowMats;
  frame.add(hall);

  // The chair, within her reach, outside the circle.
  const chair = buildChair();
  frame.add(chair);

  // Soft contact shadows under the chair and the musicians.
  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(10,4,4,0.65)');
    grad.addColorStop(1, 'rgba(10,4,4,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadowAt = (x: number, z: number, w: number, d: number): void => {
    const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined, transparent: true, opacity: shadowTex ? 0.7 : 0, depthWrite: false, fog: false,
    }));
    m.position.set(x, 0.003, z);
    m.scale.set(w, 1, d);
    m.renderOrder = 0;
    frame.add(m);
  };
  shadowAt(KATHAK_CHAIR.x - KATHAK_CHAIR.depth / 2, KATHAK_CHAIR.z, 0.8, 0.7);
  shadowAt(KATHAK_STAGE_TABLA.x, KATHAK_STAGE_TABLA.z + 0.05, 0.85, 0.65);
  shadowAt(KATHAK_STAGE_HARMONIUM.x, KATHAK_STAGE_HARMONIUM.z + 0.05, 0.8, 0.6);

  let floorY = -ctx.rig.viewport.height * floorFraction;
  let placed: { origin: THREE.Vector3; heading: number; metre: number } | null = null;

  const layOut = (): void => {
    if (!placed) return;
    frame.visible = true;
    frame.position.set(placed.origin.x, floorY, placed.origin.z);
    frame.rotation.set(0, placed.heading, 0);
    frame.scale.setScalar(placed.metre);
  };

  return {
    update(seconds: number): void {
      // The hall breathes very faintly: each seat sways a little, out of step with its neighbours.
      for (const f of hall.children) {
        if (f.userData.row === undefined) continue;
        f.rotation.z = Math.sin(seconds * 0.7 + (f.userData.x as number) * 3.1 + (f.userData.row as number)) * 0.012;
      }
    },
    resize(width: number, height: number): void {
      floorY = -height * floorFraction;
      void width;
      void bodyFraction;
      layOut();
    },
    setBody(origin: THREE.Vector3, heading: number, metre: number): void {
      placed = { origin: origin.clone(), heading, metre };
      layOut();
    },
  };
}
