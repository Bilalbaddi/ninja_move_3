/**
 * camera-rig — the camera that makes a 3D object land ON a landmark.
 *
 * ── WHY THIS FILE IS THE ONE THAT MATTERS ──
 *
 * Everything else in this kit is plumbing. This is the part the whole idea
 * rests on: the player is a `<video>` element underneath the three.js canvas,
 * cropped by CSS `object-fit: cover`, and a fish that is supposed to swim past
 * a wrist has to be drawn where THAT crop put the wrist — not where an
 * uncropped video would have. Get this wrong by 4% and every prop in every
 * world of Phases 5, 6 and 7 sits slightly beside the body it belongs to, and
 * no amount of tuning a world fixes it.
 *
 * So it is tested numerically (`tests/scene-kit/camera-rig.test.ts`), by
 * round-tripping a landmark through the real `THREE.PerspectiveCamera`'s own
 * projection and asserting it comes back to the pixel it started at. Testing
 * this by eye is how a 4% error ships.
 *
 * ── THE MODEL ──
 *
 * A perspective camera on the +Z axis looking down -Z, positioned so that the
 * plane `z = 0` is exactly one CSS pixel per world unit:
 *
 *     camZ = (containerHeight / 2) / tan(fov / 2)
 *
 * At `z = 0` the visible half-height is `camZ * tan(fov/2)`, which is half the
 * container in CSS pixels. So `z = 0` is the "screen plane": world (0,0,0) is
 * the container's centre, +X is right, +Y is up, and a 100-unit box is 100 CSS
 * pixels tall. That is the plane the player's body lives on.
 *
 * Depth is then free and honest. A prop at `z = +120` is 120 units NEARER the
 * camera than the player, so it is drawn larger and parallaxes — which is what
 * "fish swim in front of the player" means — and `pixelToWorld` still returns
 * the world point at that depth which projects to the pixel asked for. A world
 * places a fish at a wrist and pulls it forward, and it stays on the wrist.
 *
 * ── WHY PERSPECTIVE AND NOT ORTHOGRAPHIC ──
 *
 * §6.3 of `TWELVE_ACTIVITY_WIRING.md` says "orthographic-ish". Orthographic is
 * simpler and the pixel mapping is exact at every depth — but every prop is
 * then the same size at every depth, which removes the one cue that says a
 * fish is in FRONT of the player rather than painted on them. A perspective
 * camera whose `z = 0` plane is pinned to CSS pixels keeps the exactness where
 * the body is and buys the depth cue everywhere else. `fovDeg` is a knob: a
 * narrow FOV approaches orthographic, and a world that wants no parallax at
 * all can pass one.
 *
 * ── THE MIRROR ──
 *
 * There is none here, on purpose. §5.5's convention is CSS `scaleX(-1)` on the
 * video AND on every overlay, the three.js canvas included, so the canvas is
 * flipped as a whole and this file works in unmirrored container space with
 * raw landmark coordinates. See `landmark-bridge.ts`, which is where that
 * convention is written down.
 */

import * as THREE from 'three';

/** What `object-fit: cover` does to a video inside a box. */
export interface CoverFit {
  /** CSS pixels per video pixel. */
  scale: number;
  /** CSS pixels of video cropped off EACH of the left and right edges. */
  cropX: number;
  /** CSS pixels of video cropped off EACH of the top and bottom edges. */
  cropY: number;
  /** The video's displayed width in CSS pixels, crop included. */
  drawnWidth: number;
  /** The video's displayed height in CSS pixels, crop included. */
  drawnHeight: number;
}

/**
 * Resolve `object-fit: cover` for a video in a box.
 *
 * The scale is the LARGER of the two ratios — that is what "cover" means — so
 * the video overflows on one axis and is cropped equally at both ends of it.
 *
 * @param containerW Box width in CSS pixels.
 * @param containerH Box height in CSS pixels.
 * @param videoW     Video intrinsic width in pixels.
 * @param videoH     Video intrinsic height in pixels.
 * @returns The scale and the per-edge crop, in CSS pixels.
 */
export function coverFit(
  containerW: number,
  containerH: number,
  videoW: number,
  videoH: number,
): CoverFit {
  // A video with no metadata yet reports 0x0. Falling back to the container's
  // own aspect makes the rig behave as if the video already fitted exactly,
  // which is wrong for less time than the first frame is visible for and never
  // produces a NaN transform.
  const vw = videoW > 0 ? videoW : containerW;
  const vh = videoH > 0 ? videoH : containerH;
  const scale = Math.max(containerW / vw, containerH / vh);
  const drawnWidth = vw * scale;
  const drawnHeight = vh * scale;
  return {
    scale,
    cropX: (drawnWidth - containerW) / 2,
    cropY: (drawnHeight - containerH) / 2,
    drawnWidth,
    drawnHeight,
  };
}

/** The box the scene is drawn into, and the video showing through it. */
export interface RigViewport {
  /** Container width in CSS pixels. */
  width: number;
  /** Container height in CSS pixels. */
  height: number;
  /** Video intrinsic width. 0 until `loadedmetadata`. */
  videoWidth: number;
  /** Video intrinsic height. 0 until `loadedmetadata`. */
  videoHeight: number;
}

export interface CameraRigOptions {
  /**
   * Vertical field of view, degrees.
   *
   * 40° is a mild perspective: enough parallax to read a prop as being in
   * front of the body, not enough to bend a straight water surface.
   */
  fovDeg?: number;
}

