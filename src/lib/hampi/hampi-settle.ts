/**
 * hampi-settle.ts — time to steady after a landing, the headline number of
 * every Boulders of Hampi level. Pure: no DOM, no clock of its own.
 *
 * The source: "side movement of the hip and shoulder mid-points, from landing
 * until they are quiet". The meter records both mid-points (u, LL along the
 * sideways axis) every frame. Once armed at a landing time it looks for the
 * first moment from which BOTH move sideways slower than their limits, and
 * stay within a small drift of where they were at that moment, for a
 * continuous `SETTLE.HOLD_MS`. That moment, minus the landing time, is the
 * time to steady.
 *
 * The same shape as Stapu Champion's Level 3 detector (one leg, a hop, a
 * quiet hip), with the shoulders added: a player can hold the hips still and
 * rock the trunk over them, and that is not yet still.
 */

export const SETTLE = {
  /** Hip mid-point sideways speed under this is still, LL per second. A settled stance sways slower. */
  HIP_SPEED: 0.22,
  /** The shoulders ride higher on the body and sway further for the same balance, LL per second. */
  SHOULDER_SPEED: 0.32,
  /** The speed is measured over this window, ms: long enough to average out tracking noise. */
  WINDOW_MS: 150,
  /** While still, the hips stay within this of where they were when they became still, LL (a slow drift is not steadiness). */
  HIP_DRIFT: 0.05,
  SHOULDER_DRIFT: 0.07,
  /** Both conditions this long, ms: still, not a pause in the middle of a sway. */
  HOLD_MS: 500,
  /** Samples are kept this long, so a landing confirmed a few frames late is still measured from its first frame. */
  KEEP_MS: 1500,
  /** The live reading for the picture: under the still limit calm, under this a sway, above it a wobble, LL per second. */
  WOBBLE_SPEED: 0.55,
} as const;

/** How the body is moving right now, for the picture (the gold ring's colour). */
export type SettleLevel = 'calm' | 'sway' | 'wobble';

export class SettleMeter {
  private readonly ts: number[] = [];
  private readonly hip: number[] = [];
  private readonly sh: number[] = [];
  private from: number | null = null;
  private candT: number | null = null;
  private candHip = 0;
  private candSh = 0;
  private foundAt: number | null = null;
  private lastLevel: SettleLevel = 'calm';

  /** Forget every sample. */
  reset(): void {
    this.ts.length = 0;
    this.hip.length = 0;
    this.sh.length = 0;
    this.lastLevel = 'calm';
    this.disarm();
  }

  /** Measure from `t0`, replaying the samples already recorded since then. */
  arm(t0: number): void {
    this.from = t0;
    this.candT = null;
    this.foundAt = null;
    for (let i = 0; i < this.ts.length; i++) if (this.ts[i] >= t0) this.test(i);
  }

  disarm(): void {
    this.from = null;
    this.candT = null;
    this.foundAt = null;
  }

  get armed(): boolean {
    return this.from !== null;
  }

  /** Record one frame's hip and shoulder mid-points (u, LL); test it when armed. */
  push(t: number, hipU: number, shoulderU: number): void {
    this.ts.push(t);
    this.hip.push(hipU);
    this.sh.push(shoulderU);
    while (this.ts.length > 2 && this.ts[0] < t - SETTLE.KEEP_MS) {
      this.ts.shift();
      this.hip.shift();
      this.sh.shift();
    }
    const i = this.ts.length - 1;
    const v = this.speeds(i);
    if (v) this.lastLevel = v.hip < SETTLE.HIP_SPEED && v.sh < SETTLE.SHOULDER_SPEED ? 'calm' : v.hip < SETTLE.WOBBLE_SPEED ? 'sway' : 'wobble';
    if (this.from !== null && t >= this.from) this.test(i);
  }

  /** The moment it became steady (at the start of the quiet stretch), or null. */
  get steadyAt(): number | null {
    return this.foundAt;
  }

  /** The moment the quiet stretch was long enough to be sure: `steadyAt + HOLD_MS`, or null. */
  get confirmedAt(): number | null {
    return this.foundAt === null ? null : this.foundAt + SETTLE.HOLD_MS;
  }

  /** The newest frame's reading. */
  get level(): SettleLevel {
    return this.lastLevel;
  }

  /** Hip and shoulder speeds at sample `i`, LL per second, or null when there is not yet a window's worth. */
  private speeds(i: number): { hip: number; sh: number } | null {
    const t = this.ts[i];
    let j = -1;
    for (let k = i - 1; k >= 0; k--) {
      if (this.ts[k] <= t - SETTLE.WINDOW_MS) {
        j = k;
        break;
      }
    }
    if (j < 0) {
      // Not a full window yet: the oldest sample, if it spans at least half of one.
      if (i === 0 || t - this.ts[0] < SETTLE.WINDOW_MS * 0.5) return null;
      j = 0;
    }
    const dt = t - this.ts[j];
    if (dt <= 0) return null;
    return {
      hip: (Math.abs(this.hip[i] - this.hip[j]) / dt) * 1000,
      sh: (Math.abs(this.sh[i] - this.sh[j]) / dt) * 1000,
    };
  }

  private test(i: number): void {
    if (this.foundAt !== null) return;
    const t = this.ts[i];
    const v = this.speeds(i);
    const still = v !== null && v.hip < SETTLE.HIP_SPEED && v.sh < SETTLE.SHOULDER_SPEED;
    if (!still) {
      this.candT = null;
      return;
    }
    if (
      this.candT === null
      || Math.abs(this.hip[i] - this.candHip) > SETTLE.HIP_DRIFT
      || Math.abs(this.sh[i] - this.candSh) > SETTLE.SHOULDER_DRIFT
    ) {
      this.candT = t;
      this.candHip = this.hip[i];
      this.candSh = this.sh[i];
    }
    if (t - this.candT >= SETTLE.HOLD_MS) this.foundAt = this.candT;
  }
}
