/**
 * streak-meter.ts — a game-agnostic, presentation-only mirror of a game's
 * own clean-streak/collectible rule.
 *
 * Hard Line #4: the fun layer never awards points. This tracks the SAME
 * streak-of-N rule a game's own scoring already enforces, purely to drive
 * a visible meter and a "collect" animation — it reads `repScored`/
 * `repMissed` events the game emits and never feeds anything back. If this
 * meter's count ever disagreed with the game's own collectible count, that
 * would be a display bug, not a scoring path — this module cannot write a
 * score no matter how it's driven.
 */

export interface StreakMeterOptions {
  /** Reps in a row needed to fill the meter once (the game's own streak window). */
  windowSize: number;
  /** Stop firing "filled" once this many collections have happened this
   *  round — mirrors a game's own MAX_BEATS-style cap, display-only. */
  maxCollections?: number;
}

export interface StreakMeterState {
  /** Current progress toward the next collection, 0..windowSize. */
  progress: number;
  /** How many times the meter has filled this round. */
  collections: number;
}

export type StreakMeterEvent =
  | { type: 'progress'; progress: number; windowSize: number }
  | { type: 'filled'; collections: number }
  | { type: 'reset' };

/**
 * A small state machine: call `onClean()`/`onMiss()` as the game's own
 * `repScored`/`repMissed` events arrive; read `state` or subscribe via
 * `onEvent` for what the UI should show right now.
 */
export class StreakMeter {
  private progress = 0;
  private collections = 0;
  private readonly windowSize: number;
  private readonly maxCollections: number;
  private listeners = new Set<(e: StreakMeterEvent) => void>();

  constructor(options: StreakMeterOptions) {
    this.windowSize = Math.max(1, options.windowSize);
    this.maxCollections = options.maxCollections ?? Infinity;
  }

  get state(): StreakMeterState {
    return { progress: this.progress, collections: this.collections };
  }

  onEvent(listener: (e: StreakMeterEvent) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private notify(e: StreakMeterEvent): void {
    for (const l of Array.from(this.listeners)) l(e);
  }

  onClean(): void {
    this.progress++;
    if (this.progress >= this.windowSize) {
      this.progress = 0;
      if (this.collections < this.maxCollections) {
        this.collections++;
        this.notify({ type: 'filled', collections: this.collections });
      } else {
        this.notify({ type: 'progress', progress: this.progress, windowSize: this.windowSize });
      }
    } else {
      this.notify({ type: 'progress', progress: this.progress, windowSize: this.windowSize });
    }
  }

  onMiss(): void {
    if (this.progress !== 0) {
      this.progress = 0;
      this.notify({ type: 'reset' });
    }
  }

  reset(): void {
    this.progress = 0;
    this.collections = 0;
  }
}
