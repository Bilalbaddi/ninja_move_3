/**
 * Kathak Chakkar Level 1's game elements around the demonstrator, in the
 * colours and shapes the activity draws them (`src/lib/kathak/kathak-fx.ts`,
 * `kathak-stage.tsx`; the brief's sections 5.2 and 9):
 *
 *   ALPANA      the painted floor circle she turns in: about a metre wide
 *               (1.2 LL), an ivory outer ring, a fine dotted ring and eight
 *               lotus petals in marigold and vermilion, a little uneven, like
 *               rice paste.
 *   BELLS       a strand of practice bells on a thin red cord round each
 *               ankle. A lifted foot's bells sparkle; on a steady finish both
 *               flash gold with a ring of tiny sparks.
 *   TURN TRAIL  a translucent golden ribbon round her hips, drawn following
 *               the turn's progress: a quarter of the ribbon per quarter turn.
 *   HOLD RING   during the three-second hold a ring of soft gold light fills
 *               clockwise round the alpana's edge, then flashes once.
 *   LAMPS       six brass diyas on a low carved plank; one lights (a 400 ms
 *               bloom, then a gentle flicker) for every steady finish.
 *   TABLA       the drum heads by the teacher glow on each stroke: three light
 *               strokes and the strong "go", the slow rhythm while she turns,
 *               the closing stroke; the teacher's hands play, the teacher and
 *               the classmates nod when a lamp lights.
 *   CAPTION     the cream caption card: `Left` / `Right` with its arrow while
 *               a call is up, `The first lamp is lit.` after the first steady
 *               finish, and the rest's quiet message, `Rest` / `Next: turn to
 *               your right`, with its progress bar.
 *
 * Every beat is read from the clip's own timeline (`KATHAK_TURNS`), so what
 * the reader sees lines up with what her body does.
 */

import * as THREE from 'three';

import type { PropContext, PropFrame, StagePropsFactory } from '../stage-props';
import {
  KATHAK_BEAT_MS, KATHAK_REST, KATHAK_RIG, KATHAK_TURNS, kathakBodyAt, type KathakTurn,
} from '../clips/kathak-chakkar-l1';
import { KATHAK_PIVOTS } from '../kathak-classroom';
import { KATHAK } from '@/lib/kathak/kathak-palette';

/** The alpana's radius, metres: 1.2 LL across (about the metre the brief asks for). */
export const KATHAK_ALPANA_RADIUS = 0.48;
/** The lamp plank's centre, metres in her start frame (in front of the circle, toward the reader). */
export const KATHAK_LAMPS = Object.freeze({ x: 0, z: 0.95, spacing: 0.17, count: 6 });

const CENTRE_Z = KATHAK_RIG.ankleZ;
const RING_SEGMENTS = 64;
const TRAIL_SEGMENTS = 72;
const BELLS = 8;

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

function seeded(i: number): number {
  const v = Math.sin(i * 91.345 + 12.17) * 24634.6345;
  return v - Math.floor(v);
}

