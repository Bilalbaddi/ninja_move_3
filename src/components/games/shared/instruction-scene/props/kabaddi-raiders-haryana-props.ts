/**
 * kabaddi-raiders-haryana-props — the glowing knee marker, the "+1 tuck" pop
 * and the raid-point tally, drawn the way the live playing screen draws them
 * (`src/games/kabaddi-raiders-haryana/ui.ts`'s `drawKneeMarker` and
 * `drawRaidPointHUD`).
 *
 * ── WHERE THE MARKER SITS ──
 *
 * Exactly where the knees ARRIVE: measured once, at init, from the knees at
 * this clip's top-of-tuck hold, which is over the lower chest, well headward
 * of the hips. It faces the reader and floats a little in front of the legs,
 * on the ray from the knees to the view camera, so from the side it reads as
 * a ring around the knees without any part of it passing through the body. See
 * {@link markerPlacement}, which the pose check measures too.
 *
 * ── WHEN IT FLARES ──
 *
 * Read off the clip's own exported timeline, so a timing change cannot leave
 * the marker calling a beat that has already finished: it glows as each rep
 * starts, flashes as the knees arrive, and "+1 tuck" pops above it.
 *
 * ── THE TALLY ──
 *
 * The live game awards a raid point for every `STREAK_WINDOW` (3) clean tucks
 * in a row and shows `n/REACHABLE_RAID_POINTS raid pts` top right. The same
 * counter sits top right here, counting tucks across loops while the
 * demonstration runs. A still or a scrubbed frame counts only that loop's
 * reps. The two constants are copied, not imported, so the engine never
 * enters this lazily-loaded chunk; the pose check asserts they match.
 */

import * as THREE from 'three';

import {
  KABADDI_REP_STARTS,
  KABADDI_TIMELINE,
} from '../clips/kabaddi-raiders-haryana';
import type { PropContext, PropFrame, StageProps, StagePropsFactory } from '../stage-props';

/** The activity's own gold accent (`kabaddi-raiders-haryana.scene.ts`). */
const ACCENT = 0xffd23f;
const GLOW = 0xfff6c9;
/** `ui.ts`'s MUD, the raid-point colour. */
const MUD = '#C9A46A';

/** `GAME.STREAK_WINDOW` and `REACHABLE_RAID_POINTS` in `activity.ts`. */
export const DEMO_STREAK_WINDOW = 3;
export const DEMO_RAID_POINTS_MAX = 3;

/** Marker ring radius and its stand-off toward the view camera, in body heights. */
export const MARKER_RADIUS = 0.055;
export const MARKER_STANDOFF = 0.085;

const TOP_OF = (start: number): number => start + KABADDI_TIMELINE.RISE_MS;

/**
 * The marker's centre: the midpoint of both knees at the top of the tuck,
 * moved `MARKER_STANDOFF` body heights toward the viewer.
 *
 * @param kneeL,kneeR Knee positions at the top hold.
 * @param towardViewer Unit vector toward the reader's camera, same space.
 * @param bodyHeight Standing height, same units.
 */
export function markerPlacement(
  kneeL: THREE.Vector3,
  kneeR: THREE.Vector3,
  towardViewer: THREE.Vector3,
  bodyHeight: number,
  into = new THREE.Vector3(),
): THREE.Vector3 {
  return into.copy(kneeL).add(kneeR).multiplyScalar(0.5).addScaledVector(towardViewer, MARKER_STANDOFF * bodyHeight);
}

/** 0 outside [a, b], 1 at its middle, a soft hump between. */
function hump(t: number, a: number, b: number): number {
  if (t < a || t > b) return 0;
  const mid = (a + b) / 2;
  const half = (b - a) / 2;
  return 1 - Math.min(1, Math.abs(t - mid) / half) ** 2;
}

/** A text sprite, drawn once into a canvas. Null without a DOM. */
function labelSprite(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): {
  sprite: THREE.Sprite; texture: THREE.CanvasTexture; canvas: HTMLCanvasElement; redraw: () => void;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const redraw = (): void => {
    g.clearRect(0, 0, w, h);
    draw(g, w, h);
    texture.needsUpdate = true;
  };
  redraw();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false,
  }));
  sprite.renderOrder = 10;
  return { sprite, texture, canvas, redraw };
}

