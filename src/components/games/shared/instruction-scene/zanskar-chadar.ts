/**
 * zanskar-chadar — the Zanskar Ice Crossing's room: a rest stop on the Chadar,
 * the frozen Zanskar river, in the depths of winter. A broad blue-white sheet
 * of ice with patches of snow and a few pressure cracks; steep rock walls of
 * the gorge on both sides, with a strip of pale winter sky above; cold, clear
 * morning light. She lies on a thick woollen blanket laid on the ice, with a
 * trekker's rucksack and walking pole beside her head.
 *
 * ── DRAWN, NOT A PLATE ──
 *
 * The same reasoning as `desert-fort.ts`, `kabaddi-pitch.ts`,
 * `bihu-riverbank.ts` and `bhangra-akhara.ts`: no family film has a shot of an
 * empty rest stop on the Chadar to cut a plate from, so the world draws it.
 * Canvas textures only; nothing is fetched. The colours are the activity's
 * own grey-morning palette (`zanskar-ice-crossing.scene.ts`'s light ramp at
 * its second stop), and the gorge is composed the way the activity's
 * `gorge-painter.ts` composes it (a strip of sky between walls that close in
 * toward the top), so the demonstration and the playing screen are the same
 * place.
 *
 * ── THE ICE IN THE STAGE, THE GORGE BEHIND IT ──
 *
 * The ice, the blanket and the pack stand in the world's stage group
 * (`instruction-world.ts`), whose local space is the untilted world with the
 * floor at `floorY`, so they tilt with her. The gorge is one painted backdrop
 * standing far behind in the scene itself, redrawn to the frame's shape on
 * every resize so that the feet of its walls sit exactly where the ice's far
 * edge lands on screen.
 *
 * ── NOTHING OVER HER ──
 *
 * The blanket is under her, its top exactly at the floor she lies on. The
 * gorge stands far behind her, the rucksack and pole beyond her head on the
 * far side, and nothing stands between her and the reader, so the room never
 * hides a limb, the lifted knee's path or the mark.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';

/** The room's palette: the activity's grey morning, plus rock, wool and canvas. */
export const CHADAR = Object.freeze({
  skyTop: '#8fa3b5',
  skyLow: '#dfe9f1',
  wall: '#5a6a78',
  wallDark: '#3a4552',
  farWallTop: '#7d8b97',
  farWallFoot: '#5f6d7a',
  iceNear: '#b8c9d6',
  iceFar: '#9aafbf',
  snow: '#eef4f8',
  crack: 'rgba(46,65,89,0.55)',
  wool: '#7a1f2b',
  woolStripe: '#d9a441',
  woolLight: '#efe3cf',
  pack: 0x2f5d7c,
  packDark: 0x1e3b52,
  strap: 0x1a1f26,
  pole: 0x9aa3ab,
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

/**
 * The gorge, painted for a frame of `w` x `h` pixels, as the activity paints
 * its own (`gorge-painter.ts`): a strip of pale sky at the top between steep
 * walls on both sides that narrow toward the frame's edges lower down, the
 * far wall across the river between them with the gorge narrowing upstream,
 * snow on the ledges, and the walls' feet at `horizon` (a fraction of the
 * height), where the ice in front of them ends.
 */
function paintGorge(g: CanvasRenderingContext2D, w: number, h: number, horizon: number): void {
  const yH = horizon * h;
  const unit = Math.min(w, h) / 100;
  // Sky.
  const sky = g.createLinearGradient(0, 0, 0, yH);
  sky.addColorStop(0, CHADAR.skyTop);
  sky.addColorStop(1, CHADAR.skyLow);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = Math.max(1, unit * 0.5);
  for (let i = 0; i < 4; i += 1) {
    const y = h * (0.03 + rand(i + 3) * 0.1);
    const x = w * (0.3 + rand(i + 9) * 0.3);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + w * 0.08, y - unit, x + w * (0.12 + rand(i) * 0.1), y + unit * 0.5);
    g.stroke();
  }

  // The far wall across the river: its ridge well down from the top, a V
  // where the gorge narrows away upstream, paler with distance.
  const top = Math.min(h * 0.2, yH * 0.55);
  const ridge = (x: number): number => {
    const u = x / w;
    const notch = Math.max(0, 1 - Math.abs(u - 0.52) / 0.09);
    return top + h * (0.03 * Math.sin(u * 17) + 0.018 * Math.sin(u * 41 + 1) + (rand(Math.floor(u * 60)) - 0.5) * 0.012)
      + notch * (yH - top) * 0.5;
  };
  const farGrad = g.createLinearGradient(0, top, 0, yH);
  farGrad.addColorStop(0, CHADAR.farWallTop);
  farGrad.addColorStop(1, CHADAR.farWallFoot);
  g.fillStyle = farGrad;
  g.beginPath();
  g.moveTo(0, yH + 2);
  for (let x = 0; x <= w; x += w / 96) g.lineTo(x, ridge(x));
  g.lineTo(w, yH + 2);
  g.closePath();
  g.fill();
  // Fractures and snow ledges on the far wall, at the wall's own scale.
  for (let i = 0; i < 110; i += 1) {
    const x = rand(i * 5 + 1) * w;
    const y = ridge(x) + rand(i * 5 + 2) * (yH - ridge(x));
    const len = unit * (2 + rand(i * 5 + 3) * 6);
    const a = 1.2 + rand(i * 5 + 4) * 0.7;
    g.strokeStyle = 'rgba(38,46,55,0.22)';
    g.lineWidth = Math.max(1, unit * 0.25);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  for (let i = 0; i < 38; i += 1) {
    const x = rand(i * 7 + 3) * w;
    const y = ridge(x) + unit + rand(i * 7 + 4) * Math.max(0, yH - ridge(x) - unit);
    g.fillStyle = `rgba(238,244,248,${0.2 + rand(i + 5) * 0.3})`;
    g.beginPath();
    g.ellipse(x, y, unit * (0.6 + rand(i * 7 + 5) * 1.8), unit * 0.22, (rand(i) - 0.5) * 0.4, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(238,244,248,0.75)';
  g.lineWidth = Math.max(1.5, unit * 0.5);
  g.beginPath();
  for (let x = 0; x <= w; x += w / 96) {
    if (x === 0) g.moveTo(x, ridge(x) + unit * 0.3); else g.lineTo(x, ridge(x) + unit * 0.3);
  }
  g.stroke();

  // The near walls, both sides: wide at the top, leaving the strip of sky,
  // narrowing steeply to the frame's edges at the ice.
  const nearWall = (mirror: boolean): void => {
    g.save();
    if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
    const topInner = w * (0.5 - 0.17);
    const edge = w * 0.07;
    const grad = g.createLinearGradient(0, 0, topInner, 0);
    grad.addColorStop(0, CHADAR.wallDark);
    grad.addColorStop(1, CHADAR.wall);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(topInner, 0);
    const n = 10;
    for (let i = 1; i <= n; i += 1) {
      const k = i / n;
      const x = topInner + (edge - topInner) * Math.pow(k, 0.7) + (i < n ? (rand(i + (mirror ? 50 : 0)) - 0.5) * 0.03 * w : 0);
      g.lineTo(x, yH * 0.92 * k);
    }
    g.lineTo(edge * 0.8, h);
    g.lineTo(0, h);
    g.closePath();
    g.fill();
    g.clip();
    // Strata and snow on the near wall.
    for (let i = 0; i < 45; i += 1) {
      const x = rand(i * 3 + (mirror ? 91 : 7)) * topInner;
      const y = rand(i * 3 + (mirror ? 92 : 8)) * yH;
      g.strokeStyle = 'rgba(20,26,32,0.25)';
      g.lineWidth = Math.max(1, unit * 0.3);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + unit * (3 + rand(i) * 6), y + unit * (4 + rand(i + 1) * 8));
      g.stroke();
      if (i % 3 === 0) {
        g.fillStyle = 'rgba(238,244,248,0.35)';
        g.beginPath();
        g.ellipse(x, y, unit * (0.6 + rand(i + 3) * 1.6), unit * 0.22, -0.2, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Snow drifted against the wall's foot.
    g.fillStyle = 'rgba(238,244,248,0.85)';
    g.beginPath();
    g.moveTo(0, yH - unit * 2);
    g.quadraticCurveTo(edge * 1.6, yH - unit * 1.5, edge * 2.4, yH + unit);
    g.lineTo(0, yH + unit);
    g.fill();
    g.restore();
  };
  nearWall(false);
  nearWall(true);

  // A pale drift along the far wall's foot, where the river ice begins.
  const drift = g.createLinearGradient(0, yH - unit * 3, 0, yH);
  drift.addColorStop(0, 'rgba(238,244,248,0)');
  drift.addColorStop(1, 'rgba(238,244,248,0.9)');
  g.fillStyle = drift;
  g.fillRect(0, yH - unit * 3, w, unit * 3);
  // Below: the far ice, in case any shows past the near ice's edge.
  g.fillStyle = CHADAR.iceFar;
  g.fillRect(0, yH, w, h - yH);
}

/** The frozen river: blue-white ice, drifts of snow, a few long pressure cracks. */
function iceTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 1024);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = CHADAR.iceNear;
  g.fillRect(0, 0, 1024, 1024);
  // Blue depth in the clear ice.
  for (let i = 0; i < 40; i += 1) {
    const x = rand(i * 3 + 1) * 1024;
    const y = rand(i * 3 + 2) * 1024;
    const r = 60 + rand(i * 3 + 3) * 160;
    const b = g.createRadialGradient(x, y, 1, x, y, r);
    b.addColorStop(0, 'rgba(125,216,240,0.22)');
    b.addColorStop(1, 'rgba(125,216,240,0)');
    g.fillStyle = b;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Snow patches, soft-edged.
  for (let i = 0; i < 26; i += 1) {
    const x = rand(i * 7 + 11) * 1024;
    const y = rand(i * 7 + 12) * 1024;
    const r = 40 + rand(i * 7 + 13) * 120;
    const s = g.createRadialGradient(x, y, 1, x, y, r);
    s.addColorStop(0, 'rgba(238,244,248,0.9)');
    s.addColorStop(0.6, 'rgba(238,244,248,0.55)');
    s.addColorStop(1, 'rgba(238,244,248,0)');
    g.fillStyle = s;
    g.save();
    g.translate(x, y);
    g.scale(1.8, 0.7);
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // Pressure cracks: jagged lines with a pale edge.
  for (let i = 0; i < 6; i += 1) {
    let x = rand(i * 13 + 1) * 1024;
    let y = rand(i * 13 + 2) * 1024;
    const a0 = rand(i * 13 + 3) * Math.PI;
    const pts: [number, number][] = [[x, y]];
    for (let s = 0; s < 14; s += 1) {
      const a = a0 + (rand(i * 31 + s) - 0.5) * 0.9;
      x += Math.cos(a) * 26;
      y += Math.sin(a) * 26;
      pts.push([x, y]);
    }
    for (const [col, w, dy] of [['rgba(255,255,255,0.55)', 3, 2], [CHADAR.crack, 1.6, 0]] as const) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      pts.forEach(([px, py], j) => (j === 0 ? g.moveTo(px, py + dy) : g.lineTo(px, py + dy)));
      g.stroke();
    }
  }
  // Fine frost grain.
  for (let i = 0; i < 5000; i += 1) {
    g.fillStyle = rand(i * 2 + 5) > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(60,85,110,0.06)';
    g.fillRect(rand(i * 2 + 1) * 1024, rand(i * 2 + 2) * 1024, 1.5, 1.5);
  }
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A thick Ladakhi woollen blanket: deep maroon, bands of ochre and cream at the ends. */
function woolTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 512);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = CHADAR.wool;
  g.fillRect(0, 0, 256, 512);
  // Woven texture.
  for (let i = 0; i < 2600; i += 1) {
    g.fillStyle = rand(i * 2 + 7) > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,220,200,0.06)';
    g.fillRect(rand(i * 2 + 1) * 256, rand(i * 2 + 2) * 512, 2, 1);
  }
  // Bands near both ends, and a thin border down both sides.
  for (const y0 of [28, 440]) {
    g.fillStyle = CHADAR.woolStripe;
    g.fillRect(0, y0, 256, 12);
    g.fillStyle = CHADAR.woolLight;
    g.fillRect(0, y0 + 18, 256, 6);
    g.fillStyle = CHADAR.woolStripe;
    g.fillRect(0, y0 + 30, 256, 12);
  }
  g.fillStyle = 'rgba(217,164,65,0.8)';
  g.fillRect(8, 0, 4, 512);
  g.fillRect(244, 0, 4, 512);
  return texture(c);
}

/** A trekker's rucksack standing on the ice, and a walking pole leaning on it. Metres. */
function buildPack(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ fog: false, color: CHADAR.pack, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ fog: false, color: CHADAR.packDark, roughness: 0.85 });
  const strap = new THREE.MeshStandardMaterial({ fog: false, color: CHADAR.strap, roughness: 0.7 });
  const main = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.32, 6, 16), body);
  main.scale.set(1, 1, 0.72);
  main.position.y = 0.31;
  g.add(main);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), dark);
  lid.scale.set(1, 0.45, 0.78);
  lid.position.y = 0.55;
  g.add(lid);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.06), dark);
  pocket.position.set(0, 0.24, 0.1);
  g.add(pocket);
  for (const y of [0.2, 0.42]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.008, 6, 24), strap);
    band.rotation.x = Math.PI / 2;
    band.scale.set(1, 0.72, 1);
    band.position.y = y;
    g.add(band);
  }
  // A rolled sleeping mat strapped under the lid.
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 16), new THREE.MeshStandardMaterial({ fog: false, color: 0xd9a441, roughness: 0.8 }));
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 0.64, 0);
  g.add(roll);
  // The pole: leaning against the pack, its basket on the ice.
  const poleMat = new THREE.MeshStandardMaterial({ fog: false, color: CHADAR.pole, roughness: 0.4, metalness: 0.6 });
  const pole = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.2, 8), poleMat);
  shaft.position.y = 0.6;
  pole.add(shaft);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.14, 10), strap);
  grip.position.y = 1.13;
  pole.add(grip);
  const basket = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 16), strap);
  basket.rotation.x = Math.PI / 2;
  basket.position.y = 0.07;
  pole.add(basket);
  pole.position.set(0.32, 0, 0.05);
  pole.rotation.z = 0.32;
  g.add(pole);
  return g;
}

