/**
 * v6 report metrics — pure logic for the redesigned game result page.
 *
 * Design rules carried over from the v6 mockup:
 * - The age delta is NEVER red. Behind your age is "reclaimable", not failure.
 *   Red is reserved for the safety line only.
 * - A flat/steady performance curve is a win, not an empty chart — the copy
 *   has to sell it.
 * - Nothing here invents data. Every read degrades to a null/neutral state
 *   when the underlying metric is missing.
 */

// ────────────────────────────────────────────
// Tokens (mockup palette — intentionally NOT the app's teal tokens)
// ────────────────────────────────────────────

export const V6 = {
  // Light Ayu theme (2026-12): the report now sits on a white page, so every
  // token is a shade that reads on white.
  bg: '#F5F8FC',
  surface: '#FFFFFF',
  surface2: '#F6F9FD',
  border: '#E2E9F3',
  borderBright: '#C9D8EC',
  glow: '0 1px 2px rgba(16,42,90,.05), 0 4px 14px rgba(16,42,90,.05)',
  text: '#0E1B3D',
  textSec: '#5A6A87',
  muted: '#8795AE',
  micro: '#A3AFC2',
  blue: '#1E78E4',
  blueDim: 'rgba(30,120,228,0.10)',
  green: '#0E9F7E',
  greenDim: 'rgba(14,159,126,0.10)',
  amber: '#D98A00',
  amberDim: 'rgba(217,138,0,0.11)',
  red: '#E2553A',
  redDim: 'rgba(226,85,58,0.08)',
  purple: '#7B5CF0',
} as const;

export const V6_FONT = "var(--font-lexend), 'Lexend', -apple-system, 'Segoe UI', system-ui, sans-serif";

/** Score ring colour bands, straight from the mockup. */
export function scoreColor(score: number): string {
  if (score <= 25) return V6.red;
  if (score <= 50) return V6.amber;
  if (score <= 75) return V6.blue;
  return V6.green;
}

// ────────────────────────────────────────────
// Age delta pill
// ────────────────────────────────────────────

export interface DeltaPill {
  /** musculage − biological age, rounded. Negative = younger. */
  delta: number;
  label: string;
  color: string;
  bg: string;
}

/**
 * Build the hero delta pill. Never returns red — being behind your age is
 * framed as reclaimable years, which is the whole point of the metric.
 */
export function deltaPill(musculage: number, userAge: number): DeltaPill {
  const delta = Math.round(musculage) - Math.round(userAge);
  if (delta < 0) {
    return {
      delta,
      label: `${Math.abs(delta)} yr younger`,
      color: V6.green,
      bg: V6.greenDim,
    };
  }
  if (delta === 0) {
    return { delta, label: 'right at your age', color: V6.blue, bg: V6.blueDim };
  }
  return { delta, label: `+${delta} to reclaim`, color: V6.amber, bg: V6.amberDim };
}

// ────────────────────────────────────────────
// Trajectory (the "is it moving?" reassurance beat)
// ────────────────────────────────────────────

export type TrajectoryState = 'first-run' | 'younger' | 'holding' | 'older';

export interface TrajectoryRead {
  state: TrajectoryState;
  /** to − from across the checks used. Negative = getting younger. */
  deltaYears: number;
  /** Oldest muscle age in the window (null on first run). */
  from: number | null;
  /** Latest muscle age (null when there is no history at all). */
  to: number | null;
  /** How many checks the read is based on (max 3). */
  checks: number;
  /** Consecutive improving checks ending at the latest attempt. */
  streak: number;
  headline: string;
  detail: string;
}

export interface TrajectoryInput {
  musculage: number | null;
}

/**
 * Derive the trajectory read from real attempt history.
 *
 * `trends` must be ordered oldest → newest.
 *
 * Fewer than 2 usable points → 'first-run'. A real first play has no
 * history and must not render "−0".
 */
export function buildTrajectory(
  trends: readonly TrajectoryInput[] | null | undefined,
  categoryNoun: string,
): TrajectoryRead {
  const valid = (trends ?? [])
    .map((t) => (typeof t?.musculage === 'number' && Number.isFinite(t.musculage) ? Math.round(t.musculage) : null))
    .filter((m): m is number => m !== null);

  if (valid.length < 2) {
    return {
      state: 'first-run',
      deltaYears: 0,
      from: null,
      to: valid.length === 1 ? valid[0] : null,
      checks: valid.length,
      streak: 0,
      headline: 'Baseline set',
      detail: 'Play this again to watch your muscle age move. Two checks is all it takes to see a direction.',
    };
  }

  // Speaks in terms of "your last three checks".
  const window = valid.slice(-3);
  const from = window[0];
  const to = window[window.length - 1];
  const deltaYears = to - from;

  // Consecutive strictly-improving steps ending at the latest attempt,
  // measured across the full history (not just the 3-check window).
  let streak = 0;
  for (let i = valid.length - 1; i > 0; i--) {
    if (valid[i] < valid[i - 1]) streak++;
    else break;
  }

  const checks = window.length;
  const checkWord = checks === 2 ? 'two checks' : 'three checks';

  if (deltaYears < 0) {
    return {
      state: 'younger',
      deltaYears,
      from,
      to,
      checks,
      streak,
      headline: 'Getting younger',
      detail: `Your ${categoryNoun} muscle age has fallen from ${from} to ${to} over your last ${checkWord}.`,
    };
  }

  if (deltaYears === 0) {
    return {
      state: 'holding',
      deltaYears,
      from,
      to,
      checks,
      streak,
      headline: 'Holding steady',
      detail: `Your ${categoryNoun} muscle age has stayed at ${to} across your last ${checkWord} — while your real age kept climbing. Holding is winning.`,
    };
  }

  return {
    state: 'older',
    deltaYears,
    from,
    to,
    checks,
    streak,
    headline: 'Room to win back',
    detail: `Your ${categoryNoun} muscle age moved from ${from} to ${to} over your last ${checkWord}. One focused retry is usually enough to turn that around.`,
  };
}

