/**
 * Kathak Chakkar Level 2's game elements around the demonstrator, in the
 * colours and shapes the activity draws them (`src/lib/kathak/kathak-fx.ts`,
 * `kathak-stage.tsx`'s `rehearsal`; the brief's sections 7.1 to 7.4). Level
 * 1's elements (`kathak-chakkar-l1-props.ts`), with what this level changes:
 *
 *   ALPANA      Level 1's painted circle, now with a second, outer ring of
 *               small dots in lamp gold: a performance floor.
 *   GHUNGROO    the full ghungroo: three rows of small golden bells on a red
 *               cord round each ankle, the rows offset so they look braided.
 *               During "ankle bells on" they appear bell by bell. Each step:
 *               the bells on that ankle sparkle and swing a little. A steady
 *               finish: both bands flash bright gold with a ring of tiny sparks.
 *   TURN TRAIL  a full circle round her hips over the four quarters (a
 *               quarter of the ribbon per quarter turn).
 *   HOLD RING   as Level 1: soft gold light fills clockwise round the circle
 *               through the three-second hold, then flashes once.
 *   LAMPS       as Level 1: six brass diyas on the stage's front edge; one
 *               lights for every steady finish.
 *   WORK LIGHTS the batten's five bare lamps flicker on in sequence during
 *               "ankle bells on".
 *   PEOPLE      the tabla player's hands play and the drum heads glow on each
 *               stroke; the harmonium's bellows pump while she turns (the
 *               drone); the teacher gives one slow nod and the musicians look
 *               up when a lamp lights; the dancers in the wings sway a little.
 *   CAPTION     the cream caption card: `Dress Rehearsal` with the teacher's
 *               line for "ankle bells on", `Left` / `Right` with its arrow
 *               while a call is up, `The first lamp of the rehearsal.`, and the
 *               rest's `Rest` / `Next: turn to your right`.
 *
 * Every beat is read from the clip's own timeline (`KATHAK_L2_TURNS`).
 */

import * as THREE from 'three';

import type { PropContext, PropFrame, StagePropsFactory } from '../stage-props';
import { KATHAK_BEAT_MS, KATHAK_RIG } from '../clips/kathak-chakkar-l1';
import {
  KATHAK_L2_BELLS_ON, KATHAK_L2_REST, KATHAK_L2_TURNS, kathakL2BodyAt, type KathakFullTurn,
} from '../clips/kathak-chakkar-l2';
import { KATHAK_PIVOTS } from '../kathak-classroom';
import { KATHAK_REHEARSAL_DANCERS, KATHAK_REHEARSAL_PIVOTS } from '../kathak-rehearsal';
import {
  KATHAK_ALPANA_RADIUS, KATHAK_LAMPS, alpanaTexture, captionTexture, drawCaption, drawCaptionCard, flameTexture,
  glowTexture,
} from './kathak-chakkar-l1-props';
import { KATHAK } from '@/lib/kathak/kathak-palette';

/** How much of the painted plane Level 1's alpana fills; the rest carries the outer ring of gold dots. */
const INNER = 0.82;
/** The painted plane's radius, metres: Level 1's circle plus the outer dot ring. */
export const KATHAK_L2_ALPANA_OUTER = KATHAK_ALPANA_RADIUS / INNER;

const CENTRE_Z = KATHAK_RIG.ankleZ;
const RING_SEGMENTS = 64;
const TRAIL_SEGMENTS = 96;
const ROWS = 3;
const BELLS_PER_ROW = 9;
const SPARKS = 8;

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

/** Level 1's alpana, drawn a little smaller, ringed by small dots in lamp gold. */
export function performanceAlpanaTexture(): THREE.CanvasTexture | null {
  const inner = alpanaTexture();
  const k = canvas(1024, 1024);
  if (!k || !inner) return inner;
  const { c, g } = k;
  const s = 1024 * INNER;
  g.drawImage(inner.image as HTMLCanvasElement, (1024 - s) / 2, (1024 - s) / 2, s, s);
  inner.dispose();
  const R = 512 * 0.95;
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    const x = 512 + Math.cos(a) * R;
    const y = 512 + Math.sin(a) * R;
    const glow = g.createRadialGradient(x, y, 0, x, y, 13);
    glow.addColorStop(0, 'rgba(255,214,120,0.55)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = glow;
    g.fillRect(x - 13, y - 13, 26, 26);
    g.fillStyle = KATHAK.lampGold;
    g.beginPath();
    g.arc(x, y, 6.5, 0, Math.PI * 2);
    g.fill();
  }
  return texture(c);
}