export interface CameraRig {
  /** The camera to render with. Owned by the rig; do not move it. */
  readonly camera: THREE.PerspectiveCamera;
  /** The viewport last passed to `resize`. */
  readonly viewport: Readonly<RigViewport>;
  /** The cover crop implied by that viewport. */
  readonly fit: Readonly<CoverFit>;
  /** Distance from the camera to the `z = 0` screen plane, in world units. */
  readonly screenPlaneDistance: number;

  /** Re-derive the camera for a new container or video size. */
  resize(next: RigViewport): void;

  /**
   * Normalized landmark to CSS pixel inside the container, cover crop applied.
   * Origin is the container's top-left, +Y down, as the DOM has it.
   */
  landmarkToPixel(nx: number, ny: number): { x: number; y: number };

  /** The inverse of `landmarkToPixel`. */
  pixelToLandmark(px: number, py: number): { x: number; y: number };

  /**
   * The world point at `depth` that projects to this container pixel.
   *
   * @param depth World Z. 0 is the screen plane (1 unit = 1 CSS pixel);
   *              positive is nearer the camera and therefore magnified.
   */
  pixelToWorld(px: number, py: number, depth?: number, into?: THREE.Vector3): THREE.Vector3;

  /** `landmarkToPixel` then `pixelToWorld`, which is the whole job. */
  landmarkToWorld(nx: number, ny: number, depth?: number, into?: THREE.Vector3): THREE.Vector3;

  /** Where a world point lands, in container CSS pixels. */
  worldToPixel(point: THREE.Vector3): { x: number; y: number };

  /**
   * CSS pixels per world unit at `depth` — the magnification a prop gets for
   * being nearer the camera. 1 at the screen plane, above 1 in front of it.
   *
   * A world uses this to keep a prop a constant SCREEN size while it moves in
   * depth, by dividing its scale by this.
   */
  pixelsPerUnit(depth?: number): number;
}

/**
 * Build the rig.
 *
 * @param options See `CameraRigOptions`.
 * @returns A rig whose camera is not meaningful until `resize` has been called
 *          at least once with a real container size.
 */
export function createCameraRig(options: CameraRigOptions = {}): CameraRig {
  const fovDeg = options.fovDeg ?? 40;
  const camera = new THREE.PerspectiveCamera(fovDeg, 1, 1, 4000);
  const halfFovTan = Math.tan((fovDeg * Math.PI) / 360);

  let viewport: RigViewport = { width: 1, height: 1, videoWidth: 0, videoHeight: 0 };
  let fit: CoverFit = coverFit(1, 1, 1, 1);
  let camZ = 1;

  /**
   * Everything downstream divides by `camZ - depth`, so a world that asked for
   * a depth at or past the camera would produce an infinity rather than a
   * visible mistake. Clamped to 1% short of the camera: still absurd, but
   * absurd and finite, and it shows up on screen as a prop filling the frame
   * rather than as a scene that silently stops rendering.
   */
  const safeDepth = (depth: number): number => Math.min(depth, camZ * 0.99);

  const apply = (next: RigViewport): void => {
    const width = Math.max(1, next.width);
    const height = Math.max(1, next.height);
    viewport = { ...next, width, height };
    fit = coverFit(width, height, next.videoWidth, next.videoHeight);
    camZ = height / 2 / halfFovTan;
    camera.aspect = width / height;
    camera.position.set(0, 0, camZ);
    camera.lookAt(0, 0, 0);
    // Near and far are derived from camZ rather than fixed, because camZ is a
    // function of the container's pixel height and varies by a factor of three
    // between a phone in portrait and a desktop window. A fixed pair clips a
    // world on one of them.
    camera.near = Math.max(0.1, camZ * 0.02);
    camera.far = camZ * 4;
    camera.updateProjectionMatrix();
  };
  apply(viewport);

  const rig: CameraRig = {
    camera,
    get viewport() {
      return viewport;
    },
    get fit() {
      return fit;
    },
    get screenPlaneDistance() {
      return camZ;
    },

    resize(next) {
      apply(next);
    },

    landmarkToPixel(nx, ny) {
      return {
        x: nx * fit.drawnWidth - fit.cropX,
        y: ny * fit.drawnHeight - fit.cropY,
      };
    },

    pixelToLandmark(px, py) {
      return {
        x: (px + fit.cropX) / fit.drawnWidth,
        y: (py + fit.cropY) / fit.drawnHeight,
      };
    },

    pixelToWorld(px, py, depth = 0, into) {
      const z = safeDepth(depth);
      // The frustum widens with distance, so a pixel at depth z maps to a
      // world offset scaled by how much of the way to the screen plane it is.
      const k = (camZ - z) / camZ;
      const v = into ?? new THREE.Vector3();
      return v.set((px - viewport.width / 2) * k, -(py - viewport.height / 2) * k, z);
    },

    landmarkToWorld(nx, ny, depth = 0, into) {
      const p = rig.landmarkToPixel(nx, ny);
      return rig.pixelToWorld(p.x, p.y, depth, into);
    },

    worldToPixel(point) {
      const ndc = point.clone().project(camera);
      return {
        x: ((ndc.x + 1) / 2) * viewport.width,
        y: ((1 - ndc.y) / 2) * viewport.height,
      };
    },

    pixelsPerUnit(depth = 0) {
      return camZ / (camZ - safeDepth(depth));
    },
  };

  return rig;
}
