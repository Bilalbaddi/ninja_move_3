/**
 * Mango Season Level 1's game elements around the demonstrator, in the
 * colours and shapes the activity draws them (`src/lib/mango-season/mango-fx.ts`,
 * `shared/mango-orchard.tsx`, `mango-hud.ts`):
 *
 *   MANGO       the ripe Alphonso hanging on its stem from a twig of the low
 *               limb, a hand's length above her reach (`MANGO_ABOVE_REACH_LL`,
 *               radius `MANGO_RADIUS_LL`), glowing: a warm halo, slow light
 *               rays and a dashed reach ring. At the pluck it leaves the
 *               twig with a spin of leaves and golden sparks.
 *   IN HAND     the mango between her hands from the pluck; it turns golden
 *               at the end of a steady two-second hold, with a ring of sparks.
 *   HOLD RING   the ring of stillness round both feet: a pale ring that fills
 *               in gold over the two-second hold, little leaves sprouting
 *               round it as it fills.
 *   DUST        soft red-earth dust at the feet on landing.
 *   GAUGE       the bamboo gauge beside her in the squat (on the screen's
 *               left, as the game draws it): from standing hip height down
 *               past knee height, a woven-basket mark at the depth that drops
 *               the mango in (`BASKET_DEPTH`), a small mango riding down with
 *               her hips; the mark flashes gold when she reaches it.
 *   BASKET      the straw-lined bamboo basket beside her, at Grandfather's
 *               feet; each mango drops into it from her hands at the bottom
 *               of the squat and stays there, golden.
 *   GRANDFATHER raises his hand for a golden mango, and again at the end.
 *   MONKEYS     on the wall, they watch each jump.
 *   CAPTIONS    the game's own words: the camera check's messages, the story
 *               card, the cues (`MANGO_CUE_TEXT`), the ending card.
 *
 * Level 2 (`mango-season-l2-props.ts`) is this layer on its own five-mango
 * timeline and story cards, plus the heavy bough's monkeys (`bough`):
 *
 *   CREEPER     the macaque on the heavy bough edges closer with every mango,
 *               freezes while she lands, and jumps back from each golden
 *               landing; after five golden mangoes it backs off past where it
 *               began.
 *   TROOP       more macaques arrive on the wall as the round goes on.
 *
 * Level 3 (`mango-season-l3-props.ts`) is this layer on its own eight-mango
 * timeline and story cards, plus the storm (`storm`, room variant
 * `'before-rain'`), which follows the harvest, never the clock
 * (`mango-storm.ts`):
 *
 *   STORM       the monsoon bank rolls in a step as each mango comes off the
 *               tree; lightning glows softly inside it from the third mango
 *               on; the clouds part for a moment on each golden landing.
 *   TREE        the eight ripe mangoes on the tree, one fewer as each is
 *               plucked.
 *   WIND        leaves torn off and blown across behind her, more as the
 *               storm comes in.
 *   RAIN        at the end the first drops sweep in from the sea, and
 *               Grandfather swings up his umbrella and opens it (in place of
 *               the marigold shower).
 *   MONKEYS     one under its teak leaf; the other looks up at the sky
 *               between her jumps.
 *
 * Every beat is read from the clip's own timeline (`MangoTimeline`), so what the
 * reader sees lines up with what her body does, and every effect is a pure
 * function of clip time, so a scrubbed or frozen frame shows the same thing.
 */

import * as THREE from 'three';

import type { PropContext, PropFrame, StagePropsFactory } from '../stage-props';
import {
  MANGO_CALIBRATION, MANGO_INTRO, MANGO_L1_TIMELINE, MANGO_RIG, mangoDepthOf, mangoSquatAt, type MangoRep, type MangoTimeline,
} from '../clips/mango-season-l1';
import {
  MANGO_BOUGH_CURVE, MANGO_CREEP, MANGO_PIVOTS, MANGO_ORCHARD, MANGO_TREE_FRUIT, MANGO_TROOP, mangoBoughTop, paintMango,
  paintMangoLeaf,
} from '../mango-orchard-room';
import { MANGO_ABOVE_REACH_LL, MANGO_RADIUS_LL, LEVEL1_SCRIPT, type MangoLevelScript } from '@/lib/mango-season/mango-round';
import { BASKET_DEPTH } from '@/lib/mango-season/mango-squat';
import { MANGO_CUE_TEXT } from '@/lib/mango-season/mango-hud';
import { MSG_DOWN, MSG_RAISE, MSG_REACH_HOLD, MSG_TALL } from '@/lib/mango-season/mango-calibration';
import {
  BAMBOO, BAMBOO_DARK, COTTON, INK, LATERITE, LEAF, LEAF_COPPER, LEAF_LIGHT, MANGO_GOLD, MANGO_SAFFRON, STRAW,
} from '@/lib/mango-season/mango-palette';

const LL = MANGO_RIG.legLength;
/** The hanging mango's centre and radius, metres in her start frame. */
export const MANGO_TARGET = Object.freeze({
  x: 0,
  y: MANGO_RIG.reachY + MANGO_ABOVE_REACH_LL * LL,
  z: MANGO_RIG.pluckZ,
  r: MANGO_RADIUS_LL * LL,
});
/** The basket beside her (at Grandfather's feet), and the gauge on the screen's left (her right). */
export const MANGO_BASKET = Object.freeze({ x: 0.55, z: 0.16, r: 0.19, h: 0.2 });
export const MANGO_GAUGE = Object.freeze({ x: -0.5, z: 0.14 });
/** The ring of stillness round both feet (the game's 0.5 LL). */
export const MANGO_RING = Object.freeze({ z: MANGO_RIG.ankleZ + 0.04, r: 0.5 * LL });

const RING_SEGMENTS = 64;
const SERIF = '"Fraunces", Georgia, "Times New Roman", serif';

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
  t.anisotropy = 4;
  return t;
}
const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
const clamp01 = (u: number): number => Math.max(0, Math.min(1, u));
/** 0 outside [a, b], fading in and out over `fade` ms. */
const span = (t: number, a: number, b: number, fade = 300): number => (t < a || t > b ? 0 : Math.min(1, (t - a) / fade, (b - t) / fade));
function seeded(i: number): number {
  const v = Math.sin(i * 91.345 + 12.17) * 24634.6345;
  return v - Math.floor(v);
}

/** A soft round glow. */
function glowTexture(): THREE.CanvasTexture | null {
  const k = canvas(128, 128);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}

/** Ten soft light rays round a centre, as `drawHangingMango` draws them. */
function raysTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 256);
  if (!k) return null;
  const { c, g } = k;
  g.translate(128, 128);
  for (let i = 0; i < 10; i += 1) {
    g.rotate((Math.PI * 2) / 10);
    const lg = g.createLinearGradient(40, 0, 126, 0);
    lg.addColorStop(0, 'rgba(255,235,170,0.8)');
    lg.addColorStop(1, 'rgba(255,235,170,0)');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(40, -4);
    g.lineTo(126, -13);
    g.lineTo(126, 13);
    g.lineTo(40, 4);
    g.closePath();
    g.fill();
  }
  return texture(c);
}

/** The dashed reach ring round the glowing mango. */
function reachRingTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 256);
  if (!k) return null;
  const { c, g } = k;
  g.strokeStyle = 'rgba(255,240,200,0.95)';
  g.lineWidth = 7;
  g.setLineDash([22, 16]);
  g.beginPath();
  g.arc(128, 128, 118, 0, Math.PI * 2);
  g.stroke();
  return texture(c);
}

/** A four-pointed spark, as the game's particles. */
function sparkTexture(): THREE.CanvasTexture | null {
  const k = canvas(64, 64);
  if (!k) return null;
  const { c, g } = k;
  g.translate(32, 32);
  g.fillStyle = '#ffffff';
  g.beginPath();
  const s = 30;
  g.moveTo(0, -s); g.lineTo(s * 0.2, -s * 0.2); g.lineTo(s, 0); g.lineTo(s * 0.2, s * 0.2);
  g.lineTo(0, s); g.lineTo(-s * 0.2, s * 0.2); g.lineTo(-s, 0); g.lineTo(-s * 0.2, -s * 0.2);
  g.closePath();
  g.fill();
  return texture(c);
}

