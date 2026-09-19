// activity.ts — The Bhangra Kickback: kickback scheduler, hip-extension
// detection, alternating-leg tracking, streak tracking, and the
// unconditional Baisakhi Beat.
//
// FIX (see FIX_BHANGRA_KICKBACK.md — this header documents the post-fix
// design; it replaces the original front-facing, vertical-knee-lift build):
//
// §2 Option A — wrong axis. A bent-leg kickback is hip EXTENSION: the knee
// drives backward, which a front-facing camera cannot see at all (it's pure
// z-axis motion). The original gate demanded vertical knee lift instead — a
// front knee raise, a different exercise — so a player following the spoken
// instruction scored zero, every session. The game is now side-on (see
// calibration.ts), and the gate reads the real signal: the live, hip-
// relative horizontal (x) displacement of the knee behind the hip,
// normalised by thigh length and corrected for the frame's aspect ratio
// (see _extension). Because both the hip and the thigh-length scale are
// read fresh every frame — not frozen at calibration — this is also immune
// to the player drifting toward/away from the camera mid-round (§4's
// absolute-coordinate defect).
//
// B1 — compensation gate: see GAME.LEAN_ALLOWANCE_K / _leaning. Pushing the
// hips forward over a planted standing leg no longer reads as a kickback.
//
// §3 — a rep used to be force-faulted the instant the next scheduled kick
// came due. A rep that reached the top now keeps its own full lower window while
// the next cue is live (the trailing rep — now a safety net rather than the normal
// path, since the cues are spaced for a controlled lowering), judged on its merits.
// That decouples the lower window from the cue spacing, so the spacing only has to
// cover the KICK window. Counts: BASE_KICK_COUNT 10 at real gaps of 2.4 / 2.0 / 1.7 s
// (lib/game/cue-cadence.ts), BAISAKHI_KICK_COUNT 6 over the 8 s beat (mirrors
// kabaddi-raiders-haryana/activity.ts).
//
// §5 — leg alternation is derived from the schedule index (_legForIndex),
// not a mutable counter shared across the base round and the Baisakhi Beat,
// so a dropped-frame double-activation can no longer desync which leg the
// marker is on from which leg the schedule intends.
//
// 30-second round. A hard counter of BASE_KICK_COUNT (10) base kickback
// opportunities is scheduled from 0.5 s, the last one ahead of 0:20. Each kickback is a
// two-part gate: KICK — the target leg (alternating side-to-side) drives
// backward, read as hip extension — to meet the glowing mark, then LOWER —
// the knee returns close under the hip with control. Only completing both
// parts within the scheduled window scores a clean kickback.
//
// Belly/core tracking: the build spec lists "belly" among the tracked
// landmarks and calls out "core stability sustained at rising tempo" as the
// clinical target, but gives no numeric fault threshold for a compensation
// gate. Per the build prompt's "don't invent a number that isn't written
// here," the derived hip-midpoint belly reference (see types.ts) is tracked
// through calibration and drawn during play as a core indicator, but is NOT
// used as a hard fault gate.
//
// At exactly 0:20 the Baisakhi Beat fires UNCONDITIONALLY — BAISAKHI_KICK_COUNT
// rapid kickbacks over 8 seconds, each worth more than a normal kickback.

import {
  drawSkeleton, drawKickMark, drawKickIndicator, drawDholBeatTallyHUD,
  drawBaisakhiBeatFlash, drawKickProgressLabel,
} from './ui';
import {
  sfxMarkAppear, sfxKickScored, sfxKickIncomplete, sfxBeatCollected,
  sfxBaisakhiBeatStart, playCompleteChime, speak, cancelAllSpeech,
} from './audio';
import type {
  NormalizedLandmark, CalibrationData, RawGameData, HUDState, FrameCallback,
  Vec2, RepLogEntry, RepFaultReason,
} from './types';
import {
  FramingProbe, PausableClock, registerPausableActivity, unregisterPausableActivity,
  type FramingState, type PausableActivity,
} from '@/lib/game/pause-contract';
import { emaAlpha } from '@/lib/game/smoothing';
import { RestGate } from '@/lib/game/rest-gate';
import { buildWalkedCues } from '@/lib/game/cue-cadence';
import { SignalNoise, adaptiveConfirmMs } from '@/lib/game/signal-noise';
import { PairIdentity } from '@/lib/joint-focus/pair-identity';
import type { GameEventBus } from '@/lib/fun/event-bus';

