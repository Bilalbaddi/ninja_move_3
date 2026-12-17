/**
 * zanskar-ice-crossing-props — the glowing knee mark, the bridge line, the
 * "+1 march" and "ICE CRYSTAL" pops, the ice-crystal tally, and card 3's
 * glow over the muscles holding the bridge, in the activity's own colours
 * (`ui.ts`: ICE #7DD8F0 for the mark and the hip line, CRYSTAL #B8ECFF for
 * the tally, AMBER #FFB547 for hips down).
 *
 * ── WHERE THE MARK SITS ──
 *
 * The activity draws its mark (`ui.ts`'s `drawKneeMark`, called from
 * `activity.ts` with the CALLED knee) above that knee: a ring with a centre
 * dot and a white lift-progress arc. There it rides a fixed tenth of the frame
 * above the live knee, so a knee never meets it. Here it sits where the
 * called knee ARRIVES at the top of its march, straight above that hip, so
 * the knee rises into it: above the knee being called, in the same colours
 * and shape, but a target to reach rather than a marker that follows. It
 * faces the reader and floats a little toward them, on the ray from the knee
 * to the camera, so it reads as a ring around the knee without passing
 * through the leg. See {@link markerPlacement}, which the pose check measures
 * too.
 *
 * ── WHEN IT GLOWS ──
 *
 * Read off the clip's own exported marches: it glows as each march is called,
 * its arc fills as the knee rises, it flashes as the knee arrives, and it
 * moves above the other knee for the next march. "+1 march" pops once the
 * foot is back flat on its spot.
 *
 * ── THE BRIDGE LINE ──
 *
 * A faint straight line from the shoulders through the hips to the knees,
 * from the bridge pose, on cards 3, 5 and 6: the line the hips stay on. It
 * stays ice-blue because the hips never leave it; it would turn amber if they
 * dropped (`HIP_SAG_M`), which in this demonstration they never do.
 *
 * ── THE TALLY ──
 *
 * The live activity awards an ice crystal for every `STREAK_WINDOW` (5) clean
 * marches in a row, up to `MAX_CRYSTALS` (4), and draws them top right as
 * diamonds on a line. The same diamonds sit top right here, counting the
 * marches shown on the current card; the last card's fifth and tenth marches
 * each pop "ICE CRYSTAL". The constants are copied, not imported, so the
 * engine never enters this lazily-loaded chunk; the pose check asserts they
 * match.
 *
 * ── CARD 3'S GLOW ──
 *
 * "Knee up, hips still": a soft glow over the seat and hips and over the
 * belly, the muscles that hold the bridge while the leg moves.
 */

import * as THREE from 'three';

import { ZANSKAR_CHAPTERS, ZANSKAR_MARCHES, ZANSKAR_SETUPS, type ZanskarMarch } from '../clips/zanskar-ice-crossing';
import type { PropContext, PropFrame, StageProps, StagePropsFactory } from '../stage-props';

/** `ui.ts`'s colours. */
const ICE = 0x7dd8f0;
const CRYSTAL = '#B8ECFF';
const AMBER = 0xffb547;
/** The held-muscle glow. */
const WORK = 0x9fe4ff;

/** `GAME.STREAK_WINDOW` and `GAME.MAX_CRYSTALS` in `activity.ts`. */
export const DEMO_STREAK_WINDOW = 5;
export const DEMO_CRYSTALS_MAX = 4;

/** Mark ring radius and its stand-off toward the view camera, in body heights. */
export const MARKER_RADIUS = 0.04;
export const MARKER_TUBE = 0.09;
export const MARKER_STANDOFF = 0.05;

/** How far the hips would have to drop for the line to turn amber, metres at 1.70 m. */
export const HIP_SAG_M = 0.015;

/** The card whose chapter carries the glow, and those that show the bridge line. */
const CARD_WORK = 2;
const CARDS_LINE: readonly number[] = [2, 4, 5];