/** One painted leaf on a transparent canvas, pointing +x. */
function leafTexture(color: string): THREE.CanvasTexture | null {
  const k = canvas(128, 48);
  if (!k) return null;
  const { c, g } = k;
  paintMangoLeaf(g, 4, 24, 120, 0, color);
  return texture(c);
}

/** The Alphonso's skin, wrapped round a sphere: saffron, the blush on one side, a green shoulder. */
function mangoSkinTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 128);
  if (!k) return null;
  const { c, g } = k;
  const base = g.createLinearGradient(0, 0, 0, 128);
  base.addColorStop(0, '#c9b24a');
  base.addColorStop(0.18, '#f2b236');
  base.addColorStop(0.6, MANGO_SAFFRON);
  base.addColorStop(1, '#d9861f');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 128);
  const blush = g.createRadialGradient(64, 54, 0, 64, 54, 70);
  blush.addColorStop(0, 'rgba(232,98,44,0.85)');
  blush.addColorStop(1, 'rgba(232,98,44,0)');
  g.fillStyle = blush;
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 160; i += 1) {
    g.fillStyle = `rgba(255,240,190,${0.15 + seeded(i) * 0.2})`;
    g.fillRect(seeded(i + 1) * 256, seeded(i + 2) * 128, 1.5, 1.5);
  }
  return texture(c);
}

/** Woven bamboo: over-under strips. */
function weaveTexture(): THREE.CanvasTexture | null {
  const k = canvas(256, 128);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = BAMBOO_DARK;
  g.fillRect(0, 0, 256, 128);
  const n = 16;
  const m = 8;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      const over = (i + j) % 2 === 0;
      g.fillStyle = over ? BAMBOO : '#b3884a';
      g.fillRect(i * 16 + 1, j * 16 + (over ? 1 : 4), 14, over ? 14 : 8);
    }
  }
  return texture(c);
}

/** Straw: pale gold strands. */
function strawTexture(): THREE.CanvasTexture | null {
  const k = canvas(128, 128);
  if (!k) return null;
  const { c, g } = k;
  g.fillStyle = STRAW;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i += 1) {
    g.strokeStyle = seeded(i) < 0.5 ? 'rgba(180,140,60,0.7)' : 'rgba(250,225,150,0.8)';
    g.lineWidth = 1.5;
    const x = seeded(i + 3) * 128;
    const y = seeded(i + 4) * 128;
    const a = seeded(i + 5) * Math.PI;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
    g.stroke();
  }
  return texture(c);
}

// ── Captions ───────────────────────────────────────────────────────────

interface Caption {
  readonly eyebrow?: string;
  readonly line: string;
  readonly sub?: string;
}

