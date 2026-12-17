/**
 * bhangra-kickback-props — the glowing kick marker, the "+1 kick" and "DHOL
 * BEAT" pops, the dhol-beat tally, and two teaching highlights, in the
 * activity's own colours (`bhangra-kickback.scene.ts`'s first act: accent
 * gold, glow cream; the tally's saffron band and gold drums are `ui.ts`'s
 * `drawDholBeatTallyHUD`).
 *
 * ── WHERE THE MARKER SITS ──
 *
 * Where the activity draws its own (`activity.ts`'s `_markPos`): behind the
 * hip, on the called leg's side, about knee height. Measured once, at init,
 * from where that leg's knee ARRIVES at the top of the kick in this clip, so
 * the knee meets the ring rather than passing it. It faces the reader and
 * floats a little toward them, on the ray from the knee to the camera, so it
 * reads as a ring around the knee without passing through the body. The
 * engine's own spot (0.35 thigh-lengths behind the hip, at the knee's rest
 * height) lies a few centimetres in front of and below the knee's top: inside
 * the ring's disc. See {@link markerPlacement}, which the pose check measures
 * too.
 *
 * ── WHEN IT GLOWS ──
 *
 * Read off the clip's own exported kicks: it glows as each kick is called,
 * flashes as the knee arrives, and moves behind the other leg for the next
 * kick. "+1 kick" pops once the leg is back down under the hip: a kick counts
 * on the return, as the deck says.
 *
 * ── THE TALLY ──
 *
 * The live activity awards a dhol beat for every `STREAK_WINDOW` (3) clean
 * kicks in a row, up to `REACHABLE_DHOL_BEATS` (3), and draws the drums top
 * right. The same drums sit top right here, counting the kicks shown on the
 * current card; the last card's third and sixth kicks each pop "DHOL BEAT".
 * The constants are copied, not imported, so the engine never enters this
 * lazily-loaded chunk; the pose check asserts they match.
 *
 * ── THE TWO HIGHLIGHTS ──
 *
 * Card 3 ("Bend, then drive back") glows softly over the working hip and seat,
 * the muscles doing the work. Card 5 ("Stay tall") lays a soft line along her
 * upright back, to show that it does not move.
 */

import * as THREE from 'three';

import { BHANGRA_CHAPTERS, BHANGRA_KICKS, type BhangraKick } from '../clips/bhangra-kickback';
import type { PropContext, PropFrame, StageProps, StagePropsFactory } from '../stage-props';

/** The activity's accent and glow (`bhangra-kickback.scene.ts`, first act). */
const ACCENT = 0xf2b01e;
const GLOW = 0xffe28a;
/** `ui.ts`'s tally colours. */
const SAFFRON = '#F2A93B';
const GOLD = '#E8B04B';
/** The worked-muscle glow. */
const WORK = 0xff9a4a;

/** `GAME.STREAK_WINDOW` and `REACHABLE_DHOL_BEATS` in `activity.ts`. */
export const DEMO_STREAK_WINDOW = 3;
export const DEMO_DHOL_BEATS_MAX = 3;

/** Marker ring radius and its stand-off toward the view camera, in body heights. */
export const MARKER_RADIUS = 0.045;
export const MARKER_TUBE = 0.08;
export const MARKER_STANDOFF = 0.05;

/** The cards whose chapters carry the two highlights. */
const CARD_WORK = 2;
const CARD_TALL = 4;

/**
 * The marker's centre: the knee at the top of the kick, moved
 * `MARKER_STANDOFF` body heights toward the viewer.
 *
 * @param kneeTop The called leg's knee at the top hold.
 * @param towardViewer Unit vector toward the reader's camera, same space.
 * @param bodyHeight Standing height, same units.
 */
