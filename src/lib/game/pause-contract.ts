// Ported from kriya-v3-main/src/lib/game/pause-contract.ts. Adapted: none.
/**
 * pause-contract.ts — the one definition of what "paused" means (Phase 2B,
 * ADR-182).
 *
 * Before this file there was no pause anywhere in the product: twelve
 * activities that a player standing three metres from a propped phone could
 * start and could abandon, and nothing in between. §5.1 of
 * `docs/TWELVE_ACTIVITY_WIRING.md` is the spec this implements.
 *
 * ── WHY A SHARED CLOCK AND NOT TWELVE ACCUMULATORS ──
 *
 * Every engine measures its round from a start timestamp and compares it
 * against a fixed duration. Freezing the frame handler without accounting for
 * the paused interval means a player who pauses for forty seconds of a
 * thirty-second round comes back to a round that ended while the menu was up.
 * The fix is arithmetic — subtract the paused span from every elapsed
 * calculation — and arithmetic repeated in twelve engines is twelve chances to
 * get it wrong, each of them invisible until someone's Muscle Age is wrong.
 *
 * So {@link PausableClock} owns it once.
 *
 * ── WHY `nowMs()` IS THE INTERESTING METHOD ──
 *
 * `elapsedMs()` is what the spec asks for, but on its own it would have forced
 * a per-site audit of every engine: a fish's `fadeStart`, a pearl's
 * `spawnTime`, `lastSpawnTime`, `lastFishUpdate`, the swim-phase argument
 * derived from `now / 1000` — the ninja engines carry between three and eight
 * `performance.now()` reads each, and only ONE of them is the round timer. The
 * rest are animation and spawn bookkeeping, and a converted round timer beside
 * an unconverted spawner produces exactly the catch-up burst §2B.2 forbids.
 *
 * `nowMs()` removes the audit. It is a monotonic timestamp on the same scale
 * as `performance.now()` that simply STOPS while paused, so every stored
 * timestamp and every difference taken against it stays consistent by
 * construction. An engine converts by replacing `performance.now()` with
 * `clock.nowMs()` everywhere — no judgement call about which site is a clock
 * and which is a decoration, because on this timeline there is no difference.
 *
 * Three things fall out of that for free, and each is a rule §2B would
 * otherwise have needed separate code to satisfy:
 *
 *   1. No catch-up spawns. A spawner comparing `now - lastSpawnTime` against
 *      an interval sees no time pass across the pause, so it resumes on
 *      schedule rather than firing the burst it "owes".
 *   2. Nothing drifts. `dt = (now - lastFrameTime) / 1000` is ~0 on the first
 *      resumed frame, so on-screen objects hold position instead of jumping
 *      the width of the pause.
 *   3. Paused time is not active time. Engines feed `nowMs()` to
 *      `AssessmentValidityTracker.mark()`, so a paused span cannot count
 *      toward `minActiveSeconds` (Phase 1, ADR-180) — which is what "pausing
 *      invalidates nothing, but pausing is not performing" has to mean.
 */

import { cancelSpeech } from '@/lib/game/audio-feedback';

/**
 * What every engine behind the twelve implements.
 *
 * Both mutators are IDEMPOTENT because the caller is a walk-up tap: a player
 * three metres away double-taps a large button routinely, and `Escape` fires
 * on key repeat. A second `pause()` that re-recorded the pause start would
 * lose the first one's span, and a `resume()` on a live activity that
 * re-started the clock would hand the player back a round that had already
 * moved on.
 */
export interface PausableActivity {
  /** Freeze the clock, the spawner and the score. Idempotent. */
  pause(): void;
  /** Resume from exactly where pause() froze. Idempotent. */
  resume(): void;
  /** True while frozen. */
  isPaused(): boolean;
  /**
   * Is the player framed RIGHT NOW? (Phase 2D, ADR-184.)
   *
   * Optional, and read only while the activity is paused — by the frame check
   * that stands between "read the instructions again" and resuming the round.
   * An engine that does not implement it reports `'unknown'` through
   * {@link activeActivityFraming}, and the check degrades to a fixed beat
   * rather than to a claim it cannot support.
   *
   * It is deliberately NOT `isTracking()`. Scoring-time tracking is a property
   * of the round; this is a property of the camera in the last few hundred
   * milliseconds, and it must keep answering while every scoring path is
   * frozen. {@link FramingProbe} is the shared implementation.
   */
  framing?(): FramingState;
}