/** Wrap `text` into lines no wider than `w` at the current font. */
function wrap(g: CanvasRenderingContext2D, text: string, w: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (g.measureText(next).width > w && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

const CARD_W = 760;
const CARD_H = 300;

/** The cream card with its bamboo border and a small mango: the story card and the cues, in the game's paper style. */
function drawCard(g: CanvasRenderingContext2D, cap: Caption, story: boolean): void {
  g.clearRect(0, 0, CARD_W, CARD_H);
  const x = 8;
  const w = CARD_W - 16;
  // Fit the text first, then size the card round it.
  const lineFont = (px: number): string => `${story ? 'italic ' : ''}600 ${px}px ${SERIF}`;
  let px = story ? 44 : 50;
  let lines: string[] = [];
  for (; px >= 28; px -= 2) {
    g.font = lineFont(px);
    lines = wrap(g, cap.line, w - 70);
    if (lines.length <= 2) break;
  }
  g.font = `400 28px ${SERIF}`;
  const subLines = cap.sub ? wrap(g, cap.sub, w - 70).slice(0, 2) : [];
  const eyebrowH = cap.eyebrow ? 40 : 18;
  const h = Math.min(CARD_H - 16, eyebrowH + lines.length * px * 1.12 + subLines.length * 34 + 30);
  const y = (CARD_H - h) / 2;
  const r = 22;
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  const bg = g.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, COTTON);
  bg.addColorStop(1, '#eadbbd');
  g.fillStyle = bg;
  g.shadowColor = 'rgba(40,20,8,0.35)';
  g.shadowBlur = 10;
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = BAMBOO;
  g.lineWidth = 4;
  g.stroke();
  g.strokeStyle = 'rgba(140,100,48,0.35)';
  g.lineWidth = 1.5;
  g.strokeRect(x + 9, y + 9, w - 18, h - 18);
  // A little mango with a leaf, top centre.
  paintMango(g, CARD_W / 2, y + 2, 11, 0.4);
  paintMangoLeaf(g, CARD_W / 2 + 4, y - 6, 26, -0.4, LEAF);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  let ty = y + (cap.eyebrow ? 46 : 22);
  if (cap.eyebrow) {
    g.font = `700 22px ${SERIF}`;
    g.fillStyle = LATERITE;
    g.fillText(cap.eyebrow.toUpperCase().split('').join(String.fromCharCode(8202)), CARD_W / 2, ty);
    ty += 8;
  }
  g.fillStyle = INK;
  g.font = lineFont(px);
  for (const l of lines) {
    ty += px * 1.06;
    g.fillText(l, CARD_W / 2, ty);
  }
  g.font = `400 28px ${SERIF}`;
  g.fillStyle = 'rgba(46,36,24,0.78)';
  ty += 6;
  for (const l of subLines) {
    ty += 33;
    g.fillText(l, CARD_W / 2, ty);
  }
}

/** Every caption in the clip, in order, with its window. Story cards sit centred; cues at the side. */
interface CaptionSlot { readonly from: number; readonly to: number; readonly cap: Caption; readonly story: boolean }

function captionSlots(tl: MangoTimeline, script: MangoLevelScript): CaptionSlot[] {
  const REPS = tl.reps;
  const ENDING = tl.ending;
  const C = MANGO_CALIBRATION;
  const cue = (k: keyof typeof MANGO_CUE_TEXT): Caption => ({ line: MANGO_CUE_TEXT[k].text, sub: MANGO_CUE_TEXT[k].detail });
  const out: CaptionSlot[] = [
    { from: -400, to: C.upFrom - 50, cap: { line: MSG_TALL }, story: false },
    { from: C.upFrom, to: C.upTo + 100, cap: { line: MSG_RAISE }, story: false },
    { from: C.upTo + 100, to: C.downFrom, cap: { line: MSG_REACH_HOLD }, story: false },
    { from: C.downFrom + 50, to: C.downTo + 150, cap: { line: MSG_DOWN }, story: false },
    { from: MANGO_INTRO.from, to: MANGO_INTRO.to, cap: script.introCaption, story: true },
  ];
  REPS.forEach((r, i) => {
    out.push(
      { from: r.glow, to: r.takeoff, cap: cue('jump'), story: false },
      { from: r.land, to: r.golden, cap: cue('hold'), story: false },
      { from: r.golden, to: r.squatCue - 50, cap: cue('golden'), story: false },
      { from: r.squatCue, to: r.upFrom, cap: cue('squat'), story: false },
      { from: r.upFrom, to: r.stood + 200, cap: cue('standUp'), story: false },
    );
    if (i < REPS.length - 1) out.push({ from: r.stood + 250, to: REPS[i + 1].glow - 100, cap: cue('breath'), story: false });
  });
  out.push({ from: ENDING.from, to: ENDING.to + 2000, cap: script.endingCaptionAll, story: true });
  return out;
}

// ── The layer ──────────────────────────────────────────────────────────

/** One level's props: its timeline, its own story and ending cards, and (Level 2) the heavy bough's monkeys. */
export interface MangoPropsSpec {
  readonly timeline: MangoTimeline;
  readonly script: MangoLevelScript;
  /**
   * Level 2's heavy bough (room variant `'heavy-bough'`): the macaque on the
   * bough creeps a little closer with every mango and jumps back from each
   * golden landing, the troop gathers on the wall, and after a clean harvest
   * the creeper backs off past where it began (`shared/mango-heavy-bough.tsx`).
   */
  readonly bough?: boolean;
  /**
   * Level 3's storm (room variant `'before-rain'`): the cloud bank, the
   * mangoes left on the tree, the wind, and at the end the rain and
   * Grandfather's umbrella (`shared/mango-before-rain.tsx`).
   */
  readonly storm?: boolean;
}

/** Level 1, Low Branches: three mangoes. */
export function mangoSeasonL1StageProps(): StagePropsFactory {
  return mangoSeasonStageProps({ timeline: MANGO_L1_TIMELINE, script: LEVEL1_SCRIPT });
}

export function mangoSeasonStageProps(spec: MangoPropsSpec): StagePropsFactory {
  const tl = spec.timeline;
  const REPS = tl.reps;
  const ENDING = tl.ending;
  return () => {
    let ctx: PropContext | null = null;
    let parent: THREE.Object3D | null = null;
    const SLOTS = captionSlots(tl, spec.script);

    let mangoGeo: THREE.BufferGeometry | null = null;
    let target: THREE.Mesh | null = null;
    let twig: THREE.Group | null = null;
    let halo: THREE.Sprite | null = null;
    let rays: THREE.Sprite | null = null;
    let reachRing: THREE.Sprite | null = null;
    let held: THREE.Mesh | null = null;
    let heldGlow: THREE.Sprite | null = null;
    const basketMangoes: THREE.Mesh[] = [];
    let basket: THREE.Group | null = null;
    let basketGlow: THREE.Sprite | null = null;
    const ring: THREE.Mesh[] = [];
    let ringBase: THREE.Mesh | null = null;
    let ringFlash: THREE.Mesh | null = null;
    const ringLeaves: THREE.Mesh[] = [];
    let gauge: THREE.Group | null = null;
    let gaugeMark: THREE.Mesh[] = [];
    let gaugeRider: THREE.Mesh | null = null;
    let riderGlow: THREE.Sprite | null = null;
    let shadow: THREE.Mesh | null = null;
    const sparks: THREE.Sprite[] = [];
    const flyLeaves: THREE.Mesh[] = [];
    const dust: THREE.Sprite[] = [];
    const shower: THREE.Mesh[] = [];
    let caption: THREE.Sprite | null = null;
    const captionTex = new Map<CaptionSlot, THREE.CanvasTexture | null>();
    /** Where each mango leaves her hands at the bottom of its squat, metres in her start frame. */
    let releaseRoom: THREE.Vector3[] = [];
    const BASKET_AT = REPS.map((rp) => basketReachedAt(tl, rp));
    const boughMotion = boughMotionOf(tl);
    const stormKeys = stormKeysOf(tl);
    const windLeaves: THREE.Mesh[] = [];
    const rain: THREE.Mesh[] = [];

    const _v = new THREE.Vector3();
    const _w = new THREE.Vector3();
    const _a = new THREE.Vector3();
    const _b = new THREE.Vector3();
    const _c = new THREE.Vector3();
    const _d = new THREE.Vector3();

    /** Her start frame (metres) to the parent's space (stage space: the untilted world). */
    const room = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 => {
      if (!ctx) return into.set(0, 0, 0);
      return ctx.fromCamera(_w.set(x / MANGO_RIG.height, y / MANGO_RIG.height, z / MANGO_RIG.height), into);
    };
    const metre = (): number => (ctx ? ctx.bodyHeight() / MANGO_RIG.height : 1);
    /** A bone's position in the parent's space. */
    const boneAt = (name: string, into: THREE.Vector3): THREE.Vector3 => {
      const b = ctx?.bone(name);
      if (!b) return into.set(0, 0, 0);
      b.getWorldPosition(into);
      if (parent && parent !== ctx?.scene) parent.worldToLocal(into);
      return into;
    };
    /** A parent-space point back into her start frame, metres. */
    const toRoom = (p: THREE.Vector3, into: THREE.Vector3): THREE.Vector3 => {
      if (!ctx) return into.set(0, 0, 0);
      return ctx.toCamera(p, into).multiplyScalar(MANGO_RIG.height);
    };
    const add = (o: THREE.Object3D): void => {
      parent?.add(o);
    };
    const sprite = (map: THREE.Texture | null, color: THREE.ColorRepresentation, order = 6, additive = true): THREE.Sprite => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: map ?? undefined, color, transparent: true, depthWrite: false, depthTest: false, fog: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: 0,
      }));
      s.renderOrder = order;
      add(s);
      return s;
    };
    const mangoMat = (skin: THREE.Texture | null): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({
      fog: false, map: skin ?? undefined, color: skin ? 0xffffff : MANGO_SAFFRON, roughness: 0.45, metalness: 0,
      emissive: new THREE.Color(MANGO_GOLD), emissiveIntensity: 0,
    });

    /** Where the held mango sits: between her palms, toward the fingers. */
    const heldAt = (into: THREE.Vector3): THREE.Vector3 => {
      boneAt('Bip01_L_Hand', _a);
      boneAt('Bip01_R_Hand', _b);
      boneAt('Bip01_L_Finger2', _c);
      boneAt('Bip01_R_Finger2', _d);
      const hand = _a.add(_b).multiplyScalar(0.5);
      const fing = _c.add(_d).multiplyScalar(0.5);
      return into.copy(hand).lerp(fing, 0.75);
    };

    /** The rep whose window holds t, or the last one started. */
    const repAt = (t: number): MangoRep | null => {
      let cur: MangoRep | null = null;
      for (const r of REPS) if (t >= r.glow - 400) cur = r;
      return cur;
    };

    const layout = (): void => {
      if (!ctx) return;
      const m = metre();
      if (basket) {
        room(MANGO_BASKET.x, 0, MANGO_BASKET.z, basket.position);
        basket.scale.setScalar(m);
      }
      if (gauge) {
        room(MANGO_GAUGE.x, 0, MANGO_GAUGE.z, gauge.position);
        gauge.scale.setScalar(m);
      }
      if (ringBase) {
        room(0, 0.004, MANGO_RING.z, ringBase.position);
        ringBase.scale.setScalar(m);
      }
      if (ringFlash) {
        room(0, 0.005, MANGO_RING.z, ringFlash.position);
        ringFlash.scale.setScalar(m);
      }
      ring.forEach((seg, i) => {
        // Filling clockwise as the reader sees the floor, from the far side.
        const a = -Math.PI / 2 + (i / RING_SEGMENTS) * Math.PI * 2;
        room(Math.cos(a) * MANGO_RING.r, 0.006, MANGO_RING.z + Math.sin(a) * MANGO_RING.r, seg.position);
        seg.rotation.set(-Math.PI / 2, 0, -a - Math.PI / 2);
        seg.scale.setScalar(m);
      });
      if (twig) {
        room(0, 0, 0, twig.position);
        twig.scale.setScalar(m);
      }
    };

    return {
      init(c: PropContext): void {
        ctx = c;
        parent = c.stage ?? c.scene;
        const glowTex = glowTexture();
        const sparkTex = sparkTexture();
        const skin = mangoSkinTexture();
        const R = MANGO_TARGET.r;

        // ── The mango shape: plump, a little kidney-shaped, a beak low on one side. ──
        mangoGeo = new THREE.SphereGeometry(1, 28, 20);
        {
          const pos = mangoGeo.attributes.position as THREE.BufferAttribute;
          const p = new THREE.Vector3();
          for (let i = 0; i < pos.count; i += 1) {
            p.fromBufferAttribute(pos, i);
            // Broad shoulder at the top, narrower toward the bottom, the beak toward +x low down.
            const shoulder = 1 + 0.08 * p.y;
            p.x *= 0.8 * shoulder;
            p.z *= 0.72 * shoulder;
            if (p.y < -0.2) p.x += 0.12 * (-p.y - 0.2) * (p.x > 0 ? 1 : 0.3);
            pos.setXYZ(i, p.x, p.y, p.z);
          }
          mangoGeo.computeVertexNormals();
        }

        // ── The twig with its leaves and the stem, from the limb's tip down to the mango. ──
        const twigGroup = new THREE.Group();
        twig = twigGroup;
        const T = MANGO_TARGET;
        const L = MANGO_ORCHARD.limbTip;
        const stemTop = new THREE.Vector3(T.x - 0.02, T.y + R * 2.6, T.z - 0.01);
        const twigCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(L.x, L.y, L.z), new THREE.Vector3(L.x * 0.5, L.y - 0.1, (L.z + T.z) / 2), stemTop,
        ]);
        twig.add(new THREE.Mesh(new THREE.TubeGeometry(twigCurve, 12, 0.011, 6, false), new THREE.MeshStandardMaterial({ fog: false, color: 0x5b3f26, roughness: 0.9 })));
        const stemCurve = new THREE.CatmullRomCurve3([stemTop, new THREE.Vector3(T.x + 0.008, T.y + R * 1.6, T.z), new THREE.Vector3(T.x + 0.002, T.y + R * 0.92, T.z)]);
        const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 10, 0.0045, 6, false), new THREE.MeshStandardMaterial({ fog: false, color: 0x4c5a24, roughness: 0.8 }));
        stem.name = 'mango-stem';
        twig.add(stem);
        const leafCols = [LEAF, LEAF_LIGHT, LEAF, LEAF_COPPER, LEAF_LIGHT];
        leafCols.forEach((col, i) => {
          const lt = leafTexture(col);
          const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.075), new THREE.MeshBasicMaterial({
            map: lt ?? undefined, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, fog: false, color: 0xd0d0c8, opacity: lt ? 1 : 0,
          }));
          lm.geometry.translate(0.1, 0, 0);
          lm.position.copy(stemTop).add(new THREE.Vector3(0, 0.01, 0));
          lm.rotation.set(0.3, (i - 2) * 0.5, -0.4 - i * 0.55);
          twigGroup.add(lm);
        });
        add(twigGroup);

        target = new THREE.Mesh(mangoGeo, mangoMat(skin));
        target.renderOrder = 3;
        add(target);
        halo = sprite(glowTex, 0xffd66e, 2);
        rays = sprite(raysTexture(), 0xffebaa, 2);
        reachRing = sprite(reachRingTexture(), 0xfff0c8, 4);

        held = new THREE.Mesh(mangoGeo, mangoMat(skin));
        held.renderOrder = 3;
        held.visible = false;
        add(held);
        heldGlow = sprite(glowTex, 0xffdc6e, 5);

        // ── Sparks (pluck and golden), flying leaves (pluck), dust (landing). ──
        for (let i = 0; i < 24; i += 1) sparks.push(sprite(sparkTex, i % 3 === 0 ? 0xffffff : MANGO_GOLD, 8));
        [LEAF, LEAF_LIGHT, LEAF_COPPER, LEAF, LEAF_LIGHT, LEAF].forEach((col) => {
          const lt = leafTexture(col);
          const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.034), new THREE.MeshBasicMaterial({
            map: lt ?? undefined, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, opacity: 0, color: 0xd8d8d0,
          }));
          lm.renderOrder = 7;
          add(lm);
          flyLeaves.push(lm);
        });
        for (let i = 0; i < 12; i += 1) dust.push(sprite(glowTex, i % 2 ? 0xc48056 : 0xe2b88c, 1, false));

        // ── Her shadow on the earth. ──
        const shCanvas = canvas(128, 64);
        let shTex: THREE.CanvasTexture | null = null;
        if (shCanvas) {
          const { c: cc, g } = shCanvas;
          const grad = g.createRadialGradient(64, 32, 2, 64, 32, 62);
          grad.addColorStop(0, 'rgba(50,18,6,0.65)');
          grad.addColorStop(1, 'rgba(50,18,6,0)');
          g.fillStyle = grad;
          g.scale(1, 0.5);
          g.beginPath();
          g.arc(64, 64, 62, 0, Math.PI * 2);
          g.fill();
          shTex = texture(cc);
        }
        shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
          map: shTex ?? undefined, transparent: true, opacity: shTex ? 0.8 : 0, depthWrite: false, fog: false,
        }));
        shadow.renderOrder = 0;
        add(shadow);

        // ── The ring of stillness. ──
        ringBase = new THREE.Mesh(
          new THREE.RingGeometry(MANGO_RING.r - 0.008, MANGO_RING.r + 0.008, 96).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0xfff0d2, transparent: true, opacity: 0, depthWrite: false, fog: false }),
        );
        ringBase.renderOrder = 1;
        add(ringBase);
        const segGeo = new THREE.PlaneGeometry((MANGO_RING.r * Math.PI * 2) / RING_SEGMENTS * 1.1, 0.024);
        for (let i = 0; i < RING_SEGMENTS; i += 1) {
          const seg = new THREE.Mesh(segGeo, new THREE.MeshBasicMaterial({
            color: MANGO_GOLD, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
          }));
          seg.renderOrder = 2;
          add(seg);
          ring.push(seg);
        }
        ringFlash = new THREE.Mesh(
          new THREE.RingGeometry(MANGO_RING.r - 0.03, MANGO_RING.r + 0.06, 96).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: MANGO_GOLD, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
        );
        ringFlash.renderOrder = 2;
        add(ringFlash);
        for (let i = 0; i < 8; i += 1) {
          const lt = leafTexture(i % 2 ? LEAF_LIGHT : LEAF);
          const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.026), new THREE.MeshBasicMaterial({
            map: lt ?? undefined, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, opacity: 0, color: 0xe0e0d8,
          }));
          lm.geometry.translate(0.035, 0, 0);
          lm.renderOrder = 3;
          add(lm);
          ringLeaves.push(lm);
        }

        // ── The bamboo gauge: a pole on the earth, nodes, the basket mark, the rider. ──
        gauge = new THREE.Group();
        const top = MANGO_RIG.hipY + 0.05;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, top, 12), new THREE.MeshStandardMaterial({ fog: false, color: BAMBOO, roughness: 0.55 }));
        pole.position.y = top / 2;
        gauge.add(pole);
        for (let i = 1; i < 5; i += 1) {
          const node = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12), new THREE.MeshStandardMaterial({ fog: false, color: BAMBOO_DARK, roughness: 0.6 }));
          node.position.y = (top * i) / 5;
          gauge.add(node);
        }
        const markY = MANGO_RIG.hipY - BASKET_DEPTH * (MANGO_RIG.hipY - MANGO_RIG.kneeY);
        gaugeMark = [];
        for (let i = 0; i < 5; i += 1) {
          const d = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.01), new THREE.MeshBasicMaterial({ color: 0xfff6e1, fog: false, transparent: true }));
          d.position.set(-0.1 + i * 0.05, markY, 0.03);
          gauge.add(d);
          gaugeMark.push(d);
        }
        const mini = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.035, 14, 1, true), new THREE.MeshStandardMaterial({
          fog: false, map: weaveTexture() ?? undefined, color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8,
        }));
        mini.position.set(0.15, markY - 0.002, 0.03);
        gauge.add(mini);
        gaugeRider = new THREE.Mesh(mangoGeo, mangoMat(skin));
        gaugeRider.scale.setScalar(0.03);
        gauge.add(gaugeRider);
        gauge.visible = false;
        add(gauge);
        riderGlow = sprite(glowTex, 0xffd25a, 5);

        // ── The basket: woven bamboo, flared, a rim, straw inside, mangoes on the straw. ──
        basket = new THREE.Group();
        const B = MANGO_BASKET;
        const weave = weaveTexture();
        if (weave) {
          weave.wrapS = THREE.RepeatWrapping;
          weave.repeat.set(3, 1);
        }
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(B.r, B.r * 0.78, B.h, 28, 1, true), new THREE.MeshStandardMaterial({
          fog: false, map: weave ?? undefined, color: weave ? 0xffffff : BAMBOO, side: THREE.DoubleSide, roughness: 0.85,
        }));
        wall.position.y = B.h / 2;
        basket.add(wall);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(B.r, 0.014, 8, 32), new THREE.MeshStandardMaterial({ fog: false, color: BAMBOO_DARK, roughness: 0.7 }));
        rim.rotation.x = Math.PI / 2;
        rim.position.y = B.h;
        basket.add(rim);
        const floorDisc = new THREE.Mesh(new THREE.CircleGeometry(B.r * 0.78, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ fog: false, color: BAMBOO_DARK }));
        floorDisc.position.y = 0.004;
        basket.add(floorDisc);
        const straw = new THREE.Mesh(new THREE.CircleGeometry(B.r * 0.95, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
          fog: false, map: strawTexture() ?? undefined, color: 0xffffff, roughness: 1,
        }));
        straw.position.y = B.h * 0.62;
        basket.add(straw);
        // Straw ends sticking up past the rim.
        for (let i = 0; i < 26; i += 1) {
          const a = (i / 26) * Math.PI * 2;
          const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.06, 4), new THREE.MeshStandardMaterial({ fog: false, color: STRAW }));
          s.position.set(Math.cos(a) * B.r * 0.92, B.h + 0.01, Math.sin(a) * B.r * 0.92);
          s.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
          basket.add(s);
        }
        // Where the mangoes come to rest, on the straw: three side by side,
        // then a fourth, then more on top of them.
        const rest = [
          [-0.06, 0.02, 0.4, 0], [0.07, -0.03, -0.5, 0], [0.0, 0.07, 1.2, 0], [0.01, -0.09, 2.0, 0],
          [0.0, 0.0, 0.7, 1], [0.08, 0.05, -1.1, 0.8], [-0.08, -0.05, 2.6, 0.8], [0.02, 0.02, -0.2, 1.7],
        ];
        for (let i = 0; i < Math.min(rest.length, REPS.length); i += 1) {
          const mm = new THREE.Mesh(mangoGeo, mangoMat(skin));
          mm.scale.setScalar(R);
          mm.position.set(rest[i][0], B.h * 0.62 + R * (0.7 + rest[i][3] * 0.95), rest[i][1]);
          mm.rotation.set(Math.PI / 2.4, rest[i][2], 0);
          mm.visible = false;
          mm.userData.rest = mm.position.clone();
          basket.add(mm);
          basketMangoes.push(mm);
        }
        add(basket);
        basketGlow = sprite(glowTex, 0xffd25a, 4);

        // ── The ending's shower of marigold petals and leaves. ──
        const petal = canvas(32, 32);
        let petalTex: THREE.CanvasTexture | null = null;
        if (petal) {
          const { c: pc, g } = petal;
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.ellipse(16, 16, 14, 7, 0, 0, Math.PI * 2);
          g.fill();
          petalTex = texture(pc);
        }
        for (let i = 0; i < 40; i += 1) {
          const col = i % 3 === 0 ? LEAF_LIGHT : i % 3 === 1 ? MANGO_SAFFRON : '#F7C948';
          const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshBasicMaterial({
            map: petalTex ?? undefined, color: col, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, opacity: 0,
          }));
          pm.renderOrder = 9;
          add(pm);
          shower.push(pm);
        }

        // ── Level 3: leaves torn off by the wind, and the rain. ──
        if (spec.storm) {
          const windCols = [LEAF, LEAF_LIGHT, LEAF_COPPER, LEAF];
          const windTex = windCols.map((col) => leafTexture(col));
          for (let i = 0; i < 18; i += 1) {
            const lt = windTex[i % windTex.length];
            const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.042), new THREE.MeshBasicMaterial({
              map: lt ?? undefined, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, fog: false, color: 0xd0d0c8, opacity: lt ? 1 : 0,
            }));
            lm.visible = false;
            add(lm);
            windLeaves.push(lm);
          }
          const rainMat = new THREE.MeshBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
          const rainGeo = new THREE.PlaneGeometry(0.006, 0.22);
          for (let i = 0; i < 220; i += 1) {
            const d = new THREE.Mesh(rainGeo, rainMat);
            d.renderOrder = 8;
            d.visible = false;
            add(d);
            rain.push(d);
          }
        }

        // ── The caption card. ──
        for (const slot of SLOTS) {
          const k = canvas(CARD_W, CARD_H);
          if (!k) { captionTex.set(slot, null); continue; }
          drawCard(k.g, slot.cap, slot.story);
          captionTex.set(slot, texture(k.c));
        }
        caption = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false, opacity: 0 }));
        caption.renderOrder = 10;
        add(caption);

        layout();
        // Measured once: the next frame poses her for its own time.
        releaseRoom = REPS.map((rp) => {
          c.poseAt(rp.release);
          return toRoom(heldAt(new THREE.Vector3()), new THREE.Vector3());
        });
      },

      update(f: PropFrame): void {
        if (!ctx || !mangoGeo) return;
        const t = f.tMs;
        const m = metre();
        const R = MANGO_TARGET.r;
        const r = repAt(t);

        // ── The hanging mango: from its glow until the pluck; the twig springs back after. ──
        const T = MANGO_TARGET;
        let showTarget = false;
        let twigAlpha = 0;
        let grow = 0;
        if (r) {
          showTarget = t >= r.glow - 300 && t < r.pluck;
          grow = smooth((t - (r.glow - 300)) / 450);
          twigAlpha = t < r.pluck + 900 ? smooth((t - (r.glow - 400)) / 400) * (t > r.pluck ? 1 - smooth((t - r.pluck - 300) / 600) : 1) : 0;
        }
        const sway = Math.sin(t / 900) * 0.012;
        if (twig) {
          twig.visible = twigAlpha > 0.01;
          // After the pluck the twig springs up and settles.
          const spring = r && t > r.pluck ? Math.sin((t - r.pluck) / 70) * Math.exp(-(t - r.pluck) / 250) * 0.06 : 0;
          twig.rotation.set(spring, 0, sway * 0.4);
          twig.traverse((o) => {
            const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
            if (mat) { mat.transparent = true; mat.opacity = twigAlpha; }
            if (o.name === 'mango-stem') o.visible = showTarget;
          });
        }
        if (target) {
          target.visible = showTarget && grow > 0.01;
          room(T.x + sway, T.y, T.z, target.position);
          target.scale.setScalar(R * m * (0.6 + 0.4 * grow));
          target.rotation.set(0, 0.6, sway * 2);
        }
        const pulse = 0.5 + 0.5 * Math.sin(t / 380);
        const glowOn = showTarget ? grow : 0;
        if (halo) {
          room(T.x + sway, T.y, T.z, halo.position);
          const s = R * (5.6 + pulse) * m;
          halo.scale.set(s, s, 1);
          (halo.material as THREE.SpriteMaterial).opacity = glowOn * (0.55 + 0.25 * pulse);
        }
        if (rays) {
          room(T.x + sway, T.y, T.z, rays.position);
          const s = R * 5.4 * m;
          rays.scale.set(s, s, 1);
          (rays.material as THREE.SpriteMaterial).rotation = t / 4000;
          (rays.material as THREE.SpriteMaterial).opacity = glowOn * (0.45 + 0.2 * pulse);
        }
        if (reachRing) {
          room(T.x + sway, T.y, T.z, reachRing.position);
          const s = R * 3.2 * m;
          reachRing.scale.set(s, s, 1);
          (reachRing.material as THREE.SpriteMaterial).rotation = -t / 3000;
          (reachRing.material as THREE.SpriteMaterial).opacity = glowOn * (0.5 + 0.3 * pulse);
        }

        // ── The mango in her hands, gold after the hold; then into the basket. ──
        let heldOn = false;
        let gold = 0;
        if (r && t >= r.pluck && t < r.release) {
          heldOn = true;
          gold = clamp01((t - r.golden) / 400);
        }
        if (held && heldGlow) {
          held.visible = heldOn;
          if (heldOn) {
            heldAt(held.position);
            held.scale.setScalar(R * m);
            held.rotation.set(0.2, 0.5, 0.25);
            const mat = held.material as THREE.MeshStandardMaterial;
            mat.color.set(0xffffff).lerp(new THREE.Color(0xffeaa0), gold * 0.6);
            mat.emissiveIntensity = gold * (0.2 + 0.06 * Math.sin(t / 300));
            heldGlow.position.copy(held.position);
            const since = r ? t - r.golden : 0;
            const sz = R * m * (5 + (since > 0 && since < 600 ? 2.5 * (1 - since / 600) : 0));
            heldGlow.scale.set(sz, sz, 1);
            (heldGlow.material as THREE.SpriteMaterial).opacity = gold * (0.55 + 0.2 * Math.sin(t / 300));
          } else {
            (heldGlow.material as THREE.SpriteMaterial).opacity = 0;
          }
        }

        // ── The basket: mangoes that have landed in it, the one in flight, a bounce. ──
        if (basket) {
          let bounce = 0;
          REPS.forEach((rp, i) => {
            const mm = basketMangoes[i];
            if (!mm) return;
            const inFlight = t >= rp.release && t < rp.inBasket;
            mm.visible = t >= rp.inBasket || inFlight;
            const mat = mm.material as THREE.MeshStandardMaterial;
            mat.color.set(0xffeaa0);
            mat.emissiveIntensity = 0.18 + 0.05 * Math.sin(t / 400 + i);
            const rest = mm.userData.rest as THREE.Vector3;
            if (inFlight) {
              // A short arc from her hands (at the release) to its place on the straw.
              const u = (t - rp.release) / (rp.inBasket - rp.release);
              const from = releaseRoom[i] ?? _v.set(0, 1.2, 0.3);
              const to = new THREE.Vector3(MANGO_BASKET.x + rest.x, rest.y, MANGO_BASKET.z + rest.z);
              // Out in front of her forearm first, then down onto the straw.
              const x = from.x + (to.x - from.x) * u;
              const z = from.z + (to.z - from.z) * u + 0.2 * Math.sin(u * Math.PI);
              const y = from.y + (to.y - from.y) * u * u + 0.08 * Math.sin(u * Math.PI);
              // Into the basket's own frame (metres; it is not turned).
              mm.position.set(x - MANGO_BASKET.x, y, z - MANGO_BASKET.z);
            } else {
              mm.position.copy(rest);
            }
            if (t >= rp.inBasket && t < rp.inBasket + 400) bounce = Math.sin(((t - rp.inBasket) / 400) * Math.PI) * 0.05;
          });
          basket.scale.set(m * (1 + bounce * 0.4), m * (1 - bounce), m * (1 + bounce * 0.4));
          if (basketGlow) {
            const count = REPS.filter((rp) => t >= rp.inBasket).length;
            room(MANGO_BASKET.x, MANGO_BASKET.h + 0.05, MANGO_BASKET.z, basketGlow.position);
            const s = 0.55 * m;
            basketGlow.scale.set(s, s * 0.6, 1);
            (basketGlow.material as THREE.SpriteMaterial).opacity = count > 0 ? 0.18 + 0.06 * count + 0.05 * Math.sin(t / 500) : 0;
          }
        }

        // ── Sparks and leaves at the pluck; sparks round the mango at golden. ──
        let sparkUsed = 0;
        const burst = (centre: THREE.Vector3, since: number, life: number, n: number, speed: number, ringBurst: boolean): void => {
          for (let i = 0; i < n && sparkUsed < sparks.length; i += 1) {
            const s = sparks[sparkUsed++];
            const u = since / life;
            const a = ringBurst ? (i / n) * Math.PI * 2 : seeded(i * 7 + 3) * Math.PI * 2;
            const sp = speed * (ringBurst ? 1 : 0.5 + seeded(i * 11) * 0.9);
            const d = sp * (since / 1000);
            s.position.set(centre.x + Math.cos(a) * d * m, centre.y + Math.sin(a) * d * m - (ringBurst ? 0 : 0.3 * (since / 1000) ** 2 * m), centre.z + 0.02 * m);
            const sz = (0.035 + seeded(i) * 0.02) * m * (1 - u * 0.5);
            s.scale.set(sz, sz, 1);
            (s.material as THREE.SpriteMaterial).opacity = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
          }
        };
        if (r && t >= r.pluck && t < r.pluck + 900) burst(room(T.x, T.y, T.z, _v), t - r.pluck, 900, 16, 0.55, false);
        if (r && held && t >= r.golden && t < r.golden + 1000) burst(held.position.clone(), t - r.golden, 1000, 22 - Math.min(6, sparkUsed), 0.32, true);
        for (let i = sparkUsed; i < sparks.length; i += 1) (sparks[i].material as THREE.SpriteMaterial).opacity = 0;
        flyLeaves.forEach((lf, i) => {
          const mat = lf.material as THREE.MeshBasicMaterial;
          if (!r || t < r.pluck || t > r.pluck + 1600) { mat.opacity = 0; return; }
          const s = (t - r.pluck) / 1000;
          const a = seeded(i * 5 + 1) * Math.PI * 2;
          const vx = Math.cos(a) * (0.25 + seeded(i) * 0.35);
          room(T.x + vx * s, T.y + 0.12 + (0.2 + seeded(i + 2) * 0.2) * s - 0.6 * s * s, T.z + 0.05, lf.position);
          lf.rotation.set(s * 3 + i, s * 5 * (seeded(i + 9) - 0.5), s * 6 + i);
          lf.scale.setScalar(m);
          const u = s / 1.6;
          mat.opacity = u < 0.1 ? u / 0.1 : 1 - u;
        });

        // ── Dust at her feet on landing. ──
        boneAt('Bip01_L_Toe0', _a);
        boneAt('Bip01_R_Toe0', _b);
        const feetMid = _c.copy(_a).add(_b).multiplyScalar(0.5);
        dust.forEach((d, i) => {
          const mat = d.material as THREE.SpriteMaterial;
          if (!r || t < r.touch || t > r.touch + 1100) { mat.opacity = 0; return; }
          const s = (t - r.touch) / 1000;
          const side = i % 2 === 0 ? 1 : -1;
          const fl = toRoom(feetMid, _d);
          room(side * (0.08 + (0.2 + seeded(i) * 0.3) * s), 0.03 + (0.05 + seeded(i + 1) * 0.1) * s, fl.z + (seeded(i + 2) - 0.5) * 0.15, d.position);
          const sz = (0.06 + seeded(i + 3) * 0.06) * (1 + s * 1.6) * m;
          d.scale.set(sz, sz * 0.7, 1);
          const u = s / 1.1;
          mat.opacity = (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85) * 0.45;
        });

        // ── Her shadow: under her feet, smaller and fainter as she leaves the floor. ──
        if (shadow) {
          const ft = toRoom(feetMid, _d);
          const lift = Math.max(0, ft.y - 0.01);
          room(0, 0.003, MANGO_RIG.ankleZ + 0.02, shadow.position);
          const k = 1 / (1 + lift * 3);
          shadow.scale.set(0.62 * m * k, 1, 0.42 * m * k);
          (shadow.material as THREE.MeshBasicMaterial).opacity = 0.8 * k;
        }

        // ── The ring of stillness: from the landing, filling over the two-second hold. ──
        let fill = 0;
        let ringA = 0;
        let flash = 0;
        if (r && t >= r.touch && t < r.golden + 900) {
          ringA = span(t, r.touch, r.golden + 900, 200);
          fill = clamp01((t - r.land) / (r.golden - r.land));
          if (t > r.golden) flash = 1 - clamp01((t - r.golden) / 700);
        }
        if (ringBase) (ringBase.material as THREE.MeshBasicMaterial).opacity = ringA * 0.4;
        ring.forEach((seg, i) => {
          const on = fill > 0 && i / RING_SEGMENTS <= fill;
          (seg.material as THREE.MeshBasicMaterial).opacity = on ? ringA * (0.7 + 0.3 * flash) : 0;
        });
        if (ringFlash) (ringFlash.material as THREE.MeshBasicMaterial).opacity = flash * 0.6 * ringA;
        ringLeaves.forEach((lf, i) => {
          const mat = lf.material as THREE.MeshBasicMaterial;
          const at = (i + 0.5) / 8;
          const shown = fill >= at ? smooth((fill - at) * 6) : 0;
          mat.opacity = shown * ringA;
          const a = -Math.PI / 2 + Math.PI * 2 * at;
          room(Math.cos(a) * MANGO_RING.r, 0.012, MANGO_RING.z + Math.sin(a) * MANGO_RING.r, lf.position);
          lf.rotation.set(-Math.PI / 2 + 0.5, 0, -a + 0.6 + Math.sin(t / 500 + i) * 0.1);
          lf.scale.setScalar(m * (0.4 + 0.6 * shown));
        });

        // ── The bamboo gauge, in the squat. ──
        if (gauge && gaugeRider && riderGlow) {
          let gA = 0;
          let reached = false;
          let flashG = 0;
          if (r) {
            gA = span(t, r.squatCue - 150, r.stood + 400, 250);
            const depth = mangoDepthOf(mangoSquatAt(tl, t));
            const at = BASKET_AT[r.index];
            reached = t >= at && t <= r.stood + 400;
            if (t >= at && t < at + 600) flashG = 1 - (t - at) / 600;
            // The rider: at her hips' depth, along the pole between standing hips and below the knees.
            const span01 = Math.max(0, Math.min(1.15, depth));
            gaugeRider.position.set(0, MANGO_RIG.hipY - span01 * (MANGO_RIG.hipY - MANGO_RIG.kneeY), 0.04);
          }
          gauge.visible = gA > 0.01;
          gaugeMark.forEach((d) => {
            const mat = d.material as THREE.MeshBasicMaterial;
            mat.color.set(flashG > 0 || reached ? MANGO_GOLD : 0xfff6e1);
            mat.opacity = gA;
          });
          const rm = gaugeRider.material as THREE.MeshStandardMaterial;
          rm.emissiveIntensity = reached ? 0.5 : 0;
          gauge.traverse((o) => {
            const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
            if (mat) { mat.transparent = true; mat.opacity = gA; }
          });
          gaugeRider.updateWorldMatrix(true, false);
          gaugeRider.getWorldPosition(riderGlow.position);
          if (parent && parent !== ctx.scene) parent.worldToLocal(riderGlow.position);
          const s = 0.16 * m;
          riderGlow.scale.set(s, s, 1);
          (riderGlow.material as THREE.SpriteMaterial).opacity = gA * (reached ? 0.6 : 0) + flashG * 0.4;
        }

        // ── Grandfather: raises his hand for each golden mango, and at the end; nods. ──
        let raise = 0;
        let nod = 0;
        for (const rp of REPS) {
          raise = Math.max(raise, span(t, rp.golden + 100, rp.golden + 1700, 350));
          if (t >= rp.golden + 150 && t < rp.golden + 1050) nod = Math.sin(((t - rp.golden - 150) / 900) * Math.PI);
        }
        // Level 3 ends in the rain: he swings his umbrella up instead and opens it over his head.
        if (!spec.storm) raise = Math.max(raise, span(t, ENDING.from + 200, ENDING.to + 2000, 500));
        if (t >= ENDING.from + 300 && t < ENDING.from + 1300) nod = Math.sin(((t - ENDING.from - 300) / 1000) * Math.PI);
        const arm = ctx.scene.getObjectByName(MANGO_PIVOTS.gfArm);
        const hold = spec.storm ? smooth((t - ENDING.from - 400) / 800) : 0;
        if (arm) {
          // Forward and up, a little out: an open palm raised in blessing. Or, at
          // Level 3's end, the forearm forward holding the umbrella's cane.
          arm.rotation.set(-2.5 * smooth(raise) - UMBRELLA_ARM * hold, 0, -0.1 - 0.35 * smooth(raise));
        }
        if (spec.storm) {
          const umb = ctx.scene.getObjectByName(MANGO_PIVOTS.umbrella);
          // Hanging tip-down from his hand, then swung up over his head, leaning back a little.
          if (umb) umb.rotation.x = Math.PI + (UMBRELLA_UP + UMBRELLA_ARM - Math.PI) * hold;
          const canopy = ctx.scene.getObjectByName(MANGO_PIVOTS.umbrellaCanopy);
          if (canopy) {
            const open = smooth((t - ENDING.from - 1250) / 700);
            canopy.scale.set(0.07 + 0.93 * open, 2.9 - 1.9 * open, 0.07 + 0.93 * open);
          }
        }
        const head = ctx.scene.getObjectByName(MANGO_PIVOTS.gfHead);
        if (head) head.rotation.x = nod * 0.28;

        // ── The monkeys watch each jump: heads turned to her, tipped up as she rises. ──
        for (let i = 0; i < 2; i += 1) {
          const h = ctx.scene.getObjectByName(MANGO_PIVOTS.monkeyHead(i));
          if (!h) continue;
          let look = 0;
          for (const rp of REPS) look = Math.max(look, span(t, rp.glow + 300 + i * 150, rp.land + 600, 300));
          // Level 3: the second one looks up at the sky between her jumps.
          const sky = spec.storm && i === 1 ? 0.55 * (1 - look) : 0;
          h.rotation.set(-0.35 * look - sky, 0.25 + 0.35 * look - 0.2 * sky + 0.05 * Math.sin(t / 700 + i * 2), 0);
        }

        // ── Level 2: the creeper on the heavy bough, and the troop gathering on the wall. ──
        if (spec.bough) {
          const C = boughMotion;
          const creeper = ctx.scene.getObjectByName(MANGO_PIVOTS.creeper);
          if (creeper) {
            const creep = track(C.creep, t);
            const moving = C.creep.some(([t1], k) => k > 0 && t > C.creep[k - 1][0] && t < t1 && C.creep[k - 1][1] !== C.creep[k][1]);
            // A golden landing sends it scrambling back along the bough, and it edges in again.
            let back = 0;
            let hop = 0;
            for (const rp of REPS) {
              const s = (t - rp.golden) / 1200;
              if (s < 0 || s > 1) continue;
              back = s < 0.4 ? Math.sin((s / 0.4) * (Math.PI / 2)) : 1 - smooth((s - 0.4) / 0.6);
              hop = s < 0.4 ? Math.sin((s / 0.4) * Math.PI) : 0;
            }
            const u = MANGO_CREEP.from + (MANGO_CREEP.to - MANGO_CREEP.from) * creep - (0.15 * back) / C.length;
            mangoBoughTop(u, creeper.position);
            creeper.position.y += 0.1 * hop + (moving ? 0.012 * Math.abs(Math.sin(t / 130)) : 0);
            const tan = C.curve.getTangentAt(Math.max(0, Math.min(1, u)), _v);
            creeper.rotation.set(0, Math.atan2(-tan.z, tan.x), Math.atan2(tan.y, Math.hypot(tan.x, tan.z)) + (moving ? 0.05 * Math.sin(t / 130) : 0) + 0.25 * hop);
            const head = ctx.scene.getObjectByName(MANGO_PIVOTS.creeperHead);
            if (head) {
              // Watching her (her head, or the mango in her hands), in the creeper's own frame.
              creeper.updateMatrix();
              _w.set(0, 1.55, 0.15).sub(creeper.position).applyQuaternion(creeper.quaternion.clone().invert());
              head.rotation.order = 'YXZ';
              head.rotation.set(Math.atan2(-_w.y, Math.hypot(_w.x, _w.z)) * 0.8, Math.atan2(_w.x, _w.z), 0);
            }
          }
          MANGO_TROOP.forEach((_, i) => {
            const g = ctx?.scene.getObjectByName(MANGO_PIVOTS.troop(i));
            if (!g) return;
            const at = C.troopAt[i];
            g.visible = t >= at;
            if (g.userData.baseZ === undefined) g.userData.baseZ = g.position.z;
            // Climbing up over the wall from behind.
            const e = smooth((t - at) / 900);
            g.position.y = (g.userData.baseY as number) - 0.28 * (1 - e);
            g.position.z = (g.userData.baseZ as number) - 0.22 * (1 - e);
            const h = ctx?.scene.getObjectByName(MANGO_PIVOTS.troopHead(i));
            if (h) {
              let look = 0;
              for (const rp of REPS) look = Math.max(look, span(t, rp.glow + 400 + i * 120, rp.land + 600, 300));
              h.rotation.set(-0.35 * look, 0.2 + 0.3 * look + 0.06 * Math.sin(t / 650 + i), 0);
            }
          });
        }

        // ── Level 3: the storm follows the harvest; the tree empties; the wind; the rain. ──
        if (spec.storm) {
          const progress = track(stormKeys, t);
          const sheet = ctx.scene.getObjectByName(MANGO_PIVOTS.storm);
          if (sheet) {
            // The clouds part for a moment on each golden landing.
            let part = 0;
            for (const rp of REPS) part = Math.max(part, span(t, rp.golden, rp.golden + 1600, 450));
            sheet.userData.progress = progress;
            sheet.userData.part = part;
            sheet.userData.flash = lightningAt(t) * smooth((progress - 0.2) / 0.2);
          }
          MANGO_TREE_FRUIT.forEach((_, i) => {
            const fr = ctx?.scene.getObjectByName(MANGO_PIVOTS.treeFruit(i));
            if (!fr) return;
            // The i-th mango leaves the tree with the (i+1)-th jump: it shrinks away into the leaves.
            const off = i < REPS.length ? smooth((t - REPS[i].takeoff) / 350) : 0;
            fr.visible = off < 0.99;
            fr.scale.setScalar(Math.max(0.01, 1 - off));
            // The wind sways the rest on their stalks.
            fr.rotation.z = Math.sin(t / 620 + i * 1.7) * 0.06 * (0.4 + progress);
          });
          // Leaves torn off and blown across behind her, more of them as the storm comes in.
          windLeaves.forEach((lf, i) => {
            const live = i / windLeaves.length < 0.25 + 0.75 * progress;
            const period = 3400 + seeded(i + 80) * 2200;
            const s = ((t + seeded(i + 81) * period) % period) / period;
            lf.visible = live;
            if (!lf.visible) return;
            const y0 = 0.5 + seeded(i + 82) * 1.9;
            room(-2.4 + 4.8 * s, y0 + 0.25 * Math.sin(s * Math.PI * 3 + i) - 0.3 * s, -0.55 - seeded(i + 83) * 1.0, lf.position);
            lf.rotation.set(t / 260 + i, t / 330 + i * 2, t / 210 + i);
            lf.scale.setScalar(m);
          });
          // The rain: from the ending it sweeps in from the sea (the reader's left), soft and steady.
          const rainOn = t - ENDING.from - 300;
          rain.forEach((d, i) => {
            const x = -2.3 + seeded(i + 200) * 4.6;
            const front = -2.6 + (rainOn / 1000) * 3.2;
            d.visible = rainOn > 0 && x < front;
            if (!d.visible) return;
            const fall = 5.5 + seeded(i + 201) * 1.5;
            const h = 3.0;
            const y = h - (((t / 1000) * fall + seeded(i + 202) * h) % h);
            room(x - (0.08 * (h - y)) / h, y, -1.7 + seeded(i + 203) * 2.4, d.position);
            d.rotation.set(0, 0, -0.06);
            d.scale.setScalar(m);
          });
          if (rain.length) (rain[0].material as THREE.MeshBasicMaterial).opacity = 0.38 * smooth(rainOn / 900);
        }

        // ── The ending's shower (Levels 1 and 2; Level 3 ends in rain). ──
        shower.forEach((p, i) => {
          const mat = p.material as THREE.MeshBasicMaterial;
          if (spec.storm) { mat.opacity = 0; return; }
          const born = ENDING.from + seeded(i + 40) * 1600;
          if (t < born) { mat.opacity = 0; return; }
          const s = (t - born) / 1000;
          const life = 4.2;
          if (s > life) { mat.opacity = 0; return; }
          const x0 = -1.6 + seeded(i + 41) * 3.2;
          room(x0 + Math.sin(s * 1.3 + i) * 0.15, 2.9 - s * (0.45 + seeded(i + 42) * 0.25), -0.6 + seeded(i + 43) * 1.2, p.position);
          p.rotation.set(s * 2 + i, s * 1.5, s * 3 + i);
          p.scale.setScalar(m);
          const u = s / life;
          mat.opacity = u < 0.1 ? u / 0.1 : u > 0.8 ? (1 - u) / 0.2 : 1;
        });

        // ── The caption card: story cards centred over her, cues to the side. ──
        if (caption) {
          let best: CaptionSlot | null = null;
          let alpha = 0;
          for (const slot of SLOTS) {
            const a = span(t, slot.from, slot.to, 220);
            if (a > alpha) { alpha = a; best = slot; }
          }
          const mat = caption.material as THREE.SpriteMaterial;
          if (best) {
            const tex = captionTex.get(best) ?? null;
            if (tex && mat.map !== tex) { mat.map = tex; mat.needsUpdate = true; }
          }
          mat.opacity = alpha;
          // Above the hanging mango's glow while it hangs; lower otherwise, so the
          // squat card's push-in never carries a card into the header.
          const high = r !== null && t >= r.glow - 400 && t < r.pluck + 200;
          if (best?.story) {
            room(0, 2.28 + 0.03 * alpha, 0.3, caption.position);
            caption.scale.set(1.5 * m, 1.5 * m * (CARD_H / CARD_W), 1);
          } else {
            room(0, (high ? 2.47 : 2.3) + 0.02 * alpha, 0.1, caption.position);
            caption.scale.set(1.12 * m, 1.12 * m * (CARD_H / CARD_W), 1);
          }
        }

      },

      resize(): void {
        layout();
      },
    };
  };
}

