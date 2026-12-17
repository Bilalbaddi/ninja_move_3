/**
 * bhangra-akhara — the Bhangra Kickback's room: a village akhara in Punjab on
 * a golden late afternoon before Baisakhi. Swept, packed earth underfoot; a
 * low mud-brick wall behind with a painted wooden door and strings of
 * marigold; ripe wheat beyond the wall; a dhol resting on a charpai at one
 * side; and the simple wooden chair she holds.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as `desert-fort.ts`, `kabaddi-pitch.ts` and
 * `bihu-riverbank.ts`: no family film has a shot of an empty akhara to cut a
 * plate from, so the world draws it. Canvas textures only; nothing is fetched.
 *
 * ── IN THE STAGE, SO IT TILTS WITH HER ──
 *
 * Everything on the ground stands in the world's stage group
 * (`instruction-world.ts`), whose local space is the untilted world with the
 * floor at `floorY`. Only the sky, at infinity, stands in the scene itself.
 *
 * ── THE CHAIR IS HERS ──
 *
 * The chair is placed by {@link BhangraAkharaRoom.setChair} from the clip's
 * own `BHANGRA_RAIL`, in her frame, so its top rail is exactly where her
 * palms rest: the pose check measures her hands against the same numbers.
 * It stands in front of her, the way she faces; its seat is on the far side.
 *
 * ── NOTHING IN FRONT OF HER ──
 *
 * The wall, the wheat and the charpai are behind her, the charpai well to the
 * side of the kicking leg's path, and nothing stands between her and the
 * reader, so the room never hides a limb or the marker.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';
import { BHANGRA_RAIL } from './clips/bhangra-kickback';

/** The room's palette: `bhangra-kickback.scene.ts`'s first act, plus wood and brick. */
export const AKHARA = Object.freeze({
  skyTop: '#f6a96b',
  skyLow: '#fbd9a0',
  sun: 'rgba(255,240,200,0.95)',
  wheat: '#e8b94a',
  wheatDark: '#b8862e',
  earth: '#b98a58',
  earthDark: '#8a6440',
  plaster: '#c48d5c',
  brick: '#a86a42',
  coping: '#8a5634',
  door: '#2f7f86',
  doorFrame: '#6b3a1f',
  marigold: '#f28a1a',
  marigoldDeep: '#e2601a',
  leaf: '#4f7a2c',
  wood: 0x8a5a32,
  woodDark: 0x5e3a1e,
  jute: '#d8b778',
  dholBody: '#b8301f',
  dholRope: '#f4e6c4',
  dholHead: 0xe9dcc0,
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

/** Late-afternoon sky: warm apricot overhead, pale gold at the horizon, a low sun. */
function skyTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, AKHARA.skyTop);
  grad.addColorStop(1, AKHARA.skyLow);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const sun = g.createRadialGradient(390, 360, 4, 390, 360, 170);
  sun.addColorStop(0, AKHARA.sun);
  sun.addColorStop(0.2, 'rgba(255,220,150,0.5)');
  sun.addColorStop(1, 'rgba(255,210,150,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, 512, 512);
  // A few birds, far off.
  g.strokeStyle = 'rgba(90,50,30,0.45)';
  g.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const x = 80 + rand(i + 1) * 260;
    const y = 90 + rand(i + 7) * 120;
    g.beginPath();
    g.moveTo(x - 7, y);
    g.quadraticCurveTo(x - 3, y - 5, x, y);
    g.quadraticCurveTo(x + 3, y - 5, x + 7, y);
    g.stroke();
  }
  return texture(c);
}

