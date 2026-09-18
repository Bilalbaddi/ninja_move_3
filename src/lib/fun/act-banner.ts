/**
 * act-banner.ts — maps round-elapsed time to a "story act" index, purely by
 * time boundaries the game's own theme config supplies. Game-agnostic:
 * this file knows nothing about dhol beats or Baisakhi — a game passes its
 * own phase boundaries (e.g. [0, 10000, 20000] for a 3-act, 30s round) and
 * gets back which act is current and whether a banner should show.
 */

export interface ActBannerOptions {
  /** Ascending elapsed-ms boundaries at which a new act starts. The first
   *  act always starts at ms 0 regardless of what's in this array. */
  actStartBoundariesMs: number[];
  /** How long a "just changed act" banner stays flagged as visible. */
  bannerDurationMs?: number;
}

export interface ActBannerState {
  actIndex: number;
  /** True only for `bannerDurationMs` after the act most recently changed. */
  showBanner: boolean;
}

/** Pure: which act is elapsedMs in? */
export function actIndexForElapsed(elapsedMs: number, actStartBoundariesMs: number[]): number {
  let idx = 0;
  for (let i = 0; i < actStartBoundariesMs.length; i++) {
    if (elapsedMs >= actStartBoundariesMs[i]) idx = i;
  }
  return idx;
}

/**
 * Stateful only to track "just changed" for the banner's brief visible
 * window — call `update(elapsedMs)` every frame; it never mutates or reads
 * anything about score.
 */
export class ActBannerTracker {
  private readonly boundaries: number[];
  private readonly bannerDurationMs: number;
  private lastActIndex = -1;
  private actChangedAtMs: number | null = null;

  constructor(options: ActBannerOptions) {
    this.boundaries = options.actStartBoundariesMs;
    this.bannerDurationMs = options.bannerDurationMs ?? 1000;
  }

  update(elapsedMs: number): ActBannerState {
    const actIndex = actIndexForElapsed(elapsedMs, this.boundaries);
    if (actIndex !== this.lastActIndex) {
      this.lastActIndex = actIndex;
      this.actChangedAtMs = elapsedMs;
    }
    const showBanner = this.actChangedAtMs !== null && (elapsedMs - this.actChangedAtMs) < this.bannerDurationMs;
    return { actIndex, showBanner };
  }

  reset(): void {
    this.lastActIndex = -1;
    this.actChangedAtMs = null;
  }
}
