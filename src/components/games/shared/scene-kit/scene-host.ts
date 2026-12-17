import * as THREE from 'three';

import { createCameraRig, type CameraRig, type RigViewport } from './camera-rig';
import { createLighting, disposeLighting, type LightingPresetName } from './lighting';
import type { LandmarkLike } from './landmark-bridge';
import { recordRenderFrame, recordRendererInfo } from './scene-probe';

/** What a world is handed once, when it is built. */
export interface SceneWorldContext {
  scene: THREE.Scene;
  /** The rig. Read `rig.camera`; never move it. */
  rig: CameraRig;
  /** For a world that needs a capability check. Do not resize it. */
  renderer: THREE.WebGLRenderer;
  /**
   * Register something for disposal that is NOT in the scene graph.
   *
   * The graph walk catches everything attached to the scene. A pooled geometry
   * a world swaps in and out, or a render target, is not, and this is where it
   * says so.
   */
  track<T extends { dispose(): void }>(disposable: T): T;
  /** True when the player asked for less motion. Worlds should hold still. */
  reducedMotion: boolean;
}

/** What a world is handed every frame. */
export interface SceneFrame {
  /** `performance.now()` for this frame. */
  nowMs: number;
  /** Since the previous frame, ms. 0 on the first frame and under reduced motion. */
  dtMs: number;
  /** Since the world was built, ms. */
  elapsedMs: number;
  /** The latest landmarks, or null when the model has not seen a body. */
  landmarks: readonly LandmarkLike[] | null;
  /** Container size in CSS pixels — the same units the rig works in. */
  width: number;
  height: number;
}

/**
 * A world: everything that knows which activity this is.
 *
 * Phases 6 and 7 write two more of these and import nothing else new.
 */
export interface SceneWorld {
  /** For diagnostics and nothing else. */
  readonly name: string;
  /** The lighting this world wants. */
  readonly lighting: LightingPresetName;
  /** Build the contents. Called once. */
  init(ctx: SceneWorldContext): void;
  /** Advance and pose the contents. Called per frame. */
  update(frame: SceneFrame): void;
  /** The container changed size; the rig has already been updated. */
  resize?(width: number, height: number): void;
  /**
   * Release anything the graph walk cannot reach.
   *
   * Most worlds need nothing here: attaching to the scene is enough.
   */
  dispose?(): void;
}

export interface SceneHostOptions {
  /** The element the canvas is inserted into. Must be positioned. */
  container: HTMLElement;
  /** The world to run. */
  world: SceneWorld;
  /**
   * The video showing through, so the rig can match its `object-cover` crop.
   *
   * Optional: a backdrop scene with no camera feed under it passes nothing and
   * the rig treats the container as the frame.
   */
  video?: HTMLVideoElement | null;
  /** Honour `prefers-reduced-motion`. Read by the caller, passed in for testability. */
  reducedMotion?: boolean;
  /**
   * Upper bound on device pixel ratio.
   *
   * 2 is the default and 1.5 is what a struggling device should be given: the
   * renderer's per-pixel cost is the whole of its cost in a scene this small,
   * and dropping from 3 to 1.5 is a 4x saving that a player cannot see through
   * a scrim and a camera feed.
   */
  maxPixelRatio?: number;
}

export interface SceneHost {
  /** Hand the current frame's landmarks in. Cheap; call it per pose frame. */
  setLandmarks(landmarks: readonly LandmarkLike[] | null): void;
  /** Stop or resume the loop without tearing anything down. */
  setPaused(paused: boolean): void;
  /** Free everything. Safe to call twice. */
  dispose(): void;
  /** The rig, for a caller that wants to place its own DOM against the scene. */
  readonly rig: CameraRig;
}

/**
 * The pixel ratio to render at.
 *
 * Capped rather than trusted: a modern Android reports 3 or more, which on a
 * full-bleed canvas is nine times the fragment work of 1 for a scene the
 * player is looking THROUGH.
 */