/** A band of ripe wheat, ears catching the low sun, drawn to repeat sideways. */
function wheatTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 256);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f3cf6a');
  grad.addColorStop(1, AKHARA.wheatDark);
  g.fillStyle = grad;
  g.fillRect(0, 60, 1024, 196);
  for (let i = 0; i < 1400; i += 1) {
    const x = rand(i * 3 + 1) * 1024;
    const top = 30 + rand(i * 3 + 2) * 60;
    g.strokeStyle = `rgba(${150 + rand(i) * 80},${100 + rand(i + 1) * 60},30,0.55)`;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x, 256);
    g.lineTo(x + (rand(i + 5) - 0.5) * 10, top);
    g.stroke();
    g.fillStyle = `rgba(${230 + rand(i + 9) * 25},${180 + rand(i + 3) * 40},${60 + rand(i + 4) * 40},0.9)`;
    g.beginPath();
    g.ellipse(x + (rand(i + 5) - 0.5) * 10, top, 2.2, 7, (rand(i + 6) - 0.5) * 0.6, 0, Math.PI * 2);
    g.fill();
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Mud plaster over brick, patches of brick showing, a darker coping, marigold swags. */
function wallTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 256);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = AKHARA.plaster;
  g.fillRect(0, 0, 1024, 256);
  // Plaster mottling.
  for (let i = 0; i < 1600; i += 1) {
    g.fillStyle = rand(i) > 0.5 ? 'rgba(90,50,25,0.07)' : 'rgba(255,230,190,0.08)';
    g.beginPath();
    g.arc(rand(i * 2 + 1) * 1024, 30 + rand(i * 2 + 2) * 226, 2 + rand(i + 3) * 8, 0, Math.PI * 2);
    g.fill();
  }
  // Where the plaster has fallen away: courses of brick.
  for (let p = 0; p < 6; p += 1) {
    const px = 60 + rand(p * 11 + 1) * 900;
    const py = 90 + rand(p * 11 + 2) * 110;
    const pw = 70 + rand(p * 11 + 3) * 90;
    const ph = 30 + rand(p * 11 + 4) * 30;
    for (let y = py; y < py + ph; y += 12) {
      for (let x = px + ((y / 12) % 2) * 12; x < px + pw; x += 26) {
        g.fillStyle = `rgba(${150 + rand(x + y) * 30},${90 + rand(x) * 20},${55 + rand(y) * 15},0.85)`;
        g.fillRect(x, y, 23, 10);
      }
    }
  }
  // The coping along the top.
  g.fillStyle = AKHARA.coping;
  g.fillRect(0, 0, 1024, 26);
  g.fillStyle = 'rgba(255,220,170,0.25)';
  g.fillRect(0, 22, 1024, 4);
  // Marigold strings, swagged between nails under the coping.
  const swags = 5;
  for (let s = 0; s < swags; s += 1) {
    const x0 = 40 + (s * 944) / swags;
    const x1 = x0 + 944 / swags;
    for (let i = 0; i <= 26; i += 1) {
      const u = i / 26;
      const x = x0 + (x1 - x0) * u;
      const y = 38 + Math.sin(u * Math.PI) * 46;
      g.fillStyle = i % 2 === 0 ? AKHARA.marigold : AKHARA.marigoldDeep;
      g.beginPath();
      g.arc(x, y, 6.5, 0, Math.PI * 2);
      g.fill();
      if (i % 5 === 0) {
        g.fillStyle = AKHARA.leaf;
        g.beginPath();
        g.ellipse(x, y + 7, 3, 6, 0.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A painted village door: two teal leaves in a dark wooden frame, with iron studs. */
function doorTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 384);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = AKHARA.doorFrame;
  g.fillRect(0, 0, 256, 384);
  for (const x0 of [20, 132]) {
    g.fillStyle = AKHARA.door;
    g.fillRect(x0, 20, 104, 364);
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 3;
    g.strokeRect(x0 + 12, 36, 80, 140);
    g.strokeRect(x0 + 12, 200, 80, 160);
    g.fillStyle = '#e9c46a';
    for (let y = 50; y < 370; y += 40) {
      g.beginPath();
      g.arc(x0 + 52, y, 3.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  // A painted border of flowers over the lintel.
  g.fillStyle = AKHARA.marigold;
  for (let x = 14; x < 250; x += 18) {
    g.beginPath();
    g.arc(x, 10, 5, 0, Math.PI * 2);
    g.fill();
  }
  return texture(c);
}

/** Swept, packed earth: broom arcs over a warm, dusty ground. */
function earthTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = AKHARA.earth;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i += 1) {
    g.fillStyle = rand(i * 2 + 3) > 0.5 ? 'rgba(90,60,30,0.1)' : 'rgba(255,235,200,0.1)';
    g.fillRect(rand(i * 2 + 1) * 512, rand(i * 2 + 2) * 512, 1.6, 1.6);
  }
  // Broom strokes: long shallow arcs.
  g.strokeStyle = 'rgba(110,75,40,0.12)';
  g.lineWidth = 1;
  for (let i = 0; i < 140; i += 1) {
    const x = rand(i * 5 + 1) * 512;
    const y = rand(i * 5 + 2) * 512;
    g.beginPath();
    g.arc(x, y + 60, 60 + rand(i) * 40, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Woven jute, criss-cross: a charpai's top and the chair's seat. */
function juteTexture(): THREE.CanvasTexture | null {
  const k = canvas(128, 128);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = AKHARA.jute;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(120,80,35,0.45)';
  g.lineWidth = 2;
  for (let i = -128; i < 256; i += 10) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
    g.beginPath(); g.moveTo(i, 128); g.lineTo(i + 128, 0); g.stroke();
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The dhol's shell: red, laced with pale rope in a zigzag. */
function dholTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 128);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = AKHARA.dholBody;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = AKHARA.dholRope;
  g.lineWidth = 4;
  g.beginPath();
  for (let i = 0; i <= 16; i += 1) {
    const x = (i / 16) * 512;
    g.lineTo(x, i % 2 === 0 ? 6 : 122);
  }
  g.stroke();
  g.fillStyle = '#e9b53a';
  g.fillRect(0, 0, 512, 6);
  g.fillRect(0, 122, 512, 6);
  return texture(c);
}

const box = (w: number, h: number, d: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

/**
 * The village chair, in metres, in HER frame: her left +X, anterior +Z, the
 * floor at y = 0. The back posts rise to the top rail at `BHANGRA_RAIL`; the
 * seat and front legs are beyond it, away from her.
 */
function buildChair(): THREE.Group {
  const chair = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ fog: false, color: AKHARA.wood, roughness: 0.7, metalness: 0 });
  const dark = new THREE.MeshStandardMaterial({ fog: false, color: AKHARA.woodDark, roughness: 0.75, metalness: 0 });
  const jute = juteTexture();
  const seatMat = new THREE.MeshStandardMaterial({ fog: false, map: jute ?? undefined, color: jute ? 0xffffff : 0xd8b778, roughness: 0.9 });
  const R = BHANGRA_RAIL;
  const postX = 0.27;
  const post = 0.034;
  const seatY = 0.45;
  const depth = 0.42;
  const zBack = R.z;
  const zFront = R.z + depth;

  const rail = new THREE.Mesh(new THREE.CylinderGeometry(R.radius, R.radius, 2 * (postX + post * 0.9), 20), wood);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, R.y, zBack);
  chair.add(rail);
  for (const sx of [-1, 1]) {
    // Back legs, rising to the rail.
    const back = box(post, R.y, post, dark);
    back.position.set(sx * postX, R.y / 2, zBack);
    chair.add(back);
    const front = box(post, seatY, post, dark);
    front.position.set(sx * postX, seatY / 2, zFront);
    chair.add(front);
    // Side stretchers, low.
    const side = box(0.02, 0.022, depth, wood);
    side.position.set(sx * postX, 0.16, (zBack + zFront) / 2);
    chair.add(side);
  }
  // A mid slat across the back, and the seat frame and woven seat.
  const slat = box(2 * postX, 0.05, 0.018, wood);
  slat.position.set(0, 0.68, zBack);
  chair.add(slat);
  const seatFrame = box(2 * postX + post, 0.035, depth + post, dark);
  seatFrame.position.set(0, seatY, (zBack + zFront) / 2);
  chair.add(seatFrame);
  const seat = new THREE.Mesh(new THREE.PlaneGeometry(2 * postX - 0.03, depth - 0.03).rotateX(-Math.PI / 2), seatMat);
  seat.position.set(0, seatY + 0.019, (zBack + zFront) / 2);
  chair.add(seat);
  const front = box(2 * postX, 0.022, 0.02, wood);
  front.position.set(0, 0.16, zFront);
  chair.add(front);
  return chair;
}

/** A charpai (woven cot) with a dhol lying on it, in metres, its long side along X. */
function buildCharpaiAndDhol(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ fog: false, color: AKHARA.woodDark, roughness: 0.75 });
  const jute = juteTexture();
  if (jute) jute.repeat.set(4, 2);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.85).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ fog: false, map: jute ?? undefined, color: jute ? 0xffffff : 0xd8b778, roughness: 0.9 }));
  top.position.y = 0.42;
  g.add(top);
  for (const [w, d, x, z] of [[1.9, 0.05, 0, 0.44], [1.9, 0.05, 0, -0.44], [0.05, 0.9, 0.93, 0], [0.05, 0.9, -0.93, 0]] as const) {
    const rail = box(w, 0.05, d, wood);
    rail.position.set(x, 0.42, z);
    g.add(rail);
  }
  for (const [x, z] of [[0.93, 0.44], [0.93, -0.44], [-0.93, 0.44], [-0.93, -0.44]] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.44, 10), wood);
    leg.position.set(x, 0.22, z);
    g.add(leg);
  }
  // The dhol: a barrel on its side, two pale heads.
  const shell = dholTexture();
  const dhol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.52, 28, 1, true),
    new THREE.MeshStandardMaterial({ fog: false, map: shell ?? undefined, color: shell ? 0xffffff : 0xb8301f, roughness: 0.6, side: THREE.DoubleSide }),
  );
  dhol.rotation.z = Math.PI / 2;
  dhol.position.set(-0.6, 0.42 + 0.2, 0.05);
  g.add(dhol);
  for (const sx of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.2, 28), new THREE.MeshStandardMaterial({ fog: false, color: AKHARA.dholHead, roughness: 0.8, side: THREE.DoubleSide }));
    head.rotation.y = Math.PI / 2;
    head.position.set(-0.6 + sx * 0.26, 0.62, 0.05);
    g.add(head);
  }
  // A curved stick resting beside it.
  const stick = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 6, 16, Math.PI * 0.6), new THREE.MeshStandardMaterial({ fog: false, color: 0x3a2515 }));
  stick.rotation.x = -Math.PI / 2;
  stick.position.set(0.3, 0.43, 0.1);
  g.add(stick);
  return g;
}