/** [t, value] keys, smooth between them, held at the ends. */
function track(keys: readonly (readonly [number, number])[], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      return v0 + (v1 - v0) * smooth((t - t0) / Math.max(1, t1 - t0));
    }
  }
  return keys[keys.length - 1][1];
}

/**
 * The heavy bough's monkeys on a timeline, as the activity moves them
 * (`shared/mango-heavy-bough.tsx`): for mango k of n the creeper has come
 * (k-1)/(n-1) of its way and (k-1)/(n-1) x 3 of the troop (rounded up, at
 * most three) have arrived; after a clean harvest the creeper backs off to
 * -0.15. Each step happens in the breath before that mango (2.6 s), so it
 * creeps while she rests, never while she jumps.
 */
function boughMotionOf(tl: MangoTimeline): { creep: [number, number][]; troopAt: number[]; curve: typeof MANGO_BOUGH_CURVE; length: number } {
  const reps = tl.reps;
  const n = reps.length;
  const progress = (i: number): number => (n > 1 ? i / (n - 1) : 0);
  const stepAt = (i: number): number => (i === 0 ? reps[0].glow - 2600 : reps[i - 1].stood + 300);
  const creep: [number, number][] = [[0, 0]];
  for (let i = 1; i < n; i += 1) creep.push([stepAt(i), progress(i - 1)], [stepAt(i) + 2600, progress(i)]);
  creep.push([tl.ending.from, progress(n - 1)], [tl.ending.from + 2600, -0.15]);
  const troopAt = [1, 2, 3].map((k) => {
    for (let i = 0; i < n; i += 1) if (Math.min(3, Math.ceil(progress(i) * 3 - 0.01)) >= k) return stepAt(i);
    return tl.ending.from;
  });
  return { creep, troopAt, curve: MANGO_BOUGH_CURVE, length: MANGO_BOUGH_CURVE.getLength() };
}

