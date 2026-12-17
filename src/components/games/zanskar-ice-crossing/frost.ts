/**
 * frost.ts — the warmth-against-cold stake for The Zanskar Ice Crossing, as a
 * pure, DOM-free model. One number, `level` 0..1: how far the frost has crept
 * in from the screen edges.
 *
 * DISPLAY ONLY. It reads two signals the engine already surfaces to the HUD —
 * `hud.hipLineDown` (hysteresis-smoothed, display-only) and `hud.liveLiftFrac`
 * (the same open-angle fraction the range arc draws) — plus the clean-march
 * event, and nothing else. Nothing reads `level` back except the painter: it
 * never enters rawData, GameResult, the score or the Musculage, and no engine
 * or scoring module imports this file (pinned by stake-resolution.test.ts and
 * narrative-is-inert.test.ts).
 *
 * The frost is the cold, never a failure: it has no red, no cross, no alarm,
 * and the answer to it is always to lift.
 */

export interface FrostConfig {
  /** Level the frost rests at while the hips are up and nothing is lifting — it is cold. */
  baseCold: number;
  /** How much a knee lifting toward the mark (`liveLiftFrac` 1) pulls the frost below `baseCold`. */
  liftWarmth: number;
  /** Time constant (ms) for the frost creeping IN — slow, so it creeps. */
  creepInMs: number;
  /** Time constant (ms) for the frost easing OUT when the body answers. */
  easeOutMs: number;
  /** A clean march pushes the frost back to 0 over this long, eased out — never a snap. */
  warmthPushMs: number;
}

export interface FrostSignals {
  /** `hud.hipLineDown` — the engine's display-only hip-line state. */
  hipLineDown: boolean;
  /** `hud.liveLiftFrac` — null between marches / without usable landmarks. */
  liveLiftFrac: number | null;
}

export interface FrostModel {
  level: number;
  /** True once the run's final march has resolved: the frost holds where it ended. */
  settled: boolean;
  /** A warmth push in progress (clean march): eases `from` → 0 over `warmthPushMs`. */
  pushAtMs: number;
  pushFrom: number;
}

export function createFrost(cfg: FrostConfig): FrostModel {
  return { level: cfg.baseCold, settled: false, pushAtMs: -Infinity, pushFrom: 0 };
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Where the frost is heading given the live signals (no push, not settled). */
export function frostTarget(sig: FrostSignals, cfg: FrostConfig): number {
  if (sig.hipLineDown) return 1;
  const lift = sig.liveLiftFrac === null || !Number.isFinite(sig.liveLiftFrac) ? 0 : clamp01(sig.liveLiftFrac);
  return clamp01(cfg.baseCold * (1 - cfg.liftWarmth * lift));
}

/** A clean march: warmth pushes the frost back. Ignored once settled. */
export function warmFrost(m: FrostModel, nowMs: number): void {
  if (m.settled) return;
  m.pushAtMs = nowMs;
  m.pushFrom = m.level;
}

/** The final march has resolved: the frost stays exactly where it ended. Idempotent. */
export function settleFrost(m: FrostModel): void {
  m.settled = true;
}

/**
 * Advance one frame. Deterministic in (`nowMs`, `dtMs`, signals). While a
 * warmth push runs it owns the level (ease-out cubic toward 0) unless the
 * hips drop, which lets the cold straight back in. Otherwise the level
 * follows `frostTarget` exponentially — slowly in, faster out.
 */
export function stepFrost(m: FrostModel, sig: FrostSignals, nowMs: number, dtMs: number, cfg: FrostConfig): void {
  if (m.settled) return;
  const dt = Math.max(0, Math.min(100, Number.isFinite(dtMs) ? dtMs : 0));
  const sincePush = nowMs - m.pushAtMs;
  if (!sig.hipLineDown && sincePush >= 0 && sincePush < cfg.warmthPushMs) {
    const k = sincePush / cfg.warmthPushMs;
    const eased = 1 - Math.pow(1 - k, 3);
    m.level = clamp01(m.pushFrom * (1 - eased));
    return;
  }
  const target = frostTarget(sig, cfg);
  const tau = target > m.level ? cfg.creepInMs : cfg.easeOutMs;
  m.level = clamp01(m.level + (target - m.level) * (1 - Math.exp(-dt / Math.max(1, tau))));
}
