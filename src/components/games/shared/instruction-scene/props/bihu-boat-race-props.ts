/**
 * bihu-boat-race-props — the glowing oar handle, the "+1 stroke" pop, the
 * reed-cord tally, and two teaching highlights, drawn in the live playing
 * screen's colours (`src/games/bihu-boat-race/ui.ts`: REACH cyan for the call,
 * REED green for a river reed).
 *
 * ── WHERE THE HANDLE IS ──
 *
 * Exactly where the fingertips ARRIVE at full reach: measured once, at init,
 * from the clip's held start pose, and laid across the width of both hands,
 * just beyond the fingertips so they touch it and never pass into it. It does
 * NOT reset further out between strokes the way the live target drifts: the
 * arms are already straight at full reach, so a further handle could only be
 * reached by sliding the body. See {@link oarHandlePlacement}, which the pose
 * check measures too.
 *
 * ── WHEN IT GLOWS ──
 *
 * Read off the clip's own exported strokes. The handle is lit while the
 * fingertips are on it and fades as the hands pull away. When the elbows
 * land at the hips it flashes and "+1 stroke" pops, and at once it calls
 * again (a cyan pulse through the pause), so the arms reach back out to it.
 * Call, reach, pull: the order the engine counts a stroke in.
 *
 * ── THE TALLY ──
 *
 * The live activity collects a river reed for every `STREAK_TARGET` (5) clean
 * strokes in a row, up to `MAX_REEDS` (3), and draws a reed cord top right.
 * The same cord sits top right here with the streak under it, counting the
 * strokes shown on the current card; the last card's fifth stroke collects a
 * reed. The two constants are copied, not imported, so the engine never enters
 * this lazily-loaded chunk; the pose check asserts they match.
 *
 * ── THE TWO HIGHLIGHTS ──
 *
 * Card 3 ("Drive the elbows home") glows softly over the shoulders and upper
 * back, the muscles doing the work. Card 5 ("Only your arms move") lays a
 * soft line on the mat along her legs and body, to show that they stay put.
 */

import * as THREE from 'three';

import { BIHU_CHAPTERS, BIHU_STROKES, type BihuStroke } from '../clips/bihu-boat-race';
import type { PropContext, PropFrame, StageProps, StagePropsFactory } from '../stage-props';

/** `ui.ts`'s REACH, the cue colour. */
const REACH = 0x7de3ff;
/** `ui.ts`'s REED. */
const REED = '#4CAF7D';
/** The pull colour, for the worked-muscle glow. */
const WORK = 0xff9a5c;
const WOOD = 0x9a6a3a;

/** `GAME.STREAK_TARGET` and `GAME.MAX_REEDS` in `activity.ts`. */
export const DEMO_STREAK_TARGET = 5;
export const DEMO_MAX_REEDS = 3;

/** The handle's radius and how far it runs past each hand, in body heights. */
export const HANDLE_RADIUS = 0.0095;
export const HANDLE_OVERHANG = 0.045;

/** The card whose chapter holds the start pose still, and the two highlight cards. */
const CARD_START = 1;
const CARD_WORK = 2;
const CARD_STILL = 4;

/** A handle: its centre, unit axis and half-length, all in one space. */
export interface OarHandle {
  readonly centre: THREE.Vector3;
  readonly axis: THREE.Vector3;
  readonly halfLength: number;
  readonly radius: number;
}

/**
 * The oar handle at full reach: across both hands, its near surface just
 * touching the fingertips.
 *
 * @param tipL,tipR The fingertips at full reach.
 * @param forward   Unit vector along the body toward the head, in the mat plane.
 * @param bodyHeight Standing height, same units.
 */
export function oarHandlePlacement(
  tipL: THREE.Vector3,
  tipR: THREE.Vector3,
  forward: THREE.Vector3,
  bodyHeight: number,
): OarHandle {
  const radius = HANDLE_RADIUS * bodyHeight;
  const across = tipL.clone().sub(tipR);
  across.addScaledVector(forward, -across.dot(forward));
  const span = across.length();
  const axis = span > 1e-9 ? across.divideScalar(span) : new THREE.Vector3(1, 0, 0);
  const centre = tipL.clone().add(tipR).multiplyScalar(0.5).addScaledVector(forward, radius);
  return { centre, axis, halfLength: span / 2 + HANDLE_OVERHANG * bodyHeight, radius };
}

