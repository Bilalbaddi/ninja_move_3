/**
 * Monsoon Lane Level 1's game elements around the demonstrator, drawn as the
 * activity draws them on the playing screen (`src/lib/monsoon-lane/monsoon-fx.ts`
 * `drawMonsoonFrame`, in its colours, `monsoon-palette.ts`) and placed where the
 * round puts them (`monsoon-geometry.ts` `LANE`, at her leg length):
 *
 *   dry steps   a wet basalt slab either side of the lane's middle; the one to
 *               walk to glows during the move, the far one while she crosses
 *   puddle      in the middle of the lane: faint while she stands ready, then
 *               it fills in (700 ms) when the crossing is called, rain
 *               dimpling it, a rim of light breathing round it while it waits
 *   bar         bamboo across the puddle at 0.1 LL over the resting ankle, on
 *               a stack of bricks at each end; a gold line along it while a
 *               foot is up over it
 *   path        a dotted arc from the foot that should lift, over the bar, to
 *               the far step: for the leading foot, then the following foot
 *   ankles      a light at each ankle: a soft glow on the ground when the foot
 *               is down; a bead when it is up, gold once it is over the
 *               clearing height (0.08 LL above the other ankle)
 *   stillness   the ring round both feet, filling amber over the two seconds
 *   walk arrow  chevrons on the ground toward the dry step, during the move
 *   dry         a warm wash at her feet, and a paper boat sails down the
 *               gutter (the source: "paper boats float past ... when I land
 *               softly")
 *
 * And the room's own moving parts (`monsoon-lane-room.ts`): a street light
 * comes on with every pair of crossings, the far end first, and at the end the
 * home's door opens and the family is there.
 *
 * At Level 2 (`look: 'flood'`, the game's flood look) the same layer draws the
 * Flooded Lane instead: the floodwater round her feet (rain ringing it, the
 * street lights lying on it in streaks), the dry steps as stepping stones with
 * the water lapping round them, the puddle as a pothole hidden in the flood
 * (dark water wheeling slowly into it, bubbles, a marigold and a mango leaf
 * carried round), and the bar as the municipal barrier at knee height: a
 * red-and-white striped pole on two traffic cones, an amber hazard lamp
 * blinking on each cone, a yellow warning diamond hanging from its middle.
 *
 * At Level 3 (`look: 'tide'`, the game's tide look, `drawTideSheet`,
 * `drawManhole`, `drawTidePole`, `drawSurge`, `drawWaitRing`, `drawLiftCue`)
 * the sea is in the lane: cold moonlit seawater round her feet, the stepping
 * stones awash, an open manhole in the middle with the tide welling up through
 * it and its cast-iron cover knocked aside, and the bar as old sea-greyed
 * bamboo lashed with blue rope across two blue drums, a red cloth tied at its
 * middle. The round adds the wait (`clips/monsoon-lane-l3.ts`): before the
 * foot is up, chevrons rise over it ("lift"); while it is held, a ring round
 * the lifted ankle fills in three beats over the three seconds and the
 * standing foot glows on its stone; the wave surges out under the lifted foot
 * and goes by. The room's scooter and its wave down the lane
 * (`monsoon-lane-room.ts`) are driven from here too (`userData.ride`,
 * `userData.z`, `userData.size`).
 */

import * as THREE from 'three';

import type { PropContext, StageProps, StagePropsFactory } from '../stage-props';
import {
  MONSOON_LANE, MONSOON_RIG, crossingAt, type MonsoonCrossing, type MonsoonTimeline,
} from '../clips/monsoon-lane-shared';
import { MONSOON_L1_TIMELINE } from '../clips/monsoon-lane-l1';
import { MONSOON_LANE_LAYOUT, MONSOON_LANE_PIVOTS } from '../monsoon-lane-room';
import { canvas, rand, texture } from '../kathak-classroom';
import { BAMBOO, BAMBOO_DARK, BASALT, BRICK, BRICK_DARK, DRY_GOLD, MARIGOLD, PAPER, PUDDLE_DEEP, SODIUM } from '@/lib/monsoon-lane/monsoon-palette';

const LL = MONSOON_RIG.legLength;
const H = MONSOON_RIG.height;
const FOOT_Z = MONSOON_RIG.footZ;
/** A foot is up past this over the other ankle (`CROSS.UP_LL`); over the bar past CLEAR_FRAC x barLL (the spec's `clearLL`). */
const UP_M = 0.05 * LL;
/** The ring of stillness: the game's ellipse (0.42 x 0.11 LL), laid on the ground round both feet. */
const RING_RX = 0.42 * LL;
const RING_RZ = 0.16;
const RING_SEGS = 56;

const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
const clamp01 = (u: number): number => Math.max(0, Math.min(1, u));

// ── Textures ───────────────────────────────────────────────────────────

function glowTexture(): THREE.CanvasTexture | null {
  const cv = canvas(128, 128);
  if (!cv) return null;
  const { c, g } = cv;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}

/** The puddle's water, as `drawPuddle`: the sky at the far edge, deep blue in the middle, streaks of light. */
function waterTexture(): THREE.CanvasTexture | null {
  const cv = canvas(256, 256);
  if (!cv) return null;
  const { c, g } = cv;
  const water = g.createLinearGradient(0, 0, 0, 256);
  water.addColorStop(0, 'rgba(176,198,216,0.92)');
  water.addColorStop(0.35, 'rgba(90,128,158,0.9)');
  water.addColorStop(0.75, PUDDLE_DEEP);
  water.addColorStop(1, 'rgba(20,34,48,0.95)');
  g.fillStyle = water;
  g.fillRect(0, 0, 256, 256);
  const lamp = g.createRadialGradient(90, 110, 0, 90, 110, 90);
  lamp.addColorStop(0, 'rgba(255,200,110,0.55)');
  lamp.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = lamp;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(232,242,250,0.45)';
  g.lineCap = 'round';
  for (let i = 0; i < 5; i += 1) {
    g.lineWidth = 5 - i * 0.6;
    g.beginPath();
    g.moveTo(40 + i * 8, 70 + i * 26);
    g.lineTo(150 + i * 14, 70 + i * 26);
    g.stroke();
  }
  return texture(c);
}