export interface BhangraAkharaRoom {
  update(seconds: number): void;
  resize(width: number, height: number): void;
  /**
   * Stand the chair (and her contact shadow) in her frame.
   *
   * @param origin Stage point on the floor at her holder's origin, unshifted.
   * @param heading Her heading about the vertical, radians (the view's yaw).
   * @param metre World units per metre of her 1.70 m body.
   */
  setChair(origin: THREE.Vector3, heading: number, metre: number): void;
}

/**
 * Build the akhara into `stage`, with the sky in the scene behind it.
 *
 * @param floorFraction The setting's `floor`: how far below the container's
 *        centre the floor sits, as a fraction of its height.
 * @param bodyFraction The setting's `bodyHeight`: her height as a fraction of
 *        the container's, which sets the room's scale.
 */
export function buildBhangraAkharaRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  floorFraction: number,
  bodyFraction: number,
): BhangraAkharaRoom {
  const { scene } = ctx;

  const skyTex = skyTexture();
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: skyTex ?? undefined, color: skyTex ? 0xffffff : 0xf6a96b, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -6;
  scene.add(sky);

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const earthTex = earthTexture();
  const ground = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: earthTex ?? undefined, color: earthTex ? 0xffffff : 0xb98a58, roughness: 0.98, metalness: 0,
  }));
  ground.renderOrder = -3;
  stage.add(ground);

  const wheatTex = wheatTexture();
  const wheat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: wheatTex ?? undefined, color: wheatTex ? 0xffffff : 0xe8b94a, transparent: true, fog: false, depthWrite: false,
  }));
  wheat.renderOrder = -5;
  stage.add(wheat);

  const wallTex = wallTexture();
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
    fog: false, map: wallTex ?? undefined, color: wallTex ? 0xffffff : 0xc48d5c, roughness: 0.95, metalness: 0,
  }));
  wall.renderOrder = -4;
  stage.add(wall);

  const doorTex = doorTexture();
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
    fog: false, map: doorTex ?? undefined, color: doorTex ? 0xffffff : 0x2f7f86, roughness: 0.8, metalness: 0,
  }));
  door.renderOrder = -4;
  stage.add(door);

  const charpai = buildCharpaiAndDhol();
  stage.add(charpai);

  const chair = buildChair();
  chair.visible = false;
  stage.add(chair);

  // A soft contact shadow under her feet and one under the chair.
  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(60,30,10,0.55)');
    grad.addColorStop(1, 'rgba(60,30,10,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadowOf = (): THREE.Mesh => {
    const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined, color: 0xffffff, transparent: true, opacity: shadowTex ? 0.8 : 0, depthWrite: false, fog: false,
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

  const layOut = (): void => {
    if (!placed) return;
    const { heading, metre } = placed;
    chair.visible = true;
    her(0, 0, 0, chair.position);
    chair.rotation.set(0, heading, 0);
    chair.scale.setScalar(metre);
    her(0, 0, 0.12, feetShadow.position).setY(floorY + metre * 0.002);
    feetShadow.rotation.set(0, heading, 0);
    feetShadow.scale.set(metre * 0.55, 1, metre * 0.5);
    her(0, 0, BHANGRA_RAIL.z + 0.21, chairShadow.position).setY(floorY + metre * 0.002);
    chairShadow.rotation.set(0, heading, 0);
    chairShadow.scale.set(metre * 0.75, 1, metre * 0.6);
    // The charpai: behind her and well to the side of the kick, along the wall.
    her(0, 0, 0, charpai.position);
    charpai.position.x += metre * 1.72;
    charpai.position.z -= metre * 1.45;
    charpai.rotation.set(0, 0.08, 0);
    charpai.scale.setScalar(metre);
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

    // The swept earth, from under the reader to the foot of the wall.
    const wallZ = -metre * 2.0;
    const groundDepth = height * 3;
    ground.position.set(0, floorY, wallZ + groundDepth / 2);
    ground.scale.set(width * 8, 1, groundDepth);
    if (earthTex) earthTex.repeat.set((width * 8) / (metre * 1.6), groundDepth / (metre * 1.6));

    // The low wall, about 1.35 m, its marigolds under the coping.
    const wallH = metre * 1.35;
    const wallW = width * 8;
    wall.position.set(0, floorY + wallH / 2, wallZ);
    wall.scale.set(wallW, wallH, 1);
    if (wallTex) wallTex.repeat.set(wallW / (metre * 4.2), 1);

    // The door, left of her in the wall, framed a little proud of it.
    door.position.set(-metre * 1.05, floorY + metre * 0.62, wallZ + metre * 0.01);
    door.scale.set(metre * 0.82, metre * 1.24, 1);

    // The wheat, standing beyond the wall and rising above it.
    const wheatH = metre * 0.8;
    wheat.position.set(0, floorY + wallH + wheatH * 0.3, wallZ - metre * 0.6);
    wheat.scale.set(width * 10, wheatH, 1);
    if (wheatTex) wheatTex.repeat.set((width * 10) / (metre * 3), 1);

    layOut();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      // The wheat stirs in the late light; the only thing in the room that moves.
      if (wheatTex) wheatTex.offset.x = Math.sin(seconds * 0.35) * 0.004;
    },
    resize(width: number, height: number): void {
      fit(width, height);
    },
    setChair(origin: THREE.Vector3, heading: number, metre: number): void {
      placed = { origin: origin.clone(), heading, metre };
      layOut();
    },
  };
}
