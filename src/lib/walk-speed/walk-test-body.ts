/**
 * walk-test-body.ts — a scripted walker for the tests and the dev preview.
 *
 * Produces MediaPipe-shaped landmarks (33 points, raw and unmirrored) for a
 * person seen side-on, standing or walking along the path with a simple gait:
 * legs and arms swinging in opposition, the hip bobbing a little. Not used in
 * the product: the game layer only uses it in `demo` mode (development).
 */
import { START_S, TIMED_METRES, type Lm } from './walk-geometry';
import type { Station } from './walk-calibration';
import type { WalkStage } from './walk-round';

/** The picture the demo walker lives in. */
export interface WalkerGeom {
  /** Frame width over height. */
  aspect: number;
  /** Nose to ankle, frame-height units. */
  height: number;
  /** Ankle level, frame shares. */
  floorY: number;
  /** Hip x on each (virtual) line, raw shares. */
  line1X: number;
  line2X: number;
}

/** A landscape phone 3.75 m from the middle of the path; the walk goes left to right on the (mirrored) screen. */
export const DEMO_GEOM: WalkerGeom = Object.freeze({ aspect: 16 / 9, height: 0.42, floorY: 0.86, line1X: 0.6124, line2X: 0.3127 });

/**
 * The demo walker's height, cm. Nose to ankle (0.42 of the frame) is 0.881
 * of it, so 1 m is 0.1498 of the frame width and the 2 m lines, centred 0.25 m
 * right of the middle of the (mirrored) picture, land at 0.6124 and 0.3127.
 */
export const DEMO_STATURE_CM = 179;

/** Raw x for progress `s` along the timed section. */
export function xAt(s: number, g: WalkerGeom = DEMO_GEOM): number {
  return g.line1X + (g.line2X - g.line1X) * s;
}

/** Metres along the path per raw x share. */
export function metresPerX(g: WalkerGeom = DEMO_GEOM): number {
  return TIMED_METRES / Math.abs(g.line2X - g.line1X);
}

/**
 * One frame of landmarks.
 *
 * @param x Hip mid-point, raw share.
 * @param phase Gait phase, radians (0 = legs together).
 * @param stride 0 standing … 1 full stride.
 * @param dir +1 when walking towards higher raw x, −1 towards lower.
 * @param jitter Optional noise source, returns a value in [-1, 1].
 */
export function walkerLandmarks(
  x: number,
  phase: number,
  stride: number,
  dir: 1 | -1,
  g: WalkerGeom = DEMO_GEOM,
  jitter?: () => number,
  noise = 0,
): Lm[] {
  const H = g.height;
  const toX = (fh: number) => fh / g.aspect;
  const j = () => (jitter ? jitter() * noise : 0);
  const sw = Math.sin(phase) * stride;
  const bob = -Math.abs(Math.cos(phase)) * 0.012 * H * stride;
  const floor = g.floorY;
  const hipY = floor - 0.52 * H + bob;
  const kneeY = floor - 0.27 * H;
  const shY = floor - 0.86 * H + bob;
  const noseY = floor - H + bob;
  const elbowY = floor - 0.69 * H + bob;
  const wristY = floor - 0.5 * H + bob;
  const legA = 0.17 * H;
  const armA = 0.09 * H;
  const out: Lm[] = Array.from({ length: 33 }, () => ({ x, y: hipY, z: 0, visibility: 0.95 }));
  const set = (i: number, px: number, py: number, v = 0.95) => {
    out[i] = { x: px + j() / g.aspect, y: py + j(), z: 0, visibility: v };
  };
  // Head: the face turned the way the walker goes.
  set(0, x + toX(dir * 0.05 * H), noseY);
  for (let i = 1; i <= 10; i++) set(i, x + toX(dir * 0.03 * H), noseY + 0.01 * H * (i % 3), 0.9);
  // Shoulders (side-on: nearly on top of each other) and arms swinging against the legs.
  set(11, x + toX(-0.012 * H), shY);
  set(12, x + toX(0.012 * H), shY, 0.7);
  set(13, x + toX(dir * (-armA * 0.5 * sw)), elbowY);
  set(14, x + toX(dir * (armA * 0.5 * sw)), elbowY, 0.7);
  set(15, x + toX(dir * (-armA * sw)), wristY);
  set(16, x + toX(dir * (armA * sw)), wristY, 0.7);
  for (const [i, k] of [[17, 15], [19, 15], [21, 15], [18, 16], [20, 16], [22, 16]] as const) {
    set(i, out[k].x, out[k].y + 0.02 * H, 0.6);
  }
  // Hips, then each leg: knee half the ankle's swing, toes ahead of the ankle.
  set(23, x + toX(-0.01 * H), hipY);
  set(24, x + toX(0.01 * H), hipY, 0.8);
  const leftAnkle = dir * legA * sw;
  const rightAnkle = -dir * legA * sw;
  const lift = (s: number) => Math.max(0, s) * 0.05 * H * stride;
  set(25, x + toX(leftAnkle * 0.5), kneeY - lift(Math.sin(phase)) * 0.5);
  set(26, x + toX(rightAnkle * 0.5), kneeY - lift(-Math.sin(phase)) * 0.5, 0.8);
  set(27, x + toX(leftAnkle), floor - lift(Math.cos(phase) * dir));
  set(28, x + toX(rightAnkle), floor - lift(-Math.cos(phase) * dir), 0.8);
  set(29, out[27].x - toX(dir * 0.03 * H), floor + 0.01 * H, 0.8);
  set(30, out[28].x - toX(dir * 0.03 * H), floor + 0.01 * H, 0.7);
  set(31, out[27].x + toX(dir * 0.08 * H), floor + 0.02 * H, 0.8);
  set(32, out[28].x + toX(dir * 0.08 * H), floor + 0.02 * H, 0.7);
  return out;
}