/** A dry step, as `drawStep`: a wet basalt slab, speckled, its far rim lit. */
function stepTexture(): THREE.CanvasTexture | null {
  const cv = canvas(256, 128);
  if (!cv) return null;
  const { c, g } = cv;
  const top = g.createLinearGradient(0, 0, 0, 128);
  top.addColorStop(0, 'rgba(120,128,138,0.95)');
  top.addColorStop(0.5, BASALT);
  top.addColorStop(1, 'rgba(46,50,56,0.95)');
  g.fillStyle = top;
  g.beginPath();
  g.ellipse(128, 64, 124, 60, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(110,116,124,0.5)';
  for (let i = 0; i < 40; i += 1) {
    const a = rand(i * 3.1) * Math.PI * 2;
    const r = Math.sqrt(rand(i * 7.7)) * 0.85;
    g.beginPath();
    g.arc(128 + Math.cos(a) * 124 * r, 64 + Math.sin(a) * 60 * r, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(210,222,236,0.55)';
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(128, 64, 122, 58, 0, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
  return texture(c);
}

/** Bamboo, as `drawBar`: pale to dark across the pole, a node every 9 cm, rain beading on top. */
function bambooTexture(): THREE.CanvasTexture | null {
  const cv = canvas(256, 32);
  if (!cv) return null;
  const { c, g } = cv;
  const pole = g.createLinearGradient(0, 0, 0, 32);
  pole.addColorStop(0, '#F3D49A');
  pole.addColorStop(0.35, BAMBOO);
  pole.addColorStop(1, BAMBOO_DARK);
  g.fillStyle = pole;
  g.fillRect(0, 0, 256, 32);
  g.strokeStyle = 'rgba(90,60,24,0.75)';
  g.lineWidth = 4;
  for (let x = 30; x < 256; x += 64) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 32);
    g.stroke();
  }
  return texture(c);
}

/** Bricks laid one on another, as `drawBricks`. */
function brickTexture(): THREE.CanvasTexture | null {
  const cv = canvas(64, 128);
  if (!cv) return null;
  const { c, g } = cv;
  for (let i = 0; i < 4; i += 1) {
    const grd = g.createLinearGradient(0, 0, 64, 0);
    grd.addColorStop(0, BRICK_DARK);
    grd.addColorStop(0.35, BRICK);
    grd.addColorStop(1, BRICK_DARK);
    g.fillStyle = grd;
    g.fillRect(0, i * 32, 64, 29);
    g.fillStyle = 'rgba(255,200,170,0.22)';
    g.fillRect(0, i * 32, 64, 5);
    g.fillStyle = 'rgba(60,40,30,0.9)';
    g.fillRect(0, i * 32 + 29, 64, 3);
  }
  return texture(c);
}

/** The pothole under the flood, as `drawPothole`: murky, darkest at its heart. */
function potholeTexture(): THREE.CanvasTexture | null {
  const cv = canvas(256, 256);
  if (!cv) return null;
  const { c, g } = cv;
  const deep = g.createRadialGradient(128, 134, 0, 128, 128, 128);
  deep.addColorStop(0, 'rgba(6,12,16,0.96)');
  deep.addColorStop(0.45, 'rgba(22,36,40,0.92)');
  deep.addColorStop(0.85, 'rgba(58,78,76,0.86)');
  deep.addColorStop(1, 'rgba(96,116,110,0.8)');
  g.fillStyle = deep;
  g.fillRect(0, 0, 256, 256);
  return texture(c);
}

/** The open manhole, as `drawManhole`: the tide welling up through it, dark sea-green, a foam boil at its heart. */
function manholeTexture(): THREE.CanvasTexture | null {
  const cv = canvas(256, 256);
  if (!cv) return null;
  const { c, g } = cv;
  const deep = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  deep.addColorStop(0, 'rgba(196,222,226,0.9)');
  deep.addColorStop(0.18, 'rgba(70,112,118,0.94)');
  deep.addColorStop(0.55, 'rgba(18,40,48,0.95)');
  deep.addColorStop(0.9, 'rgba(40,66,74,0.88)');
  deep.addColorStop(1, 'rgba(84,110,116,0.8)');
  g.fillStyle = deep;
  g.fillRect(0, 0, 256, 256);
  return texture(c);
}

/** The manhole's cast-iron cover: dark iron, its cross-hatch, a rim. */
function coverTexture(): THREE.CanvasTexture | null {
  const cv = canvas(128, 128);
  if (!cv) return null;
  const { c, g } = cv;
  const lid = g.createLinearGradient(0, 0, 0, 128);
  lid.addColorStop(0, '#5C6266');
  lid.addColorStop(1, '#262A2E');
  g.fillStyle = lid;
  g.beginPath();
  g.arc(64, 64, 63, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(64, 64, 54, 0, Math.PI * 2);
  g.clip();
  g.strokeStyle = 'rgba(14,16,18,0.6)';
  g.lineWidth = 3;
  for (let k = -6; k <= 6; k += 1) {
    g.beginPath();
    g.moveTo(64 + k * 12 - 40, 0);
    g.lineTo(64 + k * 12 + 40, 128);
    g.stroke();
    g.beginPath();
    g.moveTo(64 + k * 12 + 40, 0);
    g.lineTo(64 + k * 12 - 40, 128);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = 'rgba(150,156,160,0.5)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.stroke();
  return texture(c);
}

/** Old, sea-greyed bamboo, as `drawTidePole` (u round the pole, v along it): nodes and weathering along the grain. */
function seaBambooTexture(): THREE.CanvasTexture | null {
  const cv = canvas(64, 256);
  if (!cv) return null;
  const { c, g } = cv;
  const cane = g.createLinearGradient(0, 0, 64, 0);
  cane.addColorStop(0, '#6E5A34');
  cane.addColorStop(0.3, '#BFA36A');
  cane.addColorStop(0.5, '#E8D6A8');
  cane.addColorStop(0.7, '#BFA36A');
  cane.addColorStop(1, '#6E5A34');
  g.fillStyle = cane;
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(70,52,24,0.75)';
  for (let y = 20; y < 256; y += 64) g.fillRect(0, y, 64, 5);
  g.strokeStyle = 'rgba(60,64,60,0.3)';
  g.lineWidth = 2;
  for (const x of [14, 30, 47]) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 2, 256);
    g.stroke();
  }
  return texture(c);
}

/** A blue plastic drum's skin, as `drawDrum`: lit on one side (u round it, v up it). */
function drumTexture(): THREE.CanvasTexture | null {
  const cv = canvas(128, 64);
  if (!cv) return null;
  const { c, g } = cv;
  const body = g.createLinearGradient(0, 0, 128, 0);
  body.addColorStop(0, '#0B2C58');
  body.addColorStop(0.28, '#1F64BC');
  body.addColorStop(0.42, '#6FB0F0');
  body.addColorStop(0.58, '#2A72CC');
  body.addColorStop(1, '#0A2850');
  g.fillStyle = body;
  g.fillRect(0, 0, 128, 64);
  return texture(c);
}

/** The foam turning round into the hole: arcs on a clear disc, spun by the layer. */
function swirlTexture(): THREE.CanvasTexture | null {
  const cv = canvas(256, 256);
  if (!cv) return null;
  const { c, g } = cv;
  g.lineCap = 'round';
  for (let k = 0; k < 4; k += 1) {
    const r = 118 * (0.92 - k * 0.2);
    const a0 = k * 1.7;
    g.strokeStyle = `rgba(214,230,236,${(0.5 - k * 0.07).toFixed(3)})`;
    g.lineWidth = 7 - k * 1.2;
    g.beginPath();
    g.arc(128, 128, r, a0, a0 + 2.1);
    g.stroke();
    g.beginPath();
    g.arc(128, 128, r * 0.96, a0 + Math.PI, a0 + Math.PI + 1.4);
    g.stroke();
  }
  return texture(c);
}

/** The barrier's pole, as `drawBarricade`: white with red diagonal stripes (u round the pole, v along it). */
function stripeTexture(): THREE.CanvasTexture | null {
  const cv = canvas(64, 256);
  if (!cv) return null;
  const { c, g } = cv;
  g.fillStyle = '#F1F0EA';
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#D9302A';
  for (let y = -64; y < 320; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(0, y + 32);
    g.lineTo(64, y + 72);
    g.lineTo(64, y + 40);
    g.closePath();
    g.fill();
  }
  return texture(c);
}

/** A traffic cone's skin, as `drawCone`: orange, two bands of reflective white (the base at the bottom). */
function coneTexture(): THREE.CanvasTexture | null {
  const cv = canvas(64, 256);
  if (!cv) return null;
  const { c, g } = cv;
  const body = g.createLinearGradient(0, 0, 64, 0);
  body.addColorStop(0, '#B33F0C');
  body.addColorStop(0.32, '#FF7A26');
  body.addColorStop(0.5, '#FF9548');
  body.addColorStop(1, '#A6380A');
  g.fillStyle = body;
  g.fillRect(0, 0, 64, 256);
  for (const [f0, f1] of [[0.24, 0.38], [0.56, 0.68]] as const) {
    const band = g.createLinearGradient(0, 0, 64, 0);
    band.addColorStop(0, '#9FA6AD');
    band.addColorStop(0.45, '#FFFFFF');
    band.addColorStop(1, '#8E959C');
    g.fillStyle = band;
    g.fillRect(0, 256 * (1 - f1), 64, 256 * (f1 - f0));
  }
  return texture(c);
}

/** The small warning sign hanging from the barrier: a yellow diamond, a dark rim, "!". */
function warningTexture(): THREE.CanvasTexture | null {
  const cv = canvas(128, 128);
  if (!cv) return null;
  const { c, g } = cv;
  const diamond = (r: number, col: string): void => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(64, 64 - r);
    g.lineTo(64 + r, 64);
    g.lineTo(64, 64 + r);
    g.lineTo(64 - r, 64);
    g.closePath();
    g.fill();
  };
  diamond(62, '#1F2430');
  diamond(52, '#F6C700');
  g.fillStyle = '#1F2430';
  g.fillRect(58, 34, 12, 38);
  g.beginPath();
  g.arc(64, 84, 7, 0, Math.PI * 2);
  g.fill();
  return texture(c);
}

// ── The puddle's outline ───────────────────────────────────────────────

/** An ellipse made irregular by a few slow harmonics (`puddlePath`), unit radii. */
function puddleShape(seed: number): THREE.Shape {
  const h = [rand(seed), rand(seed + 1), rand(seed + 2), rand(seed + 3), rand(seed + 4)];
  const s = new THREE.Shape();
  for (let i = 0; i <= 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    const k = 1 + 0.07 * Math.sin(2 * a + h[0] * 6.28) + 0.05 * Math.sin(3 * a + h[1] * 6.28) + 0.035 * Math.sin(5 * a + h[2] * 6.28);
    const x = Math.cos(a) * k * (0.94 + h[3] * 0.12);
    const y = Math.sin(a) * k * (0.9 + h[4] * 0.2);
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return s;
}

// ── The flood's barrier ────────────────────────────────────────────────

/**
 * The municipal barrier across the pothole, as `drawBarricade`: the striped
 * pole resting on the tips of two traffic cones (each on its square rubber
 * base), an amber hazard lamp clipped to the front of each cone (sprites, so
 * the layer can blink them), and the yellow warning diamond hanging from the
 * pole's middle on its wire (`monsoon-barrier-sign`). The lamps sit on the
 * cones' fronts rather than on top of the pole as the game draws them, so a
 * foot that clears the pole clears the whole barrier.
 */
function buildBarrier(into: THREE.Group, B: MonsoonBarrier, glowTex: THREE.Texture | null): void {
  const sTex = stripeTexture();
  if (sTex) {
    sTex.wrapT = THREE.RepeatWrapping;
    sTex.repeat.set(1, (B.half * 2) / 0.1);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(B.r, B.r, B.half * 2, 20, 1).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({
    map: sTex ?? undefined, color: sTex ? 0xffffff : 0xf1f0ea, roughness: 0.35, fog: false, transparent: true, opacity: 1,
  }));
  pole.position.set(0, B.y, B.z);
  into.add(pole);
  const cTex = coneTexture();
  const tip = B.y - B.r * 0.9;
  const baseH = 0.018;
  for (const sx of [-1, 1]) {
    const x = sx * B.coneX;
    const base = new THREE.Mesh(new THREE.BoxGeometry(B.coneBase * 2.1, baseH, B.coneBase * 2.1), new THREE.MeshStandardMaterial({
      color: 0x1c1f24, roughness: 0.8, fog: false, transparent: true, opacity: 1,
    }));
    base.position.set(x, baseH / 2, B.z);
    into.add(base);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(B.coneTip, B.coneBase * 0.82, tip - baseH, 24, 1, true), new THREE.MeshStandardMaterial({
      map: cTex ?? undefined, color: cTex ? 0xffffff : 0xff7a26, roughness: 0.5, fog: false, transparent: true, opacity: 1, side: THREE.DoubleSide,
    }));
    cone.position.set(x, baseH + (tip - baseH) / 2, B.z);
    into.add(cone);
    // The hazard lamp: a small dark housing on the cone's front, 7 cm under its tip, and its amber light.
    const ly = tip - 0.07;
    const front = B.coneTip + (B.coneBase * 0.82 - B.coneTip) * (0.07 / (tip - baseH)) + 0.006;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.034, 0.012), new THREE.MeshStandardMaterial({
      color: 0x2a2d33, roughness: 0.6, fog: false, transparent: true, opacity: 1,
    }));
    housing.position.set(x, ly, B.z + front);
    into.add(housing);
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex ?? undefined, color: 0xffc450, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    }));
    lamp.position.set(x, ly, B.z + front + 0.01);
    lamp.scale.setScalar(0.07);
    lamp.renderOrder = 6;
    into.add(lamp);
  }
  // The warning diamond, hanging from the middle of the pole on a wire.
  const hang = new THREE.Group();
  hang.position.set(0, B.y - B.r, B.z + B.r + 0.003);
  hang.name = 'monsoon-barrier-sign';
  const wire = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.03, 0.002), new THREE.MeshStandardMaterial({
    color: 0x1e1e22, roughness: 0.5, fog: false, transparent: true, opacity: 1,
  }));
  wire.position.y = -0.015;
  hang.add(wire);
  const wTex = warningTexture();
  const diamond = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.062), new THREE.MeshBasicMaterial({
    map: wTex ?? undefined, color: wTex ? 0xffffff : 0xf6c700, transparent: true, opacity: 1, fog: false, side: THREE.DoubleSide,
  }));
  diamond.position.y = -0.061;
  hang.add(diamond);
  into.add(hang);
}

