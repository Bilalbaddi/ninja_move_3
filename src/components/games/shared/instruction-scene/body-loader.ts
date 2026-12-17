/**
 * body-loader — fetch the one rigged body, once, and never on the critical path.
 *
 * ── THE RULE THIS FILE EXISTS TO KEEP ──
 *
 * The instruction screen sits immediately before calibration. The screen AFTER
 * it needs MediaPipe's WASM, which is the largest thing this product downloads,
 * and the two screens compete for the same network. So: **the instruction
 * screen never waits on a model.** The caller renders its existing 2D
 * backdrop, this module fetches in the background, and the 3D layer appears
 * when — and only if — it is ready. There is no spinner, no suspense boundary
 * and no state in which a reader is looking at nothing because a `.glb` is in
 * flight.
 *
 * ── ONE FETCH, MANY MOUNTS ──
 *
 * The promise is cached at module scope, so the loop pays for the body once
 * per session rather than once per activity. Each mount gets its OWN clone
 * through `SkeletonUtils.clone`, because a skinned mesh carries a live
 * `Skeleton` and two scenes posing one skeleton is two activities posing each
 * other. The clone shares geometry and materials, which is where the cost is.
 *
 * The cache is deliberately never invalidated. The asset is immutable and
 * fingerprinted by the deploy; a body that changes is a new URL.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { deriveBodyFrame, type BodyFrame } from './pose-solver';
import type { BodyMaterial, BodyRig } from './rig-map';

/** A loaded body: the template scene and the anatomy derived from its rest pose. */
export interface LoadedBody {
  /** The template. Never added to a scene — clone it. */
  readonly template: THREE.Object3D;
  /** Placement rotation and standing height, from the rest pose. */
  readonly frame: BodyFrame;
  readonly rig: BodyRig;
  /** Transferred bytes, when the browser will say. */
  readonly bytes: number;
  /** Wall time from request to parsed, ms. */
  readonly loadMs: number;
}

const cache = new Map<string, Promise<LoadedBody>>();

/**
 * Fetch and parse the body.
 *
 * @param rig The body to load. Its `url` keys the cache.
 * @returns The loaded body. Rejects when the file is missing, unparseable, or
 *          its orientation hints do not resolve — all three of which the caller
 *          must treat as "no 3D layer", not as an error to show a reader.
 */
export function loadBody(rig: BodyRig): Promise<LoadedBody> {
  const hit = cache.get(rig.url);
  if (hit) return hit;

  const started = typeof performance === 'undefined' ? 0 : performance.now();
  const promise = new Promise<LoadedBody>((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.load(
      rig.url,
      (gltf) => {
        const template = gltf.scene;
        // The frame is derived from WORLD positions, so the matrices have to be
        // current before anything reads one. The template is never added to a
        // scene, so nothing else would have updated them.
        template.updateWorldMatrix(true, true);
        const frame = deriveBodyFrame(template, rig);
        if (!frame) {
          reject(new Error(`instruction-body: orientation hints missing on ${rig.name}`));
          return;
        }
        // Dressed BEFORE resolving. A textured body that appeared white for the
        // frames its skin took to arrive would be the one flash this module
        // exists to prevent — the reader sees the finished figure or the 2D
        // backdrop, never a mannequin in between.
        void dressBody(template, rig)
          .then(() => {
            const loadMs = (typeof performance === 'undefined' ? 0 : performance.now()) - started;
            resolve({ template, frame, rig, bytes: transferredBytes(rig.url), loadMs });
          })
          .catch((err: unknown) => reject(err instanceof Error ? err : new Error(String(err))));
      },
      undefined,
      (err) => reject(err instanceof Error ? err : new Error(String(err))),
    );
  });

  // Cached even while pending, so two mounts in the same tick share one fetch.
  // NOT cached on rejection: a body that failed on a flaky network should be
  // retried by the next activity rather than poisoning the whole session.
  cache.set(rig.url, promise);
  promise.catch(() => cache.delete(rig.url));
  return promise;
}

