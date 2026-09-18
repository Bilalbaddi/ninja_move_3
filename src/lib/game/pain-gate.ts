// Ported from kriya-v3-main/src/lib/game/pain-gate.ts. Adapted: none.
/**
 * pain-gate.ts — persistence for the pre-assessment pain gate.
 *
 * ── WHAT CHANGED, AND WHY THE KEY VERSION MOVED ──
 *
 * The v1 gate asked one yes/no question — "Any pain or injury that stops you
 * moving normally today?" — and stored a boolean. The Pages spec's gate
 * (page 24) asks WHERE and HOW BAD, and the routing rule depends on both:
 *
 *   nothing hurts        → straight into the deck
 *   mild                 → continue, with the named regions skipped
 *   bad                  → /app/care. The assessment does not run.
 *
 * A boolean cannot carry "mild, left knee", and the v1 file's own docstring
 * says the key version must move when "the question wording changes
 * materially". Asking a different question is more than wording, so v2 forces
 * a re-ask on every device. That is the correct cost: a device carrying a v1
 * "no pain" answer has told us nothing about where.
 *
 * ── WHY LOCALSTORAGE AT ALL ──
 *
 * The gate must run before an account exists — it runs before the first
 * assessment, and this product's pitch is that you can measure yourself without
 * signing up. So the device is the only place the answer can live until a
 * session is played. The session then carries it to the server in
 * `test_sessions.pain_regions` / `.pain_severity`, which is the auditable copy.
 *
 * ── THE ANSWER EXPIRES ──
 *
 * v1 stored the answer forever. Pain is a state, not a property: an answer
 * given three weeks ago says nothing about today, and a gate that trusts it is
 * a gate that stopped asking. The record is stale after 24 hours and the gate
 * shows again.
 *
 * ── TODAY MEANS TODAY (ADR-222) ──
 *
 * "Just today's answer", the card says, and the old rule was a rolling 24
 * hours instead. Govind answers at about the same time each morning, so on
 * 11 Sep his answer from the day before was still "fresh" for Fish Tap, Great
 * Warrior and One Leg Stand — and then crossed its 24 hours in the middle of
 * the lap, so the question appeared on the Final Run alone and looked like a
 * Final Run quirk. An answer now holds for the rest of the calendar day it was
 * given on (the device's own day), and never longer than 24 hours: the first
 * activity of a new day asks, whichever family it is, and a lap never meets
 * the question half-way through — unless it runs past midnight, when it is
 * honestly a new day.
 */

/** Bumped from v1: the question changed, so every device must answer again. */
const PAIN_GATE_KEY = 'isotropy-pain-gate-v2';

/**
 * How long an answer is trusted.
 *
 * A day, so someone taking three assessments in one sitting is asked once, and
 * someone coming back tomorrow is asked again.
 */
export const PAIN_GATE_TTL_MS = 24 * 60 * 60 * 1000;

/** The six regions the gate offers. The prototype's own set. */
export const PAIN_REGIONS = ['Neck', 'Shoulder', 'Back', 'Hip', 'Knee', 'Ankle'] as const;

export type PainRegion = (typeof PAIN_REGIONS)[number];

/**
 * How much it hurts.
 *
 * The two the gate offers, plus `none` for "nothing hurts" — which is a real
 * answer and is recorded, not treated as an absence.
 */
export type PainSeverity = 'none' | 'mild' | 'bad';

/** The user's recorded pain-gate answer. */
export interface PainGateRecord {
  /** Empty when `severity` is 'none'. */
  regions: PainRegion[];
  severity: PainSeverity;
  /** ISO timestamp of when it was answered, for auditability and for the TTL. */
  at: string;
}

/** Narrow an arbitrary string to one of the six regions. */
export function isPainRegion(value: unknown): value is PainRegion {
  return typeof value === 'string' && (PAIN_REGIONS as readonly string[]).includes(value);
}

/**
 * Whether two instants fall on the same calendar day in the device's time
 * zone — the "today" the pain card means (ADR-222).
 * @param a Epoch ms.
 * @param b Epoch ms.
 * @returns True on the same local date.
 */
export function sameLocalDay(a: number, b: number): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return (
    x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate()
  );
}

/**
 * Read the answer recorded on this device.
 *
 * @param now - Injectable for tests.
 * @returns The record, or null when the gate must be shown — never asked,
 *          storage unavailable, malformed, older than
 *          {@link PAIN_GATE_TTL_MS}, or given on an earlier calendar day
 *          (ADR-222).
 */
export function getPainGateRecord(now: number = Date.now()): PainGateRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PAIN_GATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PainGateRecord>;

    if (typeof parsed.at !== 'string') return null;
    if (parsed.severity !== 'none' && parsed.severity !== 'mild' && parsed.severity !== 'bad') {
      return null;
    }
    const regions = Array.isArray(parsed.regions) ? parsed.regions.filter(isPainRegion) : [];

    // A malformed timestamp is treated as no answer rather than as a fresh one.
    const at = Date.parse(parsed.at);
    if (!Number.isFinite(at)) return null;
    if (now - at > PAIN_GATE_TTL_MS) return null;
    if (!sameLocalDay(at, now)) return null;

    // 'none' with regions, or 'mild'/'bad' with none, is incoherent. Re-ask
    // rather than guess which half to believe.
    if (parsed.severity === 'none' && regions.length > 0) return null;
    if (parsed.severity !== 'none' && regions.length === 0) return null;

    return { regions, severity: parsed.severity, at: parsed.at };
  } catch {
    // localStorage throws in private-mode and embedded contexts. Treat as not
    // asked, so the user simply sees the gate again — never as "no pain".
    return null;
  }
}

/**
 * Record the answer on this device.
 *
 * @param severity - 'none', 'mild' or 'bad'.
 * @param regions - The selected regions. Ignored when severity is 'none'.
 */
export function setPainGateRecord(
  severity: PainSeverity,
  regions: readonly PainRegion[] = [],
): void {
  if (typeof window === 'undefined') return;
  try {
    const value: PainGateRecord = {
      severity,
      regions: severity === 'none' ? [] : [...regions],
      at: new Date().toISOString(),
    };
    window.localStorage.setItem(PAIN_GATE_KEY, JSON.stringify(value));
  } catch {
    // Non-fatal — the user is asked again next time, which is the safe failure.
  }
}

/** Forget the answer, so the gate asks again. Used by the care screen's return path. */
export function clearPainGateRecord(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PAIN_GATE_KEY);
  } catch {
    // Non-fatal.
  }
}

/**
 * What a session should record for this answer.
 *
 * `pain_flag` keeps its v1 meaning — "reported pain and played anyway" — so the
 * live kriya-v2 app, which reads that column, is unaffected.
 *
 * @param record - The device's answer, or null when the gate was not shown.
 */
export function painFieldsForSession(record: PainGateRecord | null): {
  painFlag: boolean | null;
  painRegions: string[] | null;
  painSeverity: string | null;
} {
  if (record === null) return { painFlag: null, painRegions: null, painSeverity: null };
  return {
    painFlag: record.severity !== 'none',
    painRegions: record.regions.length > 0 ? [...record.regions] : null,
    painSeverity: record.severity === 'none' ? null : record.severity,
  };
}