// ────────────────────────────────────────────
// Beat 3 — chart data + performance read
// ────────────────────────────────────────────

export interface CurvePoint {
  t: number;
  v: number;
  label?: string;
}

export type PerfVariant = 'series' | 'phases' | 'sides' | 'none';

export interface PerfRead {
  pattern: string;
  sentence: string;
  color: string;
  metric: number | null;
}

/**
 * `phases` read — first-half vs second-half split (e.g. targets hit,
 * catches). ratio = second / first.
 */
export function phasesRead(first: number, second: number, sentences: Record<string, string>): PerfRead {
  if (first <= 0) {
    return { pattern: 'unknown', sentence: sentences.unknown, color: V6.textSec, metric: null };
  }
  const ratio = second / first;
  const metric = Math.round(ratio * 100);
  if (ratio > 1.15) return { pattern: 'warmed-up', sentence: sentences['warmed-up'], color: V6.green, metric };
  if (ratio >= 1.0) return { pattern: 'held', sentence: sentences.held, color: V6.green, metric };
  if (ratio >= 0.85) return { pattern: 'steady', sentence: sentences.steady, color: V6.blue, metric };
  return { pattern: 'faded', sentence: sentences.faded, color: V6.amber, metric };
}

/**
 * `sides` read — two aggregate measures compared for symmetry (or, for a
 * lower-is-better fault pair, pass the `faults` sentence set instead).
 */
export function sidesRead(a: number, b: number, sentences: Record<string, string>): PerfRead {
  const max = Math.max(a, b);
  if (max <= 0) {
    return { pattern: 'unknown', sentence: sentences.unknown, color: V6.textSec, metric: null };
  }
  const asym = (Math.abs(a - b) / max) * 100;
  const metric = Math.round(asym);
  if (asym <= 10) return { pattern: 'even', sentence: sentences.even, color: V6.green, metric };
  if (asym <= 20) return { pattern: 'slight', sentence: sentences.slight, color: V6.blue, metric };
  return { pattern: 'uneven', sentence: sentences.uneven, color: V6.amber, metric };
}

/**
 * `series` read — an ordered array of points (waves, bands, reps). Splits
 * into an early half and a late half and reuses the `phases` thresholds.
 */
export function seriesRead(pts: readonly number[], sentences: Record<string, string>): PerfRead {
  const n = pts.length;
  if (n < 2) {
    return { pattern: 'unknown', sentence: sentences.unknown, color: V6.textSec, metric: null };
  }
  const split = Math.floor(n / 2);
  const early = pts.slice(0, split);
  const late = pts.slice(n - split);
  const earlyMean = early.reduce((s, v) => s + v, 0) / early.length;
  const lateMean = late.reduce((s, v) => s + v, 0) / late.length;
  if (earlyMean <= 0) {
    return { pattern: 'unknown', sentence: sentences.unknown, color: V6.textSec, metric: null };
  }
  const ratio = lateMean / earlyMean;
  const metric = Math.round(ratio * 100);
  if (ratio > 1.15) return { pattern: 'warmed-up', sentence: sentences['warmed-up'], color: V6.green, metric };
  if (ratio >= 1.0) return { pattern: 'held', sentence: sentences.held, color: V6.green, metric };
  if (ratio >= 0.85) return { pattern: 'steady', sentence: sentences.steady, color: V6.blue, metric };
  return { pattern: 'faded', sentence: sentences.faded, color: V6.amber, metric };
}

// ────────────────────────────────────────────
// Exit beat: celebrate a real strength, then name one focus
// ────────────────────────────────────────────

export interface ExitRead {
  celebrate: string;
  focus: string;
}

export interface ExitReadInput {
  read: PerfRead;
  /** Conditioned/display score, 0–100. */
  score: number;
  /** The game's headline count, e.g. total catches, total targets hit. */
  primaryCount: number;
  primaryLabel: string;
  trajectory: TrajectoryState;
  /** Lens-specific fallback focus, supplied by v6-copy. */
  lensFocus: string;
  /** The game's `lowScoreFocus`, used when score < 50 and no sharper read applies. */
  lowScoreFocus: string;
}

/**
 * Pick one genuine strength and one focus. Every branch is backed by a value
 * that was actually measured — nothing here is decorative, and the word
 * "weakness" never appears. Never mentions muscle age or years.
 */
export function celebrateAndFocus(input: ExitReadInput): ExitRead {
  const { read, score, primaryCount, primaryLabel, trajectory, lensFocus, lowScoreFocus } = input;

  const celebrate =
    read.pattern === 'warmed-up'
      ? 'You finished stronger than you started'
      : read.pattern === 'held'
        ? 'You held full quality to the last rep'
        : read.pattern === 'even'
          ? 'Both sides worked evenly'
          : score >= 75
            ? 'Strong result for your age band'
            : trajectory === 'younger'
              ? 'You are improving check over check'
              : primaryCount > 0
                ? `You completed ${primaryCount} ${primaryLabel}`
                : 'You completed the full round';

  const focus =
    read.pattern === 'faded'
      ? 'Holding your quality through the closing reps'
      : read.pattern === 'uneven'
        ? 'Bringing your weaker side up to match'
        : read.pattern === 'unknown'
          ? 'A clean re-run with your full body in frame'
          : score < 50
            ? lowScoreFocus
            : lensFocus;

  return { celebrate, focus };
}