/**
 * The mark's centre: the knee at the top of the march, moved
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
  for (let i = 0; i < ZANSKAR_CHAPTERS.length; i += 1) if (t >= ZANSKAR_CHAPTERS[i].fromMs) found = i;
  return found;
}

/** Marches on `t`'s card whose foot is back down by `t`: each has counted. */
export function marchesCountedAt(t: number): { card: number; counted: ZanskarMarch[] } {
  const card = cardAt(t);
  return { card, counted: ZANSKAR_MARCHES.filter((m) => m.card === card && m.down <= t) };
}

/** The march the mark is showing at `t`: the one under way on this card, else its next one. */
export function marchShownAt(t: number): ZanskarMarch | null {
  const card = cardAt(t);
  const mine = ZANSKAR_MARCHES.filter((m) => m.card === card);
  for (const m of mine) if (t <= m.end) return m;
  return mine[mine.length - 1] ?? null;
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
    // A dark pill behind the words, so they read on the ice and the rock alike.
    const w = Math.min(500, g.measureText(text).width + 48);
    g.fillStyle = 'rgba(14,26,40,0.78)';
    g.beginPath();
    g.roundRect(256 - w / 2, 12, w, 88, 44);
    g.fill();
    g.fillStyle = color;
    g.fillText(text, 256, 58);
  });
}

