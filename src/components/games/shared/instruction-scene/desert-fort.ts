/**
 * desert-fort — the Nagada Duel demonstration's room: a sandstone fort
 * courtyard in Jaisalmer, at night, lit by two torches.
 *
 * ── WHY THE ROOM IS DRAWN AND NOT CUT FROM A FILM ──
 *
 * The kalari and the temple tank rooms in the reference release are plates cut
 * from their families' own intro films. The Nagada Duel has no filmed shot of
 * an empty fort courtyard at night to cut one from, so this room is built here
 * instead — the same choice `underwater.ts` made for Fish Tap's room, for the
 * same reason.
 *
 * ── WHAT IS IN IT ──
 *
 *   1. The SKY: one canvas, painted once — an indigo gradient, a handful of
 *      stars and a low moon over the wall line. A texture rather than vertex
 *      colours (as the studio's flat horizon uses) because stars are points,
 *      which a two-triangle gradient cannot paint.
 *   2. The GROUND: packed sand, lit (not flat-shaded like the studio's floor)
 *      so the two torches' warm key actually falls across it.
 *   3. Two SANDSTONE WALLS, angled in from the sides like a stage's
 *      coulisses, textured with a painted stone course so the courtyard reads
 *      as an enclosed space rather than a floor floating in the dark.
 *   4. Two TORCH flames, upper corners, each an additive billboard that
 *      flickers — the one piece of "light" a reader actually sees move, since
 *      the scene's real illumination is the fixed `torch` lighting preset
 *      (`lighting.ts`) and a world here is not allowed to add a light of its
 *      own (ADR-194's rule for this kit).
 *   5. A few embers, drifting up past the torches — Govind's brief for this
 *      screen asks for "dust drifting past a torch" at rest and a brighter
 *      drift during the demonstration's flourish beat; this is the resting
 *      version, always gentle, everywhere, ADR-219's `underwater.ts` cost
 *      profile for a point cloud.
 *
 * ── COST ──
 *
 * Four draw calls beyond the body and the props: sky, ground, the two walls
 * (one geometry, two instances), and one small point cloud for the embers.
 * Two more for the torch billboards. Nothing here is fetched; every texture is
 * a canvas painted once at init.
 */

import * as THREE from 'three';

import type { SceneWorldContext } from '../scene-kit/scene-host';

/** The courtyard's palette. */
export const FORT = Object.freeze({
  sky: 0x141a33,
  skyHorizon: 0x2a2418,
  sand: 0xC9A671,
  sandDeep: 0x8a6e4a,
  wall: 0xC08A52,
  wallDark: 0x7a5636,
  flame: 0xff8a3d,
  flameCore: 0xffe2a0,
  ember: 0xffab5e,
});

const EMBERS = 26;