function pixelRatio(cap: number): number {
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  return Math.min(dpr, cap);
}

/**
 * Release a material and every texture it holds.
 *
 * The map list is explicit because `Material` has no enumeration of its own
 * texture slots and iterating its keys picks up numbers, colours and vectors
 * that have no `dispose`. Missing a slot leaks a texture; these are the slots
 * the standard, lambert, basic and shader materials in this release use.
 */
function disposeMaterial(material: THREE.Material): void {
  const slots = [
    'map',
    'lightMap',
    'aoMap',
    'emissiveMap',
    'bumpMap',
    'normalMap',
    'displacementMap',
    'roughnessMap',
    'metalnessMap',
    'alphaMap',
    'envMap',
    'specularMap',
    'gradientMap',
  ] as const;
  const bag = material as unknown as Record<string, unknown>;
  for (const slot of slots) {
    const tex = bag[slot];
    if (tex && typeof (tex as THREE.Texture).dispose === 'function') {
      (tex as THREE.Texture).dispose();
    }
  }
  // A ShaderMaterial's textures hide inside uniforms, where the slot names are
  // whatever the world called them.
  const uniforms = (material as unknown as { uniforms?: Record<string, { value?: unknown }> })
    .uniforms;
  if (uniforms) {
    for (const key of Object.keys(uniforms)) {
      const value = uniforms[key]?.value;
      if (value && typeof (value as THREE.Texture).dispose === 'function'
        && (value as THREE.Texture).isTexture) {
        (value as THREE.Texture).dispose();
      }
    }
  }
  material.dispose();
}

/**
 * Walk the graph and free everything drawable in it.
 *
 * Geometries and materials are shared freely inside a world — an instanced
 * shoal is one geometry and one material for fourteen fish — so both are
 * de-duplicated before disposal. Calling `dispose` twice on a geometry is
 * harmless in three.js, but the set also keeps the log honest if this ever
 * grows one.
 */
export function disposeSceneGraph(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    const withGeometry = obj as unknown as { geometry?: THREE.BufferGeometry };
    const withMaterial = obj as unknown as { material?: THREE.Material | THREE.Material[] };
    if (withGeometry.geometry) geometries.add(withGeometry.geometry);
    const mat = withMaterial.material;
    if (Array.isArray(mat)) for (const m of mat) materials.add(m);
    else if (mat) materials.add(mat);
  });
  // `forEach` rather than `for..of`: this tree's tsconfig targets ES5 for the
  // browsers it supports, and iterating a Set there needs downlevelIteration,
  // which is a compiler flag and not this file's decision to make.
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => disposeMaterial(m));
  root.clear();
}

/**
 * Build and start a scene.
 *
 * @param options See `SceneHostOptions`.
 * @returns The host, or `null` when WebGL is unavailable. Null is not an
 *          error and needs no message: every screen this kit draws on is
 *          complete without it — the camera feed, the 2D overlay and the HUD
 *          are all still there. A world is scenery.
 */
