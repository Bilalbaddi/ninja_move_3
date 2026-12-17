/**
 * Boulders of Hampi Level 1's own elements, drawn around the demonstrator:
 * the two flat granite rocks she stands and lands on, and what the playing
 * screen draws on them (`src/lib/hampi/hampi-fx.ts`, `drawHampiPlay`):
 *
 *   rocks      two flat-topped granite boulders rising a hand's height out of
 *              the bank (`HAMPI_LAYOUT`): their tops are the floor her feet
 *              stand on, a rounded slab (`hampiRockTop`), almost touching
 *   glow       the rock that is lit, and the first rock while she gets onto
 *              it: the top glowing sun-warm, rings spreading over it one after
 *              another, the edge drawn crisply (`drawCall`)
 *   hold ring  round the standing foot, filling through the three-second hold
 *              from the landing: sun-coloured while she is calm, pale gold once
 *              she is still (`drawHoldRing`)
 *   gold       the rock turns gold the moment she is steady, with a burst of
 *              sparks (`fxGold`), and stays gold until it is lit again
 *   tally      the landings so far (ten, five on each leg), the breather
 *              halfway, the temple bells at the end
 *   free foot  on the "Keep the free foot up" card, a soft light under the
 *              lifted foot and a dotted line down to the rock: the gap that
 *              must stay open until the rock turns gold
 *
 * Everything is a function of the clip's time (`HAMPI_L1_TIMELINE`); a card
 * scrubbed or replayed shows the same picture. The rocks are built in her
 * frame (`hampi-layout.ts`: metres of her 1.70 m body, the origin half-way
 * between the rocks on their tops), in the world's tilted stage group.
 */

import * as THREE from 'three';

import type { PropContext, PropFrame, StagePropsFactory } from '../stage-props';
import { HAMPI_LAYOUT } from '../hampi-layout';
import { HAMPI_L1_TIMELINE, type HampiCrossing, type HampiL1Timeline, type HampiRock } from '../clips/boulders-hampi-l1';
import {
  CREAM, GOLD, GOLD_DEEP, GOLD_LIGHT, GRANITE, GRANITE_DARK, GRANITE_LIGHT, GRANITE_SHADE, STONE_DEEP, SUN, SUN_CORE, hampiRgba,
} from '@/lib/hampi/hampi-palette';

type RockLook = 'idle' | 'start' | 'lit' | 'hold' | 'gold';