export const GAME = {
  DURATION_MS: 30000,
  BAISAKHI_BEAT_START_MS: 20000,
  BAISAKHI_BEAT_END_MS: 28000,
  // 10 cues in the 20 s before the special moment: the count the spec's own cadence
  // (2.1 / 1.7 / 1.3 s between cues) can hold. Its "20 x 6 = 120" scoring line cannot
  // be met at any pace a patient can move, so the timing wins and PTS_BASE follows.
  BASE_KICK_COUNT: 10,
  STREAK_WINDOW: 3,
  MAX_BEATS: 4,
  // 6 rapid kickbacks over the 8 s Baisakhi Beat, one every ~1.3 s.
  BAISAKHI_KICK_COUNT: 6,
  // 120 / BASE_KICK_COUNT(10) — keeps the Ten Worlds base ceiling at exactly
  // 120 on a perfect run.
  PTS_BASE: 12,
  PTS_BEAT: 5,
  PTS_BAISAKHI: 8,
  VIS_MIN: 0.4,
  KICK_WINDOW_FIRST: 2200,
  // A window that has all but run out (within a frame or two) when the next cue lands
  // counts as having timed out, not as pre-empted. Diagnostic label only.
  WINDOW_END_SLACK_MS: 100,
  // Real seconds between cues, in three phases: 2.4 s for cues before 0:10, 2.0 s
  // from 0:10, 1.7 s from LAST_STRETCH_START_MS on. A rep costs about 0.5 s to reach
  // plus up to 1.6 s to lower with control, so 1.7 s is the floor; the walk is
  // stopped by BASE_KICK_COUNT, not scaled to fit (lib/game/cue-cadence.ts).
  CADENCE_MS: [2400, 2000, 1700] as const,
  MIDDLE_PHASE_START_MS: 10000,
  LAST_STRETCH_START_MS: 12000,
  // How long a rep that reached the top has to come back to rest, from the moment it
  // reached. Sized for a 40-70 year old lowering "with control": 900 ms was a tempo
  // test they failed while doing the rep right.
  LOWER_WINDOW_MS: 1600,
  // The lower window runs from the moment the DESCENT begins (the extension has fallen
  // DESCENT_DROP_K thigh-lengths below the peak), not from the instant the marker was
  // first crossed — otherwise the rest of the kick and any pause at the top are charged
  // to the lowering. Until the descent begins the rep may hold at the top for at most
  // TOP_HOLD_MAX_MS.
  DESCENT_DROP_K: 0.05,
  TOP_HOLD_MAX_MS: 2000,
  BAISAKHI_KICK_WINDOW_FIRST: 1000,
  BAISAKHI_KICK_WINDOW_LAST: 750,
  // The Baisakhi Beat's lower window: still quick, but a controlled lowering, not the
  // 500 ms nobody can meet with control.
  BAISAKHI_LOWER_WINDOW_MS: 1100,
  BAISAKHI_FLASH_MS: 900,
  EMA_LIMB: 0.5,
  // Carried over unchanged from calibration.ts's old KICK_REACH_K — how far
  // (as a fraction of thighLen) the knee must travel horizontally behind the
  // hip to count as a full kickback. Units changed from "fraction of frame
  // height" (vertical version) to "fraction of thigh length" (horizontal,
  // hip-relative version) — see _extension.
  // Prompt D-bis R2 tried 0.25 and REVERTED it: at 0.25 noise alone (jitter 17% of a thigh,
  // no movement at all) or the hip-forward lean credited a rep on ~1 seed in 400, and the only
  // detection fix that closed it (a 200 ms sustained crossing while noisy) cost genuine reps at
  // medium jitter. See docs/rebalance/README.md.
  EXTENSION_TARGET_K: 0.35,
  // Carried over unchanged from calibration.ts's old LOWER_TOL_K — same unit
  // change as EXTENSION_TARGET_K above.
  EXTENSION_LOWER_TOL_K: 0.12,
  // Display-only sway reminder (Section 5.8) — never a fault gate, never
  // read by any scoring/detection decision below. 0.5 thigh-lengths of hip
  // drift from the calibrated hipMid is a substantial, visibly-off-balance
  // sway (for comparison, EXTENSION_TARGET_K itself is 0.35 thigh-lengths),
  // not incidental weight-shift during a normal kick. No number for this
  // was given in the build spec; this is a starting point to tune from
  // real-device footage, not a clinical threshold.
  SWAY_DRIFT_K: 0.5,
  // B1 compensation gate: forward hip travel (vs the calibrated rest hip,
  // in thigh-lengths) beyond the standing knee's own travel by more than this
  // is a lean over a planted leg, which cannot count as a kickback. A natural
  // small torso tilt (or a whole-body shift, where the standing knee follows
  // the hip) stays under it and costs nothing.
  LEAN_ALLOWANCE_K: 0.15,
  // A frame flagged as a lean keeps the KICK gate shut this long, so a
  // rapid lean/relax rhythm (or one noisy frame) cannot sneak a 'reach' in.
  LEAN_HOLD_MS: 250,
  // SUSTAINED CROSSING: the kick signal must sit at or past the marker for this
  // long, on consecutive frames the camera could actually see, before the KICK
  // counts (two pose samples at the 30fps the detection loop aims for, one at
  // the 12fps floor it degrades to — never a hold the patient has to think
  // about). A single noisy sample can no longer credit a rep. Same value and
  // rule as kabaddi-raiders-haryana's RISE_CONFIRM_MS.
  KICK_CONFIRM_MS: 60,
  // While the pose stream is very jittery (its frame-to-frame spread above
  // NOISY_SIGMA_K thigh-lengths — far beyond what a real camera in decent light
  // gives), the noise itself can stay past the marker for a few frames and credit
  // a kick nobody performed. Only then is the crossing asked to hold this much
  // longer; clean, light and medium streams are judged exactly as before.
  KICK_CONFIRM_NOISY_MS: 140,
  NOISY_SIGMA_K: 0.16,
  // Side-on the two knees overlap and the model routinely swaps the LEFT / RIGHT labels
  // for a few frames. The knees are told apart by continuity, but only while they are at
  // least this far apart (thigh-lengths) — overlapped, a swap changes nothing. A swap that
  // lasts fewer than SIDE_SWAP_PERSIST_FRAMES frames is corrected; longer is a real change
  // of stance and the labels are followed (lib/joint-focus/side-mapping.ts holds the rule).
  SWAP_MIN_SEPARATION_K: 0.15,
  SIDE_SWAP_PERSIST_FRAMES: 6,
  // How long a rep may sit open with its leg still up before the display-only
  // "lower all the way down" line appears.
  REST_HINT_DELAY_MS: 600,
  // The lean gate is sustained for the same reason: a hip that is genuinely
  // pushed forward stays forward for far longer than this; one jittery sample
  // of the (noisy, two-landmark) lean measure must not shut the KICK gate on a
  // patient who is kicking properly.
  LEAN_CONFIRM_MS: 60,
  SWAY_MIN_INTERVAL_MS: 8000,
};

/** A dhol beat needs STREAK_WINDOW consecutive clean base kicks, so only
 *  floor(BASE_KICK_COUNT / STREAK_WINDOW) can ever be earned (3 at 10 base kicks). */
export const REACHABLE_DHOL_BEATS = Math.min(GAME.MAX_BEATS, Math.floor(GAME.BASE_KICK_COUNT / GAME.STREAK_WINDOW));

/** Every rep the game OFFERS: the base kicks plus the Baisakhi Beat's. The one
 *  denominator every display, report and diagnostic uses. */
export const REP_OPPORTUNITIES_TOTAL = GAME.BASE_KICK_COUNT + GAME.BAISAKHI_KICK_COUNT;

/** Every rep CREDITED: base clean plus Baisakhi Beat clean. The one numerator every
 *  display, report and diagnostic uses — derived from the two scored counters,
 *  never counted a second way. */
export function creditedRepsTotal(r: { cleanKicksCompleted: number; baisakhiBeatKicksCompleted: number }): number {
  return r.cleanKicksCompleted + r.baisakhiBeatKicksCompleted;
}

interface ScheduledKick { timeMs: number; windowMs: number; }
interface ActiveKick {
  idx: number;
  leg: 'LEFT' | 'RIGHT';
  startMs: number;
  deadlineMs: number;
  phase: 'KICK' | 'LOWER';
  phaseStartMs: number;
  lowerDeadlineMs: number;
  // The lower window this rep was given, and when its descent began (null while it is
  // still rising or holding at the top).
  lowerWindowMs: number;
  descentStartMs: number | null;
  resolved: boolean;
  // Read-only diagnostics (see types.ts's RepLogEntry) — never read by any
  // decision below; only ever written here and copied into repLog on
  // resolution.
  cueElapsedMs: number;
  peakExtension: number;
  reachedAtMs?: number;
  // When the signal FIRST crossed the marker in the current unbroken run of
  // sighted frames, or null if it is not currently across. See
  // GAME.KICK_CONFIRM_MS.
  reachedSinceMs: number | null;
  // Last frame this rep was processed (sighted or blind). A blind frame
  // extends the active deadline by exactly the blind interval, so time the
  // camera could not see is not graded against the patient.
  lastSeenMs: number;
  // Was this rep's leg back at rest on any sighted frame while the rep was
  // open? Read only to NAME a kick that never happened ('not-returned-to-rest').
  restSeen: boolean;
}

/**
 * The base round's cues. The COUNT is fixed and the spacing only has to cover the
 * KICK window: a rep's lowering half is not charged to it. A rep that reached the
 * top keeps its own lower window while the next cue is live (see `trailing`), so a
 * slow lowering costs that patient the NEXT cue if they are not back at rest in
 * time — never the rep they just did, and never a cue for everyone else.
 */