/**
 * What the camera can see, for the return-from-instructions frame check.
 *
 * `'unknown'` is a real answer and not an error: an engine that never
 * implemented the probe, or one whose detection loop has not produced a sample
 * recently, genuinely does not know. The caller must not read it as either of
 * the other two.
 */
export type FramingState = 'framed' | 'lost' | 'unknown';

/** A sample older than this tells us nothing about now. */
export const FRAMING_STALE_MS = 1000;
/** A body seen within this window counts as framed. */
export const FRAMING_PRESENT_MS = 700;

/**
 * The shared implementation of {@link PausableActivity.framing}.
 *
 * ── WHY IT TAKES REAL TIME AND NOT `clock.nowMs()` ──
 *
 * The whole point is to answer while the round is FROZEN, and `nowMs()` does
 * not advance while frozen. Sampled on the paused clock, every sample would
 * carry the same timestamp and the probe would report the framing from the
 * instant the player pressed pause — which is precisely the stale answer the
 * check exists to avoid.
 *
 * Engines sample it at the top of their frame handler, ABOVE the
 * `if (clock.isPaused()) return` guard. That is the only line of a frame
 * handler that is allowed to run while paused, and it scores nothing, draws
 * nothing and mutates no round state.
 */
export class FramingProbe {
  private lastSampleAt = 0;
  private lastPresentAt = 0;

  /**
   * Record what the detector saw.
   *
   * @param nowReal A REAL monotonic timestamp — `performance.now()`, never a
   *                paused clock's `nowMs()`.
   * @param present Whether usable landmarks were in this frame.
   */
  sample(nowReal: number, present: boolean): void {
    this.lastSampleAt = nowReal;
    if (present) this.lastPresentAt = nowReal;
  }

  /** The framing as of `nowReal`. */
  state(nowReal: number): FramingState {
    if (this.lastSampleAt === 0) return 'unknown';
    if (nowReal - this.lastSampleAt > FRAMING_STALE_MS) return 'unknown';
    return nowReal - this.lastPresentAt <= FRAMING_PRESENT_MS ? 'framed' : 'lost';
  }

  /** Forget everything — call when a round (re)starts. */
  reset(): void {
    this.lastSampleAt = 0;
    this.lastPresentAt = 0;
  }
}

/** Injectable time source. Production passes nothing; tests pass a fake. */
export type NowFn = () => number;

const defaultNow: NowFn = () =>
  typeof performance !== 'undefined' ? performance.now() : Date.now();

/**
 * The shared clock every engine composes rather than reimplements.
 *
 * All times are milliseconds on a monotonic scale. The clock is deliberately
 * NOT tied to a round length or a game id — it knows only about running,
 * frozen, and how much of each there has been.
 */
export class PausableClock {
  private readonly now: NowFn;
  /** Virtual timestamp of `start()`, or 0 before it. */
  private startedAtVirtual = 0;
  private started = false;
  /** REAL timestamp the current pause began, or null when live. */
  private pausedAtReal: number | null = null;
  /** Real milliseconds spent inside COMPLETED pauses. */
  private accumPausedMs = 0;
  private pauses = 0;

  constructor(now: NowFn = defaultNow) {
    this.now = now;
  }

  /**
   * A monotonic timestamp that does not advance while paused.
   *
   * This is the drop-in replacement for `performance.now()` inside an engine.
   * Read the file header for why every timestamp an engine keeps should be on
   * this scale rather than the real one.
   */
  nowMs(): number {
    const real = this.pausedAtReal ?? this.now();
    return real - this.accumPausedMs;
  }

  /** Begin (or restart) the round. Clears any accumulated pause history. */
  start(): void {
    this.pausedAtReal = null;
    this.accumPausedMs = 0;
    this.pauses = 0;
    this.startedAtVirtual = this.now();
    this.started = true;
  }

  /** Freeze. Idempotent — a second call while paused does nothing at all. */
  pause(): void {
    if (this.pausedAtReal !== null) return;
    this.pausedAtReal = this.now();
    this.pauses++;
  }

  /** Unfreeze. Idempotent — a call while live does nothing at all. */
  resume(): void {
    if (this.pausedAtReal === null) return;
    this.accumPausedMs += this.now() - this.pausedAtReal;
    this.pausedAtReal = null;
  }

  isPaused(): boolean {
    return this.pausedAtReal !== null;
  }

  /** Elapsed milliseconds since `start()`, EXCLUDING paused intervals. */
  elapsedMs(): number {
    if (!this.started) return 0;
    return this.nowMs() - this.startedAtVirtual;
  }

