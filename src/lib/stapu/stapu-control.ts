/**
 * stapu-control.ts — standing-leg control, measured while the free foot is
 * away from home. Pure: the engine feeds it frame-height-unit points.
 *
 * Per attempt it keeps three peaks; per leg it saves the median of that leg's
 * attempt peaks. A leg with no measured attempt saves nothing.
 */
import { median } from './stapu-geometry';

export interface ControlSample {
  /** Standing hip, knee and ankle, frame-height units. */
  hipX: number; hipY: number;
  kneeX: number; kneeY: number;
  ankleX: number; ankleY: number;
  /** Left hip Y minus right hip Y, frame-height units. */
  hipDiffY: number;
  /** Shoulder mid-point X minus hip mid-point X, frame-height units. */
  trunkOffsetX: number;
}

export interface ControlBase {
  LL: number;
  HW: number;
  TR: number;
  /** Calibrated left-minus-right hip height difference, frame-height units. */
  hipDiffBase: number;
}

/** One attempt's peaks, whole percent. */
export interface ControlPeaks {
  kneeWobblePct: number;
  hipDropPct: number;
  trunkLeanPct: number;
}

/** Signed perpendicular distance of the knee from the hip-ankle line. */
export function kneeOffsetFromLine(s: ControlSample): number {
  const dx = s.ankleX - s.hipX;
  const dy = s.ankleY - s.hipY;
  const len = Math.hypot(dx, dy);
  if (len === 0) return 0;
  return ((s.kneeX - s.hipX) * dy - (s.kneeY - s.hipY) * dx) / len;
}

export class ControlTracker {
  private active = false;
  private n = 0;
  private kMin = 0;
  private kMax = 0;
  private hipPeak = 0;
  private trunkPeak = 0;

  constructor(private base: ControlBase) {}

  setBase(base: ControlBase): void {
    this.base = base;
  }

  begin(): void {
    this.active = true;
    this.n = 0;
    this.kMin = Infinity;
    this.kMax = -Infinity;
    this.hipPeak = 0;
    this.trunkPeak = 0;
  }

  /** Feed one frame while the free foot is away from home. */
  sample(s: ControlSample): void {
    if (!this.active) return;
    const k = kneeOffsetFromLine(s);
    if (k < this.kMin) this.kMin = k;
    if (k > this.kMax) this.kMax = k;
    const hip = Math.abs(s.hipDiffY - this.base.hipDiffBase);
    if (hip > this.hipPeak) this.hipPeak = hip;
    const trunk = Math.abs(s.trunkOffsetX);
    if (trunk > this.trunkPeak) this.trunkPeak = trunk;
    this.n++;
  }

  /** Close the attempt. Null when nothing was sampled. */
  end(): ControlPeaks | null {
    const was = this.active;
    this.active = false;
    if (!was || this.n === 0) return null;
    const { LL, HW, TR } = this.base;
    return {
      kneeWobblePct: Math.round(((this.kMax - this.kMin) / LL) * 100),
      hipDropPct: Math.round((this.hipPeak / HW) * 100),
      trunkLeanPct: Math.round((this.trunkPeak / TR) * 100),
    };
  }

  /** Drop an open attempt without saving it. */
  cancel(): void {
    this.active = false;
  }
}

/** The per-leg medians of a list of attempt peaks, or null when the list is empty. */
export function controlMedians(peaks: readonly ControlPeaks[]): ControlPeaks | null {
  if (peaks.length === 0) return null;
  return {
    kneeWobblePct: Math.round(median(peaks.map(p => p.kneeWobblePct)) as number),
    hipDropPct: Math.round(median(peaks.map(p => p.hipDropPct)) as number),
    trunkLeanPct: Math.round(median(peaks.map(p => p.trunkLeanPct)) as number),
  };
}