// ── The tide's pole ────────────────────────────────────────────────────

/**
 * The bar at Level 3, as `drawTidePole`: old bamboo across the manhole, lashed
 * with blue nylon rope to the tops of two blue drums standing in the water,
 * and a red cloth tied at its middle (`monsoon-tide-cloth`, which the layer
 * sets streaming). The pole is Level 2's (same height, radius and depth), so
 * the step solved over it clears it; the drums stand where the cones stood,
 * under its ends.
 */
function buildTidePole(into: THREE.Group, B: MonsoonBarrier): void {
  const bTex = seaBambooTexture();
  if (bTex) {
    bTex.wrapT = THREE.RepeatWrapping;
    bTex.repeat.set(1, (B.half * 2) / 0.16);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(B.r, B.r, B.half * 2, 20, 1).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({
    map: bTex ?? undefined, color: bTex ? 0xffffff : BAMBOO, roughness: 0.5, fog: false, transparent: true, opacity: 1,
  }));
  pole.position.set(0, B.y, B.z);
  into.add(pole);
  const dTex = drumTexture();
  const top = B.y - B.r;
  const drumR = B.drumR ?? B.coneBase;
  const rope = new THREE.MeshStandardMaterial({ color: 0x3fa0e8, roughness: 0.6, fog: false, transparent: true, opacity: 1 });
  for (const sx of [-1, 1]) {
    const x = sx * B.coneX;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(drumR, drumR, top, 28, 1), new THREE.MeshStandardMaterial({
      map: dTex ?? undefined, color: dTex ? 0xffffff : 0x1f64bc, roughness: 0.4, fog: false, transparent: true, opacity: 1,
    }));
    drum.position.set(x, top / 2, B.z);
    into.add(drum);
    // Two rolling hoops round it, and its lid.
    for (const f of [0.3, 0.66]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(drumR + 0.002, 0.003, 6, 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({
        color: 0x2a6ac0, roughness: 0.4, fog: false, transparent: true, opacity: 1,
      }));
      hoop.position.set(x, top * f, B.z);
      into.add(hoop);
    }
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(drumR * 0.96, drumR * 0.96, 0.006, 28), new THREE.MeshStandardMaterial({
      color: 0x174f96, roughness: 0.5, fog: false, transparent: true, opacity: 1,
    }));
    lid.position.set(x, top - 0.003, B.z);
    into.add(lid);
    // Blue rope lashing the pole to the drum, a few turns.
    for (let k = -1; k <= 1; k += 1) {
      const turn = new THREE.Mesh(new THREE.TorusGeometry(B.r * 1.25, 0.0025, 6, 16).rotateY(Math.PI / 2), rope);
      turn.position.set(x + k * 0.01, B.y, B.z);
      turn.rotation.z = 0.35;
      into.add(turn);
    }
  }
  // The red cloth tied at the middle, two tails hanging and streaming toward her left.
  const cloth = new THREE.Group();
  cloth.name = 'monsoon-tide-cloth';
  cloth.position.set(0, B.y, B.z + B.r * 0.4);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(B.r * 0.9, 10, 8), new THREE.MeshStandardMaterial({
    color: 0x7e1414, roughness: 0.8, fog: false, transparent: true, opacity: 1,
  }));
  cloth.add(knot);
  for (const [len, wide, tilt] of [[0.07, 0.024, 0.55], [0.05, 0.018, 0.2]] as const) {
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(wide, len).translate(0, -len / 2, 0), new THREE.MeshStandardMaterial({
      color: 0xd8302a, roughness: 0.8, fog: false, side: THREE.DoubleSide, transparent: true, opacity: 1,
    }));
    tail.rotation.z = tilt;
    tail.userData.tilt = tilt;
    cloth.add(tail);
  }
  into.add(cloth);
}

