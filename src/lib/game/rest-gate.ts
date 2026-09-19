/**
 * rest-gate.ts — "has the body come back to rest since the last rep?", judged on
 * EVERY sighted frame.
 *
 * A rep can only be credited from rest: a limb that is simply still up (held
 * across a cue) is not a fresh rep, and one movement is never credited to two
 * cues. That needs a latch. The old latch was cleared only inside an active cue
 * window, and only when the signal fell under an ABSOLUTE tolerance — so a
 * patient whose resting position sat above that tolerance was locked out for the
 * rest of the round, with no message. This gate fixes both halves:
 *
 *  - It is fed every sighted frame by the engine, whether or not a rep is
 *    active, so rest between cues is seen.
 *  - "Returned to rest" is judged against the patient's OWN resting level, not
 *    only an absolute number: armed once the signal is within the absolute
 *    tolerance of the level they started the excursion from, or has given back
 *    `returnFraction` of the excursion (peak - baseline) — capped safely under
 *    the target, so re-arming can never happen while still at the top.
 *
 * Hysteresis: it ARMS at that threshold and DISARMS only when the engine
 * consumes a crossing of the target (`consume()`, called when a rep is credited its
 * reach). Between the two it does not chatter. A movement already under way when its
 * cue lands is therefore still that cue's rep — but it can be credited only once,
 * because the crossing that credits it disarms the gate until the body is back at rest.
 *
 * For a patient whose resting level is inside the absolute tolerance — which is
 * every patient the earlier gate worked for — the threshold IS the absolute
 * tolerance, so the behaviour is unchanged.
 *
 * Pure: no DOM, no clock of its own. The caller passes `now`.
 */

export interface RestGateConfig {
  /** Signal level at which a rep counts as reached. */
  target: number;
  /** At or below this the body is at rest whatever else is true. */
  absTol: number;
  /** Signal below this is not "at rest" (e.g. a knee swung the wrong way). */
  restFloor?: number;
  /** Share of the excursion (peak - baseline) that must be given back. */
  returnFraction?: number;
  /** The relative rule only applies to an excursion at least this share of target. */
  minExcursionFrac?: number;
  /** The relative threshold never exceeds this share of target. */
  maxThresholdFrac?: number;
  /** How far back the resting level is read from. */
  baselineWindowMs?: number;
}

export const REST_GATE_DEFAULTS = {
  returnFraction: 0.7,
  minExcursionFrac: 0.5,
  maxThresholdFrac: 0.95,
  baselineWindowMs: 2500,
} as const;

interface Sample { t: number; v: number; }

export class RestGate {
  private readonly target: number;
  private readonly absTol: number;
  private readonly restFloor: number;
  private readonly returnFraction: number;
  private readonly minExcursion: number;
  private readonly maxThreshold: number;
  private readonly windowMs: number;

  private armedNow = true;
  // Monotonic deque (increasing v): front is the minimum over the window.
  private window: Sample[] = [];
  private restLevel: number | null = null;
  private runStartMs: number | null = null;
  private baseline = 0;
  private peak = 0;

  constructor(cfg: RestGateConfig) {
    this.target = cfg.target;
    this.absTol = cfg.absTol;
    this.restFloor = cfg.restFloor ?? -Infinity;
    this.returnFraction = cfg.returnFraction ?? REST_GATE_DEFAULTS.returnFraction;
    this.minExcursion = (cfg.minExcursionFrac ?? REST_GATE_DEFAULTS.minExcursionFrac) * cfg.target;
    this.maxThreshold = (cfg.maxThresholdFrac ?? REST_GATE_DEFAULTS.maxThresholdFrac) * cfg.target;
    this.windowMs = cfg.baselineWindowMs ?? REST_GATE_DEFAULTS.baselineWindowMs;
  }

  reset(): void {
    this.armedNow = true;
    this.window = [];
    this.restLevel = null;
    this.runStartMs = null;
    this.baseline = 0;
    this.peak = 0;
  }

  /** True while the body is at rest and ready for a fresh rep. */
  get armed(): boolean { return this.armedNow; }

  /** The engine credited a rep's reach from this crossing: the body is no longer at
   *  rest until it comes back down. */
  consume(): void {
    if (!this.armedNow) return;
    this.armedNow = false;
    if (this.runStartMs === null) {
      // A reach with no run in view (cannot happen with the engine's own sustained
      // crossing, which is at least as strict): take the excursion from here.
      this.baseline = this.restLevel ?? this.peak;
    }
    this.runStartMs = null;
  }

  /** No usable landmarks this frame: not evidence the crossing is still held. */
  blind(): void {
    this.runStartMs = null;
  }

  /** The level below which the body counts as back at rest for the current
   *  excursion. Exposed for tests and the debug overlay. */
  restThreshold(): number {
    // Not elevated: the resting level is inside the absolute tolerance, so the
    // absolute tolerance alone decides — exactly the behaviour before this gate.
    if (this.baseline <= this.absTol) return this.absTol;
    const shifted = this.baseline + this.absTol;
    const excursion = this.peak - this.baseline;
    const relative = excursion >= this.minExcursion
      ? this.peak - this.returnFraction * excursion
      : -Infinity;
    return Math.max(this.absTol, Math.min(this.maxThreshold, Math.max(shifted, relative)));
  }

  update(signal: number, now: number): void {
    // Rolling minimum of the signal: the level the patient rests at.
    while (this.window.length > 0 && this.window[this.window.length - 1].v >= signal) this.window.pop();
    this.window.push({ t: now, v: signal });
    while (this.window.length > 0 && now - this.window[0].t > this.windowMs) this.window.shift();

    if (this.armedNow) {
      if (signal >= this.target) {
        if (this.runStartMs === null) {
          this.runStartMs = now;
          this.baseline = this.restLevel ?? signal;
          this.peak = signal;
        }
        if (signal > this.peak) this.peak = signal;
      } else {
        this.runStartMs = null;
        this.restLevel = this.window[0].v;
      }
      return;
    }

    if (signal > this.peak) this.peak = signal;
    if (signal >= this.restFloor && signal <= this.restThreshold()) {
      this.armedNow = true;
      this.runStartMs = null;
      this.restLevel = this.window[0].v;
    }
  }
}
