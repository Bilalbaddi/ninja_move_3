/**
 * kabaddi-pitch — the Kabaddi Raiders' demonstration room: a floodlit mud
 * kabaddi court at night, the white lime mid-line running behind the
 * demonstrator, a woven dari mat under her.
 *
 * ── WHY THIS ROOM IS DRAWN, NOT A PLATE ──
 *
 * Same reasoning as `desert-fort.ts` for the Nagada Duel: no family film has
 * a shot of an empty mud pitch at night to cut a plate from, so the world
 * paints it — canvas textures at init, no per-frame cost beyond two flicker
 * terms on the floodlights.
 *
 * ── WHAT IS IN IT ──
 *
 *   1. SKY: a dusk-to-night gradient, the same family of colours as
 *      `KABADDI_SCENE`'s Act 2 palette ("Floodlights on") in
 *      `kabaddi-raiders-haryana.scene.ts`, so the demonstration and the live
 *      game read as the same place.
 *   2. GROUND: packed mud, warm brown, with the court's white lime MID-LINE
 *      painted across it behind the demonstrator — the one line the spec
 *      calls for by name.
 *   3. The DARI MAT: a woven rug directly under the demonstrator, striped in
 *      the kabaddi accent colours, so she is lying on a mat, not bare mud.
 *   4. Two FLOODLIGHT poles, upper corners, steady bright white-gold heads
 *      with a soft glow and a faint downward light cone — the kabaddi
 *      palette's own `accent`/`glow` colours
 *      (`#FFD23F`/`#FFF6C9`, Act 2 in `kabaddi-raiders-haryana.scene.ts`),
 *      not the torches' ember orange.
 *   5. A low, dim crowd-silhouette strip along the bottom edge, well behind
 *      the mat, echoing the live game's own night-match backdrop
 *      (`KABADDI_SCENE.backdrop`'s `crowd` layer) without competing with the
 *      demonstrator for attention.
 *
 * ── COST ──
 *
 * Sky, ground, mat, two floodlight billboards + poles, one crowd strip: eight
 * draw calls beyond the body and the props. Every texture is a canvas
 * painted once at init, nothing fetched.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';

/** The pitch's palette — the kabaddi accent/ground colours, Act 2 ("Floodlights
 *  on") from `kabaddi-raiders-haryana.scene.ts`, so this room and the live
 *  game read as the same place at night. */
export const PITCH = Object.freeze({
  sky: 0x0b1230,
  skyHorizon: 0x27366b,
  mud: 0x4a3322,
  mudDeep: 0x342013,
  line: 0xf4efe0,
  mat: 0xc9433c,
  matAlt: 0xf5c542,
  matDark: 0x8a1f1f,
  flood: 0xffd23f,
  floodCore: 0xfff6c9,
  crowd: 0x0a0d1c,
});

const CROWD_COUNT = 26;