export function _buildBaseSchedule(): ScheduledKick[] {
  return buildWalkedCues({
    count: GAME.BASE_KICK_COUNT,
    startMs: 500,
    handoverMs: GAME.BAISAKHI_BEAT_START_MS,
    phases: [
      { fromMs: 0, gapMs: GAME.CADENCE_MS[0] },
      { fromMs: GAME.MIDDLE_PHASE_START_MS, gapMs: GAME.CADENCE_MS[1] },
      { fromMs: GAME.LAST_STRETCH_START_MS, gapMs: GAME.CADENCE_MS[2] },
    ],
    maxWindowMs: GAME.KICK_WINDOW_FIRST,
  });
}

export function _buildBaisakhiSchedule(): ScheduledKick[] {
  const n = GAME.BAISAKHI_KICK_COUNT;
  const span = GAME.BAISAKHI_BEAT_END_MS - GAME.BAISAKHI_BEAT_START_MS;
  const out: ScheduledKick[] = [];
  for (let i = 0; i < n; i++) {
    const frac = n > 1 ? i / (n - 1) : 0;
    const t = GAME.BAISAKHI_BEAT_START_MS + Math.round((span * i) / n);
    const windowMs = Math.round(
      GAME.BAISAKHI_KICK_WINDOW_FIRST + (GAME.BAISAKHI_KICK_WINDOW_LAST - GAME.BAISAKHI_KICK_WINDOW_FIRST) * frac,
    );
    out.push({ timeMs: t, windowMs });
  }
  return out;
}

// Runtime kick detection only ever reads hips and knees — ankles are not
// part of this gate. A real kickback's ankle can swing out of frame or
// behind the standing leg mid-motion, so requiring it here would blind the
// detector during the very movement it is grading (same reasoning as
// kabaddi-raiders-haryana/activity.ts's RuntimeRoles, which drops ankles for
// the identical reason on its own side-on gate).
interface RuntimeRoles {
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
}

function _getRoles(lm: NormalizedLandmark[]): RuntimeRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26];
  if (![lh, rh, lk, rk].every(vis)) return null;
  return { leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk };
}

// Derives which leg a rep targets from its position in the schedule, not a
// mutable shared counter — see §5 in the file header.
export function _legForIndex(i: number): 'LEFT' | 'RIGHT' {
  return i % 2 === 0 ? 'RIGHT' : 'LEFT';
}

export interface ActivityCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onHUDUpdate: (hud: HUDState) => void;
  onPoseLost: (lost: boolean) => void;
  onComplete: (rawData: RawGameData) => void;
  /** Display-only: the Joint Focus orb replaces the engine's own kick marker,
   *  so the marker is not drawn a second time. Never read by any decision. */
  orbsActive?: boolean;
}

export interface ActivityEngine extends PausableActivity {
  startGame: (calData: CalibrationData) => void;
  stop: () => void;
  getRawData: () => RawGameData;
}

