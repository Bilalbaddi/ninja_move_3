/**
 * bihu-riverbank — the Bihu Boat Race's room: a sandy, grassy bank of the
 * Brahmaputra at early evening, the wide river calm behind, one long painted
 * race boat pulled up on the bank, and a woven reed mat under the crew member
 * training on it.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as `desert-fort.ts` and `kabaddi-pitch.ts`: no family
 * film has a shot of an empty riverbank to cut a plate from, so the world
 * draws it. Canvas textures only; nothing is fetched.
 *
 * ── IN THE STAGE, SO IT TILTS WITH HER ──
 *
 * Everything on the ground is built into the world's stage group
 * (`instruction-world.ts`), whose local space is the untilted world with the
 * floor at `floorY`. The stage carries the raised-camera tilt, so the bank,
 * river and boat recede exactly as the mat under her does. Only the sky,
 * which is at infinity, stands in the scene itself.
 *
 * ── NOTHING IN FRONT OF HER ──
 *
 * The mat is under her, the boat and river are behind her, and nothing is
 * placed between her and the reader, so the room never hides a limb.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';

/** The room's palette: the Bihu reskin's evening act, gamosa red and off-white. */
export const RIVERBANK = Object.freeze({
  skyTop: '#5f7fa8',
  skyMid: '#d9a986',
  skyLow: '#ffd9a8',
  treeline: 0x46553f,
  farBank: 0x9c9a6a,
  river: 0x3a7d91,
  riverSheen: 0x9fd0cf,
  sand: 0xd9c49b,
  grass: 0x7d9148,
  gamosa: '#c1272d',
  offWhite: '#f4efe3',
  reed: '#d8c08a',
  reedDark: '#a88a55',
  hull: 0x5b3b23,
  hullPaint: '#c1272d',
  hullTrim: '#e9b53a',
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

/** Early-evening sky: dusky blue overhead, warm peach at the horizon, a low sun. */
function skyTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, RIVERBANK.skyTop);
  grad.addColorStop(0.62, RIVERBANK.skyMid);
  grad.addColorStop(1, RIVERBANK.skyLow);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const sun = g.createRadialGradient(360, 430, 4, 360, 430, 150);
  sun.addColorStop(0, 'rgba(255,244,214,0.95)');
  sun.addColorStop(0.18, 'rgba(255,214,150,0.55)');
  sun.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, 512, 512);
  // A few long, thin evening clouds.
  for (let i = 0; i < 7; i += 1) {
    g.fillStyle = `rgba(255,226,196,${0.12 + rand(i) * 0.12})`;
    g.beginPath();
    g.ellipse(rand(i + 3) * 512, 150 + rand(i + 9) * 220, 90 + rand(i + 5) * 120, 5 + rand(i + 7) * 5, 0, 0, Math.PI * 2);
    g.fill();
  }
  return texture(c);
}

/** Sandy bank with grass creeping in, lighter toward the water. */
function bankTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 512);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = '#d9c49b';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i += 1) {
    const x = rand(i * 2 + 1) * 512;
    const y = rand(i * 2 + 2) * 512;
    g.fillStyle = rand(i * 2 + 3) > 0.5 ? 'rgba(120,96,60,0.12)' : 'rgba(255,245,220,0.14)';
    g.fillRect(x, y, 1.6, 1.6);
  }
  // Grass tufts, thicker at the left and right edges.
  for (let i = 0; i < 900; i += 1) {
    const edge = rand(i * 5 + 11) < 0.5 ? rand(i * 5 + 12) * 130 : 512 - rand(i * 5 + 12) * 130;
    const x = edge;
    const y = rand(i * 5 + 13) * 512;
    g.strokeStyle = `rgba(${90 + rand(i) * 40},${120 + rand(i + 1) * 40},60,0.55)`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rand(i + 2) - 0.5) * 5, y - 4 - rand(i + 3) * 6);
    g.stroke();
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Calm water: deep blue-green, with long horizontal glints of evening light. */
function riverTexture(): THREE.CanvasTexture | null {
  const k = canvas(512, 256);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#6aa6ad');
  grad.addColorStop(1, '#2f6f85');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 160; i += 1) {
    const y = rand(i * 3 + 1) * 256;
    const x = rand(i * 3 + 2) * 512;
    const w = 20 + rand(i * 3 + 3) * 80;
    g.fillStyle = `rgba(255,230,190,${0.08 + rand(i + 17) * 0.18})`;
    g.fillRect(x, y, w, 1.2);
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A woven reed mat, off-white and straw, with a gamosa-red border. */
function matTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 512);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = RIVERBANK.reed;
  g.fillRect(0, 0, 256, 512);
  // The weave: alternating light and dark strips in a basket pattern.
  const cell = 16;
  for (let y = 0; y < 512; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const across = ((x + y) / cell) % 2 === 0;
      g.fillStyle = across ? 'rgba(255,248,226,0.35)' : 'rgba(120,90,45,0.18)';
      if (across) g.fillRect(x, y + 3, cell, cell - 6);
      else g.fillRect(x + 3, y, cell - 6, cell);
    }
  }
  // The border: a red band with a thin off-white line inside it, like a gamosa.
  g.strokeStyle = RIVERBANK.gamosa;
  g.lineWidth = 18;
  g.strokeRect(9, 9, 238, 494);
  g.strokeStyle = RIVERBANK.offWhite;
  g.lineWidth = 3;
  g.strokeRect(24, 24, 208, 464);
  return texture(c);
}