/** This level's text cards: the story moment and its first lamp. */
type Line = 'intro' | 'firstLamp';
function lineTexture(kind: Line): THREE.CanvasTexture | null {
  const k = canvas(640, 236);
  if (!k) return null;
  const { c, g } = k;
  drawCaptionCard(g);
  g.fillStyle = KATHAK.maroon;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (kind === 'intro') {
    g.font = '700 26px "Space Grotesk", system-ui, sans-serif';
    g.globalAlpha = 0.8;
    g.fillText('DRESS REHEARSAL', 320, 62);
    g.globalAlpha = 1;
    g.font = 'italic 42px Georgia, "Times New Roman", serif';
    g.fillText('"Ankle bells on. I will be', 320, 108);
    g.fillText('watching closely."', 320, 154);
    g.font = '28px Georgia, "Times New Roman", serif';
    g.globalAlpha = 0.8;
    g.fillText('— your teacher', 320, 198);
    g.globalAlpha = 1;
  } else {
    g.font = '40px Georgia, "Times New Roman", serif';
    g.fillText('The first lamp of the rehearsal.', 320, 132);
  }
  return texture(c);
}

const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};

/** Every drum stroke in the clip, ms: counts, "go", the rhythm while turning, the closing stroke. */
function strokeTimes(): { t: number; strong: boolean }[] {
  const out: { t: number; strong: boolean }[] = [];
  for (const turn of KATHAK_L2_TURNS) {
    for (const s of turn.strokes) out.push({ t: s, strong: false });
    out.push({ t: turn.go, strong: true });
    for (let t = turn.go + KATHAK_BEAT_MS / 2; t < turn.arrive; t += KATHAK_BEAT_MS / 2) out.push({ t, strong: false });
    out.push({ t: turn.closing, strong: true });
  }
  return out.sort((a, b) => a.t - b.t);
}

interface Band {
  readonly group: THREE.Group;
  readonly swing: THREE.Group;
  readonly cords: THREE.Mesh[];
  readonly bells: THREE.Mesh[];
  readonly glow: THREE.Sprite;
  readonly sparks: THREE.Sprite[];
}

