/**
 * fake-clock.ts — shared synthetic-trace test harness (Section 8.1).
 *
 * Every engine under test reads wall-clock time via the global
 * `performance.now()` (either directly, or through PausableClock's default
 * time source). Rather than touching any engine's frozen internals, this
 * installs a controllable replacement for the global function itself, so a
 * test can drive a 30-second round in milliseconds without waiting 30
 * real-world seconds and without real time ever leaking a flaky timing
 * assumption into an assertion.
 */
import { vi } from 'vitest';

export interface FakeClock {
  /** Current fake time in ms, same scale `performance.now()` normally is. */
  now(): number;
  /** Move the fake clock forward by `ms`. */
  advance(ms: number): void;
  /** Jump the fake clock to an absolute time. */
  set(ms: number): void;
  /** Restore the real `performance.now()`. */
  restore(): void;
}

/** Installs the fake clock and returns the control handle. Call `restore()`
 *  in an `afterEach` (or let the test file's `vi.restoreAllMocks()` do it). */
export function installFakeClock(startMs = 0): FakeClock {
  let t = startMs;
  const spy = vi.spyOn(performance, 'now').mockImplementation(() => t);
  return {
    now: () => t,
    advance: (ms: number) => { t += ms; },
    set: (ms: number) => { t = ms; },
    restore: () => spy.mockRestore(),
  };
}

/**
 * Drives `cb` at a fixed frame interval from the clock's current time up to
 * (but not including) `durationMs` further, calling `cb(elapsedMs)` before
 * each `clock.advance(stepMs)`. `elapsedMs` is relative to the clock's value
 * when this was called, matching how an engine measures its own round.
 */
export function driveFrames(
  clock: FakeClock,
  durationMs: number,
  stepMs: number,
  cb: (elapsedMs: number) => void,
): void {
  const start = clock.now();
  for (let elapsed = 0; elapsed < durationMs; elapsed += stepMs) {
    clock.set(start + elapsed);
    cb(elapsed);
  }
}
