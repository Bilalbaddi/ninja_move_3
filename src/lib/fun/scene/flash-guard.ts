/**
 * flash-guard.ts — the photosensitivity limiter for scene effects.
 *
 * Any effect that changes the luminance of a large part of the screen asks
 * `tryFlash(nowMs)` first. At most `MAX_FLASHES_PER_SECOND` are granted in any
 * sliding one-second window; the rest are refused and the caller falls back to
 * a non-luminance reaction (particles only). No allocation: a fixed ring.
 */
export const MAX_FLASHES_PER_SECOND = 3;
/** Ambient oscillations (torch flicker, breathing glow) never run faster than this. */
export const MAX_OSCILLATION_HZ = 2;

export class FlashGuard {
  private readonly stamps = new Float64Array(MAX_FLASHES_PER_SECOND);
  private head = 0;
  private count = 0;

  /** Returns true (and records it) if a flash is allowed at `nowMs`. */
  tryFlash(nowMs: number): boolean {
    if (this.count === MAX_FLASHES_PER_SECOND) {
      if (nowMs - this.stamps[this.head] < 1000) return false;
      this.stamps[this.head] = nowMs;
      this.head = (this.head + 1) % MAX_FLASHES_PER_SECOND;
      return true;
    }
    this.stamps[(this.head + this.count) % MAX_FLASHES_PER_SECOND] = nowMs;
    this.count++;
    return true;
  }

  reset(): void { this.head = 0; this.count = 0; }
}

/** A smooth 0..1 oscillation at `hz` (clamped to MAX_OSCILLATION_HZ). */
export function oscillate01(nowMs: number, hz: number, phase = 0): number {
  const f = Math.min(Math.max(0, hz), MAX_OSCILLATION_HZ);
  return 0.5 + 0.5 * Math.sin((nowMs / 1000) * f * Math.PI * 2 + phase);
}
