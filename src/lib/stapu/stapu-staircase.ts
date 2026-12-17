/**
 * stapu-staircase.ts — Level 2's growing court: a distance policy for the tap
 * machine. Pure; no DOM and no clock of its own.
 *
 * Each standing leg has two boxes, side and cross. A box starts at 0.50 LL and
 * moves 0.10 LL further out after every clean tap (one reach step). A missed
 * or slipped attempt offers the same distance once more; a second failure in a
 * row closes the box. A clean tap at the top also closes it. Attempts
 * alternate side, cross; once one box has closed the other carries on alone.
 * The leg is over when both have closed.
 */
import type { LegSide } from './stapu-geometry';
import { BOX_HALF_LL, type BoxId, type BoxSource, type DistancePolicy, type Outcome } from './stapu-taps';

export const STAIR_START_LL = 0.5;
export const STAIR_STEP_LL = 0.1;
/** Nominal tops, LL. Provisional. */
export const STAIR_TOP_LL: Readonly<Record<BoxId, number>> = Object.freeze({ side: 1.2, cross: 1.0 });
/** Failures in a row at one distance that close a box. */
export const STAIR_FAILS_TO_CLOSE = 2;
/** Reach steps a whole run can offer with no frame limit: (8 + 6) per leg. */
export const STAIR_MAX_STEPS = 28;

const EPS = 1e-6;
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * The frame top of a box: the largest multiple of 0.10 LL at which the box's
 * far edge (d + half) still fits in `availLL`, the room from the planted
 * ankle to the visible frame's margin on that box's side.
 */
export function frameTopFor(availLL: number, half: number = BOX_HALF_LL): number {
  return Math.floor((availLL - half) * 10 + EPS) / 10;
}

interface BoxState {
  d: number;
  top: number;
  lowered: boolean;
  fails: number;
  closed: boolean;
  steps: number;
}

function freshBox(top: number): BoxState {
  return {
    d: STAIR_START_LL,
    top,
    lowered: false,
    fails: 0,
    closed: top < STAIR_START_LL - EPS,
    steps: 0,
  };
}

export class StapuStaircase implements DistancePolicy, BoxSource {
  private readonly legs: Record<LegSide, Record<BoxId, BoxState>> = {
    right: { side: freshBox(STAIR_TOP_LL.side), cross: freshBox(STAIR_TOP_LL.cross) },
    left: { side: freshBox(STAIR_TOP_LL.side), cross: freshBox(STAIR_TOP_LL.cross) },
  };
  private current: BoxId | null = null;
  private _capped = false;
  private _clearedCap = false;
  private readonly lowest: Record<BoxId, number> = { side: STAIR_TOP_LL.side, cross: STAIR_TOP_LL.cross };

  /** Begin a leg. `frameTops` lowers a box's top to what fits on screen. */
  startLeg(leg: LegSide, frameTops: Partial<Record<BoxId, number>> = {}): void {
    for (const box of ['side', 'cross'] as const) {
      const nominal = STAIR_TOP_LL[box];
      const ft = frameTops[box];
      const top = ft === undefined ? nominal : r2(Math.min(nominal, ft));
      const s = freshBox(top);
      s.lowered = top < nominal - EPS;
      if (s.lowered) this._capped = true;
      this.lowest[box] = Math.min(this.lowest[box], top);
      this.legs[leg][box] = s;
    }
    const st = this.legs[leg];
    this.current = !st.side.closed ? 'side' : !st.cross.closed ? 'cross' : null;
  }

  /** The box the next attempt is for, or null when the leg is over. */
  boxAt(): BoxId | null {
    return this.current;
  }

  get box(): BoxId | null {
    return this.current;
  }

  nextDistance(box: BoxId, leg: LegSide): number {
    return this.legs[leg][box].d;
  }

  onOutcome(box: BoxId, leg: LegSide, outcome: Outcome): void {
    const s = this.legs[leg][box];
    if (s.closed) return;
    if (outcome === 'clean') {
      s.steps++;
      s.fails = 0;
      if (s.d >= s.top - EPS) {
        s.closed = true;
        if (s.lowered) this._clearedCap = true;
      } else {
        s.d = r2(s.d + STAIR_STEP_LL);
      }
    } else {
      s.fails++;
      if (s.fails >= STAIR_FAILS_TO_CLOSE) s.closed = true;
    }
    const other: BoxId = box === 'side' ? 'cross' : 'side';
    const o = this.legs[leg][other];
    this.current = !o.closed ? other : !s.closed ? box : null;
  }

  isClosed(leg: LegSide, box: BoxId): boolean {
    return this.legs[leg][box].closed;
  }

  legDone(leg: LegSide): boolean {
    return this.legs[leg].side.closed && this.legs[leg].cross.closed;
  }

  steps(leg: LegSide, box: BoxId): number {
    return this.legs[leg][box].steps;
  }

  top(leg: LegSide, box: BoxId): number {
    return this.legs[leg][box].top;
  }

  /** The current distance of a box (its last offered distance once closed). */
  distance(leg: LegSide, box: BoxId): number {
    return this.legs[leg][box].d;
  }

  /** Some top was lowered to fit the camera view. */
  get cappedByFrame(): boolean {
    return this._capped;
  }

  /** The player cleared a top that the camera view had lowered. */
  get clearedFrameCap(): boolean {
    return this._clearedCap;
  }

  /** The lowest top offered on either leg. */
  lowestTop(box: BoxId): number {
    return this.lowest[box];
  }
}