export function createSceneHost(options: SceneHostOptions): SceneHost | null {
  const { container, world, video = null } = options;
  const reducedMotion = options.reducedMotion ?? false;
  const cap = options.maxPixelRatio ?? 2;

  const canvas = document.createElement('canvas');
  // Inserted FIRST so it sits under whatever the container already holds —
  // the 2D overlay and the HUD both belong on top of the world (§6.2).
  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.pointerEvents = 'none';

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      // The layer under this one is a camera feed and the layer over it is a
      // scrim; neither survives being read back, and asking to preserve the
      // buffer costs a full-screen copy per frame on a tiled GPU, which is
      // every phone this ships to.
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }
  // §6.2, both halves: the clear colour is transparent, so every pixel the
  // world does not draw is the player.
  renderer.setClearColor(0x000000, 0);
  renderer.setClearAlpha(0);
  renderer.setPixelRatio(pixelRatio(cap));
  container.insertBefore(canvas, container.firstChild);

  const scene = new THREE.Scene();
  const rig = createCameraRig();
  const tracked = new Set<{ dispose(): void }>();

  const measure = (): RigViewport => {
    const rect = container.getBoundingClientRect();
    return {
      width: Math.max(1, Math.round(rect.width)),
      height: Math.max(1, Math.round(rect.height)),
      videoWidth: video?.videoWidth ?? 0,
      videoHeight: video?.videoHeight ?? 0,
    };
  };

  let view = measure();
  rig.resize(view);
  renderer.setSize(view.width, view.height, false);

  const lighting = createLighting(world.lighting, rig.screenPlaneDistance);
  for (const light of lighting.lights) scene.add(light);
  scene.fog = lighting.fog;

  world.init({
    scene,
    rig,
    renderer,
    track: (d) => {
      tracked.add(d);
      return d;
    },
    reducedMotion,
  });

  let landmarks: readonly LandmarkLike[] | null = null;
  let paused = false;
  let disposed = false;
  let raf = 0;
  let last = 0;
  const started = typeof performance === 'undefined' ? 0 : performance.now();

  const draw = (now: number, dtMs: number): void => {
    world.update({
      nowMs: now,
      dtMs,
      elapsedMs: now - started,
      landmarks,
      width: view.width,
      height: view.height,
    });
    renderer.render(scene, rig.camera);
    recordRenderFrame(now);
    recordRendererInfo({
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      programs: renderer.info.programs?.length ?? 0,
    });
  };

  const tick = (now: number): void => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    if (paused) {
      // Keep `last` current so resuming does not hand the world a delta the
      // size of however long the pause menu was open, which is how a fish
      // teleports across the screen on resume.
      last = now;
      return;
    }
    // Clamped: a backgrounded tab, a garbage collection pause or a slow first
    // frame otherwise arrives as a single 2000ms step, and every world that
    // integrates a velocity by dt would jump the same distance.
    const dt = last > 0 ? Math.min(now - last, 100) : 0;
    last = now;
    draw(now, dt);
  };

  if (reducedMotion) {
    // One frame, then nothing. The world is there; it does not move.
    draw(started, 0);
  } else {
    raf = requestAnimationFrame(tick);
  }

  /**
   * Resize.
   *
   * The video's intrinsic size is re-read here as well as the container's,
   * because `loadedmetadata` can land after the first layout and the rig's
   * whole correctness depends on it. A ResizeObserver fires on mount, so the
   * first real measurement arrives through this path too.
   */
  const onResize = (): void => {
    if (disposed) return;
    const next = measure();
    if (
      next.width === view.width
      && next.height === view.height
      && next.videoWidth === view.videoWidth
      && next.videoHeight === view.videoHeight
    ) {
      return;
    }
    view = next;
    rig.resize(view);
    renderer.setPixelRatio(pixelRatio(cap));
    renderer.setSize(view.width, view.height, false);
    world.resize?.(view.width, view.height);
    if (reducedMotion) draw(typeof performance === 'undefined' ? 0 : performance.now(), 0);
  };

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize);
  observer?.observe(container);
  // The observer sees the container, not the video, and the video's intrinsic
  // size is half of what the rig needs.
  video?.addEventListener('loadedmetadata', onResize);

  return {
    rig,
    setLandmarks(next) {
      landmarks = next;
    },
    setPaused(next) {
      paused = next;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      video?.removeEventListener('loadedmetadata', onResize);
      world.dispose?.();
      tracked.forEach((d) => d.dispose());
      tracked.clear();
      disposeLighting(lighting);
      disposeSceneGraph(scene);
      scene.fog = null;
      renderer.dispose();
      // Without this the context survives the renderer and counts against the
      // browser's per-page limit until it feels like collecting it, which is
      // exactly the leak this whole block exists to prevent.
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