/** A deterministic hash, so the room is the same room on every mount. */
function rand(i: number): number {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** The night sky: an indigo gradient, a scatter of stars, a low moon. */
function skyTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a0d20');
  grad.addColorStop(0.55, '#141a38');
  grad.addColorStop(0.82, '#2a2445');
  grad.addColorStop(1, '#241a12');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // Stars, upper two-thirds only — the wall line covers the lower third.
  for (let i = 0; i < 90; i += 1) {
    const x = rand(i * 3 + 1) * W;
    const y = rand(i * 3 + 2) * H * 0.62;
    const r = 0.4 + rand(i * 3 + 3) * 1.1;
    g.globalAlpha = 0.35 + rand(i * 5 + 7) * 0.55;
    g.fillStyle = '#eef2ff';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // A low moon, off to one side, with a soft glow. Kept well inside the
  // canvas's centre band (not near 0.74 of the width) because `fit()` crops
  // this square texture's LEFT/RIGHT edges to cover a portrait plane without
  // distorting it — anything placed near the horizontal edges here would be
  // the first thing cropped on a tall phone screen.
  const mx = W * 0.6;
  const my = H * 0.22;
  const mr = W * 0.032;
  const glow = g.createRadialGradient(mx, my, 0, mx, my, mr * 3.2);
  glow.addColorStop(0, 'rgba(235,240,255,0.55)');
  glow.addColorStop(1, 'rgba(235,240,255,0)');
  g.fillStyle = glow;
  g.fillRect(mx - mr * 3.2, my - mr * 3.2, mr * 6.4, mr * 6.4);
  g.fillStyle = '#f4f6ff';
  g.beginPath();
  g.arc(mx, my, mr, 0, Math.PI * 2);
  g.fill();
  // A crescent shadow, so it reads as a moon and not a disc.
  g.fillStyle = 'rgba(15,18,35,0.55)';
  g.beginPath();
  g.arc(mx + mr * 0.32, my - mr * 0.12, mr * 0.92, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A sandstone block course, warm and irregular. */
function wallTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 256;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#a9764a';
  g.fillRect(0, 0, W, H);
  const rows = 12;
  const rowH = H / rows;
  for (let r = 0; r < rows; r += 1) {
    const offset = (r % 2) * 26;
    const y = r * rowH;
    let x = -offset;
    let k = r * 97;
    while (x < W) {
      const w = 46 + rand(k) * 30;
      k += 1;
      const shade = 0.82 + rand(k + 11) * 0.32;
      g.fillStyle = `rgba(${Math.round(196 * shade)},${Math.round(140 * shade)},${Math.round(84 * shade)},1)`;
      g.fillRect(x + 1, y + 1, w - 2, rowH - 2);
      x += w;
    }
    g.strokeStyle = 'rgba(60,38,20,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  // A soft vertical darkening toward the base, as if the stone were damp there.
  const foot = g.createLinearGradient(0, H * 0.72, 0, H);
  foot.addColorStop(0, 'rgba(30,20,12,0)');
  foot.addColorStop(1, 'rgba(30,20,12,0.35)');
  g.fillStyle = foot;
  g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(2, 1);
  return t;
}

/** Packed sand: a warm gradient with a fine speckle. */
function sandTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#c9a671';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i += 1) {
    const x = rand(i * 2 + 1) * S;
    const y = rand(i * 2 + 2) * S;
    const shade = rand(i * 2 + 3);
    g.fillStyle = shade > 0.5 ? 'rgba(160,124,78,0.18)' : 'rgba(232,205,160,0.16)';
    g.fillRect(x, y, 1.4, 1.4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  return t;
}

/** A single flame: a soft teardrop, bright core to warm edge, additive. */
function flameTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const S = 96;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(S / 2, S * 0.62, 2, S / 2, S * 0.55, S * 0.5);
  grad.addColorStop(0, 'rgba(255,236,190,1)');
  grad.addColorStop(0.35, 'rgba(255,170,80,0.9)');
  grad.addColorStop(0.75, 'rgba(255,110,40,0.4)');
  grad.addColorStop(1, 'rgba(255,90,30,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(S / 2, S * 0.55, S * 0.34, S * 0.46, 0, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A soft round dot for an ember. */
function emberTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const S = 32;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,210,150,1)');
  grad.addColorStop(1, 'rgba(255,140,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One torch: a flame billboard with its own flicker phase. */
interface Torch {
  mesh: THREE.Sprite;
  /** The dark sconce the flame sits on — what makes it read as a fixture. */
  bracket: THREE.Mesh;
  material: THREE.SpriteMaterial;
  phase: number;
  /** -1 for the left wall, +1 for the right. */
  side: number;
  baseX: number;
  baseY: number;
}

/** The room, once built. */
export interface DesertFortRoom {
  /** Advance the flicker and the embers. `seconds` is the room's own clock. */
  update(seconds: number): void;
  /** Re-fit to a new container. */
  resize(width: number, height: number): void;
}

/**
 * Build the fort courtyard.
 *
 * @param ctx           The world's context (scene, rig).
 * @param floorFraction Where the demonstrator's feet are, as a fraction of the
 *                       container height below its centre (the setting's
 *                       framing) — the ground and the walls are fitted to it.
 */
export function buildDesertFortRoom(
  ctx: SceneWorldContext,
  floorFraction: number,
): DesertFortRoom {
  const { scene } = ctx;

  const skyTex = skyTexture();
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: skyTex, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -4;
  scene.add(sky);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: sandTexture(), color: FORT.sand, roughness: 0.96, metalness: 0 }),
  );
  ground.renderOrder = -1;
  scene.add(ground);

  // The back wall: a full-width panel that closes the courtyard behind her,
  // whatever the container's aspect ratio. The two angled side walls alone
  // only meet in the middle at one particular aspect ratio — narrower than
  // that and they overlap (harmless), wider and they leave a bare strip of
  // sky between them, which is the "two unrelated background layers" bug.
  // This panel removes the dependency on that angle ever being exact: its
  // own top edge (`backWallH`, short of the side walls' `wallH`) is the
  // parapet — the one real architectural edge the brief asks the sky
  // transition to read as — and the sky is only ever visible above it.
  const backWallTex = wallTexture();
  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({ map: backWallTex, color: FORT.wallDark, roughness: 0.96, metalness: 0 }),
  );
  backWall.renderOrder = -3;
  scene.add(backWall);

  const wallTex = wallTexture();
  const wallGeo = new THREE.PlaneGeometry(1, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: FORT.wall, roughness: 0.94, metalness: 0 });
  const wallLeft = new THREE.Mesh(wallGeo, wallMat);
  const wallRight = new THREE.Mesh(wallGeo, wallMat.clone());
  wallLeft.renderOrder = -2;
  wallRight.renderOrder = -2;
  scene.add(wallLeft, wallRight);

  const flameTex = flameTexture();
  // Each torch is a flame sprite ON a bracket — a small dark sconce mesh the
  // flame sits just above, so it reads as a fixture mounted on the wall
  // rather than a bare point of light floating in the air.
  const bracketGeo = new THREE.BoxGeometry(1, 1, 1);
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.8, metalness: 0.15 });
  const torches: Torch[] = [-1, 1].map((side, i) => {
    const material = new THREE.SpriteMaterial({
      map: flameTex ?? undefined,
      color: FORT.flame,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const mesh = new THREE.Sprite(material);
    mesh.renderOrder = 8;
    const bracket = new THREE.Mesh(bracketGeo, bracketMat);
    bracket.renderOrder = 7;
    scene.add(mesh, bracket);
    return { mesh, bracket, material, phase: i * 2.7 + 1, side, baseX: 0, baseY: 0 };
  });

  const emberTex = emberTexture();
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(EMBERS * 3);
  const emberSeed = new Float32Array(EMBERS * 3);
  for (let i = 0; i < EMBERS; i += 1) {
    // Seeded near one torch or the other, drifting up from it.
    const side = i % 2 === 0 ? -1 : 1;
    emberSeed[i * 3] = side * (0.7 + rand(i * 7 + 1) * 0.25);
    emberSeed[i * 3 + 1] = rand(i * 7 + 2);
    emberSeed[i * 3 + 2] = rand(i * 7 + 3);
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    map: emberTex ?? undefined,
    color: FORT.ember,
    size: 6,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: false,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.renderOrder = 9;
  embers.frustumCulled = false;
  scene.add(embers);

  let camZ = 1;
  let boxW = 1;
  let boxH = 1;

  const fit = (width: number, height: number): void => {
    camZ = ctx.rig.screenPlaneDistance;
    boxW = width;
    boxH = height;
    const floorY = -height * floorFraction;

    // The sky: far behind, filling the frame. Its texture is square (512x512)
    // but the plane it is stretched onto is whatever aspect the container is
    // — a phone in portrait is nothing like square — so the texture's own
    // `repeat`/`offset` are set here to CROP it to the plane's aspect ratio
    // (a `background-size: cover` fit) rather than letting the plane's
    // non-uniform scale distort and mis-place everything painted on it, the
    // moon included.
    const skyZ = -height * 1.55;
    const kSky = (camZ - skyZ) / camZ;
    const skyW = width * kSky * 1.3;
    const skyH = height * kSky * 1.3;
    sky.position.set(0, height * 0.08, skyZ);
    sky.scale.set(skyW, skyH, 1);
    if (skyTex) {
      const planeAspect = skyW / skyH;
      if (planeAspect >= 1) {
        skyTex.repeat.set(1, 1 / planeAspect);
        skyTex.offset.set(0, (1 - 1 / planeAspect) / 2);
      } else {
        skyTex.repeat.set(planeAspect, 1);
        skyTex.offset.set((1 - planeAspect) / 2, 0);
      }
    }

    // The ground: from the horizon behind her to well past the camera, so a
    // resize never shows its edge.
    const groundZ = -height * 0.2;
    ground.position.set(0, floorY, groundZ);
    ground.scale.set(width * 3, 1, height * 2.6);

    // The back wall: a full-width panel, well behind the side walls and well
    // in front of the sky, that closes the courtyard regardless of aspect
    // ratio — see the build-time comment. Its own top edge is the parapet;
    // the sky only ever shows above it.
    const backWallZ = -height * 1.0;
    const backWallH = height * 1.35;
    backWall.position.set(0, floorY + backWallH / 2, backWallZ);
    backWall.scale.set(width * 3, backWallH, 1);

    // The two side walls: angled in from the sides like a stage's coulisses,
    // their near edge close to the frame's own edge, layered IN FRONT of the
    // back wall so the courtyard reads with depth rather than as one flat
    // panel.
    const wallZ = -height * 0.55;
    const wallH = height * 1.6;
    const wallW = height * 0.9;
    for (const [wall, side] of [[wallLeft, -1], [wallRight, 1]] as const) {
      wall.position.set(side * width * 0.62, floorY + wallH * 0.42, wallZ);
      wall.scale.set(wallW, wallH, 1);
      wall.rotation.y = -side * 0.62;
    }

    // The torches: upper corners, just inside the wall tops — braziers on the
    // wall, not lanterns floating in the sky. Each sits just above its own
    // dark bracket, which is what gives the flame a mount to be seen burning
    // on rather than floating free.
    const flameSize = height * 0.045;
    const bracketW = height * 0.05;
    const bracketH = height * 0.075;
    torches.forEach((torch) => {
      torch.baseX = torch.side * width * 0.4;
      torch.baseY = height * 0.3;
      torch.mesh.position.set(torch.baseX, torch.baseY, wallZ + height * 0.05);
      torch.mesh.scale.set(flameSize, flameSize * 1.3, 1);
      torch.bracket.position.set(torch.baseX, torch.baseY - flameSize * 0.85, wallZ + height * 0.05);
      torch.bracket.scale.set(bracketW, bracketH, bracketW * 0.8);
    });

    embers.position.set(0, floorY, wallZ + height * 0.08);
  };
  fit(ctx.rig.viewport.width, ctx.rig.viewport.height);

  return {
    update(seconds: number): void {
      torches.forEach((torch) => {
        // A layered flicker: a slow breathing sine plus a faster, smaller one,
        // so it never repeats in an obviously mechanical way over a short loop.
        const slow = Math.sin(seconds * 1.7 + torch.phase) * 0.5 + 0.5;
        const fast = Math.sin(seconds * 9.3 + torch.phase * 3.1) * 0.5 + 0.5;
        const flicker = 0.72 + slow * 0.2 + fast * 0.08;
        torch.material.opacity = flicker;
        const wobble = 1 + Math.sin(seconds * 5.1 + torch.phase * 2) * 0.05;
        torch.mesh.scale.set(
          boxH * 0.045 * wobble,
          boxH * 0.045 * 1.3 * (1 + Math.sin(seconds * 3.3 + torch.phase) * 0.06),
          1,
        );
        torch.mesh.position.y = torch.baseY + Math.sin(seconds * 2.3 + torch.phase) * boxH * 0.006;
      });

      const pos = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < EMBERS; i += 1) {
        const side = emberSeed[i * 3];
        const speed = 0.05 + emberSeed[i * 3 + 2] * 0.05;
        const life = (seconds * speed + emberSeed[i * 3 + 1]) % 1;
        const sway = Math.sin(seconds * 0.6 + i) * 0.03;
        const torchX = side * boxW * 0.4;
        pos.setXYZ(
          i,
          torchX + sway * boxH,
          -boxH * floorFraction + life * boxH * 0.55,
          -boxH * 0.5,
        );
      }
      pos.needsUpdate = true;
      emberMat.opacity = 0.6 + Math.sin(seconds * 1.3) * 0.15;
    },
    resize(width: number, height: number): void {
      fit(width, height);
    },
  };
}
