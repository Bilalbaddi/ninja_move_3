/**
 * session-recorder.ts — records the RAW landmark stream of one activity round
 * so a miscount reported from real use becomes a file the tests can replay.
 *
 * ── RULES ──
 *  - Debug only. A game layer creates a recorder with `enabled = debugEnabled`;
 *    a disabled recorder's methods are all no-ops, so a normal session pays
 *    nothing and stores nothing.
 *  - Never affects timing or detection. `frame()` only packs the landmarks it
 *    is handed into a number array and pushes it; it never reads or writes any
 *    engine state and is called AFTER the engine's own frame handler returned.
 *    Serialising to JSON happens once, at the end (`toSession()`).
 *  - The clock is `performance.now()` — the very clock the engines read — so
 *    replaying at these timestamps reproduces the engine's own timeline,
 *    including any pause/resume span (recorded as events).
 *
 * The replay half lives in `@/lib/testing/session-replay`.
 */

export const SESSION_FORMAT = 'kriya-session/1';

/** Landmark count MediaPipe's pose model returns. */
const LM_COUNT = 33;

/** One delivered detection sample. `lm` is flat [x,y,z,visibility] x 33, or
 *  null when the detector reported no body (the engine sees `null`). */
export interface RecordedFrame {
  /** performance.now() at delivery — the engine's own clock. */
  t: number;
  /** Canvas size the engine was handed (its aspect ratio input). */
  w: number;
  h: number;
  lm: number[] | null;
}

export interface RecordedEvent {
  t: number;
  type: 'pause' | 'resume';
}

export interface RecordedSession<Cal = unknown, Raw = unknown, Sched = unknown> {
  format: typeof SESSION_FORMAT;
  game: string;
  /** ISO wall-clock time the file was written — informational only. */
  savedAt: string;
  userAgent: string;
  /** performance.now() when the activity engine's startGame() ran. */
  startAt: number;
  calibration: Cal;
  /** The cue schedule the engine built, for reading the file by eye. */
  schedule: Sched;
  frames: RecordedFrame[];
  events: RecordedEvent[];
  /** The per-rep log and final score as the LIVE run produced them — what a
   *  replay must reproduce. */
  result: Raw | null;
}

export interface LandmarkLike {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

const r5 = (n: number) => Math.round(n * 1e5) / 1e5;

export function packLandmarks(lm: readonly LandmarkLike[]): number[] {
  const out: number[] = new Array(LM_COUNT * 4);
  for (let i = 0; i < LM_COUNT; i++) {
    const l = lm[i];
    out[i * 4] = l ? r5(l.x) : 0;
    out[i * 4 + 1] = l ? r5(l.y) : 0;
    out[i * 4 + 2] = l ? r5(l.z ?? 0) : 0;
    out[i * 4 + 3] = l ? r5(l.visibility ?? 0) : 0;
  }
  return out;
}

export function unpackLandmarks(flat: readonly number[]): { x: number; y: number; z: number; visibility: number }[] {
  const out = [];
  for (let i = 0; i < LM_COUNT; i++) {
    out.push({ x: flat[i * 4], y: flat[i * 4 + 1], z: flat[i * 4 + 2], visibility: flat[i * 4 + 3] });
  }
  return out;
}

export class SessionRecorder<Cal = unknown, Raw = unknown, Sched = unknown> {
  private frames: RecordedFrame[] = [];
  private events: RecordedEvent[] = [];
  private startAt = 0;
  private calibration: Cal | null = null;
  private schedule: Sched | null = null;
  private active = false;

  constructor(private readonly game: string, readonly enabled: boolean) {}

  /** Call right before the engine's startGame(). */
  begin(calibration: Cal, schedule: Sched): void {
    if (!this.enabled) return;
    this.frames = [];
    this.events = [];
    this.startAt = performance.now();
    this.calibration = calibration;
    this.schedule = schedule;
    this.active = true;
  }

  /** Call for every detection sample the engine's frame handler receives. */
  frame(lm: readonly LandmarkLike[] | null, w: number, h: number): void {
    if (!this.active) return;
    this.frames.push({ t: performance.now(), w, h, lm: lm && lm.length > 0 ? packLandmarks(lm) : null });
  }

  event(type: RecordedEvent['type']): void {
    if (!this.active) return;
    this.events.push({ t: performance.now(), type });
  }

  /** Stop recording (the round ended). */
  end(): void { this.active = false; }

  get frameCount(): number { return this.frames.length; }
  get isRecording(): boolean { return this.active; }

  /** Build the file's content. The only place the buffer is walked. */
  toSession(result: Raw | null): RecordedSession<Cal, Raw, Sched> | null {
    if (!this.enabled || this.calibration === null || this.schedule === null) return null;
    return {
      format: SESSION_FORMAT,
      game: this.game,
      savedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      startAt: this.startAt,
      calibration: this.calibration,
      schedule: this.schedule,
      frames: this.frames,
      events: this.events,
      result,
    };
  }
}

/** Suggested file name — `kriya-<game>-<yyyymmdd-hhmmss>.json`. */
export function sessionFileName(game: string, now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  return `kriya-${game}-${stamp}.json`;
}

/** Hand the file to the browser as a download. Browser-only; a no-op elsewhere. */
export function downloadSession(session: RecordedSession<unknown, unknown, unknown>): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') return false;
  try {
    const blob = new Blob([JSON.stringify(session)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sessionFileName(session.game);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch {
    return false;
  }
}

// ── The live "count check" ──────────────────────────────────────────────

interface RepLogLike { result: 'clean' | 'fault'; faultReason?: string; mode: string }

export interface CountCheck {
  /** Reps credited so far (base + special), read from the per-rep log. */
  credited: number;
  /** Reps resolved as a fault so far. */
  faulted: number;
  /** 1-based number of the cue now open (reps resolved + 1). */
  cueNumber: number;
  /** How the most recent rep resolved, e.g. "credited" or "missed (kick-timeout)". */
  last: string;
}

/**
 * Summarises the per-rep log for the debug overlay's live counter. Reads the
 * SAME log the score is built from — so a person performing the activity can
 * see, cue by cue, whether the rep they just did was credited.
 */
export function countCheck(repLog: readonly RepLogLike[]): CountCheck {
  let credited = 0;
  let faulted = 0;
  for (const r of repLog) { if (r.result === 'clean') credited++; else faulted++; }
  const lastEntry = repLog[repLog.length - 1];
  const last = !lastEntry ? '-'
    : lastEntry.result === 'clean' ? 'credited'
    : `missed (${lastEntry.faultReason ?? 'fault'})`;
  return { credited, faulted, cueNumber: repLog.length + 1, last };
}
