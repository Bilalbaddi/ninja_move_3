/**
 * noise.ts — shared synthetic-trace test harness (Section 8.1).
 *
 * Seeded, deterministic noise injectors for landmark frames: Gaussian
 * jitter, single-frame spikes, dropped frames/dropout bursts, visibility
 * dips, left/right swaps and variable pose rate. Every injector takes a
 * seed so a flaky-looking failure can be reproduced exactly by re-running
 * with the same seed (surfaced in `?debug=1` diagnostics per Section 8.7).
 */
import { cloneFrame, type RawLandmark } from './pose-landmarks';

/** mulberry32 — tiny, fast, deterministic PRNG. Same seed => same sequence. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  // Box-Muller.
  const u1 = Math.max(1e-9, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export type JitterLevel = 'light' | 'medium' | 'heavy';

export const JITTER_SIGMA: Record<JitterLevel, number> = {
  light: 0.003,
  medium: 0.010,
  heavy: 0.025,
};

/** Adds Gaussian position jitter to every landmark, in-place on a clone. */
export function applyJitter(frame: RawLandmark[], level: JitterLevel, rand: () => number): RawLandmark[] {
  const sigma = JITTER_SIGMA[level];
  return cloneFrame(frame).map((l) => ({
    ...l,
    x: l.x + gaussian(rand) * sigma,
    y: l.y + gaussian(rand) * sigma,
  }));
}

/** A single frame's landmarks jump to an outlier position — simulates a
 *  one-frame tracking spike (e.g. a momentary misdetection). */
export function applySpike(frame: RawLandmark[], magnitude: number, rand: () => number): RawLandmark[] {
  return cloneFrame(frame).map((l) => ({
    ...l,
    x: l.x + (rand() - 0.5) * magnitude,
    y: l.y + (rand() - 0.5) * magnitude,
  }));
}

/** Drops visibility below a threshold on the given landmark indices only. */
export function applyVisibilityDip(frame: RawLandmark[], indices: number[], visibility = 0.1): RawLandmark[] {
  const out = cloneFrame(frame);
  for (const i of indices) if (out[i]) out[i] = { ...out[i], visibility };
  return out;
}

/** Swaps two landmark indices' positions (a MediaPipe left/right confusion). */
export function applySwap(frame: RawLandmark[], a: number, b: number): RawLandmark[] {
  const out = cloneFrame(frame);
  const tmp = out[a];
  out[a] = out[b];
  out[b] = tmp;
  return out;
}

/**
 * A stateful dropout scheduler: returns `null` (no landmarks — "dropped
 * frame") while inside a dropout burst window, otherwise passes the frame
 * through unchanged. Bursts are defined as [startMs, startMs+durationMs)
 * against the elapsed time the caller feeds in.
 */
export function createDropoutSchedule(bursts: { startMs: number; durationMs: number }[]) {
  return (elapsedMs: number, frame: RawLandmark[] | null): RawLandmark[] | null => {
    for (const b of bursts) {
      if (elapsedMs >= b.startMs && elapsedMs < b.startMs + b.durationMs) return null;
    }
    return frame;
  };
}

/**
 * A variable pose-rate iterator: given a target fps (constant or a function
 * of elapsed time for "irregular"), returns whether a real detection sample
 * should occur at this elapsed time, matching how a slower device simply
 * produces fewer, unevenly-spaced pose samples rather than a clean fixed
 * interval.
 */
export function createRateGate(fps: number | ((elapsedMs: number) => number)) {
  let nextSampleAt = 0;
  return (elapsedMs: number): boolean => {
    if (elapsedMs < nextSampleAt) return false;
    const currentFps = typeof fps === 'function' ? fps(elapsedMs) : fps;
    nextSampleAt = elapsedMs + 1000 / Math.max(1, currentFps);
    return true;
  };
}