/** The painted hull band: gamosa red with an off-white diamond border and gold trim. */
function hullTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 64);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = '#5b3b23';
  g.fillRect(0, 0, 1024, 64);
  g.fillStyle = RIVERBANK.hullPaint;
  g.fillRect(0, 6, 1024, 30);
  g.fillStyle = RIVERBANK.hullTrim;
  g.fillRect(0, 2, 1024, 4);
  g.fillRect(0, 36, 1024, 3);
  g.fillStyle = RIVERBANK.offWhite;
  for (let x = 8; x < 1024; x += 26) {
    g.beginPath();
    g.moveTo(x, 21);
    g.lineTo(x + 7, 14);
    g.lineTo(x + 14, 21);
    g.lineTo(x + 7, 28);
    g.closePath();
    g.fill();
  }
  return texture(c);
}

/**
 * A long, narrow Bihu race boat: a low hull with swept-up ends, built as an
 * extruded side profile and painted along its length.
 */
function buildBoat(): THREE.Group {
  const group = new THREE.Group();
  const L = 1;
  const H = 0.055;
  const shape = new THREE.Shape();
  shape.moveTo(-L / 2, H * 1.9);
  shape.quadraticCurveTo(-L * 0.44, 0, -L * 0.34, 0);
  shape.lineTo(L * 0.34, 0);
  shape.quadraticCurveTo(L * 0.44, 0, L / 2, H * 2.4);
  shape.lineTo(L * 0.47, H * 2.4);
  shape.quadraticCurveTo(L * 0.42, H, L * 0.34, H);
  shape.lineTo(-L * 0.34, H);
  shape.quadraticCurveTo(-L * 0.42, H, -L * 0.47, H * 1.9);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false, curveSegments: 16 });
  geo.translate(0, 0, -0.0225);
  const paint = hullTexture();
  if (paint) {
    paint.wrapS = THREE.RepeatWrapping;
    paint.repeat.set(1, 1);
  }
  const hull = new THREE.Mesh(geo, [
    new THREE.MeshStandardMaterial({ map: paint ?? undefined, color: 0xffffff, roughness: 0.75 }),
    new THREE.MeshStandardMaterial({ color: RIVERBANK.hull, roughness: 0.85 }),
  ]);
  // UVs for the painted sides: the extrude's own x/y, normalised.
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, pos.getX(i) / L + 0.5, pos.getY(i) / (H * 2.4));
  uv.needsUpdate = true;
  group.add(hull);
  // Thwarts: a few seats across the hull.
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x7a5231, roughness: 0.8 });
  for (let i = -3; i <= 3; i += 1) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.045), seatMat);
    seat.position.set(i * 0.09, H * 0.95, 0);
    group.add(seat);
  }
  return group;
}

export interface BihuRiverbankRoom {
  update(seconds: number): void;
  resize(width: number, height: number): void;
  /**
   * Lay the mat (and her soft contact shadow) along her body, from `feet` to
   * `hands`, in stage space. Called by the world once her full reach is known.
   */
  setFootprint(feet: THREE.Vector3, hands: THREE.Vector3, width: number): void;
}

/**
 * Build the riverbank into `stage`, with the sky in the scene behind it.
 *
 * @param floorFraction The setting's `floor`: how far below the container's
 *        centre the floor sits, as a fraction of its height.
 */