// ── The round, read off the timeline ───────────────────────────────────

interface Beat {
  stage: 'calib' | 'intro' | 'move' | 'ready' | 'wait' | 'cross' | 'settle' | 'verdict' | 'ending';
  c: MonsoonCrossing | null;
  /** 0 hidden .. 1 full (`drawState`'s fill). */
  puddle: number;
}

function beatAt(tl: MonsoonTimeline, t: number): Beat {
  if (t < tl.intro.from) return { stage: 'calib', c: null, puddle: 0 };
  if (t < tl.move.from) return { stage: 'intro', c: null, puddle: 0 };
  if (t >= tl.ending.from) return { stage: 'ending', c: tl.crossings[tl.crossings.length - 1], puddle: 0 };
  const c = crossingAt(tl, t);
  if (!c) return { stage: 'move', c: null, puddle: 0 };
  if (t < c.call) return { stage: 'ready', c, puddle: 0.35 };
  // Level 3: the wait on one leg comes first (the puddle fills as it is called), then the bar.
  if (c.passed !== undefined && t < c.passed) return { stage: 'wait', c, puddle: Math.min(1, (t - c.call) / 700) };
  if (t < c.trailDown) return { stage: 'cross', c, puddle: Math.min(1, (t - c.call) / 700) };
  if (t < c.dry) return { stage: 'settle', c, puddle: 1 };
  return { stage: 'verdict', c, puddle: 1 };
}

/** The flood and tide looks' barrier, metres in her frame (`clips/monsoon-lane-l2.ts` MONSOON_L2_BAR). */
export interface MonsoonBarrier {
  readonly y: number;
  readonly r: number;
  readonly half: number;
  readonly z: number;
  readonly coneX: number;
  readonly coneBase: number;
  readonly coneTip: number;
  /** The tide's drums, standing where the cones stand: their radius. */
  readonly drumR?: number;
}

export interface MonsoonPropsSpec {
  readonly timeline: MonsoonTimeline;
  /** The game's look (`MonsoonLevelScript.look`): Level 1's showers, Level 2's flood or Level 3's tide (both need `barrier`). */
  readonly look?: 'showers' | 'flood' | 'tide';
  readonly barrier?: MonsoonBarrier;
  /** An ankle this far above the other is over the bar (CLEAR_FRAC x barLL), LL. */
  readonly clearLL?: number;
}