export interface ZanskarChadarRoom {
  update(seconds: number): void;
  resize(width: number, height: number): void;
  /**
   * Lay the blanket, the pack and her soft shadow in her frame.
   *
   * @param origin Stage point on the floor at her holder's origin (under her feet).
   * @param heading Her heading about the vertical, radians (the view's yaw).
   * @param metre World units per metre of her 1.70 m body.
   */
  setBody(origin: THREE.Vector3, heading: number, metre: number): void;
}

/**
 * Build the Chadar: the ice, blanket and pack into `stage`, the gorge and the
 * sky in the scene behind it.
 *
 * @param floorFraction The setting's `floor`: how far below the container's
 *        centre the floor sits, as a fraction of its height.
 * @param bodyFraction The setting's `bodyHeight`: her height as a fraction of
 *        the container's, which sets the room's scale.
 * @param maxWidthFrac The setting's cap on her height as a fraction of the
 *        container's width, if any.
 * @param tiltDeg The setting's stage tilt, to find where the ice ends on screen.
 */
export function buildZanskarChadarRoom(
  ctx: SceneWorldContext,
  stage: THREE.Object3D,
  floorFraction: number,
  bodyFraction: number,
  maxWidthFrac: number | undefined,
  tiltDeg: number,
): ZanskarChadarRoom {
  const { scene } = ctx;
  const tilt = THREE.MathUtils.degToRad(tiltDeg);

  const flat = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  // The gorge: one painted backdrop standing far behind the ice, redrawn to
  // the frame's shape so its walls meet the ice's far edge on screen.
  const gorgeCanvas = canvas(8, 8);
  let gorgeTex: THREE.CanvasTexture | null = gorgeCanvas ? texture(gorgeCanvas.c) : null;
  const gorgeMat = new THREE.MeshBasicMaterial({
    map: gorgeTex ?? undefined, color: gorgeTex ? 0xffffff : 0x5a6a78, fog: false, depthWrite: false,
  });
  const gorge = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), gorgeMat);
  gorge.renderOrder = -6;
  scene.add(gorge);

  const iceTex = iceTexture();
  const ice = new THREE.Mesh(flat(), new THREE.MeshStandardMaterial({
    fog: false, map: iceTex ?? undefined, color: iceTex ? 0xffffff : 0xb8c9d6, roughness: 0.35, metalness: 0.05,
  }));
  ice.renderOrder = -3;
  stage.add(ice);

  // The blanket: a thick slab whose top is exactly the floor she lies on.
  const woolTex = woolTexture();
  const woolTop = new THREE.MeshStandardMaterial({ fog: false, map: woolTex ?? undefined, color: woolTex ? 0xffffff : 0x7a1f2b, roughness: 1 });
  const woolSide = new THREE.MeshStandardMaterial({ fog: false, color: 0x5e1620, roughness: 1 });
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [woolSide, woolSide, woolTop, woolSide, woolSide, woolSide]);
  blanket.visible = false;
  stage.add(blanket);

  const pack = buildPack();
  pack.visible = false;
  stage.add(pack);

  // A soft shadow on the blanket under her back and seat, and one under the pack.
  const shadowCanvas = canvas(128, 64);
  let shadowTex: THREE.CanvasTexture | null = null;
  if (shadowCanvas) {
    const { c, g } = shadowCanvas;
    const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
    grad.addColorStop(0, 'rgba(20,10,15,0.5)');
    grad.addColorStop(1, 'rgba(20,10,15,0)');
    g.fillStyle = grad;
    g.scale(1, 0.5);
    g.beginPath();
    g.arc(64, 64, 62, 0, Math.PI * 2);
    g.fill();
    shadowTex = texture(c);
  }
  const shadowOf = (): THREE.Mesh => {
    const m = new THREE.Mesh(flat(), new THREE.MeshBasicMaterial({
      map: shadowTex ?? undefined, color: 0xffffff, transparent: true, opacity: shadowTex ? 0.7 : 0, depthWrite: false, fog: false,
    }));
    m.renderOrder = 0;
    m.visible = false;
    stage.add(m);
    return m;
  };
  const bodyShadow = shadowOf();
  const packShadow = shadowOf();

  let floorY = 0;
  let placed: { origin: THREE.Vector3; heading: number; metre: number } | null = null;

  /** Her ground frame (metres; her left +X, her head toward −Z) to stage space. */
  const her = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 => {
    if (!placed) return into.set(0, floorY, 0);
    const { origin, heading, metre } = placed;
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    return into.set(origin.x + (x * c + z * s) * metre, floorY + y * metre, origin.z + (-x * s + z * c) * metre);
  };

  /** Blanket extent in her frame, metres: head end, foot end, half-width, thickness. */
  const BLANKET = { head: -1.86, foot: 0.12, half: 0.5, thick: 0.035 };

  const layOut = (): void => {
    if (!placed) return;
    const { heading, metre } = placed;
    blanket.visible = true;
    her(0, -BLANKET.thick / 2, (BLANKET.head + BLANKET.foot) / 2, blanket.position);
    blanket.rotation.set(0, heading, 0);
    blanket.scale.set(BLANKET.half * 2 * metre, BLANKET.thick * metre, (BLANKET.foot - BLANKET.head) * metre);
    bodyShadow.visible = true;
    her(0, 0.001, -1.0, bodyShadow.position);
    bodyShadow.rotation.set(0, heading + Math.PI / 2, 0);
    bodyShadow.scale.set(metre * 1.3, 1, metre * 0.62);
    // The pack: beyond her head, on her far side, off the blanket.
    pack.visible = true;
    her(0.42, -BLANKET.thick, -2.12, pack.position);
    pack.rotation.set(0, heading + 0.5, 0);
    pack.scale.setScalar(metre);
    packShadow.visible = true;
    her(0.42, -BLANKET.thick + 0.001, -2.1, packShadow.position);
    packShadow.rotation.set(0, heading, 0);
    packShadow.scale.set(metre * 0.55, 1, metre * 0.45);
    // The ice sits the blanket's thickness below the floor she lies on.
    ice.position.y = floorY - BLANKET.thick * metre;
  };

  const fit = (width: number, height: number): void => {
    floorY = -height * floorFraction;
    let bodyH = height * bodyFraction;
    if (maxWidthFrac) bodyH = Math.min(bodyH, width * maxWidthFrac);
    const metre = bodyH / 1.7;
    const camZ = ctx.rig.screenPlaneDistance;

    // The frozen river, from under the reader far upstream. Everything stays
    // inside the camera's far plane (`camera-rig.ts`: 4 x camZ from the camera).
    const iceFar = -camZ * 2.3;
    const iceDepth = camZ * 2.3 + height * 2;
    ice.position.set(0, floorY, iceFar + iceDepth / 2);
    ice.scale.set(width * 14, 1, iceDepth);
    if (iceTex) iceTex.repeat.set((width * 14) / (metre * 5), iceDepth / (metre * 5));

    // Where the ice's far edge lands on screen: the stage tips it `tilt`
    // toward the reader about the floor under her, and the camera is `camZ`
    // in front of the screen plane.
    const tipY = floorY - iceFar * Math.sin(tilt);
    const tipZ = iceFar * Math.cos(tilt);
    const horizon = 0.5 - (tipY * camZ) / (camZ - tipZ) / height;

    // The gorge backdrop, behind all of it, filling the frame exactly.
    const gz = -camZ * 2.7;
    const gk = (camZ - gz) / camZ;
    gorge.position.set(0, 0, gz);
    gorge.scale.set(width * gk, height * gk, 1);
    if (gorgeCanvas) {
      const cw = 1024;
      const ch = Math.max(256, Math.min(2048, Math.round((cw * height) / Math.max(1, width))));
      gorgeCanvas.c.width = cw;
      gorgeCanvas.c.height = ch;
      paintGorge(gorgeCanvas.g, cw, ch, Math.max(0.1, Math.min(0.8, horizon)));
      // A canvas that changed size needs a fresh texture.
      gorgeTex?.dispose();
      gorgeTex = texture(gorgeCanvas.c);
      gorgeMat.map = gorgeTex;
      gorgeMat.needsUpdate = true;
    }

    layOut();
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(): void {
      // Nothing in the room moves: she is the only thing to watch.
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