export function createActivityEngine(callbacks: ActivityCallbacks, eventBus?: GameEventBus): ActivityEngine {
  let running = false;
  let startTime = 0;

  const clock = new PausableClock();
  const framingProbe = new FramingProbe();
  let cal: CalibrationData | null = null;

  // When the limb EMA was last updated (the clock's nowMs) — see emaAlpha.
  let lastEmaMs = 0;
  const limbEma = {
    lHipX: 0, lHipY: 0, rHipX: 0, rHipY: 0,
    lKneeX: 0, lKneeY: 0, rKneeX: 0, rKneeY: 0,
    primed: false,
  };

  let baseSchedule: ScheduledKick[] = [];
  let baseIdx = 0;
  let activeBase: ActiveKick | null = null;

  let baisakhiSchedule: ScheduledKick[] = [];
  let baisakhiIdx = 0;
  let activeBaisakhi: ActiveKick | null = null;
  let mode: 'base' | 'baisakhi' | 'idle' = 'base';
  let baisakhiChecked = false;
  let baisakhiFlashStartMs = 0;

  let cleanKicksCompleted = 0;
  let kicksIncomplete = 0;
  let dholBeatsCollected = 0;
  let baisakhiBeatKicksCompleted = 0;

  let cleanStreak = 0;
  let longestCleanStreak = 0;
  let segmentCount = 0;
  let windowMissRun = 0;
  let longestWindowMissRun = 0;

  let leanHoldUntilMs = -Infinity;
  let leanSinceMs: number | null = null;
  // A rep that reached the top and was still lowering when the next cue (or the
  // 0:20 Baisakhi start) fell. It is NOT force-resolved: it finishes on its own
  // full lower window, judged on its merits, alongside the new cue — this is the
  // safety net now that cues are spaced for a controlled lowering. At most one at a time: when a newer rep reaches the top while it is
  // still open, it resolves on the spot (see _settleTrailingOnReach).
  let trailing: { rep: ActiveKick; mode: 'base' | 'baisakhi' } | null = null;
  // Has this leg come back to rest since it last crossed the marker? A new rep
  // can only reach from rest, so a leg that is simply still up (held across a
  // cue) cannot be credited as a fresh kick, and one movement is never credited
  // to two cues. Both legs are fed on EVERY sighted frame (see _onFrame), cued or
  // not, and each judges its return against that leg's own resting level — see
  // lib/game/rest-gate.ts.
  const newRestGate = () => new RestGate({
    target: GAME.EXTENSION_TARGET_K, absTol: GAME.EXTENSION_LOWER_TOL_K,
    restFloor: -GAME.EXTENSION_LOWER_TOL_K,
  });
  const restGates: Record<'LEFT' | 'RIGHT', RestGate> = { LEFT: newRestGate(), RIGHT: newRestGate() };
  // Which physical knee is which, held through a short label swap — see GAME.SIDE_SWAP_PERSIST_FRAMES.
  let kneeIdentity = new PairIdentity({ minSeparation: 1, minPersistFrames: GAME.SIDE_SWAP_PERSIST_FRAMES });
  // Display-only: true while a swap is being corrected, so the overlay draws the SAME
  // assignment the engine is using.
  let kneesSwapped = false;
  // How jittery each leg's raw extension is right now — see GAME.KICK_CONFIRM_NOISY_MS.
  const legNoise: Record<'LEFT' | 'RIGHT', SignalNoise> = { LEFT: new SignalNoise(), RIGHT: new SignalNoise() };
  function _confirmMs(leg: 'LEFT' | 'RIGHT'): number {
    return adaptiveConfirmMs(GAME.KICK_CONFIRM_MS, GAME.KICK_CONFIRM_NOISY_MS, legNoise[leg].sigma(), GAME.NOISY_SIGMA_K);
  }
  let leanEma = 0;
  let leanEvalMs = -1;
  let leanLeg: 'LEFT' | 'RIGHT' | null = null;
  let lastResolveMs = -9999;
  let isPoseLost = false;

  // Read-only per-rep diagnostics (see types.ts's RepLogEntry) — appended
  // to on every resolution below, never read by any scoring/detection
  // decision. Feeds RawGameData.repLog only.
  let repLog: RepLogEntry[] = [];

  // Read-only, display-only event-emit bookkeeping — see GAME.SWAY_* above
  // and Section 7's event list. Neither of these is read by any scoring/
  // detection decision anywhere in this file.
  let lastSwayEmitMs = -Infinity;
  let lastPhaseIndex = -1;
  // Display-only: last emitted state of each compensation signal, so the bus
  // only hears EDGES. Written and read only by _signal below.
  const signalState: Record<string, boolean> = {};
  function _signal(kind: string, active: boolean) {
    if ((signalState[kind] ?? false) === active) return;
    signalState[kind] = active;
    eventBus?.emit('compensation', { kind, active });
  }

  function _logRep(
    modeVal: 'base' | 'baisakhi', a: ActiveKick, now: number,
    result: 'clean' | 'fault', faultReason?: RepFaultReason,
  ) {
    repLog.push({
      mode: modeVal, idx: a.idx, leg: a.leg, cueElapsedMs: a.cueElapsedMs,
      peakExtension: a.peakExtension, reachedAtMs: a.reachedAtMs,
      loweredAtMs: result === 'clean' ? now - startTime : undefined,
      result, faultReason,
    });
  }

  function _resetState() {
    limbEma.lHipX = limbEma.lHipY = limbEma.rHipX = limbEma.rHipY = 0;
    limbEma.lKneeX = limbEma.lKneeY = limbEma.rKneeX = limbEma.rKneeY = 0;
    limbEma.primed = false;
    lastEmaMs = 0;

    baseSchedule = _buildBaseSchedule();
    baisakhiSchedule = _buildBaisakhiSchedule();
    baseIdx = 0; activeBase = null;
    baisakhiIdx = 0; activeBaisakhi = null;
    mode = 'base'; baisakhiChecked = false; baisakhiFlashStartMs = 0;

    cleanKicksCompleted = 0; kicksIncomplete = 0;
    dholBeatsCollected = 0; baisakhiBeatKicksCompleted = 0;

    cleanStreak = 0; longestCleanStreak = 0;
    segmentCount = 0; windowMissRun = 0; longestWindowMissRun = 0;

    lastResolveMs = -9999;
    leanHoldUntilMs = -Infinity;
    leanSinceMs = null;
    trailing = null; restGates.LEFT.reset(); restGates.RIGHT.reset(); legNoise.LEFT.reset(); legNoise.RIGHT.reset();
    kneeIdentity = new PairIdentity({
      minSeparation: GAME.SWAP_MIN_SEPARATION_K * cal!.thighLen, minPersistFrames: GAME.SIDE_SWAP_PERSIST_FRAMES,
    });
    kneesSwapped = false;
    leanEma = 0; leanEvalMs = -1; leanLeg = null;
    isPoseLost = false;
    repLog = [];
    lastSwayEmitMs = -Infinity;
    lastPhaseIndex = -1;
  }

  function _breakStreak() {
    cleanStreak = 0;
    segmentCount = 0;
    windowMissRun++;
    if (windowMissRun > longestWindowMissRun) longestWindowMissRun = windowMissRun;
    eventBus?.emit('streakChanged', { streak: cleanStreak, windowSize: GAME.STREAK_WINDOW });
  }

  function _onCleanKick() {
    cleanStreak++;
    if (cleanStreak > longestCleanStreak) longestCleanStreak = cleanStreak;
    segmentCount++;
    eventBus?.emit('streakChanged', { streak: cleanStreak, windowSize: GAME.STREAK_WINDOW });
    if (segmentCount === GAME.STREAK_WINDOW) {
      if (dholBeatsCollected < GAME.MAX_BEATS) {
        dholBeatsCollected++;
        sfxBeatCollected();
        eventBus?.emit('collectibleEarned', { collectibleId: 'dhol-beat', count: dholBeatsCollected, max: REACHABLE_DHOL_BEATS });
      }
      segmentCount = 0;
      windowMissRun = 0;
    }
  }

  function _legLandmarks(roles: RuntimeRoles, leg: 'LEFT' | 'RIGHT') {
    return leg === 'RIGHT'
      ? { hip: roles.rightHip, knee: roles.rightKnee }
      : { hip: roles.leftHip, knee: roles.leftKnee };
  }

  function _kneeRestOffsetY(leg: 'LEFT' | 'RIGHT'): number {
    return leg === 'RIGHT' ? cal!.rightKneeRestOffsetY : cal!.leftKneeRestOffsetY;
  }

  // Hip-relative horizontal extension, in thigh-lengths: positive means the
  // knee sits behind the hip (a real kickback), by _extension's sign
  // convention (see CalibrationData.facingSign). `hip`/`knee` are this
  // frame's live positions, never a value frozen at calibration — that is
  // what makes this immune to the player drifting nearer/further from the
  // camera or shifting weight over the round (§4's fix).
  //
  // `aspect` (frameWidth / frameHeight) rescales the x delta into the same
  // y-normalised units as thighLen, which — like calibration.ts's _dist2d —
  // is dominated by the leg's vertical extent. Without this correction, an
  // x-based displacement and a mostly-y-based length scale would be mixed
  // across two different normalisation units.
  function _extension(hip: Vec2, knee: Vec2, aspect: number): number {
    return ((hip.x - knee.x) * aspect * cal!.facingSign) / cal!.thighLen;
  }

  // B1: is the hip pushed forward over a planted standing leg? True when the
  // hip midpoint has travelled forward of the calibrated rest hip by more
  // than LEAN_ALLOWANCE_K thigh-lengths MORE than the standing (uncalled)
  // knee has. A whole-body shift/tilt moves the standing knee with the hip
  // (difference ~0, not flagged); a lean over a planted leg does not. A
  // flagged frame cannot count as "reached" — see the KICK checks below.
  function _leaning(roles: RuntimeRoles, leg: 'LEFT' | 'RIGHT', aspect: number, now: number): boolean {
    const midX = (roles.leftHip.x + roles.rightHip.x) / 2;
    const stand = leg === 'RIGHT' ? roles.leftKnee : roles.rightKnee;
    const k = (aspect * cal!.facingSign) / cal!.thighLen;
    // The lean measure is the difference of two independently jittery landmark
    // readings, so it is noisier than either; it is smoothed once more (same
    // time constant as the limbs) before it is compared, and evaluated once per
    // frame no matter how many times the frame's code asks.
    if (now !== leanEvalMs) {
      const hipFwd = (midX - cal!.hipMid.x) * k;
      const standFwd = Math.max(0, (stand.x - cal!.hipMid.x) * k);
      const raw = hipFwd - standFwd;
      const a = leanEvalMs < 0 || leanLeg !== leg ? 1 : emaAlpha(GAME.EMA_LIMB, now - leanEvalMs);
      leanEma = a * raw + (1 - a) * leanEma;
      leanLeg = leg;
      leanEvalMs = now;
      if (leanEma > GAME.LEAN_ALLOWANCE_K) {
        // Sustained: only a lean that persists across consecutive frames for
        // LEAN_CONFIRM_MS shuts the gate.
        if (leanSinceMs === null) leanSinceMs = now;
        if (now - leanSinceMs >= GAME.LEAN_CONFIRM_MS) leanHoldUntilMs = now + GAME.LEAN_HOLD_MS;
      } else {
        leanSinceMs = null;
      }
    }
    // Two tiers. SOFT: any frame whose (smoothed) lean is over the allowance is
    // simply not a valid "across" frame — one noisy sample costs that frame and
    // restarts the sustained-crossing run, nothing more. HARD: a lean that
    // persists for LEAN_CONFIRM_MS latches the gate shut for LEAN_HOLD_MS, so a
    // rapid lean/relax rhythm cannot sneak a 'reach' in between flagged frames.
    return leanEma > GAME.LEAN_ALLOWANCE_K || now < leanHoldUntilMs;
  }

  // Live hip-relative target position for the glowing mark, in raw
  // (unmirrored) canvas-fraction coordinates — inverts _extension to find
  // the knee x that would read exactly EXTENSION_TARGET_K. Drawn from the
  // CURRENT hip, not the calibrated rest, so what the player sees always
  // matches what is being tested (§4's fix).
  function _markPos(hip: Vec2, leg: 'LEFT' | 'RIGHT', aspect: number): Vec2 {
    const dx = (GAME.EXTENSION_TARGET_K * cal!.thighLen) / aspect;
    return { x: hip.x - cal!.facingSign * dx, y: hip.y + _kneeRestOffsetY(leg) };
  }

  function _activateBase(idx: number, now: number) {
    const s = baseSchedule[idx];
    const leg = _legForIndex(idx);
    activeBase = {
      idx, leg, startMs: now, deadlineMs: now + s.windowMs, phase: 'KICK', phaseStartMs: now, lowerDeadlineMs: 0, lowerWindowMs: 0, descentStartMs: null, resolved: false,
      cueElapsedMs: now - startTime, peakExtension: 0, reachedSinceMs: null, lastSeenMs: now,
      restSeen: restGates[leg].armed,
    };
    sfxMarkAppear();
    eventBus?.emit('cue', { cueId: `base-${idx}`, calledSide: leg, windowMs: s.windowMs });
    eventBus?.emit('sideCalled', { side: leg });
  }

  function _resolveBaseClean(a: ActiveKick, now: number) {
    cleanKicksCompleted++;
    _onCleanKick();
    sfxKickScored();
    lastResolveMs = now;
    a.resolved = true;
    _logRep('base', a, now, 'clean');
    eventBus?.emit('repScored', { cueId: `base-${a.idx}`, peakValue: a.peakExtension });
  }

  function _resolveBaseFault(a: ActiveKick, now: number, faultReason: RepFaultReason) {
    kicksIncomplete++;
    _breakStreak();
    sfxKickIncomplete();
    lastResolveMs = now;
    a.resolved = true;
    _logRep('base', a, now, 'fault', faultReason);
    eventBus?.emit('repMissed', { cueId: `base-${a.idx}`, reason: faultReason });
  }

  /** Why a rep never kicked: it did not, or the leg never got back to rest to
   *  start it. Diagnostic only — both score the same. */
  function _kickFailure(a: ActiveKick): RepFaultReason {
    return a.restSeen ? 'kick-timeout' : 'not-returned-to-rest';
  }

  type StepResult =
    | { kind: 'reached' }
    | { kind: 'clean' }
    | { kind: 'fault'; reason: RepFaultReason }
    | null;

  // One frame of one active rep, shared by the base round and the Baisakhi
  // Beat: the two differ only in their LOWER window, so the detection is
  // written once. It mutates only the rep's own phase/diagnostic fields;
  // scoring side effects stay with the caller.
  function _step(a: ActiveKick, roles: RuntimeRoles | null, aspect: number, now: number, lowerWindowMs: number): StepResult {
    if (!roles) {
      // A frame the camera couldn't see is not a rep the patient failed: push
      // the active deadline out by exactly the blind interval, so the clock
      // effectively stops while vision is lost.
      const dt = Math.max(0, now - a.lastSeenMs);
      if (a.phase === 'KICK') a.deadlineMs += dt; else a.lowerDeadlineMs += dt;
      a.lastSeenMs = now;
      // No usable landmarks is not evidence the marker is still being held.
      a.reachedSinceMs = null;
      const deadline = a.phase === 'KICK' ? a.deadlineMs : a.lowerDeadlineMs;
      return now >= deadline ? { kind: 'fault', reason: 'no-landmarks-timeout' } : null;
    }
    a.lastSeenMs = now;

    const { hip, knee } = _legLandmarks(roles, a.leg);
    const extension = _extension(hip, knee, aspect);
    if (restGates[a.leg].armed) a.restSeen = true;
    const leaning = a.phase === 'KICK' && _leaning(roles, a.leg, aspect, now);
    if (!leaning) a.peakExtension = Math.max(a.peakExtension, extension);

    if (a.phase === 'KICK') {
      const across = !leaning && restGates[a.leg].armed && extension >= GAME.EXTENSION_TARGET_K;
      if (across) {
        if (a.reachedSinceMs === null) a.reachedSinceMs = now;
        if (now - a.reachedSinceMs >= _confirmMs(a.leg)) {
          restGates[a.leg].consume();
          a.phase = 'LOWER';
          a.phaseStartMs = now;
          a.lowerWindowMs = lowerWindowMs;
          a.descentStartMs = null;
          // Until the descent begins the rep may hold at the top for a while.
          a.lowerDeadlineMs = now + GAME.TOP_HOLD_MAX_MS;
          a.reachedAtMs = now - startTime;
          return { kind: 'reached' };
        }
      } else {
        a.reachedSinceMs = null;
      }
      // A crossing that BEGAN inside the window is given the few ms it needs to
      // be confirmed, rather than being cut off by the deadline mid-run.
      const crossingUnderway = a.reachedSinceMs !== null && a.reachedSinceMs < a.deadlineMs;
      if (now >= a.deadlineMs && !crossingUnderway) return { kind: 'fault', reason: _kickFailure(a) };
      return null;
    }

    if (a.descentStartMs === null && extension <= a.peakExtension - GAME.DESCENT_DROP_K) {
      // The descent has begun: from here the rep has its full lower window.
      a.descentStartMs = now;
      a.phaseStartMs = now;
      a.lowerDeadlineMs = now + a.lowerWindowMs;
    }
    if (restGates[a.leg].armed) return { kind: 'clean' };
    if (now >= a.lowerDeadlineMs) return { kind: 'fault', reason: 'lower-timeout' };
    return null;
  }

  function _processBase(roles: RuntimeRoles | null, aspect: number, now: number, elapsed: number) {
    if (!cal) return;
    while (baseIdx < baseSchedule.length && baseSchedule[baseIdx].timeMs <= elapsed) {
      if (activeBase && !activeBase.resolved) _retire(activeBase, 'base', now);
      _activateBase(baseIdx, now);
      baseIdx++;
    }
    const a = activeBase;
    if (!a || a.resolved) return;
    const r = _step(a, roles, aspect, now, GAME.LOWER_WINDOW_MS);
    if (r?.kind === 'clean') _resolveBaseClean(a, now);
    else if (r?.kind === 'fault') _resolveBaseFault(a, now, r.reason);
    else if (r?.kind === 'reached') { _settleTrailingOnReach(now); eventBus?.emit('repStage', { cueId: `base-${a.idx}`, stage: 'lower' }); }
  }

  function _activateBaisakhi(idx: number, now: number) {
    const s = baisakhiSchedule[idx];
    const leg = _legForIndex(GAME.BASE_KICK_COUNT + idx);
    activeBaisakhi = {
      idx, leg, startMs: now, deadlineMs: now + s.windowMs, phase: 'KICK', phaseStartMs: now, lowerDeadlineMs: 0, lowerWindowMs: 0, descentStartMs: null, resolved: false,
      cueElapsedMs: now - startTime, peakExtension: 0, reachedSinceMs: null, lastSeenMs: now,
      restSeen: restGates[leg].armed,
    };
    sfxMarkAppear();
    eventBus?.emit('cue', { cueId: `baisakhi-${idx}`, calledSide: leg, windowMs: s.windowMs });
    eventBus?.emit('sideCalled', { side: leg });
  }

  function _resolveBaisakhiClean(a: ActiveKick, now: number) {
    baisakhiBeatKicksCompleted++;
    sfxKickScored();
    lastResolveMs = now;
    a.resolved = true;
    _logRep('baisakhi', a, now, 'clean');
    eventBus?.emit('repScored', { cueId: `baisakhi-${a.idx}`, peakValue: a.peakExtension });
  }

  function _resolveBaisakhiFault(a: ActiveKick, now: number, reason: RepFaultReason) {
    a.resolved = true;
    _logRep('baisakhi', a, now, 'fault', reason);
    eventBus?.emit('repMissed', { cueId: `baisakhi-${a.idx}`, reason });
  }

  function _processBaisakhi(roles: RuntimeRoles | null, aspect: number, now: number, elapsed: number) {
    if (!cal || mode !== 'baisakhi') return;
    while (baisakhiIdx < baisakhiSchedule.length && baisakhiSchedule[baisakhiIdx].timeMs <= elapsed) {
      if (activeBaisakhi && !activeBaisakhi.resolved) _retire(activeBaisakhi, 'baisakhi', now);
      _activateBaisakhi(baisakhiIdx, now);
      baisakhiIdx++;
    }
    const a = activeBaisakhi;
    if (a && !a.resolved) {
      const r = _step(a, roles, aspect, now, GAME.BAISAKHI_LOWER_WINDOW_MS);
      if (r?.kind === 'clean') _resolveBaisakhiClean(a, now);
      else if (r?.kind === 'fault') _resolveBaisakhiFault(a, now, r.reason);
      else if (r?.kind === 'reached') { _settleTrailingOnReach(now); eventBus?.emit('repStage', { cueId: `baisakhi-${a.idx}`, stage: 'lower' }); }
    }
    if (baisakhiIdx >= baisakhiSchedule.length && (!activeBaisakhi || activeBaisakhi.resolved)) {
      mode = 'idle';
      eventBus?.emit('specialEnd', { specialId: 'baisakhi-beat' });
    }
  }

  // ── A rep that spans a cue boundary ──────────────────────────────────
  // The next cue (or the 0:20 special start) ends the rep's KICK window if it
  // never got there. A rep that DID reach the top and is still lowering is not
  // cut off: it moves to `trailing` and finishes on its own lower window, judged
  // on its merits (lowered => credited once; never lowered => a fault). It used
  // to be credited on the spot without checking it had lowered at all (base
  // round), or faulted while its own window was still open (the 0:20 trigger).

  function _faultRep(m: 'base' | 'baisakhi', a: ActiveKick, now: number, reason: RepFaultReason) {
    if (m === 'base') _resolveBaseFault(a, now, reason); else _resolveBaisakhiFault(a, now, reason);
  }
  function _cleanRep(m: 'base' | 'baisakhi', a: ActiveKick, now: number) {
    if (m === 'base') _resolveBaseClean(a, now); else _resolveBaisakhiClean(a, now);
  }

  function _closeTrailing(now: number, reason: RepFaultReason) {
    if (!trailing) return;
    const { rep, mode: m } = trailing;
    trailing = null;
    if (!rep.resolved) _faultRep(m, rep, now, reason);
  }

  /** A newer rep has reached the top: the one slot for a trailing rep is needed,
   *  so the older one resolves NOW on its merits — lowered => credited, not
   *  lowered => lower-timeout. (A reach needs the leg back at rest, and back at
   *  rest is what credits a trailing rep, so in practice it is already closed;
   *  this makes the rule hold at any frame rate.) */
  function _settleTrailingOnReach(now: number) {
    if (!trailing) return;
    const { rep, mode: m } = trailing;
    trailing = null;
    if (rep.resolved) return;
    if (restGates[rep.leg].armed) _cleanRep(m, rep, now); else _faultRep(m, rep, now, 'lower-timeout');
  }

  function _retire(a: ActiveKick, m: 'base' | 'baisakhi', now: number) {
    if (a.phase !== 'LOWER') {
      // The cue window IS the gap to the next cue, so the window has normally run out
      // at the very moment the next cue retires it: that is a timeout, not a pre-emption.
      _faultRep(m, a, now, !a.restSeen ? 'not-returned-to-rest' : now + GAME.WINDOW_END_SLACK_MS >= a.deadlineMs ? 'kick-timeout' : 'preempted-kick');
      return;
    }
    // Only one rep can be trailing; an older one still open when a newer one
    // needs the slot has had its whole window and ran out of it.
    _closeTrailing(now, 'lower-timeout');
    trailing = { rep: a, mode: m };
  }

  function _stepTrailing(roles: RuntimeRoles | null, aspect: number, now: number) {
    if (!trailing) return;
    const { rep, mode: m } = trailing;
    const r = _step(rep, roles, aspect, now, m === 'base' ? GAME.LOWER_WINDOW_MS : GAME.BAISAKHI_LOWER_WINDOW_MS);
    if (r?.kind === 'clean') { trailing = null; _cleanRep(m, rep, now); }
    else if (r?.kind === 'fault') { trailing = null; _faultRep(m, rep, now, r.reason); }
  }

  // The round ended with a rep still open (only reachable when blind time kept
  // pushing its deadline out). Close it in the log so the tally, the log and the
  // score agree instead of the rep silently vanishing.
  function _closeOpenReps(now: number) {
    if (activeBase && !activeBase.resolved) _resolveBaseFault(activeBase, now, 'round-ended');
    if (activeBaisakhi && !activeBaisakhi.resolved) _resolveBaisakhiFault(activeBaisakhi, now, 'round-ended');
    _closeTrailing(now, 'round-ended');
  }

  function _getRawData(): RawGameData {
    const baseScore = Math.max(0, Math.min(GAME.BASE_KICK_COUNT * GAME.PTS_BASE, cleanKicksCompleted * GAME.PTS_BASE));
    const bonusScore = dholBeatsCollected * GAME.PTS_BEAT + baisakhiBeatKicksCompleted * GAME.PTS_BAISAKHI;
    return {
      cleanKicksCompleted, kicksIncomplete,
      dholBeatsCollected, baisakhiBeatKicksCompleted,
      creditedRepsTotal: creditedRepsTotal({ cleanKicksCompleted, baisakhiBeatKicksCompleted }),
      repOpportunitiesTotal: REP_OPPORTUNITIES_TOTAL,
      longestCleanStreak, consecutiveMissedBeatWindows: longestWindowMissRun,
      baseScore, bonusScore,
      repLog: [...repLog],
    };
  }

  function _endGame(now: number) {
    _closeOpenReps(now);
    running = false;
    unregisterPausableActivity(engine);
    callbacks.stopDetectionLoop();
    cancelAllSpeech();
    playCompleteChime();
    speak('The dhol settles. A clean kickback, sharp and true.', 'high');
    eventBus?.emit('gameEnd', { totalMs: GAME.DURATION_MS });
    callbacks.onComplete(_getRawData());
  }

  function _onFrame(lm: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!running || !cal) return;

    framingProbe.sample(performance.now(), !!lm && lm.length > 0);
    if (clock.isPaused()) return;

    const now = clock.nowMs();
    const elapsed = now - startTime;
    const aspect = w / h;

    if (elapsed >= GAME.DURATION_MS) { _endGame(now); return; }

    if (!lm && !isPoseLost) { isPoseLost = true; callbacks.onPoseLost(true); eventBus?.emit('poseQuality', { visible: false }); }
    else if (lm && isPoseLost) { isPoseLost = false; callbacks.onPoseLost(false); eventBus?.emit('poseQuality', { visible: true }); }

    const phaseIndex = elapsed < 10000 ? 0 : elapsed < 20000 ? 1 : 2;
    if (phaseIndex !== lastPhaseIndex) {
      lastPhaseIndex = phaseIndex;
      eventBus?.emit('phaseChanged', { phaseIndex });
    }

    ctx.clearRect(0, 0, w, h);

    let roles: RuntimeRoles | null = null;
    if (lm) {
      drawSkeleton(lm, ctx, w, h);
      const labelled = _getRoles(lm);
      // Told apart by continuity: a few frames of swapped LEFT/RIGHT labels must not credit
      // the wrong leg or drop the rep (see PairIdentity).
      let rawRoles: RuntimeRoles | null = labelled;
      if (labelled) {
        const r = kneeIdentity.resolve(
          { x: labelled.leftKnee.x * aspect, y: labelled.leftKnee.y },
          { x: labelled.rightKnee.x * aspect, y: labelled.rightKnee.y },
        );
        kneesSwapped = r.swapped;
        rawRoles = r.swapped
          ? {
            leftHip: labelled.rightHip, rightHip: labelled.leftHip,
            leftKnee: labelled.rightKnee, rightKnee: labelled.leftKnee,
          }
          : labelled;
      }
      if (rawRoles) {
        // The stream's own jitter, read from the UNSMOOTHED landmarks.
        for (const leg of ['LEFT', 'RIGHT'] as const) {
          const raw = _legLandmarks(rawRoles, leg);
          legNoise[leg].push(_extension(raw.hip, raw.knee, aspect), now);
        }
        if (!limbEma.primed) {
          limbEma.lHipX = rawRoles.leftHip.x; limbEma.lHipY = rawRoles.leftHip.y;
          limbEma.rHipX = rawRoles.rightHip.x; limbEma.rHipY = rawRoles.rightHip.y;
          limbEma.lKneeX = rawRoles.leftKnee.x; limbEma.lKneeY = rawRoles.leftKnee.y;
          limbEma.rKneeX = rawRoles.rightKnee.x; limbEma.rKneeY = rawRoles.rightKnee.y;
          limbEma.primed = true;
          lastEmaMs = now;
        } else {
          // Rate-aware weight (lib/game/smoothing.ts): unchanged at >= 30 fps,
          // less lag below it, so a slow device does not smear a quick rep.
          const a = emaAlpha(GAME.EMA_LIMB, now - lastEmaMs);
          lastEmaMs = now;
          limbEma.lHipX = a * rawRoles.leftHip.x + (1 - a) * limbEma.lHipX;
          limbEma.lHipY = a * rawRoles.leftHip.y + (1 - a) * limbEma.lHipY;
          limbEma.rHipX = a * rawRoles.rightHip.x + (1 - a) * limbEma.rHipX;
          limbEma.rHipY = a * rawRoles.rightHip.y + (1 - a) * limbEma.rHipY;
          limbEma.lKneeX = a * rawRoles.leftKnee.x + (1 - a) * limbEma.lKneeX;
          limbEma.lKneeY = a * rawRoles.leftKnee.y + (1 - a) * limbEma.lKneeY;
          limbEma.rKneeX = a * rawRoles.rightKnee.x + (1 - a) * limbEma.rKneeX;
          limbEma.rKneeY = a * rawRoles.rightKnee.y + (1 - a) * limbEma.rKneeY;
        }
        roles = {
          leftHip: { ...rawRoles.leftHip, x: limbEma.lHipX, y: limbEma.lHipY },
          rightHip: { ...rawRoles.rightHip, x: limbEma.rHipX, y: limbEma.rHipY },
          leftKnee: { ...rawRoles.leftKnee, x: limbEma.lKneeX, y: limbEma.lKneeY },
          rightKnee: { ...rawRoles.rightKnee, x: limbEma.rKneeX, y: limbEma.rKneeY },
        };

        // Display-only sway reminder (Section 5.8, GAME.SWAY_* above) —
        // reads roles/cal that are already computed for the real gate,
        // writes only to the throttle timestamp and the event bus. Never
        // read by _processBase/_processBaisakhi/_extension.
        if (cal && eventBus) {
          const hipMidX = (roles.leftHip.x + roles.rightHip.x) / 2;
          const hipMidY = (roles.leftHip.y + roles.rightHip.y) / 2;
          const drift = Math.hypot((hipMidX - cal.hipMid.x) * aspect, hipMidY - cal.hipMid.y) / cal.thighLen;
          if (drift > GAME.SWAY_DRIFT_K && now - lastSwayEmitMs >= GAME.SWAY_MIN_INTERVAL_MS) {
            lastSwayEmitMs = now;
            eventBus.emit('swayWarning', { magnitude: drift });
          }
        }
      }
    }

    // Both legs' rest gates read every sighted frame, cued leg or not — so a leg
    // that comes back to rest BETWEEN its cues is seen doing it.
    if (roles) {
      for (const leg of ['LEFT', 'RIGHT'] as const) {
        const { hip, knee } = _legLandmarks(roles, leg);
        restGates[leg].update(_extension(hip, knee, aspect), now);
      }
    } else {
      restGates.LEFT.blind();
      restGates.RIGHT.blind();
    }

    // Baisakhi Beat trigger — unconditional, evaluated exactly once at 0:20.
    if (!baisakhiChecked && elapsed >= GAME.BAISAKHI_BEAT_START_MS) {
      baisakhiChecked = true;
      // The base schedule's own end-of-round buffer (BAISAKHI_BEAT_START_MS -
      // 1500) can still have the very last base kick lowering when this
      // unconditional trigger fires. Same rule as the inter-kick pre-emption
      // in _processBase: a rep already in LOWER keeps its own lower window and
      // is judged on its merits (see _retire), not cut off.
      if (activeBase && !activeBase.resolved) _retire(activeBase, 'base', now);
      mode = 'baisakhi';
      baisakhiFlashStartMs = now;
      sfxBaisakhiBeatStart();
      speak('The dhol builds! Kick back fast — the Baisakhi Beat is here!', 'high');
      eventBus?.emit('specialStart', { specialId: 'baisakhi-beat', durationMs: GAME.BAISAKHI_BEAT_END_MS - GAME.BAISAKHI_BEAT_START_MS });
    }

    const activeKick = mode === 'baisakhi' ? activeBaisakhi : mode === 'base' ? activeBase : null;

    if (mode === 'base') {
      _processBase(roles, aspect, now, elapsed);
    } else if (mode === 'baisakhi') {
      _processBaisakhi(roles, aspect, now, elapsed);
    }
    _stepTrailing(roles, aspect, now);

    // Read-only, for the Joint Focus range gauge (Section 6) via HUDState —
    // the SAME `kickFrac` already computed for drawKickIndicator below,
    // just also surfaced to the React overlay. Never fed back into scoring.
    let liveRangeFrac: number | null = null;
    let activeLegForHud: 'LEFT' | 'RIGHT' | null = null;
    let leanSignalNow = false;
    let restHint = false;
    let wrongLegSignalNow = false;

    if (activeKick && !activeKick.resolved && cal && roles) {
      const deadline = activeKick.phase === 'KICK' ? activeKick.deadlineMs : activeKick.lowerDeadlineMs;
      const windowFrac = Math.max(0, 1 - (now - activeKick.phaseStartMs) / Math.max(1, deadline - activeKick.phaseStartMs));
      const flashAlpha = now - lastResolveMs < 250 ? Math.max(0, 1 - (now - lastResolveMs) / 250) : 0;
      const { hip, knee } = _legLandmarks(roles, activeKick.leg);
      const mark = _markPos(hip, activeKick.leg, aspect);
      if (!callbacks.orbsActive) drawKickMark(ctx, w, h, mark.x, mark.y, cal.markRadius, activeKick.phase, windowFrac, flashAlpha);

      const extension = _extension(hip, knee, aspect);
      const leaningNow = activeKick.phase === 'KICK' && _leaning(roles, activeKick.leg, aspect, now);
      leanSignalNow = leaningNow;
      // Wrong-leg: the leg that was NOT called is the one that got to the marker
      // while the called leg did not. Display only (red word "Use your X leg").
      if (activeKick.phase === 'KICK') {
        const other = _legLandmarks(roles, activeKick.leg === 'LEFT' ? 'RIGHT' : 'LEFT');
        wrongLegSignalNow = extension < GAME.EXTENSION_TARGET_K && _extension(other.hip, other.knee, aspect) >= GAME.EXTENSION_TARGET_K;
      }
      const kickFrac = leaningNow ? 0 : Math.max(0, Math.min(1, extension / GAME.EXTENSION_TARGET_K));
      const reached = !leaningNow && extension >= GAME.EXTENSION_TARGET_K;
      drawKickIndicator(ctx, w, h, hip.x, hip.y, kickFrac, reached);
      liveRangeFrac = kickFrac;
      activeLegForHud = activeKick.leg;
      // Display-only: still waiting for this leg to come all the way back down.
      restHint = activeKick.phase === 'KICK' && !activeKick.restSeen
        && now - activeKick.startMs >= GAME.REST_HINT_DELAY_MS;
    }

    _signal('lean', leanSignalNow);
    _signal('wrong-leg', wrongLegSignalNow);

    const baisakhiFade = baisakhiFlashStartMs > 0 ? Math.max(0, 1 - (now - baisakhiFlashStartMs) / GAME.BAISAKHI_FLASH_MS) : 0;
    if (baisakhiFade > 0) drawBaisakhiBeatFlash(ctx, w, h, baisakhiFade);

    drawDholBeatTallyHUD(ctx, w, dholBeatsCollected, REACHABLE_DHOL_BEATS);
    const credited = creditedRepsTotal({ cleanKicksCompleted, baisakhiBeatKicksCompleted });
    const kickLabel = mode === 'baisakhi' || (mode === 'idle' && elapsed < GAME.BAISAKHI_BEAT_END_MS)
      ? `Baisakhi Beat · ${baisakhiBeatKicksCompleted}/${GAME.BAISAKHI_KICK_COUNT}`
      // The credited count -- the SAME counter as the HUD tally and the score -- not the
      // number of cues resolved, which read as success after a missed rep.
      : `Kicks ${credited}/${REP_OPPORTUNITIES_TOTAL}`;
    drawKickProgressLabel(ctx, w, h, kickLabel);

    callbacks.onHUDUpdate({
      timerText: Math.max(0, Math.ceil((GAME.DURATION_MS - elapsed) / 1000)) + 's',
      kicksText: `${credited}/${REP_OPPORTUNITIES_TOTAL}`,
      streakText: `${cleanStreak}`,
      beatsText: `${dholBeatsCollected}/${REACHABLE_DHOL_BEATS}`,
      baisakhiBeatActive: mode === 'baisakhi',
      remainingMs: Math.max(0, GAME.DURATION_MS - elapsed),
      countValue: credited,
      countTotal: REP_OPPORTUNITIES_TOTAL,
      streakLit: cleanStreak % GAME.STREAK_WINDOW,
      streakSize: GAME.STREAK_WINDOW,
      bonusCount: dholBeatsCollected,
      liveRangeFrac,
      activeLeg: activeLegForHud,
      restHint,
      kneesSwapped,
    });
  }

  const engine: ActivityEngine = {
    startGame(calData: CalibrationData) {
      if (running) return; // G4: a double-tap on Start must start once
      running = true;
      clock.start();
      framingProbe.reset();
      startTime = clock.nowMs();
      registerPausableActivity(engine);
      cal = calData;
      _resetState();

      callbacks.onHUDUpdate({
        timerText: `${Math.ceil(GAME.DURATION_MS / 1000)}s`, kicksText: `0/${REP_OPPORTUNITIES_TOTAL}`,
        streakText: '0', beatsText: `0/${REACHABLE_DHOL_BEATS}`, baisakhiBeatActive: false,
        remainingMs: GAME.DURATION_MS,
        countValue: 0,
        countTotal: REP_OPPORTUNITIES_TOTAL,
        streakLit: 0,
        streakSize: GAME.STREAK_WINDOW,
        bonusCount: 0,
        liveRangeFrac: null,
        activeLeg: null,
        restHint: false,
        kneesSwapped: false,
      });

      speak('The dhol is calling. Kick your bent leg back to the mark, side-on, then lower it with control.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop() {
      running = false;
      unregisterPausableActivity(engine);
      callbacks.stopDetectionLoop();
    },

    getRawData() {
      return _getRawData();
    },

    pause() {
      if (!running) return;
      clock.pause();
      cancelAllSpeech();
    },

    resume() {
      if (!running) return;
      clock.resume();
    },

    isPaused() {
      return clock.isPaused();
    },

    framing(): FramingState {
      return framingProbe.state(performance.now());
    },
  };
  return engine;
}
