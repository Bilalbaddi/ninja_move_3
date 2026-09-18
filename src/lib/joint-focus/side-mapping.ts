/**
 * side-mapping.ts — MediaPipe can swap which physical side a LEFT/RIGHT
 * landmark pair reports for a few frames, especially side-on or lying
 * poses. Rather than flip the on-screen spotlight every time that happens,
 * this holds the last STABLE side assignment until a proposed flip has
 * persisted for `minPersistFrames` consecutive samples.
 *
 * Game-agnostic: operates on a generic joint id and a generic "which side"
 * tag — it has no idea what a hip or a knee is.
 */

export type Side = 'LEFT' | 'RIGHT';

export interface SideMappingOptions {
  /** How many consecutive samples a flip must survive before it's accepted.
   *  Section 6 asks to hold through a 1-5 frame swap, so the default holds
   *  through up to 5. */
  minPersistFrames?: number;
}

export class SideMappingStabilizer {
  private readonly minPersistFrames: number;
  private stableSide: Side | null = null;
  private pendingSide: Side | null = null;
  private pendingStreak = 0;

  constructor(options: SideMappingOptions = {}) {
    this.minPersistFrames = Math.max(1, options.minPersistFrames ?? 6);
  }

  /** Feed this sample's proposed side. Returns the STABLE side to actually
   *  render — which may lag one or more frames behind `proposedSide` while
   *  a flip is still proving itself. */
  update(proposedSide: Side): Side {
    if (this.stableSide === null) {
      this.stableSide = proposedSide;
      this.pendingSide = null;
      this.pendingStreak = 0;
      return this.stableSide;
    }
    if (proposedSide === this.stableSide) {
      this.pendingSide = null;
      this.pendingStreak = 0;
      return this.stableSide;
    }
    // proposedSide disagrees with the current stable side.
    if (this.pendingSide === proposedSide) {
      this.pendingStreak++;
    } else {
      this.pendingSide = proposedSide;
      this.pendingStreak = 1;
    }
    if (this.pendingStreak >= this.minPersistFrames) {
      this.stableSide = proposedSide;
      this.pendingSide = null;
      this.pendingStreak = 0;
    }
    return this.stableSide;
  }

  reset(): void {
    this.stableSide = null;
    this.pendingSide = null;
    this.pendingStreak = 0;
  }
}
