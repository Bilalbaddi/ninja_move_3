/**
 * Kathak Chakkar Level 3's game elements around the demonstrator, in the
 * colours and shapes the activity draws them (`src/lib/kathak/kathak-fx.ts`'s
 * Level 3 section, `kathak-stage.tsx`'s `stage`; the brief's sections 7.1 to
 * 7.4). Level 2's elements (`kathak-chakkar-l2-props.ts`), with what this
 * level changes:
 *
 *   ALPANA      the stage alpana: Level 2's performance circle plus a third
 *               ring of small gold leaves (the spotlight's pool under it is
 *               the room's).
 *   GHUNGROO    Level 2's full ghungroo, on from the start. Each step: the
 *               bells on that ankle sparkle and swing a little. A steady
 *               finish: both bands flash bright gold with a ring of sparks.
 *   TURN TRAIL  one full circle round her hips per segment: lamp gold for the
 *               first full turn, rose for the turn back (`drawStageTurnTrail`).
 *   CHANGE      at the turning point, a single soft ring of light pulses
 *               outward from her feet across the alpana (`drawChangeRing`,
 *               900 ms), and the caption card calls "And back".
 *   HOLD RING   as Level 2: soft gold light fills round the circle through the
 *               three-second hold, then flashes once.
 *   LAMPS       six brass diyas, a little smaller, on the very front of the
 *               stage just behind the footlights; a newly lit lamp also sends
 *               a soft glow across the boards.
 *   STAGE       "curtain up": the house lights dim, the curtains part a little
 *               further, the spotlight opens on her over 1.5 s. "From the
 *               wings": the teacher's rim-lit silhouette comes to the right
 *               curtain's edge, then steps back.
 *   PEOPLE      the tabla player's hands play and the drum heads glow on every
 *               stroke, the rhythm carrying straight on through the change with
 *               the four fast strokes of the change roll; the harmonium's
 *               bellows pump while she turns; the musicians look up when a lamp
 *               lights; at the first lamp a ripple of applause runs through
 *               the hall, hands rising and clapping in a wave across the rows.
 *   CAPTION     the cream caption card: `Stage Night` with the curtain-up line,
 *               the teacher's line from the wings, `Left` / `Right` with its
 *               arrow while a call is up, `And back` with the new direction's
 *               arrow at the change, `The first lamp on the stage.`, and the
 *               rest's `Rest` / `Next: turn to your right`.
 *
 * Every beat is read from the clip's own timeline (`KATHAK_L3_TURNS`,
 * `KATHAK_L3_STORY`).
 */

import * as THREE from 'three';

import type { PropContext, PropFrame, StagePropsFactory } from '../stage-props';
import { KATHAK_BEAT_MS, KATHAK_RIG } from '../clips/kathak-chakkar-l1';
import {
  KATHAK_L3_REST, KATHAK_L3_STORY, KATHAK_L3_TURNS, kathakL3BodyAt, type KathakStageTurn,
} from '../clips/kathak-chakkar-l3';
import { KATHAK_PIVOTS } from '../kathak-classroom';
import { KATHAK_CURTAINS, KATHAK_HALL_ROWS, KATHAK_STAGE_PIVOTS, KATHAK_STAGE_TEACHER } from '../kathak-stage-night';
import {
  KATHAK_ALPANA_RADIUS, KATHAK_LAMPS, captionTexture, drawCaption, drawCaptionCard, flameTexture, glowTexture,
} from './kathak-chakkar-l1-props';
import { KATHAK_L2_ALPANA_OUTER, performanceAlpanaTexture } from './kathak-chakkar-l2-props';
import { KATHAK } from '@/lib/kathak/kathak-palette';
import { CHANGE_PULSE_MS } from '@/lib/kathak/kathak-round';

/** How much of the painted plane Level 2's performance circle fills; the rest carries the ring of gold leaves. */
const INNER = 0.86;
/** The painted plane's radius, metres: Level 2's circle plus the leaf ring. */
export const KATHAK_L3_ALPANA_OUTER = KATHAK_L2_ALPANA_OUTER / INNER;
/** The diyas on the stage's front edge: Level 1's row, a little smaller, moved to the very front. */
export const KATHAK_L3_LAMPS = Object.freeze({ ...KATHAK_LAMPS, z: 1.02, scale: 0.85 });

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

