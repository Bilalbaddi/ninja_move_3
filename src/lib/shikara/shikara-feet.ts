/**
 * shikara-feet.ts — reads whether both feet are held off the floor, frame by
 * frame. Pure. Used by the Open Lake (Level 2), where only the seat holds the
 * player up.
 *
 * The source: "Feet up (Level 2): both ankle points staying above the floor
 * line recorded at the camera check." The camera check is taken seated with
 * both feet flat, so each ankle's resting height there is its floor line.
 * Lift is measured upward from that line in calibrated trunk heights (TRv),
 * so it scales with the body and not with the camera:
 *
 *   up     both ankles at least UP_TRV above their floor lines: the feet are
 *          lifted (the source asks for a hand's width, about 0.18 TRv; a foot
 *          lifted toward the phone shows less rise on screen, so the bar for
 *          "up" sits well under that)
 *   down   an ankle back within DOWN_TRV of its floor line for
 *          DOWN_CONFIRM_MS: a foot is put down. One touchdown is one event:
 *          the feet must come up again (both past REARM_TRV for
 *          REARM_MS) before another can count, so a foot resting on the floor
 *          is never counted twice.
 *
 * Between DOWN_TRV and UP_TRV the feet are hovering: not down (they are off
 * the floor) and not yet "up" for the start of a stretch. An ankle the model
 * cannot see is never read as down: a doubt is never a penalty.
 */
import { IDX, vis, type Lm, type Side } from './shikara-geometry';

export const FEET = {
  /** Both ankles at least this far above the floor line: lifted, TRv. */
  UP_TRV: 0.1,
  /** An ankle this close to the floor line: down, TRv. */
  DOWN_TRV: 0.05,
  /** Down must hold this long, ms. */
  DOWN_CONFIRM_MS: 320,
  /** After a touchdown, both ankles past this, for REARM_MS, before another can count. */
  REARM_TRV: 0.075,
  REARM_MS: 160,
  /** The lift the gauge calls "a hand's width", TRv. */
  TARGET_TRV: 0.18,
  /** Below this visibility an ankle is not read at all. */
  MIN_VIS: 0.3,
} as const;

export type FootId = Side | 'both';

export type FeetEvent = { kind: 'down'; foot: FootId } | { kind: 'rearmed' };

export class FeetReader {
  /** Each ankle above its floor line, TRv; null when it cannot be seen. */
  liftL: number | null = null;
  liftR: number | null = null;
  /** Both feet clearly lifted this frame. */
  up = false;
  /** A touchdown is confirmed and the feet have not come up since. */
  downNow = false;
  /** Is any ankle within DOWN_TRV of the floor this frame (unconfirmed)? */
  touching = false;
  /** A new touchdown can count. */
  armed = true;
  private touchSince: number | null = null;
  private rearmSince: number | null = null;

  constructor(private readonly floorL: number, private readonly floorR: number, private readonly TRv: number) {}

  /** Forget timing in flight (after a gap or a pause). Whether a touchdown is still owed a lift is kept. */
  resetFrames(): void {
    this.touchSince = null;
    this.rearmSince = null;
  }

  /**
   * A fresh start (each stretch): no touchdown is owed a lift any more, so a
   * foot that is down now counts once its touchdown is confirmed.
   */
  rearm(): void {
    this.armed = true;
    this.downNow = false;
    this.touchSince = null;
    this.rearmSince = null;
  }

  step(lm: readonly Lm[], t: number): FeetEvent[] {
    const out: FeetEvent[] = [];
    const tr = Math.max(1e-6, this.TRv);
    const read = (i: number, floor: number): number | null => {
      const p = lm[i];
      if (!p || !Number.isFinite(p.y) || vis(p) < FEET.MIN_VIS) return null;
      return (floor - p.y) / tr;
    };
    const l = read(IDX.L_ANKLE, this.floorL);
    const r = read(IDX.R_ANKLE, this.floorR);
    this.liftL = l;
    this.liftR = r;
    this.up = l !== null && r !== null && l >= FEET.UP_TRV && r >= FEET.UP_TRV;

    const lDown = l !== null && l <= FEET.DOWN_TRV;
    const rDown = r !== null && r <= FEET.DOWN_TRV;
    this.touching = lDown || rDown;

    // Back up after a touchdown: another can count.
    if (!this.armed) {
      const clear = l !== null && r !== null && l >= FEET.REARM_TRV && r >= FEET.REARM_TRV;
      if (clear) {
        this.rearmSince ??= t;
        if (t - this.rearmSince >= FEET.REARM_MS) {
          this.armed = true;
          this.downNow = false;
          this.rearmSince = null;
          out.push({ kind: 'rearmed' });
        }
      } else this.rearmSince = null;
    }

    if (!this.touching) {
      this.touchSince = null;
      return out;
    }
    this.touchSince ??= t;
    if (this.armed && t - this.touchSince >= FEET.DOWN_CONFIRM_MS) {
      this.armed = false;
      this.downNow = true;
      this.rearmSince = null;
      out.push({ kind: 'down', foot: lDown && rDown ? 'both' : lDown ? 'left' : 'right' });
    }
    return out;
  }

  /** The lowest of the two lifts (TRv), or null when neither can be seen. */
  lowest(): number | null {
    if (this.liftL === null) return this.liftR;
    if (this.liftR === null) return this.liftL;
    return Math.min(this.liftL, this.liftR);
  }
}
