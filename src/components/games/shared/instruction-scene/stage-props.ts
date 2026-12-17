/**
 * stage-props — the game's own elements, drawn around the demonstrator.
 *
 * ── WHY A DEMONSTRATION NEEDS THE GAME IN IT ──
 *
 * A performer tapping — or answering a beat — at nothing teaches little: the
 * reader has to see the cue that calls each rep, in the same colours the
 * actual playing screen uses. So an activity may register a PROP LAYER here:
 * the things its engine draws on the playing screen, drawn in the same
 * colours and shapes, placed relative to the demonstrator every frame.
 *
 * ── WHAT A PROP LAYER MAY AND MAY NOT DO ──
 *
 * It draws. It reads the posed body (bones, after the pose for this frame is
 * applied) and the camera rig. It never poses the body, never moves the
 * camera and adds no light of its own — every threshold it uses is quoted
 * from its engine so that what is SHOWN is what the engine WOULD do, and a
 * reader copying the performer is taught the rule that counts.
 */

import type * as THREE from 'three';

import type { CameraRig } from '../scene-kit/camera-rig';
import type { JointId } from './rig-map';

/** What a prop layer is handed once, when the world is built. */
export interface PropContext {
  readonly scene: THREE.Scene;
  /**
   * The group the body and room stand in, for a tilted setting
   * (`Framing.tiltDeg`); null otherwise. Its local space is the untilted
   * world, floor at {@link PropContext.floorY}, so a prop added to it lies on
   * the mat and follows the view's tilt and any push-in.
   */
  readonly stage?: THREE.Object3D | null;
  readonly rig: CameraRig;
  readonly reducedMotion: boolean;
  /** The body's holder — for measuring her at rest (a costume piece). */
  readonly root: THREE.Object3D;
  /** A named bone of the demonstrator, or null. */
  bone(name: string): THREE.Object3D | null;
  /** A mapped joint of the demonstrator, or null. */
  joint(id: JointId): THREE.Object3D | null;
  /**
   * Pose the body at clip time `tMs`, place it exactly as a frame at that
   * time would, and update its world matrices — so a prop layer can measure
   * where a hand WILL be when a cue is due there. The next frame re-poses for
   * its own time; nothing needs restoring.
   */
  poseAt(tMs: number): void;
  /** The body's standing height in world units, at the current size. */
  bodyHeight(): number;
  /** World Y of the floor the feet stand on, at the current size. */
  floorY(): number;
  /**
   * Where the phone the engines read would see a world point: body units
   * from the floor under her, x to the viewer's right, y up, z toward the
   * phone. It undoes the setting's VIEW yaw, which is the reader's point of
   * view and not the player's camera.
   */
  toCamera(world: THREE.Vector3, into?: THREE.Vector3): THREE.Vector3;
  /** The inverse of {@link PropContext.toCamera}, at the current size. */
  fromCamera(cam: THREE.Vector3, into?: THREE.Vector3): THREE.Vector3;
}

/** What a prop layer is handed every frame, after the body is posed. */
export interface PropFrame {
  /** Clip time, ms, in [0, durationMs]. */
  readonly tMs: number;
  /** Real time since the previous frame; 0 for a still. */
  readonly dtMs: number;
  /** Container size, CSS px. */
  readonly width: number;
  readonly height: number;
  /** A reduced-motion still or a scrubbed frame: no free-running animation. */
  readonly still: boolean;
  /**
   * The instruction card this clip time belongs to, for a clip with chapters
   * (`ClipChapter`); absent or null for a clip that loops behind every card.
   */
  readonly card?: number | null;
}

/** One activity's props. */
export interface StageProps {
  /** Build meshes and measure. Called once, after the body is in the scene. */
  init(ctx: PropContext): void;
  /** Place everything for this frame. */
  update(frame: PropFrame): void;
  /** Re-measure after a resize (sizes and screen edges changed). */
  resize?(width: number, height: number): void;
}

/** A builder, so every mounted world gets fresh, un-shared prop state. */
export type StagePropsFactory = () => StageProps;

/** Convert a world point into body units: origin on the floor, 1 = standing height. */
export function toBodyUnits(p: THREE.Vector3, bodyHeight: number, floorY: number): THREE.Vector3 {
  return p.clone().setY(p.y - floorY).divideScalar(bodyHeight);
}

/** Convert a body-unit point back into the world at the current size. */
export function fromBodyUnits(
  p: THREE.Vector3,
  bodyHeight: number,
  floorY: number,
  into: THREE.Vector3,
): THREE.Vector3 {
  return into.copy(p).multiplyScalar(bodyHeight).setY(p.y * bodyHeight + floorY);
}