/** Level 2's performance circle, drawn a little smaller, ringed by small gold leaves leaning along the ring. */
function stageAlpanaTexture(): THREE.CanvasTexture | null {
  const inner = performanceAlpanaTexture();
  const k = canvas(1024, 1024);
  if (!k || !inner) return inner;
  const { c, g } = k;
  const s = 1024 * INNER;
  g.drawImage(inner.image as HTMLCanvasElement, (1024 - s) / 2, (1024 - s) / 2, s, s);
  inner.dispose();
  const R = 512 * 0.94;
  const leaves = 30;
  g.save();
  g.shadowColor = KATHAK.lampGold;
  g.shadowBlur = 10;
  g.fillStyle = KATHAK.lampGold;
  for (let i = 0; i < leaves; i += 1) {
    const a = (i / leaves) * Math.PI * 2;
    g.save();
    g.translate(512 + Math.cos(a) * R, 512 + Math.sin(a) * R);
    g.rotate(a + Math.PI / 2);
    g.globalAlpha = 0.7 + 0.25 * ((i * 37) % 7) / 7;
    g.beginPath();
    g.moveTo(-22, 0);
    g.quadraticCurveTo(0, -9, 22, 0);
    g.quadraticCurveTo(0, 9, -22, 0);
    g.fill();
    g.restore();
  }
  g.restore();
  return texture(c);
}

/** The curved arrow of `drawCaption`, on the given side of a word centred at `cx`. */
function arrow(g: CanvasRenderingContext2D, side: 'left' | 'right', cx: number, tw: number): void {
  g.save();
  const ax = side === 'left' ? cx - tw / 2 - 30 - 130 : cx + tw / 2 + 30;
  g.translate(ax, 112);
  if (side === 'right') { g.translate(130, 0); g.scale(-1, 1); }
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
}

/** This level's text cards: the two story moments, the change, and the first lamp. */
type Line = 'intro' | 'wings' | 'backLeft' | 'backRight' | 'firstLamp';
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
    g.fillText('STAGE NIGHT', 320, 64);
    g.globalAlpha = 1;
    g.font = '40px Georgia, "Times New Roman", serif';
    g.fillText('The hall is full. One way,', 320, 118);
    g.fillText('then the other, and then stillness.', 320, 166);
  } else if (kind === 'wings') {
    g.font = 'italic 44px Georgia, "Times New Roman", serif';
    g.fillText('"Remember: the stillness after."', 320, 116);
    g.font = '28px Georgia, "Times New Roman", serif';
    g.globalAlpha = 0.8;
    g.fillText('— your teacher, from the wings', 320, 172);
    g.globalAlpha = 1;
  } else if (kind === 'backLeft' || kind === 'backRight') {
    const side = kind === 'backLeft' ? 'left' : 'right';
    g.font = '600 72px Georgia, "Times New Roman", serif';
    const word = 'And back';
    const tw = g.measureText(word).width;
    const cx = 320 + (side === 'left' ? 70 : -70);
    g.fillText(word, cx, 136);
    arrow(g, side, cx, tw);
  } else {
    g.font = '40px Georgia, "Times New Roman", serif';
    g.fillText('The first lamp on the stage.', 320, 132);
  }
  return texture(c);
}

const smooth = (u: number): number => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
const span = (t: number, a: number, b: number, fade = 300): number => (t < a || t > b ? 0 : Math.min(1, (t - a) / fade, (b - t) / fade));

/** Every drum stroke in the clip, ms: counts, "go", the rhythm on through the change, the roll, the closing stroke. */
function strokeTimes(): { t: number; strong: boolean }[] {
  const out: { t: number; strong: boolean }[] = [];
  for (const turn of KATHAK_L3_TURNS) {
    for (const s of turn.strokes) out.push({ t: s, strong: false });
    out.push({ t: turn.go, strong: true });
    for (let t = turn.go + KATHAK_BEAT_MS / 2; t < turn.arrive; t += KATHAK_BEAT_MS / 2) out.push({ t, strong: false });
    turn.roll.forEach((t, i) => out.push({ t, strong: i === turn.roll.length - 1 }));
    out.push({ t: turn.closing, strong: true });
  }
  return out.sort((a, b) => a.t - b.t);
}