/**
 * A fingertip from the hand's middle-finger bones: the last joint plus most
 * of one more phalanx. The pose check measures the real skin tip against it.
 */
export function fingertipOf(ctx: Pick<PropContext, 'bone'>, side: 'L' | 'R'): THREE.Vector3 | null {
  const a = ctx.bone(`Bip01_${side}_Finger21`);
  const b = ctx.bone(`Bip01_${side}_Finger22`);
  if (!a || !b) return null;
  const pa = a.getWorldPosition(new THREE.Vector3());
  const pb = b.getWorldPosition(new THREE.Vector3());
  return pb.clone().add(pb.clone().sub(pa).multiplyScalar(0.9));
}

function smooth(u: number): number {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

/** How lit the handle is at `t`: on at full reach, off while pulled. */
export function handleGlowAt(t: number): number {
  for (const s of BIHU_STROKES) {
    if (t < s.start || t >= s.end) continue;
    const pull = s.pulled - s.start;
    if (t < s.pulled) return 1 - 0.85 * smooth((t - s.start) / (pull * 0.6));
    if (t < s.reachFrom) return 0.15 + 0.85 * smooth((t - s.pulled) / Math.max(1, s.reachFrom - s.pulled));
    return 1;
  }
  return 1;
}

/** The chapter (card) a clip time is in. */
function cardAt(t: number): number {
  let found = 0;
  for (let i = 0; i < BIHU_CHAPTERS.length; i += 1) if (t >= BIHU_CHAPTERS[i].fromMs) found = i;
  return found;
}

/** Strokes on `card` whose pull has landed by `t`. */
export function strokesLandedAt(t: number): { card: number; landed: BihuStroke[] } {
  const card = cardAt(t);
  return { card, landed: BIHU_STROKES.filter((s) => s.card === card && s.pulled <= t) };
}

/** A text/graphic sprite drawn into a canvas. Null without a DOM. */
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
    // A dark pill behind the words, so they read on the sand and the mat alike.
    const w = Math.min(500, g.measureText(text).width + 48);
    g.fillStyle = 'rgba(10,18,26,0.72)';
    g.beginPath();
    g.roundRect(256 - w / 2, 12, w, 88, 44);
    g.fill();
    g.fillStyle = color;
    g.fillText(text, 256, 58);
  });
}