export function monsoonLaneStageProps(spec: MonsoonPropsSpec): StagePropsFactory {
  const tl = spec.timeline;
  const tide = spec.look === 'tide';
  const B = spec.look === 'flood' || tide ? spec.barrier ?? null : null;
  const CLEAR_M = (spec.clearLL ?? 0.08) * LL;
  /** The bar's height, and the depth the foot's path arcs at (over the barrier's pole, in the flood). */
  const BAR_Y = B ? B.y : MONSOON_LANE.barY;
  const PATH_Z = B ? B.z - 0.03 : FOOT_Z;
  return (): StageProps => {
    let ctx: PropContext | null = null;
    let parent: THREE.Object3D | null = null;
    /** Everything here is built in her start frame, metres, in this group. */
    const lane = new THREE.Group();
    const steps: THREE.Mesh[] = [];
    const stepGlows: THREE.Mesh[] = [];
    let wet: THREE.Mesh | null = null;
    let water: THREE.Mesh | null = null;
    let rim: THREE.Mesh | null = null;
    const dimples: THREE.Mesh[] = [];
    let bar: THREE.Group | null = null;
    let barGold: THREE.Mesh | null = null;
    const barMats: THREE.Material[] = [];
    const guide: THREE.Sprite[] = [];
    let arrow: THREE.Mesh | null = null;
    const beads: Record<'L' | 'R', { bead: THREE.Sprite; halo: THREE.Sprite; floor: THREE.Mesh }> = {} as never;
    const ringBase: THREE.Mesh[] = [];
    const ringFill: THREE.Mesh[] = [];
    const chevrons: THREE.Mesh[] = [];
    let wash: THREE.Mesh | null = null;
    const boats: THREE.Group[] = [];
    // The flood look's own pieces.
    const streaks: THREE.Mesh[] = [];
    const lapping: THREE.Mesh[] = [];
    let swirl: THREE.Mesh | null = null;
    const drift: THREE.Object3D[] = [];
    const hazards: THREE.Sprite[] = [];
    let sign: THREE.Object3D | null = null;
    // The tide look's own pieces.
    let cover: THREE.Mesh | null = null;
    let ironRing: THREE.Mesh | null = null;
    let cloth: THREE.Object3D | null = null;
    let surgeSheet: THREE.Mesh | null = null;
    const surgeRings: THREE.Mesh[] = [];
    const waitBase: THREE.Mesh[] = [];
    const waitFill: THREE.Mesh[] = [];
    let waitHalo: THREE.Mesh | null = null;
    let standGlow: THREE.Mesh | null = null;
    const liftCue: THREE.Mesh[] = [];
    const _a = new THREE.Vector3();
    const _p = new THREE.Vector3();

    /** A bone's position in her start frame, metres. */
    const her = (bone: string, into: THREE.Vector3): THREE.Vector3 => {
      const b = ctx?.bone(bone);
      if (!ctx || !b) return into.set(0, 0, 0);
      b.getWorldPosition(into);
      if (parent && parent !== ctx.scene) parent.worldToLocal(into);
      return ctx.toCamera(into, into).multiplyScalar(H);
    };

    const place = (): void => {
      if (!ctx) return;
      const metre = ctx.bodyHeight() / H;
      ctx.fromCamera(_p.set(0, 0, 0), lane.position);
      lane.scale.setScalar(metre);
    };

    const flat = (w: number, d: number, mat: THREE.Material, y: number): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat);
      m.position.y = y;
      lane.add(m);
      return m;
    };
    const glowMat = (tex: THREE.Texture | null, color: THREE.ColorRepresentation): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({
      map: tex ?? undefined, color, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    });
    const spriteOf = (tex: THREE.Texture | null, color: THREE.ColorRepresentation, order = 7): THREE.Sprite => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex ?? undefined, color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false,
        blending: THREE.AdditiveBlending,
      }));
      s.renderOrder = order;
      lane.add(s);
      return s;
    };

    return {
      init(c: PropContext): void {
        ctx = c;
        parent = c.stage ?? c.scene;
        parent.add(lane);
        const glowTex = glowTexture();

        // ── The dry steps. ──
        const sTex = stepTexture();
        for (const sx of [-1, 1]) {
          const st = flat(MONSOON_LANE.stepHalf * 2, 0.34, new THREE.MeshBasicMaterial({
            map: sTex ?? undefined, color: sTex ? 0xffffff : BASALT, transparent: true, depthWrite: false, fog: false, opacity: 0.85,
          }), 0.0015);
          st.position.set(sx * MONSOON_LANE.stepX, 0.0015, FOOT_Z);
          st.renderOrder = -1;
          // In the flood, a stepping stone: darker, wet through, the water lapping round it.
          if (B) {
            (st.material as THREE.MeshBasicMaterial).color.set(0xb4bec8);
            for (let k = 0; k < 2; k += 1) {
              const lp = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
                color: 0xcee2f2, transparent: true, opacity: 0, depthWrite: false, fog: false,
              }));
              lp.position.set(sx * MONSOON_LANE.stepX, 0.0025, FOOT_Z);
              lp.userData.phase = (sx > 0 ? 0.5 : 0) + k * 0.5;
              lane.add(lp);
              lapping.push(lp);
            }
          }
          steps.push(st);
          const gl = flat(MONSOON_LANE.stepHalf * 2.6, 0.5, glowMat(glowTex, 0xffc86e), 0.002);
          gl.position.set(sx * MONSOON_LANE.stepX, 0.002, FOOT_Z);
          gl.renderOrder = -1;
          stepGlows.push(gl);
        }

        // ── The flood: a broad see-through sheet round her feet, the street lights lying on it in streaks. ──
        if (B) {
          // At high tide, cold moonlit seawater.
          const sheet = flat(2.3 * LL, 0.62, new THREE.MeshBasicMaterial({
            map: glowTex ?? undefined, color: tide ? 0x1d3c56 : 0x22384a, transparent: true, opacity: tide ? 0.62 : 0.55, depthWrite: false, fog: false,
          }), 0.0012);
          sheet.position.z = FOOT_Z;
          sheet.renderOrder = -2;
          for (let i = 0; i < 7; i += 1) {
            const side = i % 2 === 0 ? -1 : 1;
            const st = flat(0.06 + rand(i + 17) * 0.09, 0.006, new THREE.MeshBasicMaterial({
              color: i % 3 === 0 ? 0xe2eef8 : 0xffc46e, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
            }), 0.0022);
            if (tide) (st.material as THREE.MeshBasicMaterial).color.set(i % 3 === 0 ? 0xffc46e : 0xdfeaf8);
            st.position.set(side * (0.42 + rand(i + 3) * 0.4) * 1.15 * LL, 0.0022, FOOT_Z - 0.2 + rand(i + 9) * 0.4);
            st.userData.i = i;
            streaks.push(st);
          }
        }

        // ── The puddle: the damp ground round it, the water, the rim of light, the rain dimpling it. ──
        wet = flat(MONSOON_LANE.wetHalf * 2.3, 0.5, new THREE.MeshBasicMaterial({
          map: glowTex ?? undefined, color: 0x0a1018, transparent: true, opacity: 0, depthWrite: false, fog: false,
        }), 0.0018);
        wet.position.z = FOOT_Z;
        wet.renderOrder = -1;
        const wTex = tide ? manholeTexture() : B ? potholeTexture() : waterTexture();
        const shape = new THREE.ShapeGeometry(puddleShape(13), 48).rotateX(-Math.PI / 2);
        // Planar UVs across the shape.
        {
          const pos = shape.attributes.position as THREE.BufferAttribute;
          const uv = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i += 1) {
            uv[i * 2] = pos.getX(i) * 0.5 + 0.5;
            uv[i * 2 + 1] = 0.5 - pos.getZ(i) * 0.5;
          }
          shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        }
        water = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({
          map: wTex ?? undefined, color: wTex ? 0xffffff : 0x5e8fb0, transparent: true, opacity: 0, depthWrite: false, fog: false,
        }));
        water.position.set(0, 0.003, FOOT_Z);
        water.renderOrder = 0;
        lane.add(water);
        if (tide) {
          // The manhole's iron ring round the water, and its cover knocked aside, lying in front of it.
          ironRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({
            color: 0x3c4246, roughness: 0.5, metalness: 0.4, fog: false, transparent: true, opacity: 0,
          }));
          ironRing.position.set(0, 0.004, FOOT_Z);
          lane.add(ironRing);
          const cTex = coverTexture();
          cover = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
            map: cTex ?? undefined, color: cTex ? 0xffffff : 0x3c4246, roughness: 0.6, metalness: 0.3, fog: false, transparent: true, opacity: 0,
          }));
          cover.position.set(-0.03, 0.006, FOOT_Z + 0.25);
          cover.rotation.y = -0.4;
          lane.add(cover);
          // The surge: the wave welling out under the lifted foot, a sheet of white water and its crests.
          surgeSheet = flat(1, 1, glowMat(glowTex, 0xcfe6f6), 0.0042);
          surgeSheet.position.z = FOOT_Z;
          surgeSheet.renderOrder = 1;
          for (let i = 0; i < 3; i += 1) {
            const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
              color: 0xeef6ff, transparent: true, opacity: 0, depthWrite: false, fog: false,
            }));
            r.position.set(0, 0.0046, FOOT_Z);
            r.renderOrder = 1;
            lane.add(r);
            surgeRings.push(r);
          }
        }
        if (B && !tide) {
          // The foam wheeling into the hole, and what the flood carries round it: a marigold, a mango leaf.
          const swTex = swirlTexture();
          swirl = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
            map: swTex ?? undefined, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false,
          }));
          swirl.position.set(0, 0.0035, FOOT_Z);
          swirl.renderOrder = 1;
          lane.add(swirl);
          const flower = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 6).scale(1, 0.45, 1), new THREE.MeshStandardMaterial({
            color: MARIGOLD, roughness: 0.7, fog: false,
          }));
          const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.018).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
            color: 0x3e7d3a, roughness: 0.7, side: THREE.DoubleSide, fog: false,
          }));
          for (const d of [flower, leaf]) {
            d.visible = false;
            lane.add(d);
            drift.push(d);
          }
        }
        rim = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
          color: 0xbee4ff, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
        }));
        rim.position.set(0, 0.004, FOOT_Z);
        rim.renderOrder = 1;
        lane.add(rim);
        for (let i = 0; i < 7; i += 1) {
          const d = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
            color: 0xe2eef8, transparent: true, opacity: 0, depthWrite: false, fog: false,
          }));
          d.renderOrder = 1;
          lane.add(d);
          dimples.push(d);
        }

        // ── The bar on its bricks (in the flood, the barrier on its cones). ──
        bar = new THREE.Group();
        lane.add(bar);
        if (B && tide) buildTidePole(bar, B);
        else if (B) buildBarrier(bar, B, glowTex);
        const bTex = B ? null : bambooTexture();
        if (bTex) bTex.wrapS = THREE.RepeatWrapping;
        const len = MONSOON_LANE.barHalf * 2 + 0.03;
        const poleMat = new THREE.MeshStandardMaterial({ map: bTex ?? undefined, color: bTex ? 0xffffff : BAMBOO, roughness: 0.55, fog: false, transparent: true, opacity: 1 });
        barMats.push(poleMat);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(MONSOON_LANE.barR, MONSOON_LANE.barR, len, 16, 1).rotateZ(Math.PI / 2), poleMat);
        pole.position.set(0, MONSOON_LANE.barY, FOOT_Z);
        pole.visible = !B;
        bar.add(pole);
        const goldR = (B ? B.r : MONSOON_LANE.barR) * 1.9;
        barGold = new THREE.Mesh(new THREE.CylinderGeometry(goldR, goldR, B ? B.half * 2 : len, 16, 1).rotateZ(Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: DRY_GOLD, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
        barGold.position.set(0, BAR_Y, B ? B.z : FOOT_Z);
        bar.add(barGold);
        const brTex = B ? null : brickTexture();
        const brickTop = MONSOON_LANE.barY - MONSOON_LANE.barR;
        for (const sx of B ? [] : [-1, 1]) {
          const mat = new THREE.MeshStandardMaterial({ map: brTex ?? undefined, color: brTex ? 0xffffff : BRICK, roughness: 0.9, fog: false, transparent: true, opacity: 1 });
          barMats.push(mat);
          const stack = new THREE.Mesh(new THREE.BoxGeometry(MONSOON_LANE.brickHalf * 2, brickTop, 0.1), mat);
          stack.position.set(sx * MONSOON_LANE.barHalf, brickTop / 2, FOOT_Z);
          bar.add(stack);
          // Twine lashing the pole to the bricks.
          const tw = new THREE.Mesh(new THREE.TorusGeometry(MONSOON_LANE.barR * 1.15, 0.004, 6, 16).rotateY(Math.PI / 2),
            new THREE.MeshStandardMaterial({ color: 0xd6be8c, roughness: 0.9, fog: false, transparent: true, opacity: 1 }));
          barMats.push(tw.material as THREE.Material);
          tw.position.set(sx * MONSOON_LANE.barHalf, MONSOON_LANE.barY, FOOT_Z);
          bar.add(tw);
        }

        if (B) {
          // The barrier fades in with the pothole, as the bar does; its lamps blink on their own.
          bar.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (mesh.isMesh && mesh !== barGold && mesh !== pole) barMats.push(mesh.material as THREE.Material);
            if ((o as THREE.Sprite).isSprite) hazards.push(o as THREE.Sprite);
          });
          sign = bar.getObjectByName('monsoon-barrier-sign') ?? null;
          cloth = bar.getObjectByName('monsoon-tide-cloth') ?? null;
        }

        if (tide) {
          // ── The wait: a ring round the lifted ankle in three arcs, facing the reader, that fills over the three seconds. ──
          const R = 0.1 * LL;
          const PER = 12;
          for (let arc = 0; arc < 3; arc += 1) {
            const a0 = Math.PI / 2 - (arc / 3) * Math.PI * 2 - 0.12;
            const span = (Math.PI * 2) / 3 - 0.24;
            for (let k = 0; k < PER; k += 1) {
              const th = a0 - (k / PER) * span;
              const piece = (w: number, color: THREE.ColorRepresentation, add: boolean): THREE.Mesh => {
                const m = new THREE.Mesh(new THREE.RingGeometry(R - w / 2, R + w / 2, 3, 1, th - span / PER, span / PER), new THREE.MeshBasicMaterial({
                  color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
                  blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
                }));
                m.renderOrder = 9;
                lane.add(m);
                return m;
              };
              waitBase.push(piece(0.012, 0xe2eefa, false));
              waitFill.push(piece(0.018, SODIUM, true));
            }
          }
          waitHalo = new THREE.Mesh(new THREE.RingGeometry(R * 1.22, R * 1.28, 48), new THREE.MeshBasicMaterial({
            color: 0xffd68c, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
          }));
          waitHalo.renderOrder = 9;
          lane.add(waitHalo);
          // The standing foot's warm glow on its stone.
          standGlow = flat(0.26, 0.09, glowMat(glowTex, 0xffd68c), 0.0045);
          standGlow.renderOrder = 2;
          // The lift cue: chevrons rising over the foot to lift, facing the reader.
          for (let i = 0; i < 3; i += 1) {
            const sh = new THREE.Shape();
            sh.moveTo(-0.036, -0.008);
            sh.lineTo(0, 0.016);
            sh.lineTo(0.036, -0.008);
            sh.lineTo(0.036, -0.02);
            sh.lineTo(0, 0.004);
            sh.lineTo(-0.036, -0.02);
            sh.closePath();
            const ch = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({
              color: 0xffe8b4, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
            }));
            ch.renderOrder = 9;
            lane.add(ch);
            liftCue.push(ch);
          }
        }

        // ── The path for a foot: dotted, over the bar, an arrowhead at the landing. ──
        for (let i = 0; i < 22; i += 1) guide.push(spriteOf(glowTex, 0xffecc4, 8));
        arrow = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 3), new THREE.MeshBasicMaterial({
          color: 0xffecc4, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false,
        }));
        arrow.renderOrder = 8;
        lane.add(arrow);

        // ── A light at each ankle. ──
        for (const s of ['L', 'R'] as const) {
          const floor = flat(0.16, 0.08, glowMat(glowTex, 0xf0f6ff), 0.004);
          floor.renderOrder = 1;
          beads[s] = { bead: spriteOf(glowTex, 0xcfe6f8, 9), halo: spriteOf(glowTex, 0xb4d8f6, 8), floor };
        }

        // ── The ring of stillness, in segments, so it can fill. ──
        for (let i = 0; i < RING_SEGS; i += 1) {
          const a0 = -Math.PI / 2 + (i / RING_SEGS) * Math.PI * 2;
          const a1 = -Math.PI / 2 + ((i + 1) / RING_SEGS) * Math.PI * 2;
          const seg = (w: number, color: THREE.ColorRepresentation, add: boolean): THREE.Mesh => {
            const p0 = new THREE.Vector3(Math.cos(a0) * RING_RX, 0, Math.sin(a0) * RING_RZ);
            const p1 = new THREE.Vector3(Math.cos(a1) * RING_RX, 0, Math.sin(a1) * RING_RZ);
            const L = p0.distanceTo(p1);
            const m = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.08, w).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
              color, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
            }));
            m.position.copy(p0).add(p1).multiplyScalar(0.5);
            m.position.y = 0.005;
            m.rotation.y = -Math.atan2(p1.z - p0.z, p1.x - p0.x);
            m.renderOrder = 2;
            lane.add(m);
            return m;
          };
          ringBase.push(seg(0.016, 0xe2eefa, false));
          ringFill.push(seg(0.024, SODIUM, true));
        }

        // ── Chevrons toward the dry step, for the move. ──
        for (let i = 0; i < 3; i += 1) {
          const sh = new THREE.Shape();
          sh.moveTo(0.05, 0);
          sh.lineTo(-0.015, 0.025);
          sh.lineTo(-0.0025, 0);
          sh.lineTo(-0.015, -0.025);
          sh.closePath();
          const ch = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
            color: 0xffe4b0, transparent: true, opacity: 0, depthWrite: false, fog: false,
          }));
          ch.scale.setScalar(1.6);
          ch.renderOrder = 2;
          lane.add(ch);
          chevrons.push(ch);
        }

        // ── The warm wash after a dry crossing. ──
        wash = flat(1.1, 0.42, glowMat(glowTex, 0xffd282), 0.006);
        wash.renderOrder = 2;

        // ── Paper boats for the gutter. ──
        const paper = new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.8, side: THREE.DoubleSide, fog: false });
        for (let i = 0; i < 3; i += 1) {
          const boat = new THREE.Group();
          const hull = new THREE.BufferGeometry();
          // A folded newspaper boat: two sloping sides and a tall middle sail, along +Z.
          const v = new Float32Array([
            -0.05, 0.025, -0.11, 0.05, 0.025, -0.11, 0, 0, 0.0,
            -0.05, 0.025, 0.11, 0.05, 0.025, 0.11, 0, 0, 0.0,
            -0.05, 0.025, -0.11, -0.05, 0.025, 0.11, 0, 0, 0,
            0.05, 0.025, -0.11, 0.05, 0.025, 0.11, 0, 0, 0,
            0, 0.025, -0.06, 0, 0.025, 0.06, 0, 0.1, 0,
          ]);
          hull.setAttribute('position', new THREE.BufferAttribute(v, 3));
          hull.computeVertexNormals();
          boat.add(new THREE.Mesh(hull, paper));
          boat.visible = false;
          lane.add(boat);
          boats.push(boat);
        }
        place();
      },

      update(f): void {
        if (!ctx) return;
        place();
        const t = f.tMs;
        const beat = beatAt(tl, t);
        const c = beat.c;
        // The direction the crossing under way goes, along her X: +1 toward her left.
        const sgn = c ? (c.dir === 'left' ? 1 : -1) : -1;
        const pulse = (period: number): number => (f.still ? 0.75 : 0.5 + 0.5 * Math.sin(t / period));

        // ── Steps. ──
        steps.forEach((st, i) => {
          const side = i === 0 ? -1 : 1;
          const target = beat.stage === 'move' ? (side === -1 ? 1 : 0)
            : (beat.stage === 'wait' || beat.stage === 'cross' || beat.stage === 'settle') && side === sgn ? 0.8 : 0;
          (stepGlows[i].material as THREE.MeshBasicMaterial).opacity = 0.55 * target * (0.6 + 0.4 * pulse(420));
          (st.material as THREE.MeshBasicMaterial).opacity = 0.85;
        });

        // ── Puddle. ──
        const fill = beat.puddle;
        const grow = 0.35 + 0.65 * fill;
        const rx = MONSOON_LANE.puddleHalf * 1.08 * grow;
        if (water) {
          water.scale.set(rx, 1, rx * 0.95);
          (water.material as THREE.MeshBasicMaterial).opacity = Math.min(1, fill * 1.4) * 0.92;
        }
        if (wet) {
          wet.scale.set(grow, 1, grow);
          (wet.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.min(1, fill * 1.4);
        }
        if (rim) {
          rim.scale.set(MONSOON_LANE.puddleHalf * 1.18, 1, MONSOON_LANE.puddleHalf * 1.12);
          (rim.material as THREE.MeshBasicMaterial).opacity = beat.stage === 'cross' || beat.stage === 'wait' ? Math.min(1, fill * 1.5) * (0.45 + 0.3 * pulse(520)) : 0;
        }
        dimples.forEach((d, i) => {
          const cycle = t / 1000 * 0.9 + i * 0.37;
          const ph = cycle - Math.floor(cycle);
          const id = Math.floor(cycle) * 7 + i;
          d.position.set((rand(id) - 0.5) * rx * 1.4, 0.0045, FOOT_Z + (rand(id + 0.5) - 0.5) * rx * 1.2);
          // In the pothole: bubbles welling up and bursting, smaller.
          d.scale.setScalar((tide ? 0.03 : B ? 0.016 : 0.05) * LL * (0.2 + ph));
          (d.material as THREE.MeshBasicMaterial).opacity = fill > 0.3 ? 0.55 * (1 - ph) * fill : 0;
        });
        if (B) {
          // The flood round her feet: the street lights wavering on it, the water lapping round each stone.
          streaks.forEach((st) => {
            const i = Number(st.userData.i);
            st.scale.x = 1 + 0.25 * Math.sin(t / 330 + i * 1.9);
            (st.material as THREE.MeshBasicMaterial).opacity = 0.22 + 0.14 * (0.5 + 0.5 * Math.sin(t / 510 + i));
          });
          lapping.forEach((lp) => {
            const ph = ((t / 2400) + Number(lp.userData.phase)) % 1;
            const k = 1.02 + ph * 0.32;
            lp.scale.set(MONSOON_LANE.stepHalf * k, 1, 0.17 * k * 1.25);
            (lp.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - ph);
          });
          if (ironRing) {
            ironRing.scale.set(rx * 1.02, 1, rx * 0.97);
            (ironRing.material as THREE.MeshStandardMaterial).opacity = Math.min(1, fill * 1.4);
          }
          if (cover) (cover.material as THREE.MeshStandardMaterial).opacity = Math.min(1, fill * 1.4);
          if (swirl) {
            swirl.scale.set(rx * 0.95, 1, rx * 0.9);
            swirl.rotation.y = -t / 1500;
            (swirl.material as THREE.MeshBasicMaterial).opacity = Math.min(1, fill * 1.4) * 0.8;
          }
          const orbit = (t / 2600) % (Math.PI * 2);
          drift.forEach((d, i) => {
            const a = orbit + i * 2.6;
            const r = rx * (0.62 + i * 0.12);
            d.visible = fill > 0.3;
            d.position.set(Math.cos(a) * r, 0.006, FOOT_Z + Math.sin(a) * r * 0.9);
            d.rotation.y = -orbit * 1.3;
          });
        }

        // ── Feet: where each ankle is, and whether it is up and over. ──
        const A = { L: her('Bip01_L_Foot', new THREE.Vector3()), R: her('Bip01_R_Foot', new THREE.Vector3()) };
        const up = { L: A.L.y - A.R.y > UP_M, R: A.R.y - A.L.y > UP_M };
        const above = { L: up.L && A.L.y - A.R.y >= CLEAR_M, R: up.R && A.R.y - A.L.y >= CLEAR_M };
        const crossing = beat.stage === 'cross';

        // ── Bar. ──
        const barAlpha = Math.min(1, fill * 1.5);
        if (bar) bar.visible = barAlpha > 0.01;
        for (const m of barMats) (m as THREE.MeshStandardMaterial).opacity = barAlpha;
        if (barGold) {
          const anyAbove = crossing && (above.L || above.R) && (Math.abs(A.L.x) < MONSOON_LANE.wetHalf + 0.1 || Math.abs(A.R.x) < MONSOON_LANE.wetHalf + 0.1);
          (barGold.material as THREE.MeshBasicMaterial).opacity = anyAbove ? 0.55 * barAlpha : 0;
        }
        // The barrier's hazard lamps blink in turn; its warning sign swings a little in the wind.
        hazards.forEach((hz, i) => {
          const on = f.still ? 0.8 : Math.max(0, Math.sin(t / 260 + i * Math.PI));
          (hz.material as THREE.SpriteMaterial).opacity = barAlpha * (0.15 + 0.85 * on);
        });
        if (sign) sign.rotation.z = f.still ? 0 : Math.sin(t / 700) * 0.08;
        if (cloth) {
          cloth.children.forEach((tail, i) => {
            const tilt = Number(tail.userData.tilt) || 0;
            if (i > 0) tail.rotation.z = tilt + (f.still ? 0 : Math.sin(t / 150 + i * 1.7) * 0.12);
          });
        }

        // ── The path for the foot that should lift. ──
        let showGuide = false;
        if (c && crossing) {
          const lead = c.dir === 'left' ? 'L' : 'R';
          const trail = lead === 'L' ? 'R' : 'L';
          const leadAcross = t >= c.leadDown;
          let from: THREE.Vector3 | null = null;
          let toX = 0;
          const leadCue = tide && c.passed !== undefined && c.carry !== undefined
            // At Level 3 the near foot is already up from the wait when the step begins.
            ? t < c.carry + 250
            : !up[lead] && t < c.leadUp + 120;
          if (!leadAcross && leadCue) {
            from = A[lead];
            toX = sgn * (0.42 - 0.12) * LL;
          } else if (leadAcross && !up[trail] && t < c.trailUp + 120 && t > c.leadDown + 150) {
            from = A[trail];
            toX = sgn * (0.42 + 0.12) * LL * 0.6;
          }
          if (from) {
            showGuide = true;
            const k = Math.min(1, (t - (tide && c.passed !== undefined ? c.passed : c.call)) / 400);
            const peak = BAR_Y + 0.14 * LL;
            const x0 = from.x;
            const y0 = from.y;
            const x1 = toX;
            const y1 = MONSOON_RIG.ankleY;
            const cx = (x0 + x1) / 2;
            const cy = 2 * peak - (y0 + y1) / 2;
            const flow = f.still ? 0 : (t / 900) % 1;
            guide.forEach((s, i) => {
              const u = (i + flow) / guide.length;
              const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
              const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
              s.position.set(x, y, PATH_Z);
              s.scale.setScalar(0.045);
              (s.material as THREE.SpriteMaterial).opacity = 0.9 * k * Math.sin(Math.PI * Math.min(1, u * 1.05));
            });
            if (arrow) {
              const ux = x1 - cx;
              const uy = y1 - cy;
              arrow.position.set(x1, y1 + 0.01, PATH_Z);
              arrow.rotation.set(0, 0, Math.atan2(uy, ux) - Math.PI / 2);
              (arrow.material as THREE.MeshBasicMaterial).opacity = 0.95 * k;
            }
          }
        }
        if (!showGuide) {
          for (const s of guide) (s.material as THREE.SpriteMaterial).opacity = 0;
          if (arrow) (arrow.material as THREE.MeshBasicMaterial).opacity = 0;
        }

        // ── Ankle lights: only while the lane is in play (from the move on). ──
        const inPlay = beat.stage !== 'calib' && beat.stage !== 'intro' && beat.stage !== 'ending';
        for (const s of ['L', 'R'] as const) {
          const b = beads[s];
          const a = A[s];
          const isUp = up[s] && inPlay;
          (b.floor.material as THREE.MeshBasicMaterial).opacity = inPlay && !isUp ? 0.45 : 0;
          b.floor.position.set(a.x, 0.004, a.z + 0.06);
          const gold = above[s];
          b.bead.position.set(a.x, a.y, a.z + 0.02);
          b.bead.scale.setScalar(0.035);
          (b.bead.material as THREE.SpriteMaterial).color.set(gold ? DRY_GOLD : 0xcfe6f8);
          (b.bead.material as THREE.SpriteMaterial).opacity = isUp ? 1 : 0;
          b.halo.position.copy(b.bead.position);
          b.halo.scale.setScalar(0.11 * (1 + 0.15 * pulse(160)));
          (b.halo.material as THREE.SpriteMaterial).color.set(gold ? 0xffbe5a : 0x78aadc);
          (b.halo.material as THREE.SpriteMaterial).opacity = isUp ? 0.7 : 0;
        }

        // ── Level 3's wait: the lift cue, then the ring round the lifted ankle, the standing foot's glow, the surge. ──
        if (tide) {
          const waiting = beat.stage === 'wait' && c !== null && c.waitUp !== undefined && c.waveFrom !== undefined;
          const lead = c ? (c.dir === 'left' ? 'L' : 'R') : 'L';
          const stand = lead === 'L' ? 'R' : 'L';
          const holding = waiting && t >= (c?.waveFrom as number);
          const frac = holding && c ? clamp01((t - (c.waitUp as number)) / ((c.passed as number) - (c.waitUp as number))) : 0;
          // The lift cue, before the foot is up.
          liftCue.forEach((ch, i) => {
            const show = waiting && c !== null && t < (c.waitUp as number);
            const ph = ((f.still ? 0.4 : t / 1100) + i / 3) % 1;
            ch.position.set(A[lead].x, A[lead].y + 0.05 + ph * 0.16, A[lead].z + 0.06);
            (ch.material as THREE.MeshBasicMaterial).opacity = show ? 0.9 * Math.sin(Math.PI * ph) * Math.min(1, (t - (c?.call ?? 0)) / 300) : 0;
          });
          // The ring round the lifted ankle: three beats, each arc gold once full.
          const per = waitFill.length / 3;
          waitBase.forEach((m, i) => {
            m.position.set(A[lead].x, A[lead].y, A[lead].z + 0.07);
            (m.material as THREE.MeshBasicMaterial).opacity = holding ? 0.4 : 0;
            const fm = waitFill[i];
            fm.position.copy(m.position);
            const arc = Math.floor(i / per);
            const seg = clamp01(frac * 3 - arc);
            const on = holding && (i % per + 1) / per <= seg + 1e-6;
            (fm.material as THREE.MeshBasicMaterial).color.set(seg >= 1 ? DRY_GOLD : SODIUM);
            (fm.material as THREE.MeshBasicMaterial).opacity = on ? 0.95 : 0;
          });
          if (waitHalo) {
            waitHalo.position.set(A[lead].x, A[lead].y, A[lead].z + 0.07);
            (waitHalo.material as THREE.MeshBasicMaterial).opacity = holding ? 0.18 + 0.12 * pulse(380) : 0;
          }
          if (standGlow) {
            standGlow.position.set(A[stand].x, 0.0045, A[stand].z + 0.06);
            (standGlow.material as THREE.MeshBasicMaterial).opacity = holding ? 0.5 : 0;
          }
          // The surge under the lifted foot: it rises, peaks half-way through the wait, and has gone by its end (`surgeFor`).
          const surge = holding ? Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, frac))), 0.7) : 0;
          if (surgeSheet) {
            const s = (0.5 + 0.5 * surge) * 0.62 * LL;
            surgeSheet.scale.set(s * 1.6, 1, s * 0.75);
            (surgeSheet.material as THREE.MeshBasicMaterial).opacity = 0.42 * surge;
          }
          surgeRings.forEach((r, i) => {
            const ph = ((f.still ? 0.5 : t / 900) + i / 3) % 1;
            const s = (0.2 + ph * 0.55) * LL;
            r.scale.set(s * 1.25, 1, s * 0.6);
            (r.material as THREE.MeshBasicMaterial).opacity = 0.55 * surge * (1 - ph);
          });
          // The room's scooter rides along the sea road as the wave begins, and its wave rolls down the lane,
          // under her lifted foot half-way through the wait, and on past her.
          const stageObj = ctx.stage ?? ctx.scene;
          const scooter = stageObj.getObjectByName(MONSOON_LANE_PIVOTS.scooter);
          const wave = stageObj.getObjectByName(MONSOON_LANE_PIVOTS.wave);
          let ride = -1;
          let waveZ = -99;
          let waveSize = 0;
          for (const cr of tl.crossings) {
            if (cr.waveFrom === undefined || cr.waitUp === undefined) continue;
            const r = (t - (cr.waveFrom - 300)) / 2600;
            if (r >= 0 && r <= 1) ride = cr.dir === 'left' ? r : -r;
            const t0 = cr.waveFrom + 150;
            const tm = cr.waitUp + 1500;
            const speed = (FOOT_Z - MONSOON_LANE_LAYOUT.backZ) / (tm - t0);
            const z = MONSOON_LANE_LAYOUT.backZ + (t - t0) * speed;
            if (t >= t0 && z <= MONSOON_LANE_LAYOUT.nearZ) {
              waveZ = z;
              waveSize = smooth((t - t0) / 300) * (1 - smooth((z - FOOT_Z - 0.6) / 0.8));
            }
          }
          if (scooter) scooter.userData.ride = ride;
          if (wave) {
            wave.userData.z = waveZ;
            wave.userData.size = waveSize;
          }
        }

        // ── The ring of stillness round both feet. ──
        const settling = beat.stage === 'settle' || (beat.stage === 'verdict' && c !== null && t < c.dry + 500);
        const frac = c && settling ? clamp01((t - c.settled) / (c.dry - c.settled)) : 0;
        const cx = (A.L.x + A.R.x) / 2;
        ringBase.forEach((m, i) => {
          m.position.x = Math.cos(-Math.PI / 2 + ((i + 0.5) / RING_SEGS) * Math.PI * 2) * RING_RX + cx;
          m.position.z = Math.sin(-Math.PI / 2 + ((i + 0.5) / RING_SEGS) * Math.PI * 2) * RING_RZ + FOOT_Z;
          (m.material as THREE.MeshBasicMaterial).opacity = settling ? 0.35 : 0;
          const f2 = ringFill[i];
          f2.position.x = m.position.x;
          f2.position.z = m.position.z;
          (f2.material as THREE.MeshBasicMaterial).opacity = settling && (i + 1) / RING_SEGS <= frac + 1e-6 ? 0.95 : 0;
        });

        // ── The walk to the dry step. ──
        chevrons.forEach((ch, i) => {
          if (beat.stage !== 'move') {
            (ch.material as THREE.MeshBasicMaterial).opacity = 0;
            return;
          }
          const hip = her('Bip01_Pelvis', _a);
          const x0 = Math.max(hip.x, -MONSOON_LANE.stepX + 0.05);
          const x1 = -MONSOON_LANE.stepX;
          const ph = (((f.still ? 0.5 : t / 900) + i / 3) % 1);
          ch.position.set(x0 + (x1 - x0) * ph, 0.006, FOOT_Z + 0.12);
          ch.rotation.y = Math.PI;
          (ch.material as THREE.MeshBasicMaterial).opacity = 0.85 * Math.sin(ph * Math.PI) * (x0 - x1 > 0.04 ? 1 : 0);
        });

        // ── Dry: a warm wash at her feet, and a paper boat down the gutter. ──
        if (wash) {
          const age = c ? t - c.dry : -1;
          const a = age >= 0 && age < 1400 && beat.stage !== 'ending' ? 1 - age / 1400 : 0;
          wash.position.set(cx, 0.006, FOOT_Z);
          (wash.material as THREE.MeshBasicMaterial).opacity = 0.5 * a;
        }
        const G = MONSOON_LANE_LAYOUT.gutter;
        boats.forEach((boat) => { boat.visible = false; });
        let slot = 0;
        for (const cr of tl.crossings) {
          const age = t - cr.dry;
          if (age < 0 || age > 6500 || slot >= boats.length) continue;
          const boat = boats[slot];
          slot += 1;
          const u = age / 6500;
          boat.visible = true;
          boat.position.set(G.x + Math.sin(age / 700 + cr.index) * 0.02, G.y + 0.004 + Math.sin(age / 260) * 0.004, G.z0 + 0.2 + u * (G.z1 - G.z0 - 0.4));
          boat.rotation.set(Math.sin(age / 330) * 0.08, Math.sin(age / 900 + cr.index) * 0.25, Math.sin(age / 410) * 0.1);
        }

        // ── The room: a street light with every pair of crossings, and home. ──
        const stage = ctx.stage ?? ctx.scene;
        for (let i = 0; i < 6; i += 1) {
          const lamp = stage.getObjectByName(MONSOON_LANE_PIVOTS.lamp(i));
          if (!lamp) continue;
          const cr = tl.crossings[i * 2 + 1];
          lamp.userData.on = cr ? clamp01((t - cr.dry - 200) / 450) : 0;
        }
        const home = stage.getObjectByName(MONSOON_LANE_PIVOTS.home);
        if (home) home.userData.open = smooth((t - tl.ending.from - 500) / 1600);
      },

      resize(): void {
        place();
      },
    };
  };
}

/** Level 1, First Showers. */
export function monsoonLaneL1StageProps(): StagePropsFactory {
  return monsoonLaneStageProps({ timeline: MONSOON_L1_TIMELINE });
}