interface Band {
  readonly group: THREE.Group;
  readonly swing: THREE.Group;
  readonly bells: THREE.Mesh[];
  readonly glow: THREE.Sprite;
  readonly sparks: THREE.Sprite[];
}

export function kathakChakkarL3StageProps(): StagePropsFactory {
  return () => {
    let ctx: PropContext | null = null;
    let parent: THREE.Object3D | null = null;
    const STROKES = strokeTimes();

    let alpana: THREE.Mesh | null = null;
    const ring: THREE.Mesh[] = [];
    let ringFlash: THREE.Mesh | null = null;
    let changeRing: THREE.Mesh | null = null;
    const trail: THREE.Sprite[] = [];
    const bands: Band[] = [];
    const lamps: { flame: THREE.Sprite; halo: THREE.Sprite; spill: THREE.Mesh }[] = [];
    let lampRow: THREE.Group | null = null;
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
        alpana.scale.set(KATHAK_L3_ALPANA_OUTER * 2 * m, 1, KATHAK_L3_ALPANA_OUTER * 2 * m);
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
      if (changeRing) room(0, 0.006, CENTRE_Z, changeRing.position);
      if (lampRow) {
        room(KATHAK_L3_LAMPS.x, 0, KATHAK_L3_LAMPS.z, lampRow.position);
        lampRow.scale.setScalar(m * KATHAK_L3_LAMPS.scale);
      }
      const k = KATHAK_L3_LAMPS.scale;
      lamps.forEach((l, i) => {
        const x = KATHAK_L3_LAMPS.x + (i - (KATHAK_L3_LAMPS.count - 1) / 2) * KATHAK_L3_LAMPS.spacing;
        room(x, 0.06 * k, KATHAK_L3_LAMPS.z + 0.03 * k, l.flame.position);
        room(x, 0.05 * k, KATHAK_L3_LAMPS.z, l.halo.position);
        l.halo.scale.set(0.32 * m, 0.32 * m, 1);
        room(x, 0.004, KATHAK_L3_LAMPS.z - 0.12, l.spill.position);
        l.spill.scale.set(0.7 * m, 1, 0.5 * m);
      });
      if (caption) caption.scale.set(0.62 * m, 0.228 * m, 1);
    };

    return {
      init(c: PropContext): void {
        ctx = c;
        parent = c.stage ?? c.scene;
        const glowTex = glowTexture();
        const flameTex = flameTexture();

        // The stage alpana, flat on the boards under her.
        const aTex = stageAlpanaTexture();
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

        // The ring at the turning point: unit radius, scaled outward from her feet across the alpana.
        changeRing = new THREE.Mesh(
          new THREE.RingGeometry(0.9, 1, 96).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
        );
        changeRing.renderOrder = 1;
        add(changeRing);

        // The turn trail.
        for (let i = 0; i < TRAIL_SEGMENTS; i += 1) trail.push(sprite(glowTex, KATHAK.lampGold, 4, true));

        // The full ghungroo: three braided rows of bells on red cords round each ankle, on from the start.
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
          const bells: THREE.Mesh[] = [];
          for (let r = 0; r < ROWS; r += 1) {
            const radius = 0.049 + r * 0.0025;
            const y = r * 0.0155;
            const cord = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.003, 0.0032, 6, 32), cordMat);
            cord.rotation.x = Math.PI / 2;
            cord.position.y = y + 0.004;
            swing.add(cord);
            for (let b = 0; b < BELLS_PER_ROW; b += 1) {
              const a = ((b + (r % 2) * 0.5) / BELLS_PER_ROW) * Math.PI * 2;
              const bell = new THREE.Mesh(bellGeo, bellMat.clone());
              bell.position.set(Math.cos(a) * radius, y - 0.004, Math.sin(a) * radius);
              const slit = new THREE.Mesh(slitGeo, slitMat);
              slit.position.set(0, -0.004, 0);
              bell.add(slit);
              bell.rotation.y = -a;
              swing.add(bell);
              bells.push(bell);
            }
          }
          add(group);
          const glow = sprite(glowTex, KATHAK.lampGold, 7);
          const sparks: THREE.Sprite[] = [];
          for (let i = 0; i < SPARKS; i += 1) sparks.push(sprite(glowTex, i % 2 ? KATHAK.lampGold : 0xfff3c4, 8));
          bands.push({ group, swing, bells, glow, sparks });
        }

        // Six brass diyas on the very front of the stage (no plank: they stand on the boards).
        lampRow = new THREE.Group();
        const brass = new THREE.MeshStandardMaterial({ fog: false, color: KATHAK.brass, roughness: 0.35, metalness: 0.8 });
        const spillTex = glowTex;
        for (let i = 0; i < KATHAK_L3_LAMPS.count; i += 1) {
          const x = (i - (KATHAK_L3_LAMPS.count - 1) / 2) * (KATHAK_L3_LAMPS.spacing / KATHAK_L3_LAMPS.scale);
          const g = new THREE.Group();
          const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.038, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), brass);
          bowl.scale.set(1, 0.55, 1);
          bowl.position.y = 0.03;
          g.add(bowl);
          const spout = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 8), brass);
          spout.rotation.set(0, Math.PI / 2, Math.PI / 2);
          spout.position.set(0, 0.03, 0.03);
          g.add(spout);
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.02, 14), brass);
          foot.position.y = 0.01;
          g.add(foot);
          g.position.x = x;
          lampRow.add(g);
          const halo = sprite(glowTex, KATHAK.marigold, 6);
          const flame = sprite(flameTex, 0xffffff, 7);
          // The soft glow a newly lit lamp sends back across the boards.
          const spill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
            map: spillTex ?? undefined, color: KATHAK.marigold, transparent: true, opacity: 0, depthWrite: false, fog: false,
            blending: THREE.AdditiveBlending,
          }));
          spill.renderOrder = 0;
          add(spill);
          lamps.push({ flame, halo, spill });
        }
        add(lampRow);

        // The drum heads' glow.
        for (const name of [KATHAK_PIVOTS.dayan, KATHAK_PIVOTS.bayan]) {
          drumGlow.push({ sprite: sprite(glowTex, KATHAK.lampGold, 6), name });
        }

        // The caption card.
        textures.left = captionTexture('left');
        textures.right = captionTexture('right');
        for (const k of ['intro', 'wings', 'backLeft', 'backRight', 'firstLamp'] as const) textures[k] = lineTexture(k);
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
        const S = KATHAK_L3_STORY;

        // ── Curtain up: the house lights dim, the curtains part, the spotlight opens. ──
        const part = smooth((t - S.partFrom) / (S.partTo - S.partFrom));
        const spot = smooth((t - S.spotFrom) / (S.spotTo - S.spotFrom));
        const cx = KATHAK_CURTAINS.closedX + (KATHAK_CURTAINS.openX - KATHAK_CURTAINS.closedX) * part;
        const cl = named(KATHAK_STAGE_PIVOTS.curtainL);
        if (cl) cl.position.x = -cx;
        const cr = named(KATHAK_STAGE_PIVOTS.curtainR);
        if (cr) cr.position.x = cx;
        const breathe = 0.94 + 0.06 * Math.sin(t / 1300);
        const beam = named(KATHAK_STAGE_PIVOTS.beam) as THREE.Mesh | null;
        if (beam) (beam.material as THREE.MeshBasicMaterial).opacity = spot * 0.11 * breathe;
        const pool = named(KATHAK_STAGE_PIVOTS.pool) as THREE.Mesh | null;
        if (pool) (pool.material as THREE.MeshBasicMaterial).opacity = spot * 0.75 * breathe;
        const back = named(KATHAK_STAGE_PIVOTS.backGlow) as THREE.Mesh | null;
        if (back) (back.material as THREE.MeshBasicMaterial).opacity = spot * 0.16;
        // The house lights: the whole hall faintly warm before, each row at its own stage-lit level after.
        const hall = named(KATHAK_STAGE_PIVOTS.hall);
        const rows = hall?.userData.rows as { body: THREE.MeshStandardMaterial; head: THREE.MeshStandardMaterial; lit: number }[] | undefined;
        rows?.forEach((r) => {
          const house = 1 - part;
          r.body.emissiveIntensity = 0.25 * r.lit + 0.9 * house;
          r.head.emissiveIntensity = 0.22 * r.lit + 0.8 * house;
        });

        // ── From the wings: the teacher comes to the curtain's edge, then steps back. ──
        const w = Math.min(smooth((t - S.wingsFrom) / 600), smooth((S.wingsTo - t) / 600));
        const teacher = named(KATHAK_STAGE_PIVOTS.teacher);
        const tx = KATHAK_STAGE_TEACHER.hiddenX + (KATHAK_STAGE_TEACHER.shownX - KATHAK_STAGE_TEACHER.hiddenX) * w;
        if (teacher) teacher.position.x = tx;
        const rim = named(KATHAK_STAGE_PIVOTS.teacherRim) as THREE.Sprite | null;
        if (rim) {
          rim.position.x = tx - 0.02;
          (rim.material as THREE.SpriteMaterial).opacity = w * 0.55;
        }

        // ── The hold ring and its flash. ──
        let fill = 0;
        let flash = 0;
        for (const turn of KATHAK_L3_TURNS) {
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

        // ── The change: one soft ring of light pulses out from her feet across the alpana. ──
        let pulse = -1;
        for (const turn of KATHAK_L3_TURNS) {
          if (t >= turn.turningPoint && t < turn.turningPoint + CHANGE_PULSE_MS) pulse = (t - turn.turningPoint) / CHANGE_PULSE_MS;
        }
        if (changeRing) {
          const mat = changeRing.material as THREE.MeshBasicMaterial;
          if (pulse < 0) {
            mat.opacity = 0;
          } else {
            const r = (0.12 + (KATHAK_L3_ALPANA_OUTER - 0.12) * smooth(pulse)) * m;
            changeRing.scale.set(r, 1, r);
            mat.opacity = 0.8 * (1 - pulse) * Math.min(1, pulse * 6);
          }
        }

        // ── The turn trail: a full circle per segment, gold for the first turn, rose for the turn back. ──
        let prog = 0;
        let fade = 0;
        let seg: { turn: KathakStageTurn; back: boolean } | null = null;
        for (const turn of KATHAK_L3_TURNS) {
          if (t >= turn.start && t <= turn.turningPoint + 450) {
            seg = { turn, back: false };
            const yaw = kathakL3BodyAt(Math.min(t, turn.turningPoint)).yaw;
            prog = Math.abs(yaw - turn.yawFrom) / 360;
            fade = t <= turn.turningPoint ? 1 : 1 - (t - turn.turningPoint) / 450;
          }
          if (t >= turn.backStart && t <= turn.arrive + 700) {
            seg = { turn, back: true };
            const yaw = kathakL3BodyAt(Math.min(t, turn.arrive)).yaw;
            prog = Math.abs(yaw - turn.yawTurn) / 360;
            fade = t <= turn.arrive ? 1 : 1 - (t - turn.arrive) / 700;
          }
        }
        if (seg) {
          boneAt('Bip01_L_Thigh', _v);
          boneAt('Bip01_R_Thigh', _w);
          const hx = (_v.x + _w.x) / 2;
          const hy = (_v.y + _w.y) / 2 - 0.02 * m;
          const hz = (_v.z + _w.z) / 2;
          const startA = ((seg.back ? seg.turn.yawTurn : seg.turn.yawFrom) * Math.PI) / 180;
          const dirL = seg.back ? seg.turn.dir !== 'L' : seg.turn.dir === 'L';
          const sign = dirL ? 1 : -1;
          const colour = new THREE.Color(seg.back ? KATHAK.rose : KATHAK.lampGold);
          const accent = new THREE.Color(seg.back ? 0xffc2cf : KATHAK.marigold);
          const rx = 0.33 * m;
          const rz = 0.3 * m;
          trail.forEach((sp, i) => {
            const u = i / TRAIL_SEGMENTS;
            const on = u <= prog;
            const mat = sp.material as THREE.SpriteMaterial;
            mat.opacity = on ? fade * (0.25 + 0.6 * (u / Math.max(0.01, prog)) ** 2) : 0;
            if (!on) return;
            mat.color.copy(i % 3 === 0 ? accent : colour);
            const a = startA + sign * u * Math.PI * 2;
            const flare = 1 + 0.16 * u;
            sp.position.set(hx + Math.sin(a) * rx * flare, hy - 0.06 * m + u * 0.16 * m, hz + Math.cos(a) * rz * flare);
            const sz = (0.07 + 0.03 * (u / Math.max(0.01, prog))) * m;
            sp.scale.set(sz, sz, 1);
          });
        } else {
          for (const sp of trail) (sp.material as THREE.SpriteMaterial).opacity = 0;
        }

        // ── The ghungroo. ──
        let gold = 0;
        let goldAt = -Infinity;
        for (const turn of KATHAK_L3_TURNS) {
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
          band.swing.rotation.set(Math.sin(t / 70) * 0.12 * lift, 0, Math.cos(t / 83) * 0.1 * lift);
          const glow = Math.max(lift * 0.65, gold);
          for (const bell of band.bells) {
            (bell.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + glow * 1.5;
          }
          band.glow.position.copy(band.group.position).addScaledVector(dir, 0.016 * m);
          (band.glow.material as THREE.SpriteMaterial).opacity = glow * 0.7;
          const sz = (0.13 + gold * 0.18) * m;
          band.glow.scale.set(sz, sz, 1);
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

        // ── The lamps: one per steady finish, a 400 ms bloom, a glow across the boards, then a gentle flicker. ──
        const k = KATHAK_L3_LAMPS.scale;
        lamps.forEach((l, i) => {
          const turn = KATHAK_L3_TURNS[i];
          const fMat = l.flame.material as THREE.SpriteMaterial;
          const hMat = l.halo.material as THREE.SpriteMaterial;
          const sMat = l.spill.material as THREE.MeshBasicMaterial;
          if (!turn || t < turn.lamp) {
            fMat.opacity = 0;
            hMat.opacity = 0;
            sMat.opacity = 0;
            return;
          }
          const bloom = smooth((t - turn.lamp) / 400);
          const flick = 0.9 + 0.1 * Math.sin(t / 90 + i * 2.1) * Math.sin(t / 37 + i);
          fMat.opacity = bloom;
          hMat.opacity = bloom * 0.85 * flick;
          l.flame.scale.set(0.042 * k * m * (0.6 + 0.4 * bloom), 0.088 * k * m * bloom * flick, 1);
          // The newly lit glow across the boards swells, then settles to a faint warmth.
          const fresh = Math.max(0, 1 - (t - turn.lamp) / 1800);
          sMat.opacity = bloom * (0.18 + 0.5 * fresh);
        });

        // ── The footlights: steady, with the faintest flicker. ──
        for (let i = 0; i < 21; i += 1) {
          const h = named(KATHAK_STAGE_PIVOTS.footlight(i)) as THREE.Sprite | null;
          if (h) (h.material as THREE.SpriteMaterial).opacity = 0.62 + 0.08 * Math.sin(t / 210 + i * 1.7);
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
        [KATHAK_STAGE_PIVOTS.tablaHandL, KATHAK_STAGE_PIVOTS.tablaHandR].forEach((name, i) => {
          const h = named(name);
          if (!h) return;
          if (h.userData.y0 === undefined) h.userData.y0 = h.position.y;
          h.position.y = (h.userData.y0 as number) + hit * 0.04 * (i === 0 ? 1 : 0.7);
        });

        // ── The harmonium's bellows pump while she turns, easing shut at the stop. ──
        let drone = 0;
        for (const turn of KATHAK_L3_TURNS) {
          if (t >= turn.go - 300 && t <= turn.closing + 600) {
            drone = Math.min(1, (t - (turn.go - 300)) / 400, (turn.closing + 600 - t) / 600);
          }
        }
        const bellows = named(KATHAK_STAGE_PIVOTS.bellows);
        if (bellows) bellows.rotation.x = -drone * (0.18 + 0.14 * Math.sin(t / 420));

        // ── A lamp lights: the musicians look up. The first lamp: a ripple of applause through the hall. ──
        let look = 0;
        for (const turn of KATHAK_L3_TURNS) {
          if (t >= turn.lamp + 100 && t < turn.lamp + 2000) look = Math.sin(((t - turn.lamp - 100) / 1900) * Math.PI);
        }
        for (const name of [KATHAK_STAGE_PIVOTS.tablaHead, KATHAK_STAGE_PIVOTS.harmoniumHead]) {
          const h = named(name);
          if (h) h.rotation.x = 0.12 - look * 0.32;
        }
        const first = KATHAK_L3_TURNS[0];
        const clapFrom = first.lamp + 150;
        const clapTo = clapFrom + 2500;
        KATHAK_HALL_ROWS.forEach((r, ri) => {
          for (let i = 0; i < r.count; i += 1) {
            const hands = named(`${KATHAK_STAGE_PIVOTS.seat(ri, i)}-hands`);
            if (!hands) continue;
            // The wave runs across the hall from the reader's left, the back rows a beat later.
            const delay = (i / r.count) * 700 + ri * 180;
            const up = Math.min(smooth((t - clapFrom - delay) / 260), smooth((clapTo - t) / 400));
            // Raised above the heads, so they read from behind the hall.
            hands.position.y = -0.15 + up * 0.66;
            hands.position.z = -0.12 + up * 0.12;
            const clap = up > 0 ? Math.abs(Math.sin((t - clapFrom - delay) / 95)) : 1;
            hands.children.forEach((h, j) => { h.position.x = (j === 0 ? -1 : 1) * (0.02 + 0.07 * clap * up + 0.07 * (1 - up)); });
          }
        });

        // ── The caption card. ──
        let kind: 'left' | 'right' | Line | 'rest' | null = null;
        let alpha = 0;
        const pick = (a: number, k2: typeof kind): void => { if (a > alpha) { alpha = a; kind = k2; } };
        pick(span(t, S.curtainFrom + 200, S.curtainTo), 'intro');
        pick(span(t, S.wingsFrom, S.wingsTo), 'wings');
        for (const turn of KATHAK_L3_TURNS) {
          pick(span(t, turn.strokes[0] - 700, turn.go + 350), turn.dir === 'L' ? 'left' : 'right');
          pick(span(t, turn.turningPoint - 120, turn.backStart + 900, 200), turn.dir === 'L' ? 'backRight' : 'backLeft');
        }
        pick(span(t, first.lamp + 150, first.lamp + 2650), 'firstLamp');
        pick(span(t, KATHAK_L3_REST.from, KATHAK_L3_REST.to + 200), 'rest');
        if (caption) {
          const mat = caption.material as THREE.SpriteMaterial;
          const shown = kind as 'left' | 'right' | Line | 'rest' | null;
          if (shown === 'rest' && restCanvas && restTex) {
            const p = Math.max(0, Math.min(1, (t - KATHAK_L3_REST.from) / (KATHAK_L3_REST.to - KATHAK_L3_REST.from)));
            const stepP = Math.round(p * 20);
            if (stepP !== lastRestStep) {
              lastRestStep = stepP;
              drawCaption(restCanvas.g, 'rest', stepP / 20);
              restTex.needsUpdate = true;
            }
            if (mat.map !== restTex) { mat.map = restTex; mat.needsUpdate = true; }
          } else if (shown && shown !== 'rest') {
            const tex = textures[shown] ?? null;
            if (tex && mat.map !== tex) { mat.map = tex; mat.needsUpdate = true; }
          }
          mat.opacity = alpha;
          // The story beats' cards sit a little lower: their chapter is the card-3 push-in.
          const storyCard = shown === 'intro' || shown === 'wings';
          room(0, (storyCard ? 1.74 : 1.9) + 0.03 * alpha, CENTRE_Z, caption.position);
        }
      },

      resize(): void {
        layout();
      },
    };
  };
}