export function markerPlacement(
  kneeTop: THREE.Vector3,
  towardViewer: THREE.Vector3,
  bodyHeight: number,
  into = new THREE.Vector3(),
): THREE.Vector3 {
  return into.copy(kneeTop).addScaledVector(towardViewer, MARKER_STANDOFF * bodyHeight);
}

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** 0 outside [a, b], 1 at its middle, a soft hump between. */
function hump(t: number, a: number, b: number): number {
  if (t < a || t > b) return 0;
  const mid = (a + b) / 2;
  const half = (b - a) / 2;
  return 1 - Math.min(1, Math.abs(t - mid) / half) ** 2;
}

/** The chapter (card) a clip time is in. */
function cardAt(t: number): number {
  let found = 0;
  for (let i = 0; i < BHANGRA_CHAPTERS.length; i += 1) if (t >= BHANGRA_CHAPTERS[i].fromMs) found = i;
  return found;
}

/** Kicks on `t`'s card that are back down by `t`: each has counted. */
export function kicksCountedAt(t: number): { card: number; counted: BhangraKick[] } {
  const card = cardAt(t);
  return { card, counted: BHANGRA_KICKS.filter((k) => k.card === card && k.lowered <= t) };
}

/** The kick the marker is showing at `t`: the one under way, else the next one. */
export function kickShownAt(t: number): BhangraKick {
  for (const k of BHANGRA_KICKS) if (t <= k.end) return k;
  return BHANGRA_KICKS[BHANGRA_KICKS.length - 1];
}

/** A sprite drawn into a canvas. Null without a DOM. */
function canvasSprite(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): {
  sprite: THREE.Sprite; redraw: () => void;
} | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const redraw = (): void => {
    g.clearRect(0, 0, w, h);
    draw(g);
    texture.needsUpdate = true;
  };
  redraw();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false,
  }));
  sprite.renderOrder = 10;
  return { sprite, redraw };
}

/** A soft round glow texture. */
function glowTexture(rgb: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0, `rgba(${rgb},0.9)`);
  grad.addColorStop(0.45, `rgba(${rgb},0.35)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function popLabel(text: string, color: string, size: number): ReturnType<typeof canvasSprite> {
  return canvasSprite(512, 112, (g) => {
    g.font = `800 ${size}px "Space Grotesk", system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // A dark pill behind the words, so they read on the wall and the sky alike.
    const w = Math.min(500, g.measureText(text).width + 48);
    g.fillStyle = 'rgba(40,22,8,0.74)';
    g.beginPath();
    g.roundRect(256 - w / 2, 12, w, 88, 44);
    g.fill();
    g.fillStyle = color;
    g.fillText(text, 256, 58);
  });
}

