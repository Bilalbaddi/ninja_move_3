/**
 * event-bus.ts — the one-way data flow every game's fun/Joint Focus wiring
 * goes through (Section 7's architecture rule).
 *
 * Game-agnostic: engines emit read-only events describing what already
 * happened; nothing here writes back into a game. A listener throwing
 * never breaks the emitting game — every call is wrapped, and the error is
 * reported via `onListenerError` (default: console.error) rather than
 * rethrown.
 */

/** The shared event names every game's engine may emit. A per-game engine
 *  is free to ignore any of these; the fun/Joint Focus layers are free to
 *  ignore any they don't need. Payloads are intentionally generic — a
 *  game's own adapter narrows them into its own vocabulary (e.g. "leg" vs
 *  "arm") before handing them to a shared layer. */
export interface GameEventMap {
  cue: { cueId: string; calledSide?: 'LEFT' | 'RIGHT'; windowMs: number };
  repScored: { cueId: string; peakValue?: number };
  repMissed: { cueId: string; reason?: string };
  streakChanged: { streak: number; windowSize: number };
  collectibleEarned: { collectibleId: string; count: number; max: number };
  phaseChanged: { phaseIndex: number; phaseLabel?: string };
  specialStart: { specialId: string; durationMs: number };
  specialEnd: { specialId: string };
  poseQuality: { visible: boolean; visibility?: number };
  calibrationProgress: { fraction: number };
  gameEnd: { totalMs: number };
  sideCalled: { side: 'LEFT' | 'RIGHT' };
  wrongSide: { calledSide: 'LEFT' | 'RIGHT'; movedSide: 'LEFT' | 'RIGHT' };
  swayWarning: { magnitude: number };
  /** A rep moved into its next half (e.g. reach -> pull, kick -> lower). Read-only:
   *  emitted AFTER the engine has already made the decision; only the orb layer
   *  listens, to swap which orb is shown. */
  repStage: { cueId: string; stage: string };
  /** The engine's own compensation/fault signal changed state (e.g. hip drifted
   *  forward, shoulders lifted, hips dropped, chest lifted). Emitted on EDGES of
   *  the decision the engine already makes; the red indicator is a picture of it
   *  and never computes one of its own. */
  compensation: { kind: string; active: boolean };
  /** A decoy cue passed and the patient correctly held still. Emitted beside the existing
   *  repScored for that decoy; only the world layer listens (the champion looks surprised). */
  decoyIgnored: { cueId: string };
}

export type GameEventName = keyof GameEventMap;
type Listener<K extends GameEventName> = (payload: GameEventMap[K]) => void;

export interface GameEventBusOptions {
  /** Called when a listener throws. Defaults to `console.error`. Never
   *  lets the throw propagate back to the emitting game. */
  onListenerError?: (eventName: GameEventName, error: unknown) => void;
}

/**
 * A typed, per-round pub/sub bus. Create one per game round (or reuse one
 * and call `removeAllListeners()` between rounds) — it holds no timers and
 * needs no explicit teardown beyond dropping references.
 */
export class GameEventBus {
  private listeners = new Map<GameEventName, Set<Listener<GameEventName>>>();
  private readonly onListenerError: (eventName: GameEventName, error: unknown) => void;

  constructor(options: GameEventBusOptions = {}) {
    this.onListenerError = options.onListenerError ?? ((name, err) => {
      // eslint-disable-next-line no-console
      console.error(`[GameEventBus] listener for "${name}" threw:`, err);
    });
  }

  /** Subscribe. Returns an unsubscribe function. */
  on<K extends GameEventName>(eventName: K, listener: Listener<K>): () => void {
    let set = this.listeners.get(eventName);
    if (!set) { set = new Set(); this.listeners.set(eventName, set); }
    set.add(listener as Listener<GameEventName>);
    return () => { set!.delete(listener as Listener<GameEventName>); };
  }

  /** Emit one event to every current subscriber. A throwing listener is
   *  caught and reported; it never stops the remaining listeners from
   *  running, and never throws back into the caller. */
  emit<K extends GameEventName>(eventName: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(eventName);
    if (!set || set.size === 0) return;
    for (const listener of Array.from(set)) {
      try {
        listener(payload);
      } catch (error) {
        this.onListenerError(eventName, error);
      }
    }
  }

  /** Drop every subscriber for every event — call between rounds/on unmount. */
  removeAllListeners(): void {
    this.listeners.clear();
  }

  /** Number of current subscribers for one event — for tests/diagnostics only. */
  listenerCount(eventName: GameEventName): number {
    return this.listeners.get(eventName)?.size ?? 0;
  }
}
