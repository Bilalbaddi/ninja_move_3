/**
 * landmark-bridge — normalized landmark to world position, and the mirror.
 *
 * The instruction scene has no camera feed under it and never reads a
 * landmark, but `scene-host.ts` is shared plumbing and its `SceneFrame`
 * carries a landmarks field for the worlds that do — so this type lives here
 * rather than being duplicated per world.
 */

import type * as THREE from 'three';

import type { CameraRig } from './camera-rig';

/**
 * The shape every pose route in this repository produces.
 *
 * Structural rather than imported: the twelve reach MediaPipe by three
 * different routes with three different `NormalizedLandmark` declarations, and
 * a kit that must not know which family it is drawing for must not pick one.
 */
export interface LandmarkLike {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/**
 * How the canvas this scene renders into is mirrored.
 *
 * `'css'` — the release convention: the canvas carries `transform: scaleX(-1)`,
 * so raw landmark coordinates are correct here and flipping them would double
 * the mirror.
 *
 * `'none'` — the canvas is NOT mirrored, so the flip has to happen in the
 * coordinates.
 */
export type MirrorConvention = 'css' | 'none';

/** The release convention, as a value, so a call site can name it. */
export const RELEASE_MIRROR: MirrorConvention = 'css';

/**
 * The pose landmark indices a world is likely to pin something to.
 *
 * MediaPipe's own numbering, not a Kriya invention.
 */
export const POSE = {
  nose: 0,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftIndex: 19,
  rightIndex: 20,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

export interface LandmarkWorldOptions {
  /** World Z to place the point at. See `CameraRig.pixelToWorld`. */
  depth?: number;
  /** Below this `visibility`, the accessor refuses. */
  minVisibility?: number;
  /** Which mirror the canvas carries. Defaults to the release convention. */
  mirror?: MirrorConvention;
  /** Write into this vector instead of allocating. */
  into?: THREE.Vector3;
}

/** The default visibility floor, matching what `ui.ts` already draws at. */
const DEFAULT_MIN_VISIBILITY = 0.2;

/**
 * Apply the mirror, or — under the release convention — do not.
 */
function mirroredX(nx: number, mirror: MirrorConvention): number {
  return mirror === 'none' ? 1 - nx : nx;
}

/**
 * One landmark, as a world position, or null if the model cannot see it.
 */
export function landmarkWorld(
  landmarks: readonly LandmarkLike[] | null | undefined,
  index: number,
  rig: CameraRig,
  options: LandmarkWorldOptions = {},
): THREE.Vector3 | null {
  const lm = landmarks?.[index];
  if (!lm) return null;
  const floor = options.minVisibility ?? DEFAULT_MIN_VISIBILITY;
  if ((lm.visibility ?? 1) < floor) return null;
  return rig.landmarkToWorld(
    mirroredX(lm.x, options.mirror ?? RELEASE_MIRROR),
    lm.y,
    options.depth ?? 0,
    options.into,
  );
}

/**
 * The midpoint of two landmarks, as a world position, or null.
 *
 * Both must be visible.
 */
export function landmarkMidWorld(
  landmarks: readonly LandmarkLike[] | null | undefined,
  indexA: number,
  indexB: number,
  rig: CameraRig,
  options: LandmarkWorldOptions = {},
): THREE.Vector3 | null {
  const a = landmarks?.[indexA];
  const b = landmarks?.[indexB];
  if (!a || !b) return null;
  const floor = options.minVisibility ?? DEFAULT_MIN_VISIBILITY;
  if ((a.visibility ?? 1) < floor || (b.visibility ?? 1) < floor) return null;
  const mirror = options.mirror ?? RELEASE_MIRROR;
  return rig.landmarkToWorld(
    (mirroredX(a.x, mirror) + mirroredX(b.x, mirror)) / 2,
    (a.y + b.y) / 2,
    options.depth ?? 0,
    options.into,
  );
}

/**
 * Roughly how wide the player is on screen, in CSS pixels, or null.
 */
export function shoulderSpanPixels(
  landmarks: readonly LandmarkLike[] | null | undefined,
  rig: CameraRig,
  minVisibility = DEFAULT_MIN_VISIBILITY,
): number | null {
  const a = landmarks?.[POSE.leftShoulder];
  const b = landmarks?.[POSE.rightShoulder];
  if (!a || !b) return null;
  if ((a.visibility ?? 1) < minVisibility || (b.visibility ?? 1) < minVisibility) return null;
  const pa = rig.landmarkToPixel(a.x, a.y);
  const pb = rig.landmarkToPixel(b.x, b.y);
  return Math.hypot(pa.x - pb.x, pa.y - pb.y);
}
