/**
 * monsoon-march-body.ts — a scripted performer that marches on the spot, for
 * Level 1's tests and its dev preview. It stands still until the engine's
 * march begins, then marches, one knee after the other, on the synthetic
 * front-view body of monsoon-test-body.ts.
 *
 * Level 3: when a wave comes (a new `hud.waveKey`), it finishes the step
 * under way, then lifts the knee the round names (`hud.leadFoot`) and holds it
 * up, the march paused meanwhile, before marching on from where it was.
 *
 * A lifted knee is drawn as the thigh swinging up toward the camera with the
 * shin hanging under it: a knee lifted `F` of the way from where it stood to
 * the hip sits that share higher on the screen, and its ankle rises half a
 * leg length times `F` (thigh and shin each half the leg).
 */
import type { Lm } from './monsoon-geometry';
import { bodyFrame, type BodyPose, type Performer, type PerformerInput } from './monsoon-test-body';

export interface MarchPerformerOptions {
  /** Base pose (position and size). */
  base?: Partial<BodyPose>;
  /** Each knee's peak, as a share of the way from where it stood to the hip. */
  kneeFrac?: number;
  /** The knees tire: the peak falls evenly to this by the end of the two minutes. */
  endKneeFrac?: number;
  /** From one step to the next, ms (600: a hundred steps a minute). */
  stepMs?: number;
  /** Every other gap between steps is this share longer, the others this share shorter (an uneven rhythm). */
  uneven?: number;
  /** Steps (1-based, in the order taken) whose knee stays under the line. */
  lowSteps?: number[];
  /** How high those knees rise (a step, but under the line). */
  lowFrac?: number;
  /** Stand still from this second of the march to that one. */
  rest?: [number, number];
  /** Wander this far toward the player's left, LL, from this second to that one, then come back. */
  wander?: { ll: number; from: number; to: number };
  /** A sideways lurch of the hips at these seconds of the march. */
  lurchAt?: number[];
  /** Lean the trunk this far while a knee is up, degrees. */
  leanDeg?: number;
  /** No landmarks at all from this second of the march, for this long, ms. */
  gap?: { at: number; ms: number };
  /** Level 3: how long each wave's knee is held up, rise to fall, ms (1-based wave order; 3600 when left out). */
  waveHoldMs?: number[];
  /** Level 3: waves (1-based) the performer never lifts a knee for. */
  skipWaves?: number[];
  /** Level 3: how long after the wave comes the performer starts lifting, at the earliest, ms. */
  waveReactMs?: number;
}

/** A held knee rises and falls over this long, ms. */
const HOLD_EASE_MS = 250;
const HOLD_DEFAULT_MS = 3600;

/** The knee is up for this share of the gap between steps, at most UP_MAX_MS. */
const UP_SHARE = 0.75;
const UP_MAX_MS = 450;
/** The march's first step comes this long after the drum. */
const FIRST_STEP_MS = 700;
const LURCH_MS = 550;