/** When the hips first reach the basket mark in rep `r`'s squat (the engine's `basket` event). */
function basketReachedAt(tl: MangoTimeline, r: MangoRep): number {
  for (let t = r.downFrom; t <= r.downTo; t += 10) if (mangoDepthOf(mangoSquatAt(tl, t)) >= BASKET_DEPTH) return t;
  return r.downTo;
}

/**
 * Level 3: the arm's swing forward to hold the umbrella (the hand at chest
 * height in front of him), and the umbrella's lean back from upright, so the
 * canopy is over his head and his face shows under its front rim.
 */
const UMBRELLA_ARM = 1.0;
const UMBRELLA_UP = -0.5;

/**
 * The storm's progress on a timeline (`mango-storm.ts`'s `stormProgress`): one
 * more mango off the tree with each jump, so the bank rolls in a step after
 * each take-off, over 2.5 seconds; overhead (1) by the ending.
 */
function stormKeysOf(tl: MangoTimeline): [number, number][] {
  const n = tl.reps.length;
  const keys: [number, number][] = [[0, 0]];
  tl.reps.forEach((r, k) => keys.push([r.takeoff, k / n], [r.takeoff + 2500, (k + 1) / n]));
  return keys;
}

/** A soft glow of lightning deep in the clouds now and then (a double pulse every 7.3 s), 0..1. Never a flash across the screen. */
function lightningAt(t: number): number {
  const s = t % 7300;
  const pulse = (a: number, w: number): number => (s < a || s > a + w ? 0 : Math.sin(((s - a) / w) * Math.PI));
  return Math.max(pulse(0, 220), 0.7 * pulse(330, 160));
}
