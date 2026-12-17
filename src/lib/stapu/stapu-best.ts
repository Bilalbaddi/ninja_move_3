/**
 * stapu-best.ts — the player's farthest clean reach, kept on this device so
 * the lane friends can cheer when it is beaten. One localStorage record, whole
 * percentages of leg length keyed by the STANDING leg. Every read and write is
 * guarded: a missing, corrupt or blocked store reads as "no record" and never
 * throws. The engine never touches storage; the layer reads and writes.
 */
import type { LegSide } from './stapu-geometry';
import type { BoxId } from './stapu-taps';

export const STAPU_BEST_KEY = 'kriya.stapu.best.v1';

export interface StapuBestLeg {
  side?: number;
  cross?: number;
}

export interface StapuBest {
  left: StapuBestLeg;
  right: StapuBestLeg;
}

function emptyBest(): StapuBest {
  return { left: {}, right: {} };
}

function cleanPct(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : undefined;
}

function cleanLeg(v: unknown): StapuBestLeg {
  const out: StapuBestLeg = {};
  if (!v || typeof v !== 'object') return out;
  const o = v as Record<string, unknown>;
  const side = cleanPct(o.side);
  const cross = cleanPct(o.cross);
  if (side !== undefined) out.side = side;
  if (cross !== undefined) out.cross = cross;
  return out;
}

/** True when nothing at all is stored. */
export function stapuBestEmpty(best: StapuBest | null): boolean {
  if (!best) return true;
  return [best.left.side, best.left.cross, best.right.side, best.right.cross].every(v => v === undefined);
}

/** The stored record, or null for "no record". */
export function readStapuBest(): StapuBest | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const text = localStorage.getItem(STAPU_BEST_KEY);
    if (!text) return null;
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return null;
    const o = parsed as Record<string, unknown>;
    const best: StapuBest = { left: cleanLeg(o.left), right: cleanLeg(o.right) };
    return stapuBestEmpty(best) ? null : best;
  } catch {
    return null;
  }
}

export function writeStapuBest(best: StapuBest): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STAPU_BEST_KEY, JSON.stringify({ left: cleanLeg(best.left), right: cleanLeg(best.right) }));
  } catch {
    // A blocked store keeps no record.
  }
}

function larger(a: number | undefined, b: number | undefined): number | undefined {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return Math.max(a, b);
}

/** Keep the larger of each value; a value absent from both stays absent. */
export function mergeStapuBest(stored: StapuBest | null, run: StapuBest): StapuBest {
  const s = stored ?? emptyBest();
  const out = emptyBest();
  for (const leg of ['left', 'right'] as const) {
    for (const box of ['side', 'cross'] as const) {
      const v = larger(s[leg][box], run[leg][box]);
      if (v !== undefined) out[leg][box] = v;
    }
  }
  return out;
}

/** The stored percentage for a standing leg and box, or null. */
export function bestFor(best: StapuBest | null, leg: LegSide, box: BoxId): number | null {
  const v = best?.[leg][box];
  return v === undefined ? null : v;
}
