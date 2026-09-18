/**
 * range-gauge.ts — the small arc beside the active joint showing how close
 * the movement is to its target (Section 6). Pure and game-agnostic: a
 * game hands in whatever signal ITS OWN detection already reads (never a
 * new computation) and a target, and gets back a clamped 0-100 percentage,
 * or `null` when the input is missing/unusable.
 */

/**
 * @param currentValue The game's own live signal (e.g. its extension
 *   reading). `undefined`/`NaN` means "no usable landmark this frame".
 * @param targetValue The value that counts as "fully reached" — must be > 0.
 * @returns 0-100, or `null` if currentValue is missing/NaN. Never NaN.
 */
export function rangeGaugePercent(currentValue: number | undefined, targetValue: number): number | null {
  if (currentValue === undefined || Number.isNaN(currentValue) || targetValue <= 0) return null;
  const frac = currentValue / targetValue;
  return Math.max(0, Math.min(100, frac * 100));
}
