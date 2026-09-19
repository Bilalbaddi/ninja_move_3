// calibration.ts — The Kabaddi Raiders of Haryana: supine, side-on calibration gate
// (see build spec §4.1)
//
// Player calibrates lying on their back, hips and knees tracked. The key
// measurement — hip-curl distance, knees-to-chest travel — reads far more
// reliably from a side-on camera view than a front-facing one (build spec's
// Ground Rule 1, same convention as The Zanskar Ice Crossing and The
// Mallakhamb Pole), so the instruction copy explicitly asks for a side-on
// framing, lying down.

import { drawSkeleton, drawSupineGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles, JointCheckItem } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';
import { HoldTracker, PointAverager, PointSmoother, type Pt } from '@/lib/game/calibration-hold';

const GAME = {
  VIS_MIN: 0.4,
  LYING_FLAT_TOL_K: 0.14,   // |shoulderMidY - hipMidY| must stay within this fraction of torsoLen
  TUCK_REACH_K: 0.35,       // targetKneeY reach, as a fraction of thighLen (Prompt D-bis R2: was 0.45)
  // lowerToleranceY, as a fraction of thighLen. Scaled with TUCK_REACH_K: asin(0.115) / asin(0.35)
  // is the same 0.32 share of the target that asin(0.15) / asin(0.45) was.
  LOWER_TOL_K: 0.115,
  // The bent-knee daylight the setup gate asks for. A calibration acceptance number, not a
  // rep-return tolerance: it stays where it was when LOWER_TOL_K moved with the target.
  KNEES_BENT_MIN_K: 0.15,
  // Floor on the marker's reach (frame fractions) for a very small body in frame. Scaled with
  // TUCK_REACH_K (0.04 x 0.35 / 0.45) so it binds for the same thigh lengths as before.
  MIN_TUCK_REACH: 0.03,
  SHOULDER_LIFT_TOL_K: 0.12, // shoulderLiftTol, as a fraction of torsoLen
  MARK_RADIUS_K: 0.5,
};

/** The calibrated marker reach and return tolerance, as fractions of thigh length. Exported so
 *  the test fixtures follow the constants instead of retyping them. */
export const TUCK_REACH_K = GAME.TUCK_REACH_K;
export const LOWER_TOL_K = GAME.LOWER_TOL_K;
export const MIN_TUCK_REACH = GAME.MIN_TUCK_REACH;

/**
 * The setup asks the patient to lie on their back with their KNEES BENT, and
 * the round's whole signal is the angle the thigh sweeps up from that resting
 * bend (see activity.ts's _thighAngle). Without checking it, the gate passed
 * anyone lying flat and level — including face DOWN, where the thighs lie
 * along the mat and the shins fold up behind, which reads identically to
 * supine on a shoulder/hip line alone.
 *
 * Derived, not invented: asin(0.15) was the very angle the round itself called
 * "back at rest" when this gate was written, so requiring at least that much bend asks
 * for nothing more than one tolerance's worth of daylight under the knees. About 8.6
 * degrees — a token bend, not a position to hold.
 */
const KNEES_BENT_MIN_RAD = Math.asin(GAME.KNEES_BENT_MIN_K);

const CONFIRM_DURATION = 700;
const TIMEOUT_DURATION = 30000;
// How long the checks may keep failing (about four frames at 30 fps) before a
// hold under way is abandoned. A
// noisy camera fails a marginal check on the odd frame; that must cost one
// frame, not the whole hold (see lib/game/calibration-hold.ts). A pose that is
// genuinely wrong fails for far longer than this and still resets.
const FAIL_GRACE_MS = 150;
// If the detection loop stops delivering frames at all (a stalled camera, a
// backgrounded tab), the per-frame timeout can never run. This wall-clock
// backstop fires just after it would have, so calibration ALWAYS resolves:
// completes, or times out to the setup tip and Retry.
const BACKSTOP_SLACK_MS = 1500;

type RoleKey = 'ls' | 'rs' | 'lh' | 'rh' | 'lk' | 'rk' | 'la' | 'ra';

export interface CalibrationCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop:  () => void;
  onMessageUpdate:    (msg: string) => void;
  onChecklistUpdate:  (items: CheckItem[]) => void;
  onProgressUpdate:   (frac: number) => void;
  onTimerUpdate:      (text: string) => void;
  onTimeout:          () => void;
  onComplete:         (data: CalibrationData) => void;
  /** Read-only, additive (the Joint Focus calibration checklist): per-joint
   *  visibility, alongside the existing aggregate `onChecklistUpdate`.
   *  Optional so this stays backward-compatible with any caller that doesn't
   *  supply it. Never affects whether calibration passes. */
  onJointChecklistUpdate?: (items: JointCheckItem[]) => void;
}

