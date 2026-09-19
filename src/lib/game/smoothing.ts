/**
 * smoothing.ts — frame-rate-aware exponential smoothing weight.
 *
 * The engines smooth limb landmarks with `ema = a * sample + (1 - a) * ema`
 * and a constant `a` (0.5), which was tuned for the ~30 fps the detection loop
 * aims for. Applied per FRAME, that constant is a fixed number of frames of lag
 * — so on a slow device (8-12 fps, which the adaptive frame-skip deliberately
 * degrades to) the lag balloons to 100-250 ms, a quick rep's peak is smeared
 * below the marker, and a genuine rep goes uncredited.
 *
 * `emaAlpha` keeps the smoothing constant in TIME, not in frames: at or above
 * the reference rate it returns `base` unchanged (so 30 fps and faster behave
 * exactly as before), and below it the weight rises so the filter's time
 * constant stays the same. It never smooths MORE than `base`.
 */

/** 30 fps — the rate the detection loop aims for. */
export const EMA_REFERENCE_MS = 1000 / 30;

export function emaAlpha(base: number, dtMs: number, refMs: number = EMA_REFERENCE_MS): number {
  if (!(dtMs > refMs)) return base;
  return 1 - Math.pow(1 - base, dtMs / refMs);
}