/** The alpana, painted: outer ring, dotted ring, eight lotus petals, a small centre. */
export function alpanaTexture(): THREE.CanvasTexture | null {
  const k = canvas(1024, 1024);
  if (!k) return null;
  const { c, g } = k;
  const C = 512;
  const R = 500;
  g.clearRect(0, 0, 1024, 1024);
  const paste = (alpha: number, i: number): string => `rgba(246,235,221,${alpha * (0.82 + seeded(i) * 0.18)})`;
  // Outer ring: two strokes of rice paste.
  for (let s = 0; s < 3; s += 1) {
    g.strokeStyle = paste(0.9, s);
    g.lineWidth = 14 - s * 3;
    g.beginPath();
    g.arc(C, C, R - 14 - s * 2, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = paste(0.75, 9);
  g.lineWidth = 6;
  g.beginPath();
  g.arc(C, C, R - 46, 0, Math.PI * 2);
  g.stroke();
  // The fine dotted ring.
  for (let i = 0; i < 96; i += 1) {
    const a = (i / 96) * Math.PI * 2;
    g.fillStyle = paste(0.85, i + 20);
    g.beginPath();
    g.arc(C + Math.cos(a) * (R - 82), C + Math.sin(a) * (R - 82), 5 + seeded(i) * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  // Eight lotus petals, marigold edged in vermilion, between the rings.
  for (let p = 0; p < 8; p += 1) {
    const a = (p / 8) * Math.PI * 2 + Math.PI / 8;
    g.save();
    g.translate(C + Math.cos(a) * (R - 200), C + Math.sin(a) * (R - 200));
    g.rotate(a + Math.PI / 2);
    const petal = (w: number, h: number): void => {
      g.beginPath();
      g.moveTo(0, -h);
      g.bezierCurveTo(w, -h * 0.4, w, h * 0.6, 0, h);
      g.bezierCurveTo(-w, h * 0.6, -w, -h * 0.4, 0, -h);
    };
    g.fillStyle = `rgba(216,67,46,${0.85 + seeded(p) * 0.1})`;
    petal(52, 92);
    g.fill();
    g.fillStyle = `rgba(243,156,42,${0.9 + seeded(p + 3) * 0.1})`;
    petal(38, 74);
    g.fill();
    g.strokeStyle = paste(0.8, p + 40);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -60);
    g.lineTo(0, 60);
    g.stroke();
    g.restore();
    // A small dot between petals.
    const b = a + Math.PI / 8;
    g.fillStyle = paste(0.9, p + 60);
    g.beginPath();
    g.arc(C + Math.cos(b) * (R - 150), C + Math.sin(b) * (R - 150), 9, 0, Math.PI * 2);
    g.fill();
  }
  // Inner ring and a lotus centre under her feet, faint so the feet read.
  g.strokeStyle = paste(0.55, 77);
  g.lineWidth = 5;
  g.beginPath();
  g.arc(C, C, 200, 0, Math.PI * 2);
  g.stroke();
  // A soft paste texture: tiny uneven gaps.
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1400; i += 1) {
    g.fillStyle = `rgba(0,0,0,${0.08 + seeded(i + 500) * 0.25})`;
    g.beginPath();
    g.arc(seeded(i + 900) * 1024, seeded(i + 1300) * 1024, 1 + seeded(i + 1700) * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  return texture(c);
}

/** A soft round glow, for flames, halos, sparks and the drum heads. */
export function glowTexture(): THREE.CanvasTexture | null {
  const k = canvas(128, 128);
  if (!k) return null;
  const { c, g } = k;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}

/** A teardrop flame: white-gold core, orange edge. */
export function flameTexture(): THREE.CanvasTexture | null {
  const k = canvas(64, 128);
  if (!k) return null;
  const { c, g } = k;
  const drop = (w: number, top: number, bottom: number): void => {
    g.beginPath();
    g.moveTo(32, top);
    g.bezierCurveTo(32 + w, top + 40, 32 + w, bottom - 10, 32, bottom);
    g.bezierCurveTo(32 - w, bottom - 10, 32 - w, top + 40, 32, top);
  };
  g.fillStyle = 'rgba(255,140,40,0.9)';
  drop(22, 6, 124);
  g.fill();
  g.fillStyle = 'rgba(255,214,120,0.95)';
  drop(15, 30, 120);
  g.fill();
  g.fillStyle = 'rgba(255,250,228,1)';
  drop(8, 62, 116);
  g.fill();
  return texture(c);
}

/** The caption card variants, in the activity's own card style. */
export type Caption = 'left' | 'right' | 'firstLamp' | 'rest';
export function captionTexture(kind: Caption, restProgress = 0): THREE.CanvasTexture | null {
  const k = canvas(640, 236);
  if (!k) return null;
  const { c, g } = k;
  drawCaption(g, kind, restProgress);
  return texture(c);
}

/** The cream card with its brass border and lotus mark, on a 640 x 236 canvas; text is the caller's. */
export function drawCaptionCard(g: CanvasRenderingContext2D): void {
  const W = 640;
  const H = 236;
  g.clearRect(0, 0, W, H);
  const r = 20;
  const x = 10;
  const y = 10;
  const w = W - 20;
  const h = H - 20;
  const card = (): void => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  g.fillStyle = 'rgba(246,235,221,0.35)';
  g.fillRect(0, 0, 0, 0);
  card();
  const bg = g.createLinearGradient(0, y, 0, y + h * 1.4);
  bg.addColorStop(0, KATHAK.ivory);
  bg.addColorStop(1, KATHAK.sandstone);
  g.fillStyle = bg;
  g.fill();
  g.strokeStyle = KATHAK.brass;
  g.lineWidth = 3;
  g.stroke();
  // The lotus mark.
  g.save();
  g.translate(W / 2 - 22, 26);
  g.scale(2, 2);
  g.fillStyle = KATHAK.vermilion;
  g.beginPath();
  g.moveTo(11, 0);
  g.bezierCurveTo(13, 3, 13, 7, 11, 10);
  g.bezierCurveTo(9, 7, 9, 3, 11, 0);
  g.fill();
  g.fillStyle = KATHAK.marigold;
  g.beginPath();
  g.moveTo(11, 10);
  g.bezierCurveTo(7, 9, 4, 6, 2, 3);
  g.bezierCurveTo(6, 3, 9, 6, 11, 10);
  g.fill();
  g.beginPath();
  g.moveTo(11, 10);
  g.bezierCurveTo(15, 9, 18, 6, 20, 3);
  g.bezierCurveTo(16, 3, 13, 6, 11, 10);
  g.fill();
  g.restore();
}

export function drawCaption(g: CanvasRenderingContext2D, kind: Caption, restProgress: number): void {
  const W = 640;
  drawCaptionCard(g);
  g.fillStyle = KATHAK.maroon;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (kind === 'left' || kind === 'right') {
    const word = kind === 'left' ? 'Left' : 'Right';
    g.font = '600 76px Georgia, "Times New Roman", serif';
    const tw = g.measureText(word).width;
    g.fillText(word, W / 2 + (kind === 'left' ? 38 : -38), 136);
    // The curved arrow on the word's side, pointing that way (`kathak-stage.tsx`'s Arrow).
    g.save();
    const ax = kind === 'left' ? W / 2 + 38 - tw / 2 - 30 - 130 : W / 2 - 38 + tw / 2 + 30;
    g.translate(ax, 112);
    if (kind === 'right') { g.translate(130, 0); g.scale(-1, 1); }
    g.scale(2.4, 2.4);
    g.strokeStyle = KATHAK.maroon;
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(52, 11);
    g.bezierCurveTo(36, 4, 22, 4, 10, 11);
    g.stroke();
    g.beginPath();
    g.moveTo(14, 4);
    g.lineTo(6, 11);
    g.lineTo(14, 18);
    g.stroke();
    g.restore();
  } else if (kind === 'firstLamp') {
    g.font = '44px Georgia, "Times New Roman", serif';
    g.fillText('The first lamp is lit.', W / 2, 132);
  } else {
    g.font = '700 46px "Space Grotesk", system-ui, sans-serif';
    g.fillText('Rest', W / 2, 104);
    g.font = '30px "Space Grotesk", system-ui, sans-serif';
    g.globalAlpha = 0.85;
    g.fillText('Next: turn to your right', W / 2, 150);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(110,31,42,0.18)';
    g.fillRect(90, 184, W - 180, 10);
    g.fillStyle = KATHAK.maroon;
    g.fillRect(90, 184, (W - 180) * Math.max(0, Math.min(1, restProgress)), 10);
  }
}

const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};

/** Every drum stroke in the clip, ms: counts, "go", the rhythm while turning, the closing stroke. */
function strokeTimes(): { t: number; strong: boolean }[] {
  const out: { t: number; strong: boolean }[] = [];
  for (const turn of KATHAK_TURNS) {
    for (const s of turn.strokes) out.push({ t: s, strong: false });
    out.push({ t: turn.go, strong: true });
    // The slow rhythm while she turns (half beats, soft).
    for (let t = turn.go + KATHAK_BEAT_MS / 2; t < turn.arrive; t += KATHAK_BEAT_MS / 2) out.push({ t, strong: false });
    if (!turn.isReturn) out.push({ t: turn.closing, strong: true });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** The half turns that light a lamp, in order. */
const LIT: readonly KathakTurn[] = KATHAK_TURNS.filter((t) => !t.isReturn);

export function kathakChakkarL1StageProps(): StagePropsFactory {
  return () => {
    let ctx: PropContext | null = null;
    let parent: THREE.Object3D | null = null;
    const STROKES = strokeTimes();

    let alpana: THREE.Mesh | null = null;
    const ring: THREE.Mesh[] = [];
    let ringFlash: THREE.Mesh | null = null;
    const trail: THREE.Sprite[] = [];
    const bands: { group: THREE.Group; bells: THREE.Mesh[]; cord: THREE.Mesh; spark: THREE.Sprite }[] = [];
    const lamps: { flame: THREE.Sprite; halo: THREE.Sprite; group: THREE.Group }[] = [];
    let plank: THREE.Group | null = null;
    const drumGlow: { sprite: THREE.Sprite; name: string }[] = [];
    let caption: THREE.Sprite | null = null;
    const captionTex: Partial<Record<Caption, THREE.CanvasTexture | null>> = {};
    let restCanvas: { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null = null;
    let restTex: THREE.CanvasTexture | null = null;
    let lastRestStep = -1;
    let glowTex: THREE.CanvasTexture | null = null;

    const _v = new THREE.Vector3();
    const _w = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _up = new THREE.Vector3(0, 1, 0);

    /** Her start frame (metres) to the parent's space (stage space: the untilted world). */
    const room = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 => {
      if (!ctx) return into.set(0, 0, 0);
      return ctx.fromCamera(_w.set(x / KATHAK_RIG.height, y / KATHAK_RIG.height, z / KATHAK_RIG.height), into);
    };
    const metre = (): number => (ctx ? ctx.bodyHeight() / KATHAK_RIG.height : 1);
    /** A bone's position in the parent's space. */
    const boneAt = (name: string, into: THREE.Vector3): THREE.Vector3 => {
      const b = ctx?.bone(name);
      if (!b) return into.set(0, 0, 0);
      b.getWorldPosition(into);
      if (parent && parent !== ctx?.scene) parent.worldToLocal(into);
      return into;
    };

    const add = (o: THREE.Object3D): void => {
      parent?.add(o);
    };

    const sprite = (map: THREE.Texture | null, color: THREE.ColorRepresentation, order = 6, depthTest = false): THREE.Sprite => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: map ?? undefined, color, transparent: true, depthWrite: false, depthTest, fog: false,
        blending: THREE.AdditiveBlending, opacity: 0,
      }));
      s.renderOrder = order;
      add(s);
      return s;
    };

    const layout = (): void => {
      if (!ctx) return;
      const m = metre();
      if (alpana) {
        room(0, 0.003, CENTRE_Z, alpana.position);
        alpana.scale.set(KATHAK_ALPANA_RADIUS * 2 * m, 1, KATHAK_ALPANA_RADIUS * 2 * m);
      }
      // The hold ring, just outside the alpana's edge; clockwise seen from above starts at the back.
      ring.forEach((seg, i) => {
        const a0 = -Math.PI / 2 + (i / RING_SEGMENTS) * Math.PI * 2;
        room(Math.cos(a0) * (KATHAK_ALPANA_RADIUS + 0.025), 0.004, CENTRE_Z + Math.sin(a0) * (KATHAK_ALPANA_RADIUS + 0.025), seg.position);
        seg.rotation.set(-Math.PI / 2, 0, -a0 - Math.PI / 2);
        seg.scale.setScalar(m);
      });
      if (ringFlash) {
        room(0, 0.005, CENTRE_Z, ringFlash.position);
        ringFlash.scale.setScalar(m);
      }
      if (plank) {
        room(KATHAK_LAMPS.x, 0, KATHAK_LAMPS.z, plank.position);
        plank.scale.setScalar(m);
      }
      lamps.forEach((l, i) => {
        const x = KATHAK_LAMPS.x + (i - (KATHAK_LAMPS.count - 1) / 2) * KATHAK_LAMPS.spacing;
        room(x, 0.09, KATHAK_LAMPS.z + 0.03, l.flame.position);
        l.flame.scale.set(0.035 * m, 0.07 * m, 1);
        room(x, 0.075, KATHAK_LAMPS.z, l.halo.position);
        l.halo.scale.set(0.36 * m, 0.36 * m, 1);
      });
      if (caption) caption.scale.set(0.62 * m, 0.228 * m, 1);
    };

    return {
      init(c: PropContext): void {
        ctx = c;
        parent = c.stage ?? c.scene;
        glowTex = glowTexture();
        const flameTex = flameTexture();

        // The alpana, flat on the boards under her.
        const aTex = alpanaTexture();
        alpana = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
          map: aTex ?? undefined, transparent: true, opacity: aTex ? 0.95 : 0, depthWrite: false, fog: false,
        }));
        alpana.renderOrder = -1;
        add(alpana);

        // The hold ring: segments of an arc that fill clockwise.
        const segGeo = new THREE.PlaneGeometry(((KATHAK_ALPANA_RADIUS + 0.025) * Math.PI * 2) / RING_SEGMENTS * 1.08, 0.022);
        for (let i = 0; i < RING_SEGMENTS; i += 1) {
          const seg = new THREE.Mesh(segGeo, new THREE.MeshBasicMaterial({
            color: KATHAK.lampGold, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
          }));
          seg.renderOrder = 1;
          add(seg);
          ring.push(seg);
        }
        ringFlash = new THREE.Mesh(
          new THREE.RingGeometry(KATHAK_ALPANA_RADIUS - 0.02, KATHAK_ALPANA_RADIUS + 0.07, 96).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: KATHAK.lampGold, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
        );
        ringFlash.renderOrder = 1;
        add(ringFlash);

        // The turn trail: a ribbon of soft gold light round her hips, drawn as close-set glows so it
        // reads as a swirl from any angle; her body hides the part behind her.
        for (let i = 0; i < TRAIL_SEGMENTS; i += 1) trail.push(sprite(glowTex, i % 3 === 0 ? KATHAK.marigold : KATHAK.lampGold, 4, true));

        // The ankle bells: a red cord and eight small gold bells round each ankle.
        const bellMat = new THREE.MeshStandardMaterial({
          fog: false, color: KATHAK.lampGold, emissive: new THREE.Color(KATHAK.brass), emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.85,
        });
        const cordMat = new THREE.MeshStandardMaterial({ fog: false, color: KATHAK.vermilion, roughness: 0.8 });
        for (let s = 0; s < 2; s += 1) {
          const group = new THREE.Group();
          const cord = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.004, 6, 28), cordMat);
          cord.rotation.x = Math.PI / 2;
          group.add(cord);
          const bells: THREE.Mesh[] = [];
          for (let b = 0; b < BELLS; b += 1) {
            const a = (b / BELLS) * Math.PI * 2;
            const bell = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), bellMat.clone());
            bell.position.set(Math.cos(a) * 0.05, -0.006, Math.sin(a) * 0.05);
            group.add(bell);
            bells.push(bell);
          }
          add(group);
          const spark = sprite(glowTex, KATHAK.lampGold, 7);
          bands.push({ group, bells, cord, spark });
        }

        // Six brass diyas on a low carved plank.
        plank = new THREE.Group();
        const wood = new THREE.MeshStandardMaterial({ fog: false, color: 0x5a3219, roughness: 0.55, metalness: 0.05 });
        const span = KATHAK_LAMPS.spacing * KATHAK_LAMPS.count + 0.08;
        const board = new THREE.Mesh(new THREE.BoxGeometry(span, 0.035, 0.13), wood);
        board.position.y = 0.0175;
        plank.add(board);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(span + 0.02, 0.012, 0.14),
          new THREE.MeshStandardMaterial({ fog: false, color: KATHAK.brass, roughness: 0.4, metalness: 0.6 }));
        trim.position.y = 0.038;
        plank.add(trim);
        const brass = new THREE.MeshStandardMaterial({ fog: false, color: KATHAK.brass, roughness: 0.35, metalness: 0.8 });
        for (let i = 0; i < KATHAK_LAMPS.count; i += 1) {
          const x = (i - (KATHAK_LAMPS.count - 1) / 2) * KATHAK_LAMPS.spacing;
          const g = new THREE.Group();
          const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.038, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), brass);
          bowl.scale.set(1, 0.55, 1);
          bowl.position.y = 0.064;
          g.add(bowl);
          const spout = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 8), brass);
          spout.rotation.z = Math.PI / 2;
          spout.position.set(0, 0.064, 0.03);
          spout.rotation.y = Math.PI / 2;
          g.add(spout);
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.02, 14), brass);
          foot.position.y = 0.05;
          g.add(foot);
          const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.014, 6),
            new THREE.MeshStandardMaterial({ fog: false, color: 0x2a1a10, roughness: 1 }));
          wick.position.set(0, 0.072, 0.03);
          g.add(wick);
          g.position.x = x;
          plank.add(g);
          const halo = sprite(glowTex, KATHAK.marigold, 6);
          const flame = sprite(flameTex, 0xffffff, 7);
          lamps.push({ flame, halo, group: g });
        }
        add(plank);

        // The drum heads' glow.
        for (const name of [KATHAK_PIVOTS.dayan, KATHAK_PIVOTS.bayan]) {
          drumGlow.push({ sprite: sprite(glowTex, KATHAK.lampGold, 6), name });
        }

        // The caption card.
        captionTex.left = captionTexture('left');
        captionTex.right = captionTexture('right');
        captionTex.firstLamp = captionTexture('firstLamp');
        restCanvas = canvas(640, 236);
        if (restCanvas) {
          drawCaption(restCanvas.g, 'rest', 0);
          restTex = texture(restCanvas.c);
        }
        caption = new THREE.Sprite(new THREE.SpriteMaterial({
          map: captionTex.left ?? undefined, transparent: true, depthWrite: false, depthTest: false, fog: false, opacity: 0,
        }));
        caption.renderOrder = 10;
        add(caption);

        layout();
      },

      update(f: PropFrame): void {
        if (!ctx) return;
        const t = f.tMs;
        const m = metre();

        // ── The hold ring and its flash. ──
        let fill = 0;
        let flash = 0;
        for (const turn of LIT) {
          if (t >= turn.holdFrom && t <= turn.holdTo) fill = (t - turn.holdFrom) / (turn.holdTo - turn.holdFrom);
          if (t > turn.holdTo && t < turn.holdTo + 700) {
            const u = (t - turn.holdTo) / 700;
            fill = 1;
            flash = 1 - u;
          }
        }
        ring.forEach((seg, i) => {
          // Clockwise as the reader sees the floor from above and in front.
          const on = fill > 0 && i / RING_SEGMENTS <= fill;
          (seg.material as THREE.MeshBasicMaterial).opacity = on ? 0.55 + 0.35 * flash : 0;
        });
        if (ringFlash) (ringFlash.material as THREE.MeshBasicMaterial).opacity = flash * 0.55;

        // ── The turn trail: a quarter of the ribbon per quarter turn. ──
        let prog = 0;
        let fade = 0;
        let active: KathakTurn | null = null;
        for (const turn of KATHAK_TURNS) {
          if (t >= turn.start && t <= turn.arrive + 700) {
            active = turn;
            const yaw = kathakBodyAt(Math.min(t, turn.arrive)).yaw;
            prog = Math.abs(yaw - turn.yawFrom) / 360;
            fade = t <= turn.arrive ? 1 : 1 - (t - turn.arrive) / 700;
          }
        }
        if (active) {
          boneAt('Bip01_L_Thigh', _v);
          boneAt('Bip01_R_Thigh', _w);
          const cx = (_v.x + _w.x) / 2;
          const cy = (_v.y + _w.y) / 2 - 0.02 * m;
          const cz = (_v.z + _w.z) / 2;
          const startA = (active.yawFrom * Math.PI) / 180;
          const sign = active.dir === 'L' ? 1 : -1;
          const rx = 0.33 * m;
          const rz = 0.3 * m;
          trail.forEach((seg, i) => {
            const u = i / TRAIL_SEGMENTS;
            const on = u <= prog;
            const mat = seg.material as THREE.SpriteMaterial;
            // Brightest at the leading end, where the turn is now.
            mat.opacity = on ? fade * (0.25 + 0.6 * (u / Math.max(0.01, prog)) ** 2) : 0;
            if (!on) return;
            // Angle round her, starting in front of where she began, wrapping the way she turns:
            // a swirl like an angarkha's flare, widening a little and rising as it wraps.
            const a = startA + sign * u * Math.PI * 2;
            const flare = 1 + 0.2 * u;
            seg.position.set(cx + Math.sin(a) * rx * flare, cy - 0.06 * m + u * 0.18 * m, cz + Math.cos(a) * rz * flare);
            const sz = (0.07 + 0.03 * (u / Math.max(0.01, prog))) * m;
            seg.scale.set(sz, sz, 1);
          });
        } else {
          for (const seg of trail) (seg.material as THREE.SpriteMaterial).opacity = 0;
        }

        // ── The ankle bells. ──
        let gold = 0;
        for (const turn of LIT) if (t > turn.holdTo && t < turn.holdTo + 900) gold = 1 - (t - turn.holdTo) / 900;
        const sides = ['L', 'R'];
        bands.forEach((band, s) => {
          const side = sides[s];
          const ankle = boneAt(`Bip01_${side}_Foot`, new THREE.Vector3());
          const knee = boneAt(`Bip01_${side}_Calf`, new THREE.Vector3());
          const dir = knee.clone().sub(ankle).normalize();
          band.group.position.copy(ankle).addScaledVector(dir, 0.02 * m);
          _q.setFromUnitVectors(_up, dir);
          band.group.quaternion.copy(_q);
          band.group.scale.setScalar(m);
          // A lifted foot's bells sparkle: how far this ankle is above the other.
          const otherAnkle = boneAt(`Bip01_${sides[1 - s]}_Foot`, new THREE.Vector3());
          const lift = Math.max(0, Math.min(1, (ankle.y - otherAnkle.y) / (0.05 * m)));
          const glow = Math.max(lift * 0.6, gold);
          for (const bell of band.bells) {
            (bell.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + glow * 1.4;
          }
          band.spark.position.copy(band.group.position);
          const sMat = band.spark.material as THREE.SpriteMaterial;
          sMat.opacity = glow * 0.75;
          const sz = (0.12 + gold * 0.16) * m;
          band.spark.scale.set(sz, sz, 1);
        });

        // ── The lamps: one per steady finish, a 400 ms bloom, then a gentle flicker. ──
        lamps.forEach((l, i) => {
          const turn = LIT[i];
          const fMat = l.flame.material as THREE.SpriteMaterial;
          const hMat = l.halo.material as THREE.SpriteMaterial;
          if (!turn || t < turn.lamp) {
            fMat.opacity = 0;
            hMat.opacity = 0;
            return;
          }
          const bloom = smooth((t - turn.lamp) / 400);
          const flick = 0.9 + 0.1 * Math.sin(t / 90 + i * 2.1) * Math.sin(t / 37 + i);
          fMat.opacity = bloom;
          hMat.opacity = bloom * 0.85 * flick;
          l.flame.scale.set(0.042 * m * (0.6 + 0.4 * bloom), 0.088 * m * bloom * flick, 1);
        });

        // ── The tabla: the heads glow on each stroke; the teacher's hands play. ──
        let hit = 0;
        let strong = false;
        for (const s of STROKES) {
          if (s.t > t) break;
          const d = t - s.t;
          if (d < 320) {
            const v = (1 - d / 320) * (s.strong ? 1 : 0.55);
            if (v > hit) { hit = v; strong = s.strong; }
          }
        }
        drumGlow.forEach((dg, i) => {
          const obj = ctx?.scene.getObjectByName(dg.name);
          if (!obj) return;
          obj.getWorldPosition(_v);
          if (parent && parent !== ctx?.scene) parent.worldToLocal(_v);
          dg.sprite.position.set(_v.x, _v.y + (i === 0 ? 0.29 : 0.17) * m, _v.z);
          const sz = (0.22 + 0.12 * hit) * m;
          dg.sprite.scale.set(sz, sz, 1);
          (dg.sprite.material as THREE.SpriteMaterial).opacity = hit * (strong ? 0.9 : 0.6) * (i === 0 ? 1 : 0.8);
        });
        const hands = [ctx.scene.getObjectByName(KATHAK_PIVOTS.teacherHandL), ctx.scene.getObjectByName(KATHAK_PIVOTS.teacherHandR)];
        hands.forEach((h, i) => {
          if (!h) return;
          if (h.userData.y0 === undefined) h.userData.y0 = h.position.y;
          h.position.y = (h.userData.y0 as number) + hit * 0.04 * (i === 0 ? 1 : 0.7);
        });
        // A nod from the teacher and the classmates as a lamp lights.
        let nod = 0;
        for (const turn of LIT) if (t >= turn.lamp && t < turn.lamp + 900) nod = Math.sin(((t - turn.lamp) / 900) * Math.PI);
        const th = ctx.scene.getObjectByName(KATHAK_PIVOTS.teacherHead);
        if (th) th.rotation.x = nod * 0.32;
        for (let i = 0; i < 3; i += 1) {
          const h = ctx.scene.getObjectByName(KATHAK_PIVOTS.classmateHead(i));
          if (!h) continue;
          let n = 0;
          for (const turn of LIT) {
            const t0 = turn.lamp + 120 + i * 140;
            if (t >= t0 && t < t0 + 800) n = Math.sin(((t - t0) / 800) * Math.PI);
          }
          h.rotation.x = n * 0.22;
        }

        // ── The caption card. ──
        let kind: Caption | null = null;
        let alpha = 0;
        const span = (a: number, b: number): number => (t < a || t > b ? 0 : Math.min(1, (t - a) / 300, (b - t) / 300));
        for (const turn of KATHAK_TURNS) {
          if (turn.isReturn) continue; // The return call is spoken only.
          const a = span(turn.strokes[0] - 900, turn.go + 350);
          if (a > alpha) { alpha = a; kind = turn.dir === 'L' ? 'left' : 'right'; }
        }
        const first = LIT[0];
        const fl = span(first.lamp + 150, first.lamp + 2650);
        if (fl > alpha) { alpha = fl; kind = 'firstLamp'; }
        const rest = span(KATHAK_REST.from, KATHAK_REST.to + 200);
        if (rest > alpha) { alpha = rest; kind = 'rest'; }
        if (caption) {
          const mat = caption.material as THREE.SpriteMaterial;
          if (kind === 'rest' && restCanvas && restTex) {
            const p = Math.max(0, Math.min(1, (t - KATHAK_REST.from) / (KATHAK_REST.to - KATHAK_REST.from)));
            const stepP = Math.round(p * 20);
            if (stepP !== lastRestStep) {
              lastRestStep = stepP;
              drawCaption(restCanvas.g, 'rest', stepP / 20);
              restTex.needsUpdate = true;
            }
            if (mat.map !== restTex) { mat.map = restTex; mat.needsUpdate = true; }
          } else if (kind) {
            const tex = captionTex[kind] ?? null;
            if (tex && mat.map !== tex) { mat.map = tex; mat.needsUpdate = true; }
          }
          mat.opacity = alpha;
          // Above her head, clear of the card panel; rises a little as it fades in.
          room(0, 1.9 + 0.03 * alpha, CENTRE_Z, caption.position);
        }
      },

      resize(): void {
        layout();
      },
    };
  };
}