function zanskarProps(): StageProps {
  // The mark: ring, centre dot and a white progress arc, as `drawKneeMark` draws.
  const ringMat = new THREE.MeshStandardMaterial({
    color: ICE, emissive: new THREE.Color(ICE), emissiveIntensity: 0.3, roughness: 0.3, metalness: 0.1, fog: false,
  });
  const mark = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, MARKER_TUBE, 12, 56), ringMat);
  mark.add(ring);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.25, 20), new THREE.MeshBasicMaterial({ color: ICE, fog: false }));
  mark.add(dot);
  const arcMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.95 });
  const arc = new THREE.Mesh(new THREE.BufferGeometry(), arcMat);
  mark.add(arc);
  let arcFrac = -1;
  const setArc = (f: number): void => {
    const q = Math.round(Math.max(0, Math.min(1, f)) * 40) / 40;
    if (q === arcFrac) return;
    arcFrac = q;
    arc.geometry.dispose();
    // Clockwise from the top, as the live arc fills.
    arc.geometry = q > 0
      ? new THREE.TorusGeometry(0.62, 0.11, 8, 48, Math.PI * 2 * q).rotateZ(Math.PI / 2).scale(-1, 1, 1)
      : new THREE.BufferGeometry();
  };

  const plusOne = popLabel('+1 march', '#E8F7FF', 56);
  const crystalPop = popLabel('ICE CRYSTAL', CRYSTAL, 62);

  // The bridge line: a thin ribbon over her, drawn on top like the live overlay.
  const lineMat = new THREE.MeshBasicMaterial({
    color: ICE, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide,
  });
  const line = new THREE.Mesh(new THREE.BufferGeometry(), lineMat);
  line.renderOrder = 9;

  const workTex = glowTexture('159,228,255');
  const work = [0, 1, 2].map(() => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: workTex ?? undefined, color: WORK, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthTest: false, depthWrite: false, fog: false,
    }));
    sp.renderOrder = 9;
    return sp;
  });

  let counted = -1;
  let crystals = -1;
  let tallyMarches = 0;
  let tallyCrystals = 0;
  const tally = canvasSprite(320, 110, (g) => {
    g.fillStyle = 'rgba(14,26,40,0.8)';
    g.beginPath();
    g.roundRect(4, 4, 312, 102, 20);
    g.fill();
    // A line with a diamond per crystal, as the live screen draws it.
    g.strokeStyle = CRYSTAL;
    g.globalAlpha = 0.5;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(24, 38);
    g.lineTo(160, 38);
    g.stroke();
    g.globalAlpha = 1;
    for (let i = 0; i < DEMO_CRYSTALS_MAX; i += 1) {
      const x = 24 + 136 * ((i + 1) / (DEMO_CRYSTALS_MAX + 1));
      const on = i < tallyCrystals;
      g.beginPath();
      g.moveTo(x, 38 - 14);
      g.lineTo(x + 10, 38);
      g.lineTo(x, 38 + 14);
      g.lineTo(x - 10, 38);
      g.closePath();
      g.fillStyle = on ? CRYSTAL : 'rgba(184,236,255,0.2)';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = on ? '#FFFFFF' : 'rgba(255,255,255,0.3)';
      g.stroke();
    }
    g.font = '700 26px "Space Grotesk", system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(`${tallyCrystals}/${DEMO_CRYSTALS_MAX}`, 176, 38);
    g.font = '600 22px "Space Grotesk", system-ui, sans-serif';
    g.fillStyle = 'rgba(232,247,255,0.9)';
    g.fillText(`crystals · ${tallyMarches} ${tallyMarches === 1 ? 'march' : 'marches'}`, 24, 82);
  });

  let ctxRef: PropContext | null = null;
  let parent: THREE.Object3D | null = null;
  let bodyH = 1;
  /** The mark's centre per leg, and its facing, in the parent's space. */
  const markerAt: Record<'L' | 'R', THREE.Vector3> = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  const facing = new THREE.Quaternion();
  const popBase = new THREE.Vector3();
  const bridgeHip = new THREE.Vector3();
  const seat = new THREE.Vector3();
  const belly = new THREE.Vector3();

  const toParent = (w: THREE.Vector3): THREE.Vector3 => (ctxRef?.stage ? ctxRef.stage.worldToLocal(w.clone()) : w.clone());
  const jointAt = (id: Parameters<PropContext['joint']>[0]): THREE.Vector3 | null => {
    const o = ctxRef?.joint(id);
    return o ? toParent(o.getWorldPosition(new THREE.Vector3())) : null;
  };
  const mid = (a: THREE.Vector3 | null, b: THREE.Vector3 | null): THREE.Vector3 | null => (a && b ? a.clone().add(b).multiplyScalar(0.5) : null);

  const placeTally = (width: number): void => {
    if (!tally || !ctxRef) return;
    const cssW = 150;
    const cssH = cssW * (110 / 320);
    ctxRef.rig.pixelToWorld(width - 16 - cssW / 2, 84 + cssH / 2, 0, tally.sprite.position);
    tally.sprite.scale.set(cssW, cssH, 1);
  };

  /** The bridge line: shoulders through hips to knees, extended a little each way, at the bridge. */
  const buildLine = (): void => {
    const shoulder = mid(jointAt('shoulderL'), jointAt('shoulderR'));
    const hip = mid(jointAt('hipL'), jointAt('hipR'));
    const knee = mid(jointAt('kneeL'), jointAt('kneeR'));
    if (!shoulder || !hip || !knee) return;
    bridgeHip.copy(hip);
    const dir = knee.clone().sub(shoulder);
    const a = shoulder.clone().addScaledVector(dir, -0.08);
    const b = knee.clone().addScaledVector(dir, 0.08);
    const toward = ctxRef ? ctxRef.rig.camera.position.clone() : new THREE.Vector3(0, 0, 1);
    const towardP = toParent(toward).sub(hip).normalize();
    const side = new THREE.Vector3().crossVectors(dir, towardP).normalize().multiplyScalar(bodyH * 0.0045);
    const pts = [a.clone().sub(side), a.clone().add(side), b.clone().sub(side), b.clone().add(side)];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
    geo.setIndex([0, 1, 2, 1, 3, 2]);
    line.geometry.dispose();
    line.geometry = geo;
  };

  const measure = (ctx: PropContext): void => {
    ctxRef = ctx;
    parent = ctx.stage ?? ctx.scene;
    bodyH = ctx.bodyHeight();

    // The bridge, still: the line, the hips, the seat and belly glow spots.
    ctx.poseAt(ZANSKAR_CHAPTERS[2].fromMs);
    buildLine();
    const pelvis = jointAt('pelvis');
    const chest = jointAt('chest');
    const head = jointAt('head');
    const up = new THREE.Vector3(0, 1, 0);
    if (pelvis) seat.copy(pelvis).addScaledVector(up, -bodyH * 0.035);
    if (pelvis && chest) belly.copy(pelvis).lerp(chest, 0.45).addScaledVector(up, bodyH * 0.06);
    // The pops rise over her head end, clear of the lifted knee's path.
    if (head) popBase.copy(head).addScaledVector(up, bodyH * 0.22);

    // The mark at each leg's knee, at the top of that leg's first march.
    for (const leg of ['L', 'R'] as const) {
      const m = ZANSKAR_MARCHES.find((q) => q.leg === leg);
      if (!m) continue;
      ctx.poseAt((m.top + m.lowerFrom) / 2);
      const kneeObj = ctx.joint(leg === 'L' ? 'kneeL' : 'kneeR');
      if (!kneeObj) continue;
      const kw = kneeObj.getWorldPosition(new THREE.Vector3());
      const toward = ctx.rig.camera.position.clone().sub(kw).normalize();
      const kneeP = toParent(kw);
      const towardP = toParent(kw.clone().add(toward)).sub(kneeP).normalize();
      markerPlacement(kneeP, towardP, bodyH, markerAt[leg]);
      facing.setFromUnitVectors(new THREE.Vector3(0, 0, 1), towardP);
    }
    mark.quaternion.copy(facing);
    mark.scale.setScalar(MARKER_RADIUS * bodyH);
    placeTally(ctx.rig.viewport.width);
  };

  return {
    init(ctx: PropContext): void {
      measure(ctx);
      const p = parent ?? ctx.scene;
      p.add(mark, line);
      for (const w of work) p.add(w);
      if (plusOne) { plusOne.sprite.visible = false; p.add(plusOne.sprite); }
      if (crystalPop) { crystalPop.sprite.visible = false; p.add(crystalPop.sprite); }
      if (tally) ctx.scene.add(tally.sprite);
    },

    update(frame: PropFrame): void {
      const t = frame.tMs;
      const card = frame.card ?? cardAt(t);
      const shown = marchShownAt(t);
      // On a card that starts flat, the mark appears once the bridge is up.
      const setup = ZANSKAR_SETUPS.find((s) => s.card === card);
      const markOn = setup ? smooth((t - setup.bridged) / 300) : 1;
      mark.visible = !!shown && markOn > 0.01;
      if (shown) {
        mark.position.copy(markerAt[shown.leg]);
        // Called from just before the knee starts up until it arrives; a
        // white flash as it does; a low steady glow otherwise.
        const call = hump(t, shown.start - 250, shown.top + 60);
        let flash = 0;
        for (const m of ZANSKAR_MARCHES) {
          const d = t - m.top;
          if (d >= 0 && d < 240) flash = Math.max(flash, 1 - d / 240);
        }
        const pulse = frame.still ? 0 : 0.5 + 0.5 * Math.sin(t / 130);
        ringMat.emissiveIntensity = 0.3 + call * (0.8 + 0.3 * pulse) + flash * 1.4;
        ringMat.color.set(flash > 0.3 ? 0xe8f7ff : ICE);
        mark.scale.setScalar(MARKER_RADIUS * bodyH * (1 + call * 0.06 + flash * 0.16) * markOn);
        // The arc fills as the knee rises, and empties once the foot is down.
        const rise = t < shown.start ? 0 : t <= shown.top ? smooth((t - shown.start) / Math.max(1, shown.top - shown.start)) : t < shown.down ? 1 : 0;
        setArc(rise);
      }

      // "+1 march" once the foot is back on its spot.
      let lastDown: ZanskarMarch | null = null;
      let popAge = Infinity;
      for (const m of ZANSKAR_MARCHES) {
        const c = t - m.down;
        if (c >= 0 && c < popAge && m.card === card) { popAge = c; lastDown = m; }
      }
      const up = new THREE.Vector3(0, 1, 0);
      if (plusOne) {
        const life = lastDown ? Math.min(900, Math.max(500, lastDown.end - lastDown.down + 450)) : 900;
        const on = popAge < life;
        plusOne.sprite.visible = on;
        if (on) {
          const u = popAge / life;
          plusOne.sprite.material.opacity = u < 0.12 ? u / 0.12 : 1 - Math.max(0, (u - 0.6) / 0.4);
          plusOne.sprite.position.copy(popBase).addScaledVector(up, bodyH * (0.0 + u * 0.03));
          plusOne.sprite.scale.set(bodyH * 0.36, bodyH * 0.079, 1);
        }
      }

      // The tally: marches counted on this card; a crystal for each full streak.
      const { counted: done } = marchesCountedAt(t);
      const nCrystals = Math.min(DEMO_CRYSTALS_MAX, Math.floor(done.length / DEMO_STREAK_WINDOW));
      if (tally && (done.length !== counted || nCrystals !== crystals)) {
        counted = done.length;
        crystals = nCrystals;
        tallyMarches = done.length;
        tallyCrystals = nCrystals;
        tally.redraw();
      }
      if (crystalPop) {
        const earned = nCrystals > 0 ? done[nCrystals * DEMO_STREAK_WINDOW - 1] : null;
        const age = earned ? t - earned.down : Infinity;
        const on = age >= 0 && age < 1300;
        crystalPop.sprite.visible = on;
        if (on) {
          const u = age / 1300;
          crystalPop.sprite.material.opacity = u < 0.1 ? u / 0.1 : 1 - Math.max(0, (u - 0.7) / 0.3);
          crystalPop.sprite.position.copy(popBase).addScaledVector(up, bodyH * (0.06 + u * 0.03));
          const k = 1 + 0.15 * Math.max(0, 1 - u * 5);
          crystalPop.sprite.scale.set(bodyH * 0.5 * k, bodyH * 0.11 * k, 1);
          if (plusOne && age < 900) plusOne.sprite.visible = false;
        }
      }

      const ch = ZANSKAR_CHAPTERS[Math.min(ZANSKAR_CHAPTERS.length - 1, card)];
      const inCard = Math.max(0, t - ch.fromMs);
      const breathe = frame.still ? 1 : 0.8 + 0.2 * Math.sin(t / 380);

      // The bridge line: steady ice-blue while the hips hold it.
      const lineOn = CARDS_LINE.includes(card) ? smooth(inCard / 400) : 0;
      line.visible = lineOn > 0.01;
      const hip = mid(jointAt('hipL'), jointAt('hipR'));
      const sag = hip ? bridgeHip.y - hip.y : 0;
      lineMat.color.set(sag > HIP_SAG_M * (bodyH / 1.7) ? AMBER : ICE);
      lineMat.opacity = 0.55 * lineOn;

      // Card 3: the seat and hips, and the belly, glow softly.
      const workOn = card === CARD_WORK ? smooth(inCard / 400) : 0;
      const spots = [seat, bridgeHip, belly];
      work.forEach((w, i) => {
        w.visible = workOn > 0.01;
        w.position.copy(spots[i]);
        const sc = bodyH * (i === 2 ? 0.16 : 0.13);
        w.scale.set(sc, sc, 1);
        w.material.opacity = 0.55 * workOn * breathe;
      });
    },

    resize(width: number): void {
      if (ctxRef) measure(ctxRef);
      placeTally(width);
    },
  };
}

export function zanskarIceCrossingStageProps(): StagePropsFactory {
  return () => zanskarProps();
}