export interface CalibrationEngine {
  start: () => void;
  stop:  () => void;
}

// MediaPipe normalises x by frame width and y by frame height. On a 16:9
// feed those are different units — a physical length lying mostly along x
// (as the torso/thigh do here, side-on) reads smaller than the same length
// lying along y. `aspect` (frameWidth / frameHeight) rescales the x delta
// into y-normalised units so the result is comparable to a y-only threshold.
function _dist2d(a: { x: number; y: number }, b: { x: number; y: number }, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

/** The frozen floor frame: the unit vector along the mat from shoulders to
 *  hips, and the unit normal pointing up out of it (see CalibrationData). */
function _floorFrame(shoulderMid: { x: number; y: number }, hipMid: { x: number; y: number }, aspect: number) {
  const fx = (hipMid.x - shoulderMid.x) * aspect;
  const fy = hipMid.y - shoulderMid.y;
  const flen = Math.hypot(fx, fy);
  let floorFwd = { x: 1, y: 0 };
  let floorUp = { x: 0, y: -1 }; // image y grows downward, so -1 is "up off the mat"
  if (flen > 1e-6) {
    let nx = -fy / flen;
    let ny = fx / flen;
    // Of the two normals, take the one pointing up out of the image.
    if (ny > 0) { nx = -nx; ny = -ny; }
    // A body lying along the image vertical would leave this ambiguous; fall
    // back to plain image-up rather than pick a coin-flip normal.
    if (Math.abs(ny) > 1e-6) { floorUp = { x: nx, y: ny }; floorFwd = { x: fx / flen, y: fy / flen }; }
  }
  return { floorFwd, floorUp };
}

/** The thigh's angle above that floor line, in radians — the same quantity
 *  activity.ts's `_thighAngle` reads every frame during the round. */
function _thighAngleAboveFloor(
  shoulderMid: { x: number; y: number }, hipMid: { x: number; y: number },
  kneeMid: { x: number; y: number }, aspect: number,
): number {
  const { floorFwd, floorUp } = _floorFrame(shoulderMid, hipMid, aspect);
  const vx = (kneeMid.x - hipMid.x) * aspect;
  const vy = kneeMid.y - hipMid.y;
  return Math.atan2(vx * floorUp.x + vy * floorUp.y, vx * floorFwd.x + vy * floorFwd.y);
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  const lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  // Ankles are NOT part of the gate: lying side-on they pass behind the far
  // leg during the tuck, which is why activity.ts's RuntimeRoles excludes
  // them too. They are still captured for ankleMid when available.
  if (![ls, rs, lh, rh, lk, rk].every(vis)) return null;
  return {
    leftShoulder: ls, rightShoulder: rs, leftHip: lh, rightHip: rh,
    leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra,
  };
}

// Read-only, additive (the Joint Focus calibration checklist): per-joint
// visibility computed straight from raw landmarks, independent of
// `_getRoles`'s all-or-nothing aggregate — so the UI can say WHICH joint is
// hidden, in plain names, even while `_getRoles` returns null. Never read by
// `_onFrame`'s own pass/fail decision. Ankles are deliberately absent: they
// are not part of the gate (see `_getRoles` above), so listing them would
// tell the patient to fix something that is not blocking them.
const JOINT_LABELS: [number, string][] = [
  [11, 'Left shoulder'], [12, 'Right shoulder'],
  [23, 'Left hip'], [24, 'Right hip'],
  [25, 'Left knee'], [26, 'Right knee'],
];

function _jointChecklist(lm: NormalizedLandmark[] | null): JointCheckItem[] {
  return JOINT_LABELS.map(([idx, jointLabel]) => ({
    jointLabel,
    pass: !!lm && (lm[idx]?.visibility ?? 0) >= GAME.VIS_MIN,
  }));
}

/** Names, in plain language, the gated joints the camera cannot currently
 *  see — so a failure message can say "Left knee" instead of "body not
 *  visible". Display only. */
function _missingJointNames(lm: NormalizedLandmark[] | null): string[] {
  return _jointChecklist(lm).filter((j) => !j.pass).map((j) => j.jointLabel);
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks, eventBus?: GameEventBus): CalibrationEngine {
  let calibrating      = false;
  let calibStartTime   = 0;
  let isHolding        = false;
  let risingTonePlayed = false;
  let backstopTimer: ReturnType<typeof setTimeout> | null = null;

  // Noise tolerance: smoothed landmarks for the checks, a hold that survives a
  // brief failing stretch, and baselines averaged over the hold window.
  const smoother = new PointSmoother<RoleKey>();
  const averager = new PointAverager<RoleKey>();
  const hold = new HoldTracker(CONFIRM_DURATION, FAIL_GRACE_MS);

  function _clearBackstop() {
    if (backstopTimer !== null) { clearTimeout(backstopTimer); backstopTimer = null; }
  }
  function _resolveTimeout() {
    if (!calibrating) return;
    calibrating = false;
    _clearBackstop();
    callbacks.stopDetectionLoop();
    callbacks.onTimeout();
    speak('Calibration timed out. Please try again.', 'high');
  }
  function _resetHold() {
    hold.reset(); averager.reset();
    isHolding = false; risingTonePlayed = false;
  }

  const pts = (r: LandmarkRoles): Record<RoleKey, Pt> => ({
    ls: r.leftShoulder, rs: r.rightShoulder, lh: r.leftHip, rh: r.rightHip,
    lk: r.leftKnee, rk: r.rightKnee, la: r.leftAnkle, ra: r.rightAnkle,
  });
  const withPts = (r: LandmarkRoles, q: Record<RoleKey, Pt>): LandmarkRoles => ({
    leftShoulder: { ...r.leftShoulder, ...q.ls }, rightShoulder: { ...r.rightShoulder, ...q.rs },
    leftHip: { ...r.leftHip, ...q.lh }, rightHip: { ...r.rightHip, ...q.rh },
    leftKnee: { ...r.leftKnee, ...q.lk }, rightKnee: { ...r.rightKnee, ...q.rk },
    leftAnkle: { ...r.leftAnkle, ...q.la }, rightAnkle: { ...r.rightAnkle, ...q.ra },
  });

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now     = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawSupineGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) { _resolveTimeout(); return; }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you, side-on');
      callbacks.onMessageUpdate('Lie on your back, side-on to the camera, full body in frame');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame, side-on',      pass: false },
        { label: 'Lying flat on your back, relaxed', pass: false },
        { label: 'Knees bent, feet on the floor',    pass: false },
      ]);
      callbacks.onJointChecklistUpdate?.(_jointChecklist(null));
      const st = hold.update(now, false);
      if (st.broke) { averager.reset(); isHolding = false; risingTonePlayed = false; }
      callbacks.onProgressUpdate(st.frac);
      eventBus?.emit('calibrationProgress', { fraction: st.frac });
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const rawRoles = _getRoles(landmarks);
    const bodyVisible = !!rawRoles;
    // The checks (and the baselines) see time-smoothed positions. A frame whose
    // gated joints are not visible is not smoothed in; it simply fails the check.
    const smoothed = rawRoles ? smoother.update(now, pts(rawRoles)) : null;
    const roles = rawRoles && smoothed ? withPts(rawRoles, smoothed) : null;

    let lyingFlat = false;
    let kneesBent = false;
    const aspect = w / h;

    if (roles) {
      const shoulderMidY = (roles.leftShoulder.y + roles.rightShoulder.y) / 2;
      const hipMidY       = (roles.leftHip.y + roles.rightHip.y) / 2;
      const torsoLen      = _dist2d(
        { x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2, y: shoulderMidY },
        { x: (roles.leftHip.x + roles.rightHip.x) / 2, y: hipMidY },
        aspect,
      );
      lyingFlat = Math.abs(hipMidY - shoulderMidY) < Math.max(0.03, torsoLen * GAME.LYING_FLAT_TOL_K);

      // Knees bent up off the mat, measured the same way the round measures
      // the tuck: the thigh's angle above the shoulder-to-hip floor line.
      const hipMidX = (roles.leftHip.x + roles.rightHip.x) / 2;
      const shoulderMidX = (roles.leftShoulder.x + roles.rightShoulder.x) / 2;
      const kneeMidX = (roles.leftKnee.x + roles.rightKnee.x) / 2;
      const kneeMidY = (roles.leftKnee.y + roles.rightKnee.y) / 2;
      kneesBent = _thighAngleAboveFloor(
        { x: shoulderMidX, y: shoulderMidY }, { x: hipMidX, y: hipMidY },
        { x: kneeMidX, y: kneeMidY }, aspect,
      ) >= KNEES_BENT_MIN_RAD;
    }

    const allPassed = bodyVisible && lyingFlat && kneesBent;

    let msg: string;
    if (!bodyVisible) {
      // Name the body part the camera can't see, rather than a generic
      // "get in frame" — plain names, no left/right jargon.
      const missing = _missingJointNames(landmarks);
      msg = missing.length > 0
        ? `Can't see your ${missing.join(', ').toLowerCase()} — shift so your whole side is in frame`
        : 'Get your shoulders, hips and knees all in frame, side-on';
    } else if (!lyingFlat) {
      msg = 'Lie flat on your back, hips and shoulders level with the floor';
    } else if (!kneesBent) {
      msg = 'Lie on your BACK with your knees bent and feet on the floor';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame, side-on',      pass: bodyVisible },
      { label: 'Lying flat on your back, relaxed', pass: lyingFlat },
      { label: 'Knees bent, feet on the floor',    pass: kneesBent },
    ]);
    callbacks.onJointChecklistUpdate?.(_jointChecklist(landmarks));

    const st = hold.update(now, allPassed && !!roles);
    if (st.broke) { averager.reset(); isHolding = false; risingTonePlayed = false; }
    if (allPassed && smoothed) averager.add(smoothed);
    if (hold.holding) {
      if (!isHolding) {
        isHolding        = true;
        risingTonePlayed = false;
      }
      if (!risingTonePlayed) {
        playRisingTone(CONFIRM_DURATION);
        risingTonePlayed = true;
      }
      callbacks.onProgressUpdate(st.frac);
      eventBus?.emit('calibrationProgress', { fraction: st.frac });
      if (st.done && roles && smoothed) {
        // Baselines are the MEAN over the hold window, not this one frame.
        _calibSuccess(withPts(roles, averager.mean(smoothed)), aspect);
      }
    } else {
      isHolding        = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
    }
  }

  function _calibSuccess(roles: LandmarkRoles, aspect: number): void {
    calibrating = false;
    _clearBackstop();
    callbacks.stopDetectionLoop();

    const shoulderMid = {
      x: (roles.leftShoulder.x + roles.rightShoulder.x) / 2,
      y: (roles.leftShoulder.y + roles.rightShoulder.y) / 2,
    };
    const hipMid = {
      x: (roles.leftHip.x + roles.rightHip.x) / 2,
      y: (roles.leftHip.y + roles.rightHip.y) / 2,
    };
    const kneeMid = {
      x: (roles.leftKnee.x + roles.rightKnee.x) / 2,
      y: (roles.leftKnee.y + roles.rightKnee.y) / 2,
    };
    const ankleMid = {
      x: (roles.leftAnkle.x + roles.rightAnkle.x) / 2,
      y: (roles.leftAnkle.y + roles.rightAnkle.y) / 2,
    };

    const torsoLen = Math.max(0.05, _dist2d(shoulderMid, hipMid, aspect));
    const thighLen = Math.max(0.05, (
      _dist2d(roles.leftHip, roles.leftKnee, aspect) + _dist2d(roles.rightHip, roles.rightKnee, aspect)
    ) / 2);

    const restKneeY     = kneeMid.y;
    const restShoulderY = shoulderMid.y;
    const tuckReach      = Math.max(GAME.MIN_TUCK_REACH, thighLen * GAME.TUCK_REACH_K);

    // ── The floor reference (see CalibrationData.floorUp) ────────────────
    // The shoulder-to-hip line IS the floor when the patient is lying flat on
    // it, and using it rather than the image horizontal means a phone propped
    // at a slight tilt still reads a true floor. Frozen here, once: the live
    // gate must never re-derive it from moving shoulders, or an ab crunch
    // would rotate the reference and fake a tuck.
    const { floorFwd, floorUp } = _floorFrame(shoulderMid, hipMid, aspect);
    const restThighOffset = { x: kneeMid.x - hipMid.x, y: kneeMid.y - hipMid.y };
    const restThighAngle = _thighAngleAboveFloor(shoulderMid, hipMid, kneeMid, aspect);

    const data: CalibrationData = {
      shoulderMid, hipMid, kneeMid, ankleMid,
      torsoLen, thighLen,
      restKneeY, restShoulderY,
      targetKneeY: restKneeY - tuckReach,
      lowerToleranceY: Math.max(0.02, thighLen * GAME.LOWER_TOL_K),
      shoulderLiftTol: Math.max(0.02, torsoLen * GAME.SHOULDER_LIFT_TOL_K),
      markRadius: Math.max(0.03, thighLen * GAME.MARK_RADIUS_K),
      floorUp, floorFwd, restThighOffset, restThighAngle,
      timestamp: Date.now(),
    };

    playCalibrationBeep();
    callbacks.onComplete(data);
  }

  return {
    start(): void {
      calibrating      = true;
      calibStartTime   = performance.now();
      smoother.reset();
      _resetHold();
      _clearBackstop();
      backstopTimer = setTimeout(_resolveTimeout, TIMEOUT_DURATION + BACKSTOP_SLACK_MS);

      const msg = 'Lie on your back, side-on to the camera, full body in frame, legs relaxed';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      callbacks.onTimerUpdate('');
      speak('Lie down on your back, side-on to the camera, full body visible, legs relaxed. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      _clearBackstop();
      callbacks.stopDetectionLoop();
    },
  };
}
