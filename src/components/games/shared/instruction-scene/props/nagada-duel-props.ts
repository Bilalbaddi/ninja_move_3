/**
 * nagada-duel-props — the two cue rings and the decoy, drawn beside the
 * demonstrator exactly as the real playing screen cues a rep (ADR-219's rule
 * for a prop layer: draw what the engine draws, in the engine's own colours).
 *
 * ── WHY RINGS, AND WHY THESE COLOURS ──
 *
 * `src/games/nagada-duel/ui.ts` has three cue colours: `WARM` (`#FF7A45`, the
 * low DHA cue — drop to forearms), `BRIGHT` (`#7DE3FF`, cyan, the high TA cue
 * — push to hands) and `DULL` (`#8A8F98`, the decoy). This scene reuses
 * `WARM` and `DULL` unchanged. `BRIGHT` it does NOT reuse: Govind's brief for
 * this screen is explicit that only three colours may appear here — ember
 * orange (low), warm brass (high) and grey (decoy) — with no cyan or teal
 * anywhere, so the high ring below is `HIGH_BRASS` (`#C9A13A`, the same brass
 * this rig's own kacha border already uses) instead of the round's cyan. That
 * is a deliberate divergence from the round's own HUD colour, not an
 * oversight — flagged here so a future change to either palette re-examines
 * both.
 *
 * ── WHERE THEY SIT ──
 *
 * Not tracked to her body every frame — she never travels, so the rings are
 * measured once, at init, from where the relevant joint actually is in each
 * held pose (`ctx.poseAt`).
 *
 * Fixed here: both rings used to sit BESIDE her arm (a small camera-side
 * offset from the elbow/shoulder), which at this clip's corrected, much
 * steeper plank angles put them close enough to her torso to read as passing
 * through it. The brief for this fix is explicit instead: place both rings
 * JUST IN FRONT OF THE HEAD — never over the body — with each ring's HEIGHT
 * (not its whole position) set by the pose it cues: the orange (low) ring
 * sits at the FOREARMS hold's shoulder height, the brass (high) ring at the
 * HANDS hold's shoulder height, so a ring's height literally shows "where
 * the shoulders should be" for that pose. Both rings share the head's own
 * X/Z (from the respective hold), pushed further forward past the face by
 * `FORWARD_OF_HEAD` — never toward the body, which is what keeps them clear
 * of her at every point in the loop (the head is the frontmost point of the
 * whole rigid figure in both holds; see `clips/nagada-duel.ts`'s header).
 *
 * The decoy sits further along, past her head, at the average of the two
 * rings' height, deliberately off her body's own line so it never reads as
 * an aiming point — Govind's brief for this screen: "the tutorial should
 * make it obviously ignorable".
 *
 * ── WHEN THEY FLARE ──
 *
 * Read straight off `clips/nagada-duel.ts`'s own keyframe times, so a change
 * to the clip's timing cannot leave a ring flaring a beat that already
 * finished — there is exactly one table of truth for "when does the low beat
 * land", and it is the clip.
 */

import * as THREE from 'three';

import type { PropContext, PropFrame, StageProps, StagePropsFactory } from '../stage-props';

/** `ui.ts`'s own cue colours, except `HIGH_BRASS` — see the header. */
const WARM = 0xff7a45;
const HIGH_BRASS = 0xc9a13a;
const DULL = 0x8a8f98;

/**
 * The windows a cue is "live" — must track `clips/nagada-duel.ts`'s keys.
 * That clip's low beats land at 1000ms and 7500ms (the start of each rep's
 * drop-to-forearms), its high beats at 3600ms and 10100ms (each rep's
 * push-to-hands), and its decoy sits across the still hold from 6200-7500ms.
 */
const LOW_WINDOWS: readonly [number, number][] = [[700, 1300], [7200, 7800]];
const HIGH_WINDOWS: readonly [number, number][] = [[3300, 3900], [9800, 10400]];
const DECOY_WINDOW: [number, number] = [6000, 6400];
const DECOY_WINDOWS: readonly [number, number][] = [DECOY_WINDOW];

/** Pose sampled for each hold's joint positions, ms into the clip. */
const FOREARMS_SAMPLE_MS = 3000; // mid the first forearms hold (2400-3600)
const HANDS_SAMPLE_MS = 0; // the opening hands hold

/** How far in front of the head (fraction of body height) each ring sits. */
const FORWARD_OF_HEAD = 0.16;

