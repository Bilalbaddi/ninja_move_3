/**
 * scene-probe — a small kill switch and the counters a scene's own dev
 * harness reads.
 *
 * `sceneDisabledByUrl` is the one function the product actually calls
 * (`instruction-backdrop.tsx`): `?scene=off` turns a 3D layer off without a
 * deploy, on any build. The frame-timing counters below exist for a
 * dev-only measurement harness and never run in production.
 */

/** Turns the counters on, and names nothing else. */
export const SCENE_PROBE_PARAM = 'sceneProbe';

/**
 * Turns the 3D layer OFF, so the same walk can be run with and without it.
 *
 * The spike's central number is a DIFFERENCE — what the renderer costs the
 * pose loop — and a difference needs both halves measured on one machine
 * minutes apart, which is what `?scene=off` is for.
 */
export const SCENE_PARAM = 'scene';

/**
 * Whether the probe runs.
 *
 * @param search  A `location.search`-shaped string, with or without the `?`.
 * @param nodeEnv `process.env.NODE_ENV`, passed in so this stays testable.
 */
export function sceneProbeEnabled(
  search: string | undefined,
  nodeEnv: string | undefined,
): boolean {
  if (nodeEnv === 'production') return false;
  if (!search) return false;
  try {
    const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    return q.get(SCENE_PROBE_PARAM) === '1';
  } catch {
    return false;
  }
}

/**
 * Whether the 3D layer is suppressed by the URL.
 *
 * Unlike the probe this is NOT gated on `NODE_ENV`. It is a kill switch, and a
 * kill switch that only works in development is not one: if a device turns out
 * to melt, `?scene=off` on a production URL is the thing somebody can send a
 * player before a fix ships. It can only ever remove the layer, never add one.
 */
export function sceneDisabledByUrl(search: string | undefined): boolean {
  if (!search) return false;
  try {
    const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    return q.get(SCENE_PARAM) === 'off';
  } catch {
    return false;
  }
}

/** One loop's worth of timings. */
export interface LoopStats {
  /** Frames counted. */
  frames: number;
  /** Frames per second, over the whole window. */
  fps: number;
  /** Median frame interval, ms. */
  p50Ms: number;
  /** 95th-percentile frame interval, ms — where the stutter lives. */
  p95Ms: number;
  /** Worst frame interval, ms. */
  maxMs: number;
  /** Frames slower than 33ms, i.e. below 30fps. */
  over33: number;
  /** Frames slower than 100ms, i.e. a visible hitch. */
  over100: number;
}

export interface SceneProbeSnapshot {
  /** Wall-clock ms the probe has been collecting. */
  windowMs: number;
  /** The three.js renderer's rAF loop. */
  render: LoopStats;
  /** The pose loop — MediaPipe's `detectForVideo` plus the 2D draw. */
  pose: LoopStats;
  /** Pose frames on which the model actually returned a body. */
  poseDetected: number;
  /** What the renderer reported about itself, when a renderer exists. */
  renderer: { drawCalls: number; triangles: number; programs: number } | null;
  /** Device context, so a number can be attributed to a machine. */
  device: { dpr: number; cores: number | null; memoryGb: number | null; ua: string };
}

/**
 * How many intervals are kept per loop.
 *
 * 1800 is a minute at 30fps — longer than the 30-second round the spike is
 * asked to characterise, so a whole round fits without the early frames
 * falling out of the window.
 */
const RING = 1800;

interface Loop {
  dts: number[];
  head: number;
  count: number;
  last: number;
  detected: number;
}

const newLoop = (): Loop => ({ dts: new Array<number>(RING).fill(0), head: 0, count: 0, last: 0, detected: 0 });

let enabled = false;
let installed = false;
let startedAt = 0;
let render = newLoop();
let pose = newLoop();
let rendererInfo: SceneProbeSnapshot['renderer'] = null;