  /**
   * Milliseconds spent paused, including the pause currently in progress.
   *
   * Including the in-flight pause matters: this is read while the menu is open
   * (by a HUD, by a test) as often as it is read at the end of a round, and a
   * number that only counted finished pauses would be a lie in exactly the
   * moment someone looks at it.
   */
  pausedTotalMs(): number {
    const inFlight = this.pausedAtReal !== null ? this.now() - this.pausedAtReal : 0;
    return this.accumPausedMs + inFlight;
  }

  /** How many times the player pressed pause during this round. */
  pauseCount(): number {
    return this.pauses;
  }

  /** Back to the pre-`start()` state. */
  reset(): void {
    this.startedAtVirtual = 0;
    this.started = false;
    this.pausedAtReal = null;
    this.accumPausedMs = 0;
    this.pauses = 0;
  }
}

/**
 * ── THE ACTIVE-ACTIVITY BUS ──
 *
 * `<GameShell>` renders the pause control once, at the `'playing'` branch, so
 * that all twelve inherit it rather than growing twelve copies. But the thing
 * that has to freeze is the ENGINE, which lives several components down inside
 * a `next/dynamic` layer that the shell hands nothing but `{age, gender,
 * onComplete}`.
 *
 * Threading a ref back up would mean widening `NinjaGameLayerProps` and
 * editing every layer — a change to twelve files to deliver a control that
 * exists precisely so it does not live in twelve files.
 *
 * A module singleton is instead exactly right here, because the constraint is
 * physical: there is one camera, and one activity can be in front of it. An
 * engine registers itself when its round starts and unregisters when the round
 * ends or the layer unmounts.
 *
 * The registration is also what makes the control HONEST. An engine that has
 * not been converted registers nothing, `getPausableActivity()` returns null,
 * and the shell renders no pause button — rather than a button that freezes
 * the menu over a round which is still running behind it.
 */
let activeActivity: PausableActivity | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  // `forEach` rather than `for…of`: this file is compiled for the browser
  // bundle at the project's ES5 downlevel target, where iterating a Set needs
  // a helper the engines should not pay for.
  listeners.forEach((fn) => fn());
}

/** Claim the pause control. Called by an engine as its round starts. */
export function registerPausableActivity(activity: PausableActivity): void {
  if (activeActivity === activity) return;
  activeActivity = activity;
  notify();
}

/**
 * Release the pause control.
 *
 * Takes the activity so a late unregister from a torn-down round cannot
 * silently unhook the round that replaced it — the layers are dynamically
 * imported and their cleanup ordering is not guaranteed.
 */
export function unregisterPausableActivity(activity: PausableActivity): void {
  if (activeActivity !== activity) return;
  activeActivity = null;
  notify();
}

/** The engine currently in front of the camera, or null. */
export function getPausableActivity(): PausableActivity | null {
  return activeActivity;
}

/** React subscription for `useSyncExternalStore`. */
export function subscribeToPausableActivity(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/**
 * Freeze the running activity and silence the voice.
 *
 * `cancelSpeech()` lives HERE rather than in each engine's `pause()` so that
 * it cannot be the one engine someone forgets. A guidance line continuing over
 * a pause menu is the single most jarring bug this feature can ship with, and
 * the engines each have their own speech module — one shared call at the one
 * shared entry point is the only version of this that stays true.
 *
 * The interrupted line is deliberately NOT queued for replay. Engines re-prompt
 * from their own state on the next live frame, which says the right thing for
 * where the round actually is; a queued line says what was true before a pause
 * of unknown length.
 */
export function pauseActiveActivity(): void {
  cancelSpeech();
  activeActivity?.pause();
}

/** Unfreeze the running activity. */
export function resumeActiveActivity(): void {
  activeActivity?.resume();
}

/** True while the running activity is frozen. */
export function isActiveActivityPaused(): boolean {
  return activeActivity?.isPaused() ?? false;
}

/**
 * What the camera can see of the player right now (Phase 2D, ADR-184).
 *
 * `'unknown'` when nothing has claimed the control, or when the engine that
 * has does not implement the probe. The frame check treats that as "I cannot
 * verify" and shows a fixed beat, which is honest; treating it as `'framed'`
 * would resume a round against a frame nobody checked.
 */
export function activeActivityFraming(): FramingState {
  return activeActivity?.framing?.() ?? 'unknown';
}