function bihuProps(): StageProps {
  const wood = new THREE.MeshStandardMaterial({
    color: WOOD, roughness: 0.55, metalness: 0.05, emissive: new THREE.Color(REACH), emissiveIntensity: 0.2,
  });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1), wood);
  const shellMat = new THREE.MeshBasicMaterial({
    color: REACH, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1), shellMat);
  shell.renderOrder = 5;

  const plusOne = popLabel('+1 stroke', '#E8FBFF', 54);
  const reedPop = popLabel('RIVER REED', '#7FE0A6', 60);

  // The worked-muscle glow (card 3): both shoulders and the upper back.
  const workTex = glowTexture('255,154,92');
  const work = [0, 1, 2].map(() => {
    const m = new THREE.SpriteMaterial({
      map: workTex ?? undefined, color: WORK, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthTest: false, depthWrite: false, fog: false,
    });
    const sp = new THREE.Sprite(m);
    sp.renderOrder = 9;
    return sp;
  });

  // The still line (card 5): a ribbon on the mat along her near side.
  const lineMat = new THREE.MeshBasicMaterial({
    color: 0xe8fbff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    side: THREE.DoubleSide,
  });
  const line = new THREE.Mesh(new THREE.BufferGeometry(), lineMat);
  line.renderOrder = 4;

  let streakShown = -1;
  let reedsShown = -1;
  let tallyStreak = 0;
  let tallyReeds = 0;
  const tally = canvasSprite(320, 110, (g) => {
    g.fillStyle = 'rgba(10,18,26,0.82)';
    g.beginPath();
    g.roundRect(4, 4, 312, 102, 20);
    g.fill();
    // The reed cord.
    for (let i = 0; i < DEMO_MAX_REEDS; i += 1) {
      const x = 44 + i * 26;
      g.beginPath();
      g.moveTo(x, 20);
      g.lineTo(x, 56);
      g.lineCap = 'round';
      g.lineWidth = i < tallyReeds ? 8 : 4;
      g.strokeStyle = i < tallyReeds ? REED : 'rgba(255,255,255,0.35)';
      g.stroke();
    }
    g.font = '700 26px "Space Grotesk", system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(`${tallyReeds}/${DEMO_MAX_REEDS} reeds`, 128, 38);
    // The streak: five dots, lit per stroke in rhythm.
    for (let i = 0; i < DEMO_STREAK_TARGET; i += 1) {
      g.beginPath();
      g.arc(52 + i * 26, 84, 8, 0, Math.PI * 2);
      g.fillStyle = i < tallyStreak ? '#7DE3FF' : 'rgba(255,255,255,0.22)';
      g.fill();
    }
    g.font = '600 20px "Space Grotesk", system-ui, sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText('in rhythm', 190, 85);
  });

  let ctxRef: PropContext | null = null;
  let parent: THREE.Object3D | null = null;
  let placed: OarHandle | null = null;
  /** Along her body toward the head, in the stage's space. */
  const fwd = new THREE.Vector3(1, 0, 0);
  /** Where the pops rise from: over her head, not off past the handle. */
  const popBase = new THREE.Vector3();
  let bodyH = 1;
  const workLocal: THREE.Vector3[] = [];

  const placeTally = (width: number): void => {
    if (!tally || !ctxRef) return;
    const cssW = 150;
    const cssH = cssW * (110 / 320);
    ctxRef.rig.pixelToWorld(width - 16 - cssW / 2, 84 + cssH / 2, 0, tally.sprite.position);
    tally.sprite.scale.set(cssW, cssH, 1);
  };

  /** Everything measured off the posed body, in the stage's space. */
  const measure = (ctx: PropContext): void => {
    ctxRef = ctx;
    parent = ctx.stage ?? ctx.scene;
    bodyH = ctx.bodyHeight();
    const toParent = (w: THREE.Vector3): THREE.Vector3 => (ctx.stage ? ctx.stage.worldToLocal(w.clone()) : w.clone());
    const joint = (id: Parameters<PropContext['joint']>[0]): THREE.Vector3 | null => {
      const o = ctx.joint(id);
      return o ? toParent(o.getWorldPosition(new THREE.Vector3())) : null;
    };

    // The held start pose (card 2's chapter): full reach.
    ctx.poseAt(BIHU_CHAPTERS[CARD_START].fromMs);
    const tl = fingertipOf(ctx, 'L');
    const tr = fingertipOf(ctx, 'R');
    const pelvis = joint('pelvis');
    const head = joint('head');
    if (!tl || !tr || !pelvis || !head) return;
    const forward = head.clone().sub(pelvis).setY(0).normalize();
    placed = oarHandlePlacement(toParent(tl), toParent(tr), forward, bodyH);
    fwd.copy(forward);
    popBase.copy(placed.centre).addScaledVector(fwd, -bodyH * 0.2);
    handle.position.copy(placed.centre);
    handle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), placed.axis);
    handle.scale.set(placed.radius, placed.halfLength * 2, placed.radius);
    shell.position.copy(placed.centre);
    shell.quaternion.copy(handle.quaternion);
    shell.scale.set(placed.radius * 2.1, placed.halfLength * 2 + placed.radius * 2, placed.radius * 2.1);

    // The worked-muscle glow: over each shoulder and the upper back.
    const sl = joint('shoulderL');
    const sr = joint('shoulderR');
    const chest = joint('chest');
    const neck = joint('neck');
    workLocal.length = 0;
    if (sl && sr && chest && neck) {
      const up = new THREE.Vector3(0, bodyH * 0.06, 0);
      workLocal.push(sl.clone().add(up), sr.clone().add(up), chest.clone().lerp(neck, 0.45).add(up));
    }

    // The still line: her near-side outline on the mat, toes to armpit.
    buildLine(ctx, forward, toParent);

    placeTally(ctx.rig.viewport.width);
  };

  const buildLine = (
    ctx: PropContext,
    forward: THREE.Vector3,
    toParent: (w: THREE.Vector3) => THREE.Vector3,
  ): void => {
    const root = ctx.root;
    root.updateMatrixWorld(true);
    const side = new THREE.Vector3(0, 1, 0).cross(forward).normalize();
    // Which side faces the reader.
    const cam = toParent(ctx.rig.camera.position.clone());
    const pelvis = ctx.joint('pelvis');
    const shoulder = ctx.joint('shoulderL');
    const toe = ctx.bone('Bip01_L_Toe0');
    if (!pelvis || !shoulder || !toe) return;
    const mid = toParent(pelvis.getWorldPosition(new THREE.Vector3()));
    if (side.dot(cam.clone().sub(mid)) < 0) side.negate();
    const fFrom = toParent(toe.getWorldPosition(new THREE.Vector3())).sub(mid).dot(forward) - bodyH * 0.03;
    const fTo = toParent(shoulder.getWorldPosition(new THREE.Vector3())).sub(mid).dot(forward) - bodyH * 0.05;
    const BINS = 28;
    const edge = new Array<number>(BINS).fill(-Infinity);
    const v = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 2) {
        m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
        const p = toParent(v).sub(mid);
        const f = p.dot(forward);
        if (f < fFrom || f > fTo) continue;
        const bin = Math.min(BINS - 1, Math.floor(((f - fFrom) / (fTo - fFrom)) * BINS));
        const s = p.dot(side);
        if (s > edge[bin]) edge[bin] = s;
      }
    });
    // Stage space is the untilted world, so the mat is at the world floor.
    // Clearly above the mat's own lift, or the mat hides it.
    const y = ctx.floorY() + bodyH * 0.008;
    // Fill empty bins, then smooth: the outline of a skinned mesh is noisy.
    let prev = edge.find((e) => Number.isFinite(e)) ?? 0;
    for (let b = 0; b < BINS; b += 1) { if (!Number.isFinite(edge[b])) edge[b] = prev; prev = edge[b]; }
    for (let pass = 0; pass < 3; pass += 1) {
      const copy = edge.slice();
      for (let b = 0; b < BINS; b += 1) {
        const lo = Math.max(0, b - 2);
        const hi = Math.min(BINS - 1, b + 2);
        let sum = 0;
        for (let k = lo; k <= hi; k += 1) sum += copy[k];
        edge[b] = Math.max(copy[b], sum / (hi - lo + 1));
      }
    }
    const halfW = bodyH * 0.011;
    const off = bodyH * 0.012;
    const positions: number[] = [];
    const alphas: number[] = [];
    let last = 0;
    for (let b = 0; b < BINS; b += 1) {
      const s = Number.isFinite(edge[b]) ? edge[b] : last;
      last = s;
      const f = fFrom + ((b + 0.5) / BINS) * (fTo - fFrom);
      const c = mid.clone().addScaledVector(forward, f).addScaledVector(side, s + off).setY(y);
      const a = c.clone().addScaledVector(side, -halfW);
      const d = c.clone().addScaledVector(side, halfW);
      positions.push(a.x, a.y, a.z, d.x, d.y, d.z);
      const fade = Math.min(1, Math.min(b, BINS - 1 - b) / 3);
      alphas.push(fade, fade);
    }
    const index: number[] = [];
    for (let b = 0; b < BINS - 1; b += 1) {
      const i = b * 2;
      index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(index);
    line.geometry.dispose();
    line.geometry = geo;
  };

  return {
    init(ctx: PropContext): void {
      measure(ctx);
      const p = parent ?? ctx.scene;
      p.add(handle, shell, line);
      for (const w of work) p.add(w);
      if (plusOne) { plusOne.sprite.visible = false; p.add(plusOne.sprite); }
      if (reedPop) { reedPop.sprite.visible = false; p.add(reedPop.sprite); }
      if (tally) ctx.scene.add(tally.sprite);
    },

    update(frame: PropFrame): void {
      const t = frame.tMs;
      const card = frame.card ?? cardAt(t);
      const glow = handleGlowAt(t);
      // Pulse while calling, steady otherwise; a white flash when a pull lands.
      let flash = 0;
      let popAge = Infinity;
      let lastLanded: BihuStroke | null = null;
      for (const s of BIHU_STROKES) {
        const d = t - s.pulled;
        if (d >= 0 && d < 180) flash = Math.max(flash, 1 - d / 180);
        if (d >= 0 && d < popAge) { popAge = d; lastLanded = s; }
      }
      const pulse = frame.still ? 0 : 0.5 + 0.5 * Math.sin(t / 140);
      const calling = glow < 0.999 && glow > 0.15 ? 1 : 0;
      wood.emissiveIntensity = 0.15 + glow * 0.75 + calling * pulse * 0.35 + flash * 1.2;
      shellMat.opacity = Math.min(0.9, 0.08 + glow * 0.32 + calling * pulse * 0.25 + flash * 0.5);
      shellMat.color.set(flash > 0.3 ? 0xffffff : REACH);

      const up = new THREE.Vector3(0, 1, 0);
      if (plusOne && placed) {
        const life = lastLanded ? Math.min(900, (lastLanded.reached - lastLanded.pulled) + 200) : 900;
        const on = popAge < life;
        plusOne.sprite.visible = on;
        if (on) {
          const u = popAge / life;
          plusOne.sprite.material.opacity = u < 0.12 ? u / 0.12 : 1 - Math.max(0, (u - 0.6) / 0.4);
          plusOne.sprite.position.copy(popBase).addScaledVector(up, bodyH * (0.2 + u * 0.05));
          plusOne.sprite.scale.set(bodyH * 0.4, bodyH * 0.0875, 1);
        }
      }

      // The tally: strokes landed on this card, and the reed on the fifth.
      const { landed } = strokesLandedAt(t);
      const reeds = Math.min(DEMO_MAX_REEDS, Math.floor(landed.length / DEMO_STREAK_TARGET));
      const streak = landed.length - reeds * DEMO_STREAK_TARGET;
      if (tally && (streak !== streakShown || reeds !== reedsShown)) {
        streakShown = streak;
        reedsShown = reeds;
        tallyStreak = streak;
        tallyReeds = reeds;
        tally.redraw();
      }
      if (reedPop && placed) {
        const fifth = landed.length >= DEMO_STREAK_TARGET ? landed[DEMO_STREAK_TARGET - 1] : null;
        const age = fifth ? t - fifth.pulled : Infinity;
        const on = age >= 0 && age < 1600;
        reedPop.sprite.visible = on;
        if (on) {
          const u = age / 1600;
          reedPop.sprite.material.opacity = u < 0.1 ? u / 0.1 : 1 - Math.max(0, (u - 0.7) / 0.3);
          reedPop.sprite.position.copy(popBase).addScaledVector(up, bodyH * (0.34 + u * 0.04));
          const k = 1 + 0.15 * Math.max(0, 1 - u * 5);
          reedPop.sprite.scale.set(bodyH * 0.55 * k, bodyH * 0.12 * k, 1);
          if (plusOne && age < 900) plusOne.sprite.visible = false;
        }
      }

      // Card 3: the worked muscles glow; card 5: the still line.
      const ch = BIHU_CHAPTERS[Math.min(BIHU_CHAPTERS.length - 1, card)];
      const inCard = Math.max(0, t - ch.fromMs);
      const breathe = frame.still ? 1 : 0.8 + 0.2 * Math.sin(t / 380);
      const workOn = card === CARD_WORK ? smooth(inCard / 500) : 0;
      work.forEach((w, i) => {
        const base = workLocal[i];
        w.visible = workOn > 0.01 && !!base;
        if (!base) return;
        w.position.copy(base);
        const s = bodyH * (i === 2 ? 0.2 : 0.14);
        w.scale.set(s, s, 1);
        w.material.opacity = 0.55 * workOn * breathe;
      });
      const lineOn = card === CARD_STILL ? smooth(inCard / 500) : 0;
      line.visible = lineOn > 0.01;
      lineMat.opacity = 0.75 * lineOn * breathe;
    },

    resize(width: number): void {
      if (ctxRef) measure(ctxRef);
      placeTally(width);
    },
  };
}

export function bihuBoatRaceStageProps(): StagePropsFactory {
  return () => bihuProps();
}