export function buildBihuRiverbankRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  floorFraction: number,
): BihuRiverbankRoom {
  const { scene } = ctx;

  const skyTex = skyTexture();
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: skyTex ?? undefined, color: skyTex ? 0xffffff : 0xd9a986, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -6;
  scene.add(sky);

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const bankTex = bankTexture();
  const bank = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    map: bankTex ?? undefined, color: bankTex ? 0xffffff : RIVERBANK.sand, roughness: 0.97, metalness: 0,
  }));
  bank.renderOrder = -3;
  stage.add(bank);

  const riverTex = riverTexture();
  const river = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    map: riverTex ?? undefined, color: riverTex ? 0xffffff : RIVERBANK.river, roughness: 0.35, metalness: 0.05,
    emissive: new THREE.Color(RIVERBANK.river), emissiveIntensity: 0.12,
  }));
  river.renderOrder = -4;
  stage.add(river);

  // The far bank and its treeline, a low band standing at the far water's edge.
  const farBank = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({ color: RIVERBANK.farBank, roughness: 1 }));
  farBank.renderOrder = -5;
  stage.add(farBank);
  const treeShape = new THREE.Shape();
  treeShape.moveTo(-0.5, 0);
  for (let i = 0; i <= 40; i += 1) {
    const x = -0.5 + i / 40;
    treeShape.lineTo(x, 0.35 + rand(i * 7 + 1) * 0.5 + (i % 3 === 0 ? 0.25 : 0));
  }
  treeShape.lineTo(0.5, 0);
  treeShape.closePath();
  const trees = new THREE.Mesh(
    new THREE.ShapeGeometry(treeShape),
    new THREE.MeshBasicMaterial({ color: RIVERBANK.treeline, fog: false, depthWrite: false }),
  );
  trees.renderOrder = -5;
  stage.add(trees);

  const boat = buildBoat();
  stage.add(boat);

  const matTex = matTexture();
  const mat = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    map: matTex ?? undefined, color: matTex ? 0xffffff : 0xd8c08a, roughness: 0.92, metalness: 0,
  }));
  mat.renderOrder = -1;
  stage.add(mat);

  // A soft contact shadow under her, on the mat.
  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(40,24,10,0.55)');
    grad.addColorStop(1, 'rgba(40,24,10,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadow = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
    map: shadowTex ?? undefined, color: 0xffffff, transparent: true, opacity: shadowTex ? 0.85 : 0, depthWrite: false, fog: false,
  }));
  shadow.renderOrder = 0;
  stage.add(shadow);

  let floorY = 0;
  let boxH = 1;
  let foot: { feet: THREE.Vector3; hands: THREE.Vector3; width: number } | null = null;

  const layMat = (): void => {
    if (!foot) return;
    const { feet, hands, width } = foot;
    const mid = feet.clone().add(hands).multiplyScalar(0.5);
    const along = hands.clone().sub(feet).setY(0);
    const len = along.length();
    const yaw = Math.atan2(along.x, along.z);
    // The mat runs a little past her toes and fingertips, and a hand's width
    // past each W-shaped elbow.
    mat.position.set(mid.x, floorY + boxH * 0.0008, mid.z);
    mat.rotation.set(0, yaw, 0);
    mat.scale.set(width * 2.0, 1, len * 1.12);
    shadow.position.set(mid.x, floorY + boxH * 0.0012, mid.z);
    shadow.rotation.set(0, yaw + Math.PI / 2, 0);
    shadow.scale.set(len * 0.95, 1, width * 0.9);
    // The boat lies behind her, parallel to her, pulled up on the sand.
    const back = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    if (back.z > 0) back.negate();
    const boatLen = len * 1.55;
    boat.position.copy(mid).addScaledVector(back, width * 2.4).setY(floorY);
    boat.position.x += len * 0.12;
    boat.rotation.set(0, yaw - Math.PI / 2, 0);
    boat.scale.set(boatLen, boatLen, boatLen);
  };

  const fit = (width: number, height: number): void => {
    boxH = height;
    floorY = -height * floorFraction;
    const camZ = ctx.rig.screenPlaneDistance;

    const skyZ = -height * 3.2;
    const k = (camZ - skyZ) / camZ;
    const skyW = width * k * 1.4;
    const skyH = height * k * 1.4;
    sky.position.set(0, height * 0.1, skyZ);
    sky.scale.set(skyW, skyH, 1);
    if (skyTex) {
      const a = skyW / skyH;
      if (a >= 1) { skyTex.repeat.set(1, 1 / a); skyTex.offset.set(0, (1 - 1 / a) / 2); }
      else { skyTex.repeat.set(a, 1); skyTex.offset.set((1 - a) / 2, 0); }
    }

    // The near bank, from under the reader to the water's edge.
    // Close behind her: the stage's tilt lifts far ground quickly on screen,
    // so the water, the far bank and the treeline all sit in the top band.
    const waterEdge = -height * 0.36;
    const bankDepth = height * 3;
    bank.position.set(0, floorY, waterEdge + bankDepth / 2);
    bank.scale.set(width * 6, 1, bankDepth);
    if (bankTex) bankTex.repeat.set((width * 6) / (height * 0.9), bankDepth / (height * 0.9));

    // The river, wide and calm, to the far bank.
    const riverDepth = height * 0.46;
    river.position.set(0, floorY - height * 0.002, waterEdge - riverDepth / 2);
    river.scale.set(width * 10, 1, riverDepth);
    if (riverTex) riverTex.repeat.set(4, 1);

    const farZ = waterEdge - riverDepth;
    farBank.position.set(0, floorY - height * 0.001, farZ - height * 0.06);
    farBank.scale.set(width * 10, 1, height * 0.12);
    trees.position.set(0, floorY, farZ - height * 0.12);
    trees.scale.set(width * 10, height * 0.1, 1);

    layMat();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      // The river drifts, slowly; the only thing in the room that moves.
      if (riverTex) riverTex.offset.x = (seconds * 0.012) % 1;
    },
    resize(width: number, height: number): void {
      fit(width, height);
    },
    setFootprint(feet: THREE.Vector3, hands: THREE.Vector3, width: number): void {
      foot = { feet: feet.clone(), hands: hands.clone(), width };
      layMat();
    },
  };
}