function bhangraProps(): StageProps {
  const ringMat = new THREE.MeshStandardMaterial({
    color: ACCENT, emissive: new THREE.Color(ACCENT), emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.1, fog: false,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, MARKER_TUBE, 12, 56), ringMat);

  const plusOne = popLabel('+1 kick', '#FFF3D0', 56);
  const beatPop = popLabel('DHOL BEAT', '#FFD23F', 62);

  const workTex = glowTexture('255,154,74');
  const work = [0, 1].map(() => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: workTex ?? undefined, color: WORK, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthTest: false, depthWrite: false, fog: false,
    }));
    sp.renderOrder = 9;
    return sp;
  });

  // Card 5's line along her back, in a group that follows her sideways shift.
  const backMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    side: THREE.DoubleSide,
  });
  const back = new THREE.Mesh(new THREE.BufferGeometry(), backMat);
  back.renderOrder = 8;
  const backGroup = new THREE.Group();
  backGroup.add(back);

  let counted = -1;
  let beats = -1;
  let tallyKicks = 0;
  let tallyBeats = 0;
  const tally = canvasSprite(320, 110, (g) => {
    g.fillStyle = 'rgba(40,22,8,0.8)';
    g.beginPath();
    g.roundRect(4, 4, 312, 102, 20);
    g.fill();
    // The saffron band with a dhol drum per beat, as the live screen draws it.
    g.strokeStyle = SAFFRON;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(24, 38);
    g.lineTo(150, 38);
    g.stroke();
    for (let i = 0; i < DEMO_DHOL_BEATS_MAX; i += 1) {
      const x = 24 + 126 * ((i + 1) / (DEMO_DHOL_BEATS_MAX + 1));
      const on = i < tallyBeats;
      g.beginPath();
      g.arc(x, 38, 13, 0, Math.PI * 2);
      g.fillStyle = on ? GOLD : 'rgba(40,22,8,0.9)';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = on ? '#FFFFFF' : 'rgba(232,176,75,0.45)';
      g.stroke();
      g.beginPath();
      g.arc(x, 38, 6, 0, Math.PI * 2);
      g.lineWidth = 2;
      g.strokeStyle = on ? '#3A2515' : 'rgba(255,255,255,0.25)';
      g.stroke();
    }
    g.font = '700 26px "Space Grotesk", system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(`${tallyBeats}/${DEMO_DHOL_BEATS_MAX}`, 168, 38);
    g.font = '600 22px "Space Grotesk", system-ui, sans-serif';
    g.fillStyle = 'rgba(255,243,208,0.9)';
    g.fillText(`dhol beats · ${tallyKicks} ${tallyKicks === 1 ? 'kick' : 'kicks'}`, 24, 82);
  });

  let ctxRef: PropContext | null = null;
  let parent: THREE.Object3D | null = null;
  let bodyH = 1;
  /** The ring's centre per leg, and its facing, in the parent's space. */
  const markerAt: Record<'L' | 'R', THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const facing = new THREE.Quaternion();
  const popBase = new THREE.Vector3();
  const pelvisStart = new THREE.Vector3();
  const anterior = new THREE.Vector3(0, 0, 1);

  const toParent = (w: THREE.Vector3): THREE.Vector3 => (ctxRef?.stage ? ctxRef.stage.worldToLocal(w.clone()) : w.clone());
  const jointAt = (id: Parameters<PropContext['joint']>[0]): THREE.Vector3 | null => {
    const o = ctxRef?.joint(id);
    return o ? toParent(o.getWorldPosition(new THREE.Vector3())) : null;
  };

  const placeTally = (width: number): void => {
    if (!tally || !ctxRef) return;
    const cssW = 150;
    const cssH = cssW * (110 / 320);
    ctxRef.rig.pixelToWorld(width - 16 - cssW / 2, 84 + cssH / 2, 0, tally.sprite.position);
    tally.sprite.scale.set(cssW, cssH, 1);
  };

  const measure = (ctx: PropContext): void => {
    ctxRef = ctx;
    parent = ctx.stage ?? ctx.scene;
    bodyH = ctx.bodyHeight();

    // Her anterior, in the parent's space, from the start pose.
    ctx.poseAt(BHANGRA_CHAPTERS[1].fromMs);
    const pelvis = jointAt('pelvis');
    const toe = ctx.bone('Bip01_L_Toe0');
    const ankle = jointAt('ankleL');
    if (pelvis) pelvisStart.copy(pelvis);
    if (toe && ankle) anterior.copy(toParent(toe.getWorldPosition(new THREE.Vector3())).sub(ankle).setY(0).normalize());
    buildBackLine(ctx);

    // The ring at each leg's knee, at the top of that leg's first kick.
    const first = (leg: 'L' | 'R'): BhangraKick | undefined => BHANGRA_KICKS.find((k) => k.leg === leg);
    for (const leg of ['L', 'R'] as const) {
      const k = first(leg);
      if (!k) continue;
      ctx.poseAt((k.top + k.lowerFrom) / 2);
      const kneeObj = ctx.joint(leg === 'L' ? 'kneeL' : 'kneeR');
      if (!kneeObj) continue;
      const kw = kneeObj.getWorldPosition(new THREE.Vector3());
      const toward = ctx.rig.camera.position.clone().sub(kw).normalize();
      const kneeP = toParent(kw);
      const towardP = toParent(kw.clone().add(toward)).sub(kneeP).normalize();
      markerPlacement(kneeP, towardP, bodyH, markerAt[leg]);
      facing.setFromUnitVectors(new THREE.Vector3(0, 0, 1), towardP);
    }
    ring.quaternion.copy(facing);
    const r = MARKER_RADIUS * bodyH;
    ring.scale.setScalar(r);
    // The pops rise behind her, above the kicking foot, over the wall: never
    // over her arms or the leg.
    popBase.copy(pelvisStart).addScaledVector(anterior, -bodyH * 0.25).add(new THREE.Vector3(0, bodyH * 0.1, 0));
    placeTally(ctx.rig.viewport.width);
  };

  /**
   * A soft, straight plumb line just behind her back, hips to shoulders, from
   * the start pose: the line her back keeps to while the leg moves.
   */
  const buildBackLine = (ctx: PropContext): void => {
    const root = ctx.root;
    root.updateMatrixWorld(true);
    const pelvis = jointAt('pelvis');
    const neck = jointAt('neck');
    if (!pelvis || !neck) return;
    const BINS = 16;
    const y0 = pelvis.y;
    const y1 = neck.y - (neck.y - pelvis.y) * 0.08;
    const edge = new Array<number>(BINS).fill(-Infinity);
    const v = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 2) {
        m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
        const p = toParent(v);
        if (p.y < y0 || p.y > y1) continue;
        const rel = p.clone().sub(pelvis);
        // Near the midline only: the back, not the arms.
        const lateral = rel.clone().sub(anterior.clone().multiplyScalar(rel.dot(anterior))).setY(0).length();
        if (lateral > bodyH * 0.06) continue;
        const bin = Math.min(BINS - 1, Math.floor(((p.y - y0) / (y1 - y0)) * BINS));
        const behind = -rel.dot(anterior);
        if (behind > edge[bin]) edge[bin] = behind;
      }
    });
    for (let b = 0; b < BINS; b += 1) if (!Number.isFinite(edge[b])) edge[b] = 0;
    const halfW = bodyH * 0.007;
    // Straight: as far behind her as the furthest point of her back, plus a gap.
    const behind = Math.max(...edge) + bodyH * 0.02;
    const positions: number[] = [];
    for (let b = 0; b < BINS; b += 1) {
      const y = y0 + ((b + 0.5) / BINS) * (y1 - y0);
      const c = pelvis.clone().addScaledVector(anterior, -behind).setY(y);
      // The ribbon's width runs front-to-back, so a reader seeing her from
      // the side sees it face-on.
      const side = anterior.clone().multiplyScalar(halfW);
      const a = c.clone().sub(side);
      const d = c.clone().add(side);
      positions.push(a.x, a.y, a.z, d.x, d.y, d.z);
    }
    const index: number[] = [];
    for (let b = 0; b < BINS - 1; b += 1) {
      const i = b * 2;
      index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(index);
    back.geometry.dispose();
    back.geometry = geo;
  };

  return {
    init(ctx: PropContext): void {
      measure(ctx);
      const p = parent ?? ctx.scene;
      p.add(ring, backGroup);
      for (const w of work) p.add(w);
      if (plusOne) { plusOne.sprite.visible = false; p.add(plusOne.sprite); }
      if (beatPop) { beatPop.sprite.visible = false; p.add(beatPop.sprite); }
      if (tally) ctx.scene.add(tally.sprite);
    },

    update(frame: PropFrame): void {
      const t = frame.tMs;
      const card = frame.card ?? cardAt(t);
      const shown = kickShownAt(t);
      ring.position.copy(markerAt[shown.leg]);

      // Called from just before the weight shifts until the knee arrives; a
      // white flash as it does; a low steady glow otherwise.
      const call = hump(t, shown.start - 200, shown.top + 60);
      let flash = 0;
      let lastCounted: BhangraKick | null = null;
      let popAge = Infinity;
      for (const k of BHANGRA_KICKS) {
        const d = t - k.top;
        if (d >= 0 && d < 220) flash = Math.max(flash, 1 - d / 220);
        const c = t - k.lowered;
        if (c >= 0 && c < popAge) { popAge = c; lastCounted = k; }
      }
      const pulse = frame.still ? 0 : 0.5 + 0.5 * Math.sin(t / 130);
      ringMat.emissiveIntensity = 0.25 + call * (0.8 + 0.3 * pulse) + flash * 1.4;
      ringMat.color.set(flash > 0.3 ? GLOW : ACCENT);
      const r = MARKER_RADIUS * bodyH;
      const s = r * (1 + call * 0.06 + flash * 0.16);
      ring.scale.setScalar(s);

      const up = new THREE.Vector3(0, 1, 0);
      if (plusOne) {
        const life = lastCounted ? Math.min(900, lastCounted.end - lastCounted.lowered + 400) : 900;
        const on = popAge < life;
        plusOne.sprite.visible = on;
        if (on) {
          const u = popAge / life;
          plusOne.sprite.material.opacity = u < 0.12 ? u / 0.12 : 1 - Math.max(0, (u - 0.6) / 0.4);
          plusOne.sprite.position.copy(popBase).addScaledVector(up, bodyH * (0.02 + u * 0.04));
          plusOne.sprite.scale.set(bodyH * 0.24, bodyH * 0.053, 1);
        }
      }

      // The tally: kicks counted on this card; a dhol beat for each full window.
      const { counted: done } = kicksCountedAt(t);
      const nBeats = Math.min(DEMO_DHOL_BEATS_MAX, Math.floor(done.length / DEMO_STREAK_WINDOW));
      if (tally && (done.length !== counted || nBeats !== beats)) {
        counted = done.length;
        beats = nBeats;
        tallyKicks = done.length;
        tallyBeats = nBeats;
        tally.redraw();
      }
      if (beatPop) {
        const earned = nBeats > 0 ? done[nBeats * DEMO_STREAK_WINDOW - 1] : null;
        const age = earned ? t - earned.lowered : Infinity;
        const on = age >= 0 && age < 1400;
        beatPop.sprite.visible = on;
        if (on) {
          const u = age / 1400;
          beatPop.sprite.material.opacity = u < 0.1 ? u / 0.1 : 1 - Math.max(0, (u - 0.7) / 0.3);
          beatPop.sprite.position.copy(popBase).addScaledVector(up, bodyH * (0.08 + u * 0.03));
          const k = 1 + 0.15 * Math.max(0, 1 - u * 5);
          beatPop.sprite.scale.set(bodyH * 0.3 * k, bodyH * 0.066 * k, 1);
          if (plusOne && age < 900) plusOne.sprite.visible = false;
        }
      }

      // Card 3: the working hip and seat glow; card 5: the line along her back.
      const ch = BHANGRA_CHAPTERS[Math.min(BHANGRA_CHAPTERS.length - 1, card)];
      const inCard = Math.max(0, t - ch.fromMs);
      const breathe = frame.still ? 1 : 0.8 + 0.2 * Math.sin(t / 380);
      const workOn = card === CARD_WORK ? smooth(inCard / 400) : 0;
      const hip = jointAt(shown.leg === 'L' ? 'hipL' : 'hipR');
      work.forEach((w, i) => {
        w.visible = workOn > 0.01 && !!hip;
        if (!hip) return;
        // The hip itself, then the seat just behind and below it.
        w.position.copy(hip).addScaledVector(anterior, -bodyH * (i === 0 ? 0.02 : 0.07)).add(new THREE.Vector3(0, i === 0 ? 0 : -bodyH * 0.02, 0));
        const sc = bodyH * (i === 0 ? 0.12 : 0.15);
        w.scale.set(sc, sc, 1);
        w.material.opacity = 0.6 * workOn * breathe;
      });
      const tallOn = card === CARD_TALL ? smooth(inCard / 400) : 0;
      back.visible = tallOn > 0.01;
      backMat.opacity = 0.85 * tallOn * breathe;
      const pelvis = jointAt('pelvis');
      if (pelvis) backGroup.position.copy(pelvis).sub(pelvisStart);
    },

    resize(width: number): void {
      if (ctxRef) measure(ctxRef);
      placeTally(width);
    },
  };
}

export function bhangraKickbackStageProps(): StagePropsFactory {
  return () => bhangraProps();
}