function kabaddiRaidersProps(): StageProps {
  const material = new THREE.MeshStandardMaterial({
    color: ACCENT, emissive: new THREE.Color(ACCENT), emissiveIntensity: 0.18, roughness: 0.35, metalness: 0.15, fog: false,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 12, 48), material);
  let ringScale = 1;

  const pop = labelSprite((g, w, h) => {
    g.font = '700 44px "Space Grotesk", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.7)';
    g.shadowBlur = 8;
    g.fillStyle = '#fff6c9';
    g.fillText('+1 tuck', w / 2, h / 2);
  }, 256, 80);

  let tallyTucks = 0;
  let tallyShown = -1;
  const tally = labelSprite((g, w) => {
    const raid = Math.min(DEMO_RAID_POINTS_MAX, Math.floor(tallyTucks / DEMO_STREAK_WINDOW));
    g.fillStyle = 'rgba(8,10,18,0.86)';
    g.beginPath();
    g.roundRect(4, 4, w - 8, 88, 18);
    g.fill();
    for (let i = 0; i < DEMO_RAID_POINTS_MAX; i += 1) {
      const bx = w / 2 + (i - (DEMO_RAID_POINTS_MAX - 1) / 2) * 34;
      g.beginPath();
      g.arc(bx, 30, 10, 0, Math.PI * 2);
      g.fillStyle = i < raid ? MUD : 'rgba(201,164,106,0.22)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = i < raid ? '#ffffff' : 'rgba(255,255,255,0.3)';
      g.stroke();
    }
    g.font = '700 22px "Space Grotesk", system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.fillText(`${tallyTucks} ${tallyTucks === 1 ? 'tuck' : 'tucks'} · ${raid}/${DEMO_RAID_POINTS_MAX} raid pts`, w / 2, 72);
  }, 320, 96);

  let rig: PropContext['rig'] | null = null;
  let bodyHeight = 1;
  let loops = 0;
  let lastT = -1;

  const placeTally = (width: number): void => {
    if (!tally || !rig) return;
    // Top right, below the screen's own close button.
    const cssW = 132;
    const cssH = cssW * (96 / 320);
    rig.pixelToWorld(width - 16 - cssW / 2, 84 + cssH / 2, 0, tally.sprite.position);
    tally.sprite.scale.set(cssW, cssH, 1);
  };

  let context: PropContext | null = null;

  /** Place the ring and the pop at the knees' top-of-tuck position, and the
   *  tally in its corner, at the current size. */
  const measure = (ctx: PropContext): void => {
    rig = ctx.rig;
    bodyHeight = ctx.bodyHeight();
    ctx.poseAt(TOP_OF(KABADDI_REP_STARTS[0]) + KABADDI_TIMELINE.HOLD_MS / 2);
    const kl = ctx.joint('kneeL');
    const kr = ctx.joint('kneeR');
    if (kl && kr) {
      const a = kl.getWorldPosition(new THREE.Vector3());
      const b = kr.getWorldPosition(new THREE.Vector3());
      // Along the ray to the camera, so perspective keeps it on the knees.
      const towardViewer = ctx.rig.camera.position.clone().sub(a.clone().add(b).multiplyScalar(0.5)).normalize();
      markerPlacement(a, b, towardViewer, bodyHeight, ring.position);
    }
    ringScale = MARKER_RADIUS * bodyHeight;
    ring.scale.setScalar(ringScale);
    if (pop) {
      pop.sprite.position.copy(ring.position).add(new THREE.Vector3(0, ringScale * 2.1, 0));
      pop.sprite.scale.set(bodyHeight * 0.16, bodyHeight * 0.05, 1);
    }
    placeTally(ctx.rig.viewport.width);
  };

  return {
    init(ctx: PropContext): void {
      context = ctx;
      measure(ctx);
      ctx.scene.add(ring);
      if (pop) {
        pop.sprite.visible = false;
        ctx.scene.add(pop.sprite);
      }
      if (tally) ctx.scene.add(tally.sprite);
    },

    update(frame: PropFrame): void {
      const t = frame.tMs;
      const T = KABADDI_TIMELINE;
      let call = 0;
      let flash = 0;
      let popAge = Infinity;
      for (const start of KABADDI_REP_STARTS) {
        const top = TOP_OF(start);
        call = Math.max(call, hump(t, start - 150, top));
        const d = Math.abs(t - top);
        if (d < 140) flash = Math.max(flash, 1 - d / 140);
        if (t >= top && t - top < popAge) popAge = t - top;
      }

      material.emissiveIntensity = 0.18 + call * 0.9 + flash * 1.2;
      material.color.set(flash > 0.3 ? GLOW : ACCENT);
      const idle = frame.still ? 0 : Math.sin(t / 420) * 0.03;
      ring.scale.setScalar(ringScale * (1 + (call > 0.05 ? call * 0.08 : idle) + flash * 0.18));

      if (pop) {
        const life = T.HOLD_MS + 350;
        const on = popAge < life;
        pop.sprite.visible = on;
        if (on) {
          const u = popAge / life;
          pop.sprite.material.opacity = u < 0.15 ? u / 0.15 : 1 - Math.max(0, (u - 0.6) / 0.4);
          pop.sprite.position.y = ring.position.y + ringScale * (2.1 + u * 0.8);
        }
      }

      if (tally) {
        if (!frame.still && lastT >= 0 && t + 1 < lastT) loops += 1;
        lastT = t;
        const inLoop = KABADDI_REP_STARTS.filter((s) => t >= TOP_OF(s)).length;
        const tucks = (frame.still ? 0 : loops * KABADDI_REP_STARTS.length) + inLoop;
        if (tucks !== tallyShown) {
          tallyTucks = tucks;
          tallyShown = tucks;
          tally.redraw();
        }
      }
    },

    resize(): void {
      if (context) measure(context);
    },
  };
}

export function kabaddiRaidersHaryanaStageProps(): StagePropsFactory {
  return () => kabaddiRaidersProps();
}