const ROCKS: Readonly<Record<HampiRock, typeof HAMPI_LAYOUT.rockA>> = Object.freeze({ A: HAMPI_LAYOUT.rockA, B: HAMPI_LAYOUT.rockB });
/** Outline points round each rock's top. */
const RIM_N = 96;
/** The rock's sides below its top: [depth below the top (m), how far out past the top's outline (m)]. */
const SIDE = [[0, 0], [0.004, 0.005], [0.014, 0.018], [0.035, 0.036], [0.065, 0.052], [0.095, 0.06], [0.125, 0.062], [0.2, 0.058]] as const;
/** The three-second hold (`LEVEL1_SCRIPT.holdMs`). */
const HOLD_MS = 3000;
const SPARK_MS = 750;

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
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
  t.anisotropy = 4;
  return t;
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Speckled, weathered granite, river-smoothed: warm pink-grey with dark mica and pale feldspar. */
function graniteTexture(seed: number): THREE.CanvasTexture | null {
  const cv = canvasOf(512, 512);
  if (!cv) return null;
  const { c, g } = cv;
  const r = rng(seed);
  g.fillStyle = GRANITE;
  g.fillRect(0, 0, 512, 512);
  // Broad mottling.
  for (let i = 0; i < 70; i += 1) {
    const x = r() * 512;
    const y = r() * 512;
    const rad = 30 + r() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = r() < 0.5 ? GRANITE_LIGHT : GRANITE_SHADE;
    gr.addColorStop(0, hampiRgba(col, 0.28));
    gr.addColorStop(1, hampiRgba(col, 0));
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Grains: dark mica, pale feldspar, a few glints.
  for (let i = 0; i < 5200; i += 1) {
    const x = r() * 512;
    const y = r() * 512;
    const k = r();
    g.fillStyle = k < 0.42 ? hampiRgba(GRANITE_DARK, 0.55) : k < 0.85 ? hampiRgba(GRANITE_LIGHT, 0.5) : hampiRgba('#FFF4E2', 0.6);
    const s = 0.8 + r() * (k < 0.42 ? 2.4 : 1.8);
    g.fillRect(x, y, s, s * (0.6 + r() * 0.8));
  }
  // A couple of fine weathering cracks.
  g.strokeStyle = hampiRgba(STONE_DEEP, 0.25);
  g.lineWidth = 1.2;
  for (let i = 0; i < 3; i += 1) {
    let x = r() * 512;
    let y = r() * 512;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 8; k += 1) {
      x += (r() - 0.5) * 60;
      y += (r() - 0.3) * 40;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  const t = texOf(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A soft round glow, `rgb` at the middle. */
function glowTexture(stops: readonly [number, string][]): THREE.CanvasTexture | null {
  const cv = canvasOf(128, 128);
  if (!cv) return null;
  const gr = cv.g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, col] of stops) gr.addColorStop(at, col);
  cv.g.fillStyle = gr;
  cv.g.fillRect(0, 0, 128, 128);
  return texOf(cv.c);
}

/** The outline of a rock's top, her frame (x, z), `out` metres further out all round. */
function rimPoint(rock: HampiRock, i: number, out: number): [number, number] {
  const r = ROCKS[rock];
  const a = (i / RIM_N) * Math.PI * 2;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  // A superellipse of exponent 6, matching `hampiRockTop`.
  const e = 2 / 6;
  const ux = Math.sign(ca) * Math.pow(Math.abs(ca), e);
  const uz = Math.sign(sa) * Math.pow(Math.abs(sa), e);
  const sgn = Math.sign(r.x);
  const half = ux >= 0 ? r.hw : Math.abs(r.x) - 0.006;
  // Outward normal direction of this point, roughly, for the bulge.
  const len = Math.hypot(ux, uz) || 1;
  const x = r.x + sgn * (ux * half + (ux / len) * out);
  const z = r.z + uz * r.hd + (uz / len) * out;
  return [x, z];
}

/** A flat-topped granite boulder: the top at y = 0 and the sides bulging down into the bank. */
function rockGeometry(rock: HampiRock): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const r = ROCKS[rock];
  // Top: a fan from the middle.
  pos.push(r.x, 0, r.z);
  uv.push(r.x * 1.8, r.z * 1.8);
  for (let i = 0; i <= RIM_N; i += 1) {
    const [x, z] = rimPoint(rock, i, 0);
    pos.push(x, 0, z);
    uv.push(x * 1.8, z * 1.8);
  }
  for (let i = 0; i < RIM_N; i += 1) idx.push(0, i + 2, i + 1);
  // Sides: rings down, each a little further out (the rounded shoulder), lightly wobbled.
  const wob = rng(rock === 'A' ? 11 : 23);
  const bump = Array.from({ length: RIM_N + 1 }, () => wob());
  bump[RIM_N] = bump[0];
  const base = pos.length / 3;
  SIDE.forEach(([d, o], ring) => {
    for (let i = 0; i <= RIM_N; i += 1) {
      const extra = ring >= 2 ? (bump[i] - 0.5) * 0.012 * Math.min(1, ring / 3) : 0;
      const [x, z] = rimPoint(rock, i, o + extra);
      pos.push(x, -d, z);
      uv.push(i / RIM_N * 4, d * 3);
    }
  });
  const ringN = RIM_N + 1;
  for (let k = 0; k < SIDE.length - 1; k += 1) {
    for (let i = 0; i < RIM_N; i += 1) {
      const a = base + k * ringN + i;
      const b = a + 1;
      const c2 = a + ringN;
      const d2 = c2 + 1;
      idx.push(a, b, c2, b, d2, c2);
    }
  }
  // The rock on her right is the mirror image: its outline runs the other way round, so its faces turn back outward.
  if (r.x < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // The top is flat: its normals straight up, so it lights as one face.
  const n = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i <= RIM_N + 1; i += 1) n.setXYZ(i, 0, 1, 0);
  return geo;
}

/** A flat outline loop just above a rock's top, scaled `k` about its middle (for the glow's rings and edge). */
function rimLine(rock: HampiRock, k: number, lift: number): THREE.BufferGeometry {
  const r = ROCKS[rock];
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= RIM_N; i += 1) {
    const [x, z] = rimPoint(rock, i, 0);
    pts.push(new THREE.Vector3(r.x + (x - r.x) * k, lift, r.z + (z - r.z) * k));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

/** A flat band (a ribbon of quads) round an ellipse, `n` segments, for the hold ring. */
function bandGeometry(n: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i += 1) {
    // From the front of the rock, round (the game's ring starts at the front).
    const a = Math.PI / 2 + (i / n) * Math.PI * 2;
    pos.push(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05);
  }
  for (let i = 0; i < n; i += 1) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** The look of a rock at clip time `t` (the game's `RockState`, `hampi-round.ts`). */
export function rockLookAt(tl: HampiL1Timeline, rock: HampiRock, t: number): RockLook {
  let last: HampiCrossing | null = null;
  for (const c of tl.crossings) if (c.to === rock && c.lit <= t) last = c;
  if (last) {
    if (t < last.landed) return 'lit';
    if (t < last.gold) return 'hold';
    return 'gold';
  }
  if (rock === 'A' && t >= tl.glowA && t < tl.placed) return 'start';
  // Before its first landing in the clip, a rock already landed on in the round (the cuts) is gold.
  const ch = chapterIndex(tl, t);
  const before = tl.countAtChapter[ch] ?? 0;
  if (before >= (rock === 'B' ? 1 : 2)) return 'gold';
  return 'idle';
}

function chapterIndex(tl: HampiL1Timeline, t: number): number {
  let k = 0;
  tl.chapters.forEach((c, i) => { if (t >= c.fromMs) k = i; });
  return k;
}

/** Landings counted (gold) by clip time `t`: the chapter's own count, plus every landing gone gold within it. */
export function landingsAt(tl: HampiL1Timeline, t: number): number {
  let n = tl.countAtChapter[chapterIndex(tl, t)] ?? 0;
  for (const c of tl.crossings) if (c.gold <= t) n = Math.max(n, c.n);
  return n;
}

export function bouldersHampiL1StageProps(tl: HampiL1Timeline = HAMPI_L1_TIMELINE): StagePropsFactory {
  return () => {
    let ctxRef: PropContext | null = null;
    let metre = 1 / 1.7;
    let floorY = 0;
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();

    const toHer = (p: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 => into.set(p.x / metre, (p.y - floorY) / metre, p.z / metre);
    const boneHer = (name: string, into: THREE.Vector3): boolean => {
      const o = ctxRef?.bone(name);
      if (!o) return false;
      o.getWorldPosition(v2);
      if (ctxRef?.stage) ctxRef.stage.worldToLocal(v2);
      toHer(v2, into);
      return true;
    };

    // Everything in her frame lives in one group, scaled to her.
    const root = new THREE.Group();
    root.name = 'hampi-l1-props';

    // ── The rocks ──
    const rockMats: Record<HampiRock, THREE.MeshStandardMaterial> = {
      A: new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, color: 0xffffff }),
      B: new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, color: 0xffffff }),
    };
    const rocks: Record<HampiRock, THREE.Mesh> = {
      A: new THREE.Mesh(rockGeometry('A'), rockMats.A),
      B: new THREE.Mesh(rockGeometry('B'), rockMats.B),
    };
    for (const id of ['A', 'B'] as const) {
      const tex = graniteTexture(id === 'A' ? 7 : 19);
      if (tex) rockMats[id].map = tex;
      else rockMats[id].color.set(GRANITE);
      rocks[id].renderOrder = 1;
      root.add(rocks[id]);
    }
    // The crack between the tops: a dark hairline.
    {
      const crack = new THREE.Mesh(
        new THREE.PlaneGeometry(0.012, HAMPI_LAYOUT.rockA.hd * 1.7).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(STONE_DEEP), transparent: true, opacity: 0.7, depthWrite: false, fog: false }),
      );
      crack.position.set(0, 0.0006, HAMPI_LAYOUT.rockA.z);
      root.add(crack);
    }

    // ── The glow on a lit rock: the warm top, two spreading rings, the crisp edge ──
    const callTex = glowTexture([[0, hampiRgba(SUN_CORE, 1)], [0.6, hampiRgba(SUN, 0.55)], [1, hampiRgba(SUN, 0)]]);
    const goldTex = glowTexture([[0, hampiRgba(SUN_CORE, 1)], [0.4, hampiRgba(GOLD_LIGHT, 0.75)], [1, hampiRgba(GOLD, 0)]]);
    const additive = (tex: THREE.Texture | null, color: string): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({
      map: tex ?? undefined, color: tex ? 0xffffff : new THREE.Color(color), transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    interface Call { top: THREE.Mesh; rings: THREE.Line[]; edge: THREE.Line; topMat: THREE.MeshBasicMaterial; ringMats: THREE.LineBasicMaterial[]; edgeMat: THREE.LineBasicMaterial }
    const makeCall = (rock: HampiRock): Call => {
      const r = ROCKS[rock];
      const topMat = additive(callTex, SUN);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), topMat);
      top.position.set(r.x, 0.002, r.z);
      top.scale.set((r.hw + Math.abs(r.x) - 0.006) * 1.05, 1, r.hd * 2.1);
      top.renderOrder = 3;
      const ringMats = [0, 1].map(() => new THREE.LineBasicMaterial({ color: new THREE.Color(GOLD_LIGHT), transparent: true, opacity: 0, depthWrite: false, fog: false }));
      const rings = ringMats.map((m) => {
        const l = new THREE.Line(rimLine(rock, 1, 0.003), m);
        l.renderOrder = 4;
        return l;
      });
      const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(SUN_CORE), transparent: true, opacity: 0, depthWrite: false, fog: false });
      const edge = new THREE.Line(rimLine(rock, 0.94, 0.003), edgeMat);
      edge.renderOrder = 4;
      root.add(top, edge, ...rings);
      return { top, rings, edge, topMat, ringMats, edgeMat };
    };
    const calls: Record<HampiRock, Call> = { A: makeCall('A'), B: makeCall('B') };
    // The gold sheen on a gold rock's top.
    const sheenMats: Record<HampiRock, THREE.MeshBasicMaterial> = { A: additive(goldTex, GOLD), B: additive(goldTex, GOLD) };
    const sheens: Record<HampiRock, THREE.Mesh> = {
      A: new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sheenMats.A),
      B: new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sheenMats.B),
    };
    for (const id of ['A', 'B'] as const) {
      const r = ROCKS[id];
      sheens[id].position.set(r.x, 0.0025, r.z);
      sheens[id].scale.set((r.hw + Math.abs(r.x) - 0.006) * 1.1, 1, r.hd * 2.2);
      sheens[id].renderOrder = 3;
      root.add(sheens[id]);
    }

    // ── The hold ring round the standing foot ──
    const RING_N = 64;
    const ringBack = new THREE.Mesh(bandGeometry(RING_N), new THREE.MeshBasicMaterial({
      color: 0x28140c, transparent: true, opacity: 0, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(SUN), transparent: true, opacity: 0, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
    });
    const ringFill = new THREE.Mesh(bandGeometry(RING_N), ringMat);
    ringBack.renderOrder = 5;
    ringFill.renderOrder = 6;
    root.add(ringBack, ringFill);

    // ── Sparks when a rock turns gold ──
    const sparkTex = glowTexture([[0, hampiRgba(SUN_CORE, 1)], [0.4, hampiRgba(GOLD_LIGHT, 0.7)], [1, hampiRgba(GOLD, 0)]]);
    const sparks: THREE.Sprite[] = Array.from({ length: 14 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sparkTex ?? undefined, color: sparkTex ? 0xffffff : new THREE.Color(GOLD_LIGHT), transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false,
      }));
      s.renderOrder = 7;
      s.visible = false;
      return s;
    });
    root.add(...sparks);

    // ── The free foot's gap (the "Keep the free foot up" card) ──
    const gapHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: callTex ?? undefined, color: callTex ? 0xffffff : new THREE.Color(SUN), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    gapHalo.renderOrder = 7;
    const gapDots: THREE.Sprite[] = Array.from({ length: 5 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sparkTex ?? undefined, color: sparkTex ? 0xffffff : new THREE.Color(CREAM), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      }));
      s.renderOrder = 7;
      return s;
    });
    root.add(gapHalo, ...gapDots);
    const FREE_CARD = 3;

    // ── The tally ──
    let tallyKey = '';
    let tallyN = 0;
    let tallyNote = '';
    const tallyCv = canvasOf(420, 140);
    const tallyTex = tallyCv ? texOf(tallyCv.c) : null;
    const tally = tallyTex ? new THREE.Sprite(new THREE.SpriteMaterial({ map: tallyTex, transparent: true, depthWrite: false, depthTest: false, fog: false })) : null;
    if (tally) tally.renderOrder = 20;
    const drawTally = (): void => {
      if (!tallyCv || !tallyTex) return;
      const g = tallyCv.g;
      g.clearRect(0, 0, 420, 140);
      g.fillStyle = hampiRgba(STONE_DEEP, 0.86);
      g.beginPath();
      g.roundRect(4, 4, 412, 132, 24);
      g.fill();
      g.strokeStyle = hampiRgba(GOLD, 0.9);
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(12, 12, 396, 116, 17);
      g.stroke();
      g.textBaseline = 'middle';
      g.fillStyle = CREAM;
      g.font = "600 30px Georgia, 'Times New Roman', serif";
      g.fillText('Landings', 30, 46);
      g.fillStyle = GOLD_LIGHT;
      g.font = "italic 22px Georgia, 'Times New Roman', serif";
      g.fillText(tallyNote || `${tallyN} of 10`, 178, 48);
      for (let i = 0; i < 10; i += 1) {
        const x = 44 + i * 36;
        const y = 98;
        const on = i < tallyN;
        g.beginPath();
        g.ellipse(x, y, 14, 9, 0, 0, Math.PI * 2);
        g.fillStyle = on ? GOLD : 'rgba(248,235,208,0.14)';
        g.fill();
        if (on) {
          g.beginPath();
          g.ellipse(x - 3, y - 3, 7, 3.5, 0, 0, Math.PI * 2);
          g.fillStyle = hampiRgba(GOLD_LIGHT, 0.85);
          g.fill();
          g.strokeStyle = GOLD_DEEP;
          g.lineWidth = 1.5;
          g.beginPath();
          g.ellipse(x, y, 14, 9, 0, 0, Math.PI * 2);
          g.stroke();
        }
      }
      tallyTex.needsUpdate = true;
    };
    const placeTally = (): void => {
      if (!tally || !ctxRef) return;
      const cssW = 160;
      const cssH = cssW * (140 / 420);
      ctxRef.rig.pixelToWorld(16 + cssW / 2, 84 + cssH / 2, 0, tally.position);
      tally.scale.set(cssW, cssH, 1);
    };

    const placeRoot = (): void => {
      root.position.set(0, floorY, 0);
      root.scale.setScalar(metre);
    };

    return {
      init(ctx: PropContext): void {
        ctxRef = ctx;
        metre = ctx.bodyHeight() / 1.7;
        floorY = ctx.floorY();
        placeRoot();
        (ctx.stage ?? ctx.scene).add(root);
        if (tally) ctx.scene.add(tally);
        placeTally();
      },

      update(frame: PropFrame): void {
        const ctx = ctxRef;
        if (!ctx) return;
        const t = frame.tMs;
        const live = frame.still ? 0 : t;
        metre = ctx.bodyHeight() / 1.7;
        floorY = ctx.floorY();
        placeRoot();

        // ── Each rock: its look ──
        for (const id of ['A', 'B'] as const) {
          const look = rockLookAt(tl, id, t);
          const r = ROCKS[id];
          const call = calls[id];
          const glowing = look === 'lit' || look === 'start';
          // The glow fades in as the rock lights and out as the landing is made.
          let g = 0;
          if (glowing) {
            const c = tl.crossings.find((x) => x.to === id && x.lit <= t && t < x.landed);
            const from = c ? c.lit : tl.glowA;
            const to = c ? c.landed : tl.placed;
            g = smooth((t - from) / 250) * (1 - smooth((t - (to - 200)) / 200));
          }
          const k = 0.5 + 0.5 * Math.sin(live / 260);
          call.topMat.opacity = g * (0.55 + 0.25 * k);
          call.edgeMat.opacity = g * (0.6 + 0.3 * k);
          call.ringMats.forEach((m, i) => {
            const p = ((live / 1400) + i * 0.5) % 1;
            m.opacity = g * 0.75 * (1 - p);
            const s = 0.35 + 0.75 * p;
            call.rings[i].scale.set(s, 1, s);
            call.rings[i].position.set(r.x * (1 - s), 0, r.z * (1 - s));
          });
          // Gold: the stone itself warms to gold, and a sheen lies on its top.
          let gold = 0;
          if (look === 'gold') {
            const c = [...tl.crossings].reverse().find((x) => x.to === id && x.gold <= t);
            gold = c ? smooth((t - c.gold) / 260) : 1;
          }
          const mat = rockMats[id];
          mat.color.setRGB(1, 1 - 0.08 * gold, 1 - 0.3 * gold);
          mat.emissive.set(glowing ? SUN : GOLD);
          mat.emissiveIntensity = glowing ? 0.16 * g : 0.24 * gold;
          sheenMats[id].opacity = gold * (0.38 + 0.08 * Math.sin(live / 420));
        }

        // ── The hold ring round the standing foot ──
        const holding = tl.crossings.find((c) => t >= c.landed && t < c.holdEnd) ?? null;
        if (holding) {
          const foot = holding.to === 'A' ? 'Bip01_L_Foot' : 'Bip01_R_Foot';
          if (boneHer(foot, v1)) {
            const r = ROCKS[holding.to];
            const frac = Math.max(0.02, Math.min(1, (t - holding.landed) / HOLD_MS));
            const shown = Math.round(frac * RING_N);
            ringFill.geometry.setDrawRange(0, shown * 6);
            const steady = t >= holding.gold;
            ringMat.color.set(steady ? GOLD_LIGHT : SUN);
            const fade = smooth((t - holding.landed) / 200) * (1 - smooth((t - (holding.holdEnd - 250)) / 250));
            ringMat.opacity = 0.95 * fade * (steady ? 0.85 + 0.15 * Math.sin(live / 120) : 1);
            (ringBack.material as THREE.MeshBasicMaterial).opacity = 0.35 * fade;
            for (const m of [ringBack, ringFill]) {
              m.position.set(v1.x, 0.004, r.z + 0.005);
              m.scale.set(r.hw * 0.78, 1, r.hd * 0.82);
            }
            ringBack.visible = true;
            ringFill.visible = true;
          }
        } else {
          ringBack.visible = false;
          ringFill.visible = false;
        }

        // ── Sparks as a rock turns gold ──
        const burst = tl.crossings.find((c) => t >= c.gold && t < c.gold + SPARK_MS) ?? null;
        sparks.forEach((s, i) => {
          if (!burst) { s.visible = false; return; }
          const r = ROCKS[burst.to];
          const u = (t - burst.gold) / SPARK_MS;
          const a = (i / sparks.length) * Math.PI * 2 + 0.3;
          const rad = 0.08 + 0.16 * smooth(u);
          // Her frame: the sprites ride in the props' group.
          s.position.set(r.x + Math.cos(a) * rad * 1.1, 0.03 + 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (0.6 + 0.4 * ((i * 7) % 5) / 4), r.z + Math.sin(a) * rad * 0.8);
          s.scale.setScalar(0.07 * (1 - 0.5 * u));
          (s.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * Math.min(1, u * 1.2));
          s.visible = true;
        });

        // ── The free foot's gap, on its card ──
        const showGap = frame.card === FREE_CARD && holding !== null;
        gapHalo.visible = false;
        gapDots.forEach((d) => { d.visible = false; });
        if (showGap && holding) {
          const freeSide = holding.to === 'A' ? 'R' : 'L';
          if (boneHer(`Bip01_${freeSide}_Foot`, v1)) {
            const pulse = 0.75 + 0.25 * Math.sin(live / 300);
            const fade = smooth((t - holding.landed) / 400);
            gapHalo.position.set(v1.x, v1.y - 0.02, v1.z + 0.03);
            gapHalo.scale.setScalar(0.22 * pulse);
            (gapHalo.material as THREE.SpriteMaterial).opacity = 0.55 * fade;
            gapHalo.visible = true;
            const top = 0.004;
            const from = v1.y - 0.07;
            gapDots.forEach((d, i) => {
              const u = (i + 0.5) / gapDots.length;
              d.position.set(v1.x, from + (top - from) * u, v1.z + 0.02);
              d.scale.setScalar(0.03);
              (d.material as THREE.SpriteMaterial).opacity = fade * (0.55 + 0.45 * Math.sin(live / 180 - i * 0.9));
              d.visible = true;
            });
          }
        }

        // ── The tally ──
        const n = landingsAt(tl, t);
        const resting = t >= tl.rest[0] && t < tl.rest[1];
        const bells = tl.crossings[tl.crossings.length - 1];
        const note = resting ? 'Breather' : n >= 10 && t >= bells.gold ? 'Temple bells' : '';
        const key = `${n}|${note}`;
        if (key !== tallyKey) {
          tallyKey = key;
          tallyN = n;
          tallyNote = note;
          drawTally();
        }
      },

      resize(): void {
        if (!ctxRef) return;
        metre = ctxRef.bodyHeight() / 1.7;
        floorY = ctxRef.floorY();
        placeRoot();
        placeTally();
      },
    };
  };
}