/** What the demo performer is told each frame. */
export interface PerformerCue {
  mode: 'calib' | 'play';
  station: Station | null;
  stage: WalkStage | null;
  /** ms, any monotonic clock. */
  now: number;
}

export interface WalkPerformerOptions {
  geom?: WalkerGeom;
  /** Walking speed, m/s. */
  paceMps?: number;
  /** Stop for this long half-way along the walk, ms (0 = no stop). */
  stopMs?: number;
  /** A pace for each walk in turn, m/s (the last one repeats); overrides `paceMps`. */
  paces?: number[];
  /** A stop for each walk in turn, ms (the last one repeats); overrides `stopMs`. */
  stops?: number[];
}

/**
 * A walker who does what the screen asks: stands still in the middle for the
 * camera check, walks back to the start, waits for the bell, then walks the
 * path and on out of the picture.
 */
export function createWalkPerformer(opts: WalkPerformerOptions = {}) {
  const g = opts.geom ?? DEMO_GEOM;
  const paceFor = (walk: number) => (opts.paces?.length ? opts.paces[Math.min(walk, opts.paces.length - 1)] : opts.paceMps ?? 1.15);
  const stopFor = (walk: number) => (opts.stops?.length ? opts.stops[Math.min(walk, opts.stops.length - 1)] : opts.stopMs ?? 0);
  let walkNo = -1;
  let speedX = paceFor(0) / metresPerX(g); // raw shares per second
  let stopMs = stopFor(0);
  let x = xAt(0, g);
  let phase = 0;
  let last = -1;
  let stage: WalkStage | null = null;
  let stageAt = 0;
  let stopDone = false;
  let stopUntil = 0;

  return {
    frame(cue: PerformerCue): Lm[] | null {
      const dt = last < 0 ? 33 : Math.min(100, cue.now - last);
      last = cue.now;
      if (cue.stage !== stage) {
        if (cue.stage === 'walking') {
          walkNo++;
          speedX = paceFor(walkNo) / metresPerX(g);
          stopMs = stopFor(walkNo);
        } else if (opts.paces?.length && cue.stage !== 'finishing') {
          // With a pace per walk, the walker goes back to the start at an easy pace.
          speedX = 1.1 / metresPerX(g);
        }
        stage = cue.stage;
        stageAt = cue.now;
        stopDone = false;
      }

      let target = x;
      if (cue.mode === 'calib') {
        // The camera check: stand still in the middle of the picture.
        target = 0.5;
      } else if (stage === 'toStart') {
        if (cue.now - stageAt > 700) target = xAt(START_S, g);
      } else if (stage === 'walking' || stage === 'finishing') {
        target = xAt(1.6, g);
      } else if (stage === 'ending') {
        target = x;
      }

      // An optional stop half-way along.
      if (stopMs > 0 && !stopDone && (stage === 'walking') && Math.abs((x - g.line1X) / (g.line2X - g.line1X) - 0.5) < 0.02) {
        stopDone = true;
        stopUntil = cue.now + stopMs;
      }
      const stopped = cue.now < stopUntil;

      const step = (speedX * dt) / 1000;
      const d = target - x;
      let stride = 0;
      if (!stopped && Math.abs(d) > 1e-4) {
        const mv = Math.sign(d) * Math.min(Math.abs(d), step);
        x += mv;
        phase += (Math.abs(mv) * metresPerX(g) / 1.4) * Math.PI * 2;
        stride = Math.min(1, Math.abs(d) / (step * 3) + 0.4);
      } else {
        phase = 0;
      }
      if (x < -0.02 || x > 1.02) return null;
      const dir: 1 | -1 = d >= 0 ? 1 : -1;
      return walkerLandmarks(x, phase, stride, dir, g);
    },
  };
}