function push(loop: Loop, now: number): void {
  if (loop.last > 0) {
    loop.dts[loop.head] = now - loop.last;
    loop.head = (loop.head + 1) % RING;
    if (loop.count < RING) loop.count += 1;
  }
  loop.last = now;
}

function stats(loop: Loop): LoopStats {
  const n = loop.count;
  if (n === 0) {
    return { frames: 0, fps: 0, p50Ms: 0, p95Ms: 0, maxMs: 0, over33: 0, over100: 0 };
  }
  const sample = loop.dts.slice(0, n).sort((a, b) => a - b);
  const total = sample.reduce((a, b) => a + b, 0);
  const at = (q: number) => sample[Math.min(n - 1, Math.floor(q * n))];
  return {
    // n intervals means n+1 frames, and the difference matters at small n.
    frames: n + 1,
    fps: total > 0 ? Math.round((n / total) * 1000 * 10) / 10 : 0,
    p50Ms: Math.round(at(0.5) * 10) / 10,
    p95Ms: Math.round(at(0.95) * 10) / 10,
    maxMs: Math.round(sample[n - 1] * 10) / 10,
    over33: sample.filter((d) => d > 33).length,
    over100: sample.filter((d) => d > 100).length,
  };
}

/**
 * Read the URL, decide, and publish `window.__kriyaSceneProbe` when on.
 *
 * Idempotent and safe to call from every mount: the layers that report frames
 * do not know about each other, and the first one up installs.
 */
export function installSceneProbe(): boolean {
  if (installed) return enabled;
  installed = true;
  if (typeof window === 'undefined') return false;
  enabled = sceneProbeEnabled(window.location.search, process.env.NODE_ENV);
  if (!enabled) return false;
  startedAt = performance.now();
  (window as unknown as { __kriyaSceneProbe?: () => SceneProbeSnapshot }).__kriyaSceneProbe =
    sceneProbeSnapshot;
  // eslint-disable-next-line no-console
  console.log('SCENE PROBE ACTIVE — window.__kriyaSceneProbe()');
  return true;
}

/** One renderer frame just finished. */
export function recordRenderFrame(now: number): void {
  if (!enabled) return;
  push(render, now);
}

/**
 * One pose frame just finished.
 *
 * @param detected Whether the model returned a body on this frame. A loop that
 *                 keeps its rate by returning nothing is not a loop that is
 *                 keeping up, and the two have to be told apart.
 */
export function recordPoseFrame(now: number, detected: boolean): void {
  if (!enabled) return;
  push(pose, now);
  if (detected) pose.detected += 1;
}

/** What the renderer says about the last frame it drew. */
export function recordRendererInfo(info: {
  drawCalls: number;
  triangles: number;
  programs: number;
}): void {
  if (!enabled) return;
  rendererInfo = info;
}

/** The whole picture, for whoever is reading from outside. */
export function sceneProbeSnapshot(): SceneProbeSnapshot {
  const nav = typeof navigator === 'undefined' ? null : navigator;
  return {
    windowMs: Math.round(performance.now() - startedAt),
    render: stats(render),
    pose: stats(pose),
    poseDetected: pose.detected,
    renderer: rendererInfo,
    device: {
      dpr: typeof window === 'undefined' ? 1 : window.devicePixelRatio,
      cores: nav?.hardwareConcurrency ?? null,
      memoryGb: (nav as unknown as { deviceMemory?: number } | null)?.deviceMemory ?? null,
      ua: nav?.userAgent ?? '',
    },
  };
}

/**
 * Throw the counters away and start again.
 */
export function resetSceneProbe(): void {
  render = newLoop();
  pose = newLoop();
  rendererInfo = null;
  startedAt = typeof performance === 'undefined' ? 0 : performance.now();
}

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  (window as unknown as { __kriyaSceneProbeReset?: () => void }).__kriyaSceneProbeReset =
    resetSceneProbe;
}