export function createMarchPerformer(opts: MarchPerformerOptions = {}): Performer {
  const peak = opts.kneeFrac ?? 0.45;
  const stepMs = opts.stepMs ?? 600;
  const lowFrac = opts.lowFrac ?? 0.17;
  const low = new Set(opts.lowSteps ?? []);
  let marchStart: number | null = null;
  // Level 3: the waves seen, the one waiting to be answered, the hold under way, and the march time spent holding.
  let seenWave = 0;
  let waveCount = 0;
  let pending: { foot: 'left' | 'right'; at: number; n: number } | null = null;
  let hold: { foot: 'left' | 'right'; start: number; dur: number } | null = null;
  let held = 0;
  // After a rest the march picks up at the next step, never half-way through one.
  let rested = false;

  /** When step k (0-based) starts, ms after the first. */
  const startOf = (k: number) => {
    const u = opts.uneven ?? 0;
    // Gaps alternate long and short: the even steps land on the even beat.
    return k * stepMs + (k % 2 === 1 ? u * stepMs : 0);
  };

  return {
    frame({ phase, hud, now }: PerformerInput): Lm[] | null {
      const base = opts.base ?? {};
      // Standing still for the camera check, the story and the readiness; at home at the end.
      if (phase === 'calib' || hud.stage !== 'march') return bodyFrame({ ...base });
      marchStart ??= now;
      const tm = now - marchStart;
      if (hud.waveKey > seenWave) {
        seenWave = hud.waveKey;
        waveCount++;
        if (!(opts.skipWaves ?? []).includes(waveCount)) pending = { foot: hud.leadFoot, at: tm, n: waveCount };
      }
      if (hold && tm - hold.start >= hold.dur) {
        held += hold.dur;
        hold = null;
      }
      const sec = tm / 1000;
      if (opts.gap && sec >= opts.gap.at && sec < opts.gap.at + opts.gap.ms / 1000) return null;

      // Where the body stands: on the spot, or wandered off it (the feet go along).
      let spot = 0;
      if (opts.wander) {
        const { ll, from, to } = opts.wander;
        const ramp = (s: number) => Math.max(0, Math.min(1, s / 0.8));
        if (sec >= from && sec < to) spot = ll * ramp(sec - from);
        else if (sec >= to) spot = ll * (1 - ramp(sec - to));
      }
      // A lurch: the hips swing out over the planted feet and back.
      let hipP = spot;
      for (const at of opts.lurchAt ?? []) {
        const d = (sec - at) * 1000;
        if (d >= 0 && d < LURCH_MS) hipP += 0.2 * Math.sin((Math.PI * d) / LURCH_MS);
      }

      let liftL = 0;
      let liftR = 0;
      let lean = 0;
      const resting = opts.rest && sec >= opts.rest[0] && sec < opts.rest[1];
      // The march's own time stands still while a knee is held up for a wave.
      const t = tm - FIRST_STEP_MS - held - (hold ? tm - hold.start : 0);
      if (!hold && !resting && t >= 0) {
        // The step under way: the last one started.
        let k = Math.floor(t / stepMs);
        while (k > 0 && startOf(k) > t) k--;
        while (startOf(k + 1) <= t) k++;
        const gap = startOf(k + 1) - startOf(k);
        const upMs = Math.min(UP_MAX_MS, gap * UP_SHARE);
        const u = (t - startOf(k)) / upMs;
        if (rested && u >= 0 && u <= 1 && t - startOf(k) > 40) {
          // Still waiting for the next step to begin.
        } else if (u >= 0 && u <= 1) {
          rested = false;
          const tired = opts.endKneeFrac !== undefined ? peak + (opts.endKneeFrac - peak) * Math.min(1, sec / 120) : peak;
          const top = low.has(k + 1) ? lowFrac : tired;
          const f = top * Math.sin(Math.PI * u);
          if (k % 2 === 0) liftL = f;
          else liftR = f;
          lean = (opts.leanDeg ?? 0) * Math.sin(Math.PI * u);
        }
      }
      if (resting) rested = true;
      // A wave: once between steps, the named knee goes up and stays up.
      if (!hold && pending && liftL === 0 && liftR === 0 && tm >= pending.at + (opts.waveReactMs ?? 600)) {
        hold = { foot: pending.foot, start: tm, dur: opts.waveHoldMs?.[pending.n - 1] ?? HOLD_DEFAULT_MS };
        pending = null;
      }
      if (hold) {
        const e = tm - hold.start;
        const env = Math.max(0, Math.min(1, e / HOLD_EASE_MS, (hold.dur - e) / HOLD_EASE_MS));
        if (hold.foot === 'left') liftL = peak * env;
        else liftR = peak * env;
      }

      const pts = bodyFrame({
        ...base, hipP, footLP: spot + 0.12, footRP: spot - 0.12, liftL: liftL * 0.5, liftR: liftR * 0.5, leanDeg: lean,
      });
      // The knees: up the thigh's share of the way to the hip, not half-way down a straight leg.
      const LL = base.LL ?? 0.25;
      pts[25] = { ...pts[25], y: pts[23].y + 0.5 * LL * (1 - liftL) };
      pts[26] = { ...pts[26], y: pts[24].y + 0.5 * LL * (1 - liftR) };
      return pts;
    },
  };
}