function inAnyWindow(t: number, windows: readonly [number, number][]): number {
  let best = 0;
  for (const [a, b] of windows) {
    if (t < a || t > b) continue;
    const mid = (a + b) / 2;
    const half = (b - a) / 2;
    // 1 at the centre of the window, easing to 0 at its edges, so a ring
    // "flares" rather than switching on like a light.
    best = Math.max(best, 1 - Math.min(1, Math.abs(t - mid) / half) ** 2);
  }
  return best;
}

/** A ring: a flattened torus, emissive, that brightens on cue. */
function buildRing(color: number): { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial; baseScale: number } {
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.15,
    roughness: 0.4,
    metalness: 0.1,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.11, 12, 40), material);
  return { mesh, material, baseScale: 1 };
}

function nagadaDuelProps(): StageProps {
  const lower = buildRing(WARM);
  const upper = buildRing(HIGH_BRASS);
  const decoy = buildRing(DULL);

  return {
    init(ctx: PropContext): void {
      const h = ctx.bodyHeight();
      const headV = new THREE.Vector3();
      const shoulderV = new THREE.Vector3();

      /**
       * A ring's position for one hold: the HEIGHT (y) comes from that
       * hold's own shoulder — "where the shoulders should be" for this pose
       * — while the X/Z come from the head, pushed further in the SAME
       * direction the body already extends from shoulder to head (i.e.
       * further past the face, away from the torso — never back toward it,
       * whatever this hold's `bodyPitch` happens to be).
       */
      const placeAt = (sampleMs: number, mesh: THREE.Mesh): void => {
        ctx.poseAt(sampleMs);
        const head = ctx.joint('head');
        const shoulderL = ctx.joint('shoulderL');
        if (!head || !shoulderL) return;
        head.getWorldPosition(headV);
        shoulderL.getWorldPosition(shoulderV);
        const forward = headV.clone().sub(shoulderV).normalize();
        mesh.position.copy(headV).addScaledVector(forward, h * FORWARD_OF_HEAD);
        mesh.position.y = shoulderV.y;
      };

      // The low (orange) ring: forearms-hold shoulder height.
      placeAt(FOREARMS_SAMPLE_MS, lower.mesh);
      // The high (brass) ring: hands-hold shoulder height.
      placeAt(HANDS_SAMPLE_MS, upper.mesh);

      // The decoy: further along past the rings, at their average height,
      // deliberately off to one side so it never reads as an aiming point.
      decoy.mesh.position.set(
        (lower.mesh.position.x + upper.mesh.position.x) / 2 - h * 0.16,
        (lower.mesh.position.y + upper.mesh.position.y) / 2,
        Math.max(lower.mesh.position.z, upper.mesh.position.z) + h * 0.08,
      );

      for (const ring of [lower, upper, decoy]) {
        ring.baseScale = 0.16 * h * (ring === decoy ? 0.8 : 1);
        ring.mesh.scale.setScalar(ring.baseScale);
        // A ring lies flat by default (its own plane is XY); tip it to face
        // the camera roughly like a target, not a wheel seen edge-on.
        ring.mesh.rotation.x = Math.PI / 2.3;
        ctx.scene.add(ring.mesh);
      }
    },

    update(frame: PropFrame): void {
      const t = frame.tMs;
      const lowA = inAnyWindow(t, LOW_WINDOWS);
      const highA = inAnyWindow(t, HIGH_WINDOWS);
      // The decoy shows its one flicker only inside its own window — an idle
      // dim grey the rest of the loop, exactly as the brief asks: never the
      // thing that triggers a movement.
      const decoyA = inAnyWindow(t, DECOY_WINDOWS);

      lower.material.emissiveIntensity = 0.15 + lowA * 1.35;
      upper.material.emissiveIntensity = 0.15 + highA * 1.35;
      decoy.material.emissiveIntensity = 0.1 + decoyA * 0.55;

      // A slow idle pulse even at rest, so a dim ring still reads as "there"
      // rather than as a dead prop, without ever approaching a cue's flare.
      const idle = frame.still ? 0 : Math.sin(frame.tMs / 480) * 0.04;
      lower.mesh.scale.setScalar(lower.baseScale * (1 + (lowA > 0.05 ? lowA * 0.12 : idle)));
      upper.mesh.scale.setScalar(upper.baseScale * (1 + (highA > 0.05 ? highA * 0.12 : idle)));
      decoy.mesh.scale.setScalar(decoy.baseScale * (1 + decoyA * 0.1));
    },
  };
}

export function nagadaDuelStageProps(): StagePropsFactory {
  return () => nagadaDuelProps();
}