/**
 * What the body actually cost over the wire.
 *
 * Read from the Resource Timing entry rather than the file's size on disk,
 * because the two differ by whatever the CDN's compression did. Zero when the
 * browser will not say — a cross-origin response without
 * `Timing-Allow-Origin`, or a browser with no Resource Timing at all — and
 * zero must be read as "unknown", never as "free".
 */
function transferredBytes(url: string): number {
  if (typeof performance === 'undefined' || !performance.getEntriesByType) return 0;
  const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    if (entries[i].name.endsWith(url)) return entries[i].transferSize ?? 0;
  }
  return 0;
}

/**
 * A fresh, independently posable copy of the body, already placed.
 *
 * Placed here rather than by the world so that the caller cannot forget: the
 * pose solver caches WORLD rest quaternions, and a body posed before it was
 * stood upright leans by exactly the placement rotation.
 *
 * @param body   From `loadBody`.
 * @param height Desired standing height in world units — CSS pixels, in this
 *               kit's camera rig.
 * @returns The clone, rotated upright and facing the reader, scaled to `height`,
 *          with its feet at local y = 0.
 */
export function instantiateBody(body: LoadedBody, height: number): THREE.Object3D {
  const root = cloneSkinned(body.template);

  // A holder, so the placement rotation and the scale never fight the clip's
  // own root translation: the world moves the holder, never the model inside it.
  const holder = new THREE.Group();
  holder.name = 'instruction-body';
  root.quaternion.premultiply(body.frame.placement);
  const scale = height / body.frame.heightUnits;
  root.scale.setScalar(scale);
  holder.add(root);
  holder.updateWorldMatrix(true, true);

  // Drop the whole thing so the lowest vertex sits on y = 0. Measured from the
  // placed clone rather than assumed, because a model's origin is at its author's
  // convenience — this one's is at the pelvis, others put it at the feet.
  const box = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(box.min.y)) root.position.y -= box.min.y;
  holder.updateWorldMatrix(true, true);

  return holder;
}

/**
 * Put the body's skin on, by material name, from `rig.materials`.
 *
 * A body with no `materials` resolves at once and keeps the material its
 * `.glb` carries. Each map is fetched once per session: the materials live on
 * the TEMPLATE, and `SkeletonUtils.clone` shares materials with every clone,
 * so the loop pays for the skin once, like the geometry.
 *
 * `flipY` stays TRUE, unlike a texture glTF would embed. The UVs were written
 * by GLTFExporter from an FBX, and neither step flips them — so they are still
 * in three's image convention, not glTF's. Setting it false renders the face
 * upside down on the torso, which is how this was found.
 *
 * @returns Resolves when every map has decoded. Rejects if one will not, which
 *          the caller treats as "no 3D layer", exactly like a missing `.glb`.
 */
export function dressBody(template: THREE.Object3D, rig: BodyRig): Promise<void> {
  const specs = rig.materials;
  if (!specs) return Promise.resolve();
  const loader = new THREE.TextureLoader();
  const built = new Map<string, Promise<THREE.MeshStandardMaterial>>();

  const materialFor = (name: string, spec: BodyMaterial): Promise<THREE.MeshStandardMaterial> => {
    const hit = built.get(name);
    if (hit) return hit;
    const p = loader.loadAsync(spec.map).then((map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      map.flipY = true;
      map.anisotropy = 4;
      const m = new THREE.MeshStandardMaterial({
        name,
        map,
        roughness: spec.roughness ?? 0.8,
        metalness: 0,
        alphaTest: spec.alphaTest ?? 0,
        side: spec.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      });
      return m;
    });
    built.set(name, p);
    return p;
  };

  const jobs: Promise<void>[] = [];
  template.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const current = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = current.map((mat) => {
      const spec = specs[mat.name];
      return spec ? materialFor(mat.name, spec) : Promise.resolve(mat);
    });
    jobs.push(Promise.all(next).then((mats) => {
      mesh.material = Array.isArray(mesh.material) ? mats : mats[0];
      // Hair cards sort badly against themselves when they are drawn in one
      // pass with the head; drawn after it they cut out cleanly.
      if (mats.some((m) => (m as THREE.MeshStandardMaterial).alphaTest > 0)) mesh.renderOrder = 1;
    }));
  });
  return Promise.all(jobs).then(() => undefined);
}