function rand(i: number): number {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Dusk-to-night sky, no moon (the floodlights are the light story here). */
function skyTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 512; const H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#070a1c');
  grad.addColorStop(0.55, '#0b1230');
  grad.addColorStop(0.85, '#1c2856');
  grad.addColorStop(1, '#27366b');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i += 1) {
    const x = rand(i * 3 + 1) * W;
    const y = rand(i * 3 + 2) * H * 0.5;
    const r = 0.4 + rand(i * 3 + 3) * 1.0;
    g.globalAlpha = 0.25 + rand(i * 5 + 7) * 0.4;
    g.fillStyle = '#eef2ff';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Packed mud, plain (the mid-line is its own mesh — see `buildKabaddiPitchRoom`
 *  — so it is never hidden under the dari mat or lost in a stretched UV). */
function groundTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const S = 512;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#4a3322';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2000; i += 1) {
    const x = rand(i * 2 + 1) * S;
    const y = rand(i * 2 + 2) * S;
    const shade = rand(i * 2 + 3);
    g.fillStyle = shade > 0.5 ? 'rgba(30,20,12,0.16)' : 'rgba(150,110,70,0.14)';
    g.fillRect(x, y, 1.6, 1.6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(1, 1);
  return t;
}

/** The dari: a woven mat, striped in the kabaddi accent colours. */
function matTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 256; const H = 384;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  const stripes = [PITCH.mat, PITCH.matAlt, PITCH.matDark, PITCH.matAlt];
  const rows = 16;
  const rowH = H / rows;
  for (let r = 0; r < rows; r += 1) {
    g.fillStyle = `#${stripes[r % stripes.length].toString(16).padStart(6, '0')}`;
    g.fillRect(0, r * rowH, W, rowH + 1);
  }
  // A woven flecked texture over the stripes, subtle.
  for (let i = 0; i < 900; i += 1) {
    const x = rand(i * 2 + 5) * W;
    const y = rand(i * 2 + 6) * H;
    g.fillStyle = rand(i * 2 + 7) > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
    g.fillRect(x, y, 1.2, 1.2);
  }
  // A woven border.
  g.strokeStyle = 'rgba(20,10,6,0.55)';
  g.lineWidth = 6;
  g.strokeRect(3, 3, W - 6, H - 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One floodlight head: a bright core fading to a soft cool-white glow. */
function floodTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const S = 96;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S * 0.48);
  grad.addColorStop(0, 'rgba(255,250,230,1)');
  grad.addColorStop(0.3, 'rgba(255,230,150,0.95)');
  grad.addColorStop(0.7, 'rgba(255,210,80,0.35)');
  grad.addColorStop(1, 'rgba(255,200,60,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(S / 2, S / 2, S * 0.48, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Floodlight {
  mesh: THREE.Sprite;
  pole: THREE.Mesh;
  material: THREE.SpriteMaterial;
  phase: number;
  side: number;
  baseX: number;
  baseY: number;
}

export interface KabaddiPitchRoom {
  update(seconds: number): void;
  resize(width: number, height: number): void;
}

/**
 * Build the mud pitch.
 *
 * @param ctx           The world's context (scene, rig).
 * @param floorFraction Where the demonstrator's fixed-upper-body contact
 *                       height sits, as a fraction of the container height
 *                       below its centre — see `instruction-world.ts`'s
 *                       `FRAMING` entry for `'kabaddi-pitch'`, which already
 *                       folds in this clip's small constant `rootDrop` so the
 *                       mat drawn here lines up with where the body actually
 *                       rests.
 */
export function buildKabaddiPitchRoom(
  ctx: SceneWorldContext,
  floorFraction: number,
): KabaddiPitchRoom {
  const { scene } = ctx;

  const skyTex = skyTexture();
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: skyTex, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -4;
  scene.add(sky);

  const groundTex = groundTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: groundTex, color: PITCH.mud, roughness: 0.97, metalness: 0 }),
  );
  ground.renderOrder = -1;
  scene.add(ground);

  const matTex = matTexture();
  const mat = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.9, metalness: 0 }),
  );
  mat.renderOrder = 0;
  scene.add(mat);

  // The mid-line: its own thin mesh, well behind the mat (not under it,
  // where the mat's own draw order would hide it) — the one line the spec
  // calls for by name.
  const midLine = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: PITCH.line, roughness: 0.85, metalness: 0, emissive: new THREE.Color(PITCH.line), emissiveIntensity: 0.12 }),
  );
  midLine.renderOrder = -0.5;
  scene.add(midLine);

  // A low crowd silhouette strip, well behind the mat.
  const crowdGeo = new THREE.BufferGeometry();
  const crowdPos = new Float32Array(CROWD_COUNT * 3);
  crowdGeo.setAttribute('position', new THREE.BufferAttribute(crowdPos, 3));
  const crowdMat = new THREE.PointsMaterial({
    color: PITCH.crowd, size: 10, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: false,
  });
  const crowd = new THREE.Points(crowdGeo, crowdMat);
  crowd.renderOrder = -2;
  crowd.frustumCulled = false;
  scene.add(crowd);

  const floodTex = floodTexture();
  const poleGeo = new THREE.BoxGeometry(1, 1, 1);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1c1a1e, roughness: 0.7, metalness: 0.25 });
  const floods: Floodlight[] = [-1, 1].map((side, i) => {
    const material = new THREE.SpriteMaterial({
      map: floodTex ?? undefined, color: PITCH.flood, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false,
    });
    const mesh = new THREE.Sprite(material);
    mesh.renderOrder = 8;
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.renderOrder = 6;
    scene.add(mesh, pole);
    return { mesh, pole, material, phase: i * 3.1 + 0.6, side, baseX: 0, baseY: 0 };
  });

  let boxW = 1; let boxH = 1;

  const fit = (width: number, height: number): void => {
    boxW = width; boxH = height;
    const floorY = -height * floorFraction;

    const skyZ = -height * 1.5;
    const camZ = ctx.rig.screenPlaneDistance;
    const kSky = (camZ - skyZ) / camZ;
    const skyW = width * kSky * 1.3;
    const skyH = height * kSky * 1.3;
    sky.position.set(0, height * 0.05, skyZ);
    sky.scale.set(skyW, skyH, 1);
    if (skyTex) {
      const planeAspect = skyW / skyH;
      if (planeAspect >= 1) { skyTex.repeat.set(1, 1 / planeAspect); skyTex.offset.set(0, (1 - 1 / planeAspect) / 2); }
      else { skyTex.repeat.set(planeAspect, 1); skyTex.offset.set((1 - planeAspect) / 2, 0); }
    }

    const groundZ = -height * 0.15;
    ground.position.set(0, floorY, groundZ);
    ground.scale.set(width * 3, 1, height * 2.4);
    if (groundTex) { groundTex.repeat.set(width / height, 1); }

    // The mat: a modest rectangle right under the demonstrator.
    const matW = height * 0.62;
    const matD = height * 0.34;
    mat.position.set(0, floorY + 0.002 * height, -height * 0.15);
    mat.scale.set(matW, 1, matD);

    // The mid-line: just behind the mat's far edge, running the width of the
    // court, level with the ground (not the mat's own slight lift), so it
    // reads as the court line the demonstrator lies beside, not on.
    const matFarZ = -height * 0.15 - matD / 2;
    midLine.position.set(0, floorY + 0.0012 * height, matFarZ - height * 0.05);
    midLine.scale.set(width * 1.3, 1, height * 0.02);

    const crowdZ = -height * 0.7;
    const cpos = crowdGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < CROWD_COUNT; i += 1) {
      const x = (rand(i * 4 + 1) - 0.5) * width * 1.4;
      const y = floorY + height * (0.55 + rand(i * 4 + 2) * 0.05);
      cpos.setXYZ(i, x, y, crowdZ);
    }
    cpos.needsUpdate = true;

    const floodSize = height * 0.05;
    const poleW = height * 0.014;
    const poleH = height * 0.42;
    floods.forEach((f) => {
      f.baseX = f.side * width * 0.42;
      f.baseY = height * 0.34;
      f.mesh.position.set(f.baseX, f.baseY, -height * 0.5);
      f.mesh.scale.set(floodSize, floodSize, 1);
      f.pole.position.set(f.baseX, f.baseY - poleH / 2 - floodSize * 0.3, -height * 0.5);
      f.pole.scale.set(poleW, poleH, poleW);
    });
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      floods.forEach((f) => {
        // Floodlights are steady, not flickering like a flame — only a very
        // faint mains-hum shimmer, so the room reads as electric, not fire.
        const shimmer = 0.94 + Math.sin(seconds * 14 + f.phase) * 0.03;
        f.material.opacity = shimmer;
      });
    },
    resize(width: number, height: number): void {
      fit(width, height);
    },
  };
}