export function kathakChakkarL2StageProps(): StagePropsFactory {
  return () => {
    let ctx: PropContext | null = null;
    let parent: THREE.Object3D | null = null;
    const STROKES = strokeTimes();

    let alpana: THREE.Mesh | null = null;
    const ring: THREE.Mesh[] = [];
    let ringFlash: THREE.Mesh | null = null;
    const trail: THREE.Sprite[] = [];
    const bands: Band[] = [];
    const lamps: { flame: THREE.Sprite; halo: THREE.Sprite }[] = [];
    let plank: THREE.Group | null = null;
    const drumGlow: { sprite: THREE.Sprite; name: string }[] = [];
    let caption: THREE.Sprite | null = null;
    const textures: Partial<Record<'left' | 'right' | Line, THREE.CanvasTexture | null>> = {};
    let restCanvas: { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null = null;
    let restTex: THREE.CanvasTexture | null = null;
    let lastRestStep = -1;

    const _v = new THREE.Vector3();
    const _w = new THREE.Vector3();
    const _q = new THREE.Quaternion();
    const _up = new THREE.Vector3(0, 1, 0);

    const room = (x: number, y: number, z: number, into = new THREE.Vector3()): THREE.Vector3 => {
      if (!ctx) return into.set(0, 0, 0);
      return ctx.fromCamera(_w.set(x / KATHAK_RIG.height, y / KATHAK_RIG.height, z / KATHAK_RIG.height), into);
    };
    const metre = (): number => (ctx ? ctx.bodyHeight() / KATHAK_RIG.height : 1);
    const boneAt = (name: string, into: THREE.Vector3): THREE.Vector3 => {
      const b = ctx?.bone(name);
      if (!b) return into.set(0, 0, 0);
      b.getWorldPosition(into);
      if (parent && parent !== ctx?.scene) parent.worldToLocal(into);
      return into;
    };
    const named = (name: string): THREE.Object3D | null => ctx?.scene.getObjectByName(name) ?? null;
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
        alpana.scale.set(KATHAK_L2_ALPANA_OUTER * 2 * m, 1, KATHAK_L2_ALPANA_OUTER * 2 * m);
      }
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
        const glowTex = glowTexture();
        const flameTex = flameTexture();

        // The performance alpana, flat on the boards under her.
        const aTex = performanceAlpanaTexture();
        alpana = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
          map: aTex ?? undefined, transparent: true, opacity: aTex ? 0.95 : 0, depthWrite: false, fog: false,
        }));
        alpana.renderOrder = -1;
        add(alpana);

        // The hold ring.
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

        // The turn trail.
        for (let i = 0; i < TRAIL_SEGMENTS; i += 1) trail.push(sprite(glowTex, i % 3 === 0 ? KATHAK.marigold : KATHAK.lampGold, 4, true));

        // The full ghungroo: three braided rows of bells on red cords round each ankle.
        const bellMat = new THREE.MeshStandardMaterial({
          fog: false, color: KATHAK.lampGold, emissive: new THREE.Color(KATHAK.brass), emissiveIntensity: 0.4, roughness: 0.28, metalness: 0.85,
        });
        const cordMat = new THREE.MeshStandardMaterial({ fog: false, color: KATHAK.vermilion, roughness: 0.8 });
        const bellGeo = new THREE.SphereGeometry(0.0078, 10, 8);
        const slitGeo = new THREE.BoxGeometry(0.0085, 0.0016, 0.0016);
        const slitMat = new THREE.MeshBasicMaterial({ color: 0x2a1608, fog: false });
        for (let s = 0; s < 2; s += 1) {
          const group = new THREE.Group();
          const swing = new THREE.Group();
          group.add(swing);
          const cords: THREE.Mesh[] = [];
          const bells: THREE.Mesh[] = [];
          for (let r = 0; r < ROWS; r += 1) {
            const radius = 0.049 + r * 0.0025;
            const y = r * 0.0155;
            const cord = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.003, 0.0032, 6, 32), cordMat);
            cord.rotation.x = Math.PI / 2;
            cord.position.y = y + 0.004;
            cord.visible = false;
            swing.add(cord);
            cords.push(cord);
            for (let b = 0; b < BELLS_PER_ROW; b += 1) {
              // Each row turned half a bell from the one below: braided.
              const a = ((b + (r % 2) * 0.5) / BELLS_PER_ROW) * Math.PI * 2;
              const bell = new THREE.Mesh(bellGeo, bellMat.clone());
              bell.position.set(Math.cos(a) * radius, y - 0.004, Math.sin(a) * radius);
              const slit = new THREE.Mesh(slitGeo, slitMat);
              slit.position.set(0, -0.004, 0);
              bell.add(slit);
              bell.rotation.y = -a;
              bell.scale.setScalar(0);
              swing.add(bell);
              bells.push(bell);
            }
          }
          add(group);
          const glow = sprite(glowTex, KATHAK.lampGold, 7);
          const sparks: THREE.Sprite[] = [];
          for (let i = 0; i < SPARKS; i += 1) sparks.push(sprite(glowTex, i % 2 ? KATHAK.lampGold : 0xfff3c4, 8));
          bands.push({ group, swing, cords, bells, glow, sparks });
        }

        // Six brass diyas on the stage's front edge (Level 1's plank).
        plank = new THREE.Group();
        const wood = new THREE.MeshStandardMaterial({ fog: false, color: 0x4a2814, roughness: 0.4, metalness: 0.05 });
        const span = KATHAK_LAMPS.spacing * KATHAK_LAMPS.count + 0.08;
        const board = new THREE.Mesh(new THREE.BoxGeometry(span, 0.035, 0.13), wood);
        board.position.y = 0.0175;
        plank.add(board);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(span + 0.02, 0.008, 0.14),
          new THREE.MeshStandardMaterial({ fog: false, color: KATHAK.lampGold, roughness: 0.35, metalness: 0.7 }));
        trim.position.y = 0.037;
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
          g.position.x = x;
          plank.add(g);
          const halo = sprite(glowTex, KATHAK.marigold, 6);
          const flame = sprite(flameTex, 0xffffff, 7);
          lamps.push({ flame, halo });
        }
        add(plank);

        // The drum heads' glow.
        for (const name of [KATHAK_PIVOTS.dayan, KATHAK_PIVOTS.bayan]) {
          drumGlow.push({ sprite: sprite(glowTex, KATHAK.lampGold, 6), name });
        }

        // The caption card.
        textures.left = captionTexture('left');
        textures.right = captionTexture('right');
        textures.intro = lineTexture('intro');
        textures.firstLamp = lineTexture('firstLamp');
        restCanvas = canvas(640, 236);
        if (restCanvas) {
          drawCaption(restCanvas.g, 'rest', 0);
          restTex = texture(restCanvas.c);
        }
        caption = new THREE.Sprite(new THREE.SpriteMaterial({
          map: textures.intro ?? undefined, transparent: true, depthWrite: false, depthTest: false, fog: false, opacity: 0,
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
        for (const turn of KATHAK_L2_TURNS) {
          if (t >= turn.holdFrom && t <= turn.holdTo) fill = (t - turn.holdFrom) / (turn.holdTo - turn.holdFrom);
          if (t > turn.holdTo && t < turn.holdTo + 700) {
            fill = 1;
            flash = 1 - (t - turn.holdTo) / 700;
          }
        }
        ring.forEach((seg, i) => {
          const on = fill > 0 && i / RING_SEGMENTS <= fill;
          (seg.material as THREE.MeshBasicMaterial).opacity = on ? 0.55 + 0.35 * flash : 0;
        });
        if (ringFlash) (ringFlash.material as THREE.MeshBasicMaterial).opacity = flash * 0.55;

        // ── The turn trail: a full circle over the four quarters. ──
        let prog = 0;
        let fade = 0;
        let active: KathakFullTurn | null = null;
        for (const turn of KATHAK_L2_TURNS) {
          if (t >= turn.start && t <= turn.arrive + 700) {
            active = turn;
            const yaw = kathakL2BodyAt(Math.min(t, turn.arrive)).yaw;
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
            mat.opacity = on ? fade * (0.25 + 0.6 * (u / Math.max(0.01, prog)) ** 2) : 0;
            if (!on) return;
            // Round her from the front, the way she turns, widening a little and rising as it wraps.
            const a = startA + sign * u * Math.PI * 2;
            const flare = 1 + 0.16 * u;
            seg.position.set(cx + Math.sin(a) * rx * flare, cy - 0.06 * m + u * 0.16 * m, cz + Math.cos(a) * rz * flare);
            const sz = (0.07 + 0.03 * (u / Math.max(0.01, prog))) * m;
            seg.scale.set(sz, sz, 1);
          });
        } else {
          for (const seg of trail) (seg.material as THREE.SpriteMaterial).opacity = 0;
        }

        // ── The ghungroo. ──
        const B = KATHAK_L2_BELLS_ON;
        const total = ROWS * BELLS_PER_ROW * 2;
        let gold = 0;
        let goldAt = -Infinity;
        for (const turn of KATHAK_L2_TURNS) {
          if (t > turn.holdTo && t < turn.holdTo + 900) {
            gold = 1 - (t - turn.holdTo) / 900;
            goldAt = turn.holdTo;
          }
        }
        const sides = ['L', 'R'];
        bands.forEach((band, s) => {
          const side = sides[s];
          const ankle = boneAt(`Bip01_${side}_Foot`, new THREE.Vector3());
          const knee = boneAt(`Bip01_${side}_Calf`, new THREE.Vector3());
          const dir = knee.clone().sub(ankle).normalize();
          band.group.position.copy(ankle).addScaledVector(dir, 0.016 * m);
          _q.setFromUnitVectors(_up, dir);
          band.group.quaternion.copy(_q);
          band.group.scale.setScalar(m);
          const otherAnkle = boneAt(`Bip01_${sides[1 - s]}_Foot`, new THREE.Vector3());
          const lift = Math.max(0, Math.min(1, (ankle.y - otherAnkle.y) / (0.05 * m)));
          // A lifted foot's bells swing a little.
          band.swing.rotation.set(Math.sin(t / 70) * 0.12 * lift, 0, Math.cos(t / 83) * 0.1 * lift);
          // Bell by bell during "ankle bells on": the two ankles take turns, bottom row first.
          band.bells.forEach((bell, i) => {
            const n = i * 2 + s;
            const at = B.bellsFrom + (n / total) * (B.bellsTo - B.bellsFrom);
            const pop = t < at ? 0 : Math.min(1, (t - at) / 90);
            bell.scale.setScalar(pop < 1 ? pop * (1 + 0.35 * Math.sin(pop * Math.PI)) : 1);
          });
          band.cords.forEach((cord, r) => {
            const at = B.bellsFrom + ((r * BELLS_PER_ROW * 2 + s) / total) * (B.bellsTo - B.bellsFrom);
            cord.visible = t >= at;
          });
          // A bell just tied on twinkles; a lifted foot's bells sparkle; a steady finish flashes gold.
          let tied = 0;
          if (t >= B.bellsFrom && t <= B.bellsTo + 300) tied = 0.5 + 0.3 * Math.sin(t / 45 + s);
          const glow = Math.max(lift * 0.65, gold, tied);
          for (const bell of band.bells) {
            (bell.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + glow * 1.5;
          }
          band.glow.position.copy(band.group.position).addScaledVector(dir, 0.016 * m);
          (band.glow.material as THREE.SpriteMaterial).opacity = glow * 0.7;
          const sz = (0.13 + gold * 0.18) * m;
          band.glow.scale.set(sz, sz, 1);
          // The ring of tiny sparks flying out on a clean ring.
          const su = gold > 0 ? (t - goldAt) / 900 : 0;
          band.sparks.forEach((sp, i) => {
            const mat = sp.material as THREE.SpriteMaterial;
            if (gold <= 0) { mat.opacity = 0; return; }
            const a = (i / SPARKS) * Math.PI * 2 + s;
            const r = (0.06 + 0.12 * smooth(su)) * m;
            sp.position.set(
              band.glow.position.x + Math.cos(a) * r,
              band.glow.position.y + 0.02 * m + Math.sin(su * Math.PI) * 0.05 * m,
              band.glow.position.z + Math.sin(a) * r,
            );
            mat.opacity = gold * 0.95;
            sp.scale.set(0.028 * m, 0.028 * m, 1);
          });
        });

        // ── The lamps: one per steady finish, a 400 ms bloom, then a gentle flicker. ──
        lamps.forEach((l, i) => {
          const turn = KATHAK_L2_TURNS[i];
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

        // ── The work lights flicker on in sequence during "ankle bells on". ──
        for (let i = 0; i < 5; i += 1) {
          const at = B.lightsFrom + (i / 5) * (B.lightsTo - B.lightsFrom);
          let on = 0;
          if (t >= at) {
            const d = t - at;
            // Two quick flickers, then steady.
            on = d > 260 ? 1 : d < 60 ? 0.8 : d < 120 ? 0.15 : d < 180 ? 0.9 : 0.4;
          }
          const bulb = named(KATHAK_REHEARSAL_PIVOTS.bulb(i)) as THREE.Mesh | null;
          if (bulb) (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.05 + on * 2.2;
          const halo = named(KATHAK_REHEARSAL_PIVOTS.halo(i)) as THREE.Sprite | null;
          if (halo) (halo.material as THREE.SpriteMaterial).opacity = on * 0.85;
        }

        // ── The tabla: the heads glow on each stroke; the player's hands play. ──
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
          const obj = named(dg.name);
          if (!obj) return;
          obj.getWorldPosition(_v);
          if (parent && parent !== ctx?.scene) parent.worldToLocal(_v);
          dg.sprite.position.set(_v.x, _v.y + (i === 0 ? 0.29 : 0.17) * m, _v.z);
          const sz = (0.22 + 0.12 * hit) * m;
          dg.sprite.scale.set(sz, sz, 1);
          (dg.sprite.material as THREE.SpriteMaterial).opacity = hit * (strong ? 0.9 : 0.6) * (i === 0 ? 1 : 0.8);
        });
        [KATHAK_REHEARSAL_PIVOTS.tablaHandL, KATHAK_REHEARSAL_PIVOTS.tablaHandR].forEach((name, i) => {
          const h = named(name);
          if (!h) return;
          if (h.userData.y0 === undefined) h.userData.y0 = h.position.y;
          h.position.y = (h.userData.y0 as number) + hit * 0.04 * (i === 0 ? 1 : 0.7);
        });

        // ── The harmonium's bellows pump while she turns (the drone), easing shut at the stop. ──
        let drone = 0;
        for (const turn of KATHAK_L2_TURNS) {
          if (t >= turn.go - 300 && t <= turn.closing + 600) {
            drone = Math.min(1, (t - (turn.go - 300)) / 400, (turn.closing + 600 - t) / 600);
          }
        }
        const bellows = named(KATHAK_REHEARSAL_PIVOTS.bellows);
        if (bellows) bellows.rotation.x = -drone * (0.18 + 0.14 * Math.sin(t / 420));

        // ── A lamp lights: the teacher's slow nod; the musicians look up. ──
        let nod = 0;
        let look = 0;
        for (const turn of KATHAK_L2_TURNS) {
          if (t >= turn.lamp && t < turn.lamp + 1400) nod = Math.sin(((t - turn.lamp) / 1400) * Math.PI);
          if (t >= turn.lamp + 100 && t < turn.lamp + 2000) look = Math.sin(((t - turn.lamp - 100) / 1900) * Math.PI);
        }
        const th = named(KATHAK_REHEARSAL_PIVOTS.teacherHead);
        if (th) th.rotation.x = nod * 0.34;
        for (const name of [KATHAK_REHEARSAL_PIVOTS.tablaHead, KATHAK_REHEARSAL_PIVOTS.harmoniumHead]) {
          const h = named(name);
          if (h) h.rotation.x = 0.12 - look * 0.32;
        }

        // ── The dancers in the wings sway a little. ──
        KATHAK_REHEARSAL_DANCERS.forEach((_, i) => {
          const d = named(KATHAK_REHEARSAL_PIVOTS.dancer(i));
          if (d) d.rotation.z = Math.sin(t / 1500 + i * 1.7) * 0.025;
        });

        // ── The caption card. ──
        let kind: 'left' | 'right' | Line | 'rest' | null = null;
        let alpha = 0;
        const spanOf = (a: number, b: number): number => (t < a || t > b ? 0 : Math.min(1, (t - a) / 300, (b - t) / 300));
        const intro = spanOf(B.captionFrom, B.captionTo);
        if (intro > alpha) { alpha = intro; kind = 'intro'; }
        for (const turn of KATHAK_L2_TURNS) {
          const a = spanOf(turn.strokes[0] - 900, turn.go + 350);
          if (a > alpha) { alpha = a; kind = turn.dir === 'L' ? 'left' : 'right'; }
        }
        const first = KATHAK_L2_TURNS[0];
        const fl = spanOf(first.lamp + 150, first.lamp + 2650);
        if (fl > alpha) { alpha = fl; kind = 'firstLamp'; }
        const rest = spanOf(KATHAK_L2_REST.from, KATHAK_L2_REST.to + 200);
        if (rest > alpha) { alpha = rest; kind = 'rest'; }
        if (caption) {
          const mat = caption.material as THREE.SpriteMaterial;
          if (kind === 'rest' && restCanvas && restTex) {
            const p = Math.max(0, Math.min(1, (t - KATHAK_L2_REST.from) / (KATHAK_L2_REST.to - KATHAK_L2_REST.from)));
            const stepP = Math.round(p * 20);
            if (stepP !== lastRestStep) {
              lastRestStep = stepP;
              drawCaption(restCanvas.g, 'rest', stepP / 20);
              restTex.needsUpdate = true;
            }
            if (mat.map !== restTex) { mat.map = restTex; mat.needsUpdate = true; }
          } else if (kind && kind !== 'rest') {
            const tex = textures[kind] ?? null;
            if (tex && mat.map !== tex) { mat.map = tex; mat.needsUpdate = true; }
          }
          mat.opacity = alpha;
          room(0, 1.9 + 0.03 * alpha, CENTRE_Z, caption.position);
        }
      },

      resize(): void {
        layout();
      },
    };
  };
}
