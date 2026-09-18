// calibration.ts — The Nagada Duel: plank calibration gate (see build spec §4.1)
//
// Player calibrates in a plank position, full body in frame. Gates on
// enough of the 8 shoulder/elbow/wrist/hip landmarks being visible (one full
// side plus the opposite shoulder and hip — the far side is routinely
// partly occluded in a prone pose), the torso-hip-leg line being straight
// (a body-geometry test, not a camera-placement test), and the player
// demonstrating the HANDS (straight-arm) position — the duel always opens
// on the champion's high beat.
//
// Gates B and C are computed from MediaPipe's metric 3D "world landmarks"
// where available, because the plank is viewed with the arm and torso
// pointing away from the camera: a 2D image-space angle or a signed
// image-space vertical offset is foreshortened/sign-flipped by camera
// placement in exactly this pose, which is not a threshold problem — it's
// measuring the wrong quantity. See computePlankStraight / computeHandsHeld.

import { drawSkeleton, drawPlankGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type {
  NormalizedLandmark, WorldLandmark, CalibrationData, CheckItem, FrameCallback, JointCheckItem,
} from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

const CONFIRM_DURATION = 600;
const TIMEOUT_DURATION = 30000;
const VIS_MIN = 0.4;

// Gate C — elbow angle at full extension. 150° in 3D world-landmark space
// means what it says: a straight arm reads close to 180° regardless of
// camera placement, so 150° leaves comfortable margin for a natural,
// not-quite-locked-out arm without letting a genuinely bent one through.
const HAND_ANGLE_MIN = 150;

// Gate C 2D fallback (only used if world landmarks are unavailable this
// frame) — wrist-to-shoulder straight-line distance as a fraction of
// upper-arm + forearm length. 1.0 is geometrically straight; 0.9 tolerates
// landmark jitter and imperfect extension while still rejecting a
// meaningfully bent elbow (a 90° bend gives ~0.71 for equal-length
// segments).
const ARM_STRAIGHT_RATIO_MIN = 0.9;

// Gate B — collinearity of shoulder mid / hip mid / knee-or-ankle mid,
// measured as the interior angle at the hip. A true plank is a straight
// line (180°); 155° tolerates natural body variation while still rejecting
// a clearly sagging or piked hip. Chosen as a starting value — see report
// for what still needs confirming against a real body.
const HIP_STRAIGHT_ANGLE_MIN = 155;

// Read-only, additive (the Joint Focus calibration checklist): per-joint
// visibility, in plain names, independent of the aggregate gates below — so
// the UI can say WHICH joint is hidden.
const JOINT_LABELS: [number, string][] = [
  [11, 'Left shoulder'], [12, 'Right shoulder'],
  [13, 'Left elbow'], [14, 'Right elbow'],
  [15, 'Left wrist'], [16, 'Right wrist'],
  [23, 'Left hip'], [24, 'Right hip'],
];

function _jointChecklist(lm: NormalizedLandmark[] | null): JointCheckItem[] {
  return JOINT_LABELS.map(([idx, jointLabel]) => ({
    jointLabel,
    pass: !!lm && (lm[idx]?.visibility ?? 0) >= VIS_MIN,
  }));
}

function _missingJointNames(lm: NormalizedLandmark[] | null): string[] {
  return _jointChecklist(lm).filter((j) => !j.pass).map((j) => j.jointLabel);
}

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

type Vec2 = { x: number; y: number };
type Vec3 = { x: number; y: number; z: number };

function _dist2d(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function _mid2D(a: Vec2, b: Vec2): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function _angleDeg(A: Vec2, B: Vec2, C: Vec2): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y };
  const v2 = { x: C.x - B.x, y: C.y - B.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag = Math.sqrt((v1.x * v1.x + v1.y * v1.y) * (v2.x * v2.x + v2.y * v2.y));
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
}

function _mid3D(a: Vec3, b: Vec3): Vec3 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

function _angleDeg3D(A: Vec3, B: Vec3, C: Vec3): number {
  const v1 = { x: A.x - B.x, y: A.y - B.y, z: A.z - B.z };
  const v2 = { x: C.x - B.x, y: C.y - B.y, z: C.z - B.z };
  const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z;
  const mag = Math.sqrt(
    (v1.x * v1.x + v1.y * v1.y + v1.z * v1.z) * (v2.x * v2.x + v2.y * v2.y + v2.z * v2.z),
  );
  if (mag < 0.0001) return 180;
  return Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180 / Math.PI;
}

const _visOk = (lm: NormalizedLandmark) => (lm.visibility ?? 0) >= VIS_MIN;

/**
 * Gate A — enough of the body visible to trust a plank reading: both
 * shoulders, both hips, and at least one complete arm (elbow + wrist).
 * Deliberately does not require BOTH arms — a prone plank routinely
 * occludes the far-side elbow/wrist, and a floor that passes on nobody is
 * as broken as one that passes on anybody.
 */
export function computeBodyVisible(lm: NormalizedLandmark[]): boolean {
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14];
  const lw = lm[15], rw = lm[16], lh = lm[23], rh = lm[24];
  const coreVisible = _visOk(ls) && _visOk(rs) && _visOk(lh) && _visOk(rh);
  const leftArm = _visOk(le) && _visOk(lw);
  const rightArm = _visOk(re) && _visOk(rw);
  return coreVisible && (leftArm || rightArm);
}

/**
 * Gate B — shoulder/hip/knee(-or-ankle) collinearity, i.e. whether the body
 * is actually a straight line, rather than the old "are shoulders lower in
 * the picture than hips" test (a statement about camera placement that a
 * side-on or overhead phone can never satisfy). Uses world landmarks — a
 * metric 3D angle is the same number no matter which way the camera faces
 * the plank. Falls back to a 2D image-space collinearity angle only if
 * world landmarks are unavailable; still direction-agnostic, just not as
 * placement-proof as the 3D version.
 */
export function computePlankStraight(
  lm: NormalizedLandmark[],
  worldLm: WorldLandmark[] | null,
): boolean {
  const ls = lm[11], rs = lm[12], lh = lm[23], rh = lm[24];
  const lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (!_visOk(ls) || !_visOk(rs) || !_visOk(lh) || !_visOk(rh)) return false;

  const kneesVisible = _visOk(lk) && _visOk(rk);
  const anklesVisible = _visOk(la) && _visOk(ra);
  if (!kneesVisible && !anklesVisible) return false;

  const haveWorld = !!worldLm && worldLm.length >= 33;
  if (haveWorld && worldLm) {
    const shoulderMid = _mid3D(worldLm[11], worldLm[12]);
    const hipMid = _mid3D(worldLm[23], worldLm[24]);
    const farMid = kneesVisible ? _mid3D(worldLm[25], worldLm[26]) : _mid3D(worldLm[27], worldLm[28]);
    return _angleDeg3D(shoulderMid, hipMid, farMid) >= HIP_STRAIGHT_ANGLE_MIN;
  }

  const shoulderMid2D = _mid2D(ls, rs);
  const hipMid2D = _mid2D(lh, rh);
  const farMid2D = kneesVisible ? _mid2D(lk, rk) : _mid2D(la, ra);
  return _angleDeg(shoulderMid2D, hipMid2D, farMid2D) >= HIP_STRAIGHT_ANGLE_MIN;
}

/**
 * Gate C — elbow(s) at full extension. Uses the 3D world-landmark angle,
 * which isn't compressed by the upper arm pointing away from the camera
 * the way a 2D image-space angle is. Only checks whichever arm(s) are
 * visible per Gate A (so a genuinely occluded far arm can't fail a gate it
 * was never able to satisfy); if world landmarks are unavailable, falls
 * back to a foreshortening-tolerant wrist-to-shoulder/limb-length ratio
 * rather than the 2D angle that caused the original bug.
 */
export function computeHandsHeld(
  lm: NormalizedLandmark[],
  worldLm: WorldLandmark[] | null,
): boolean {
  const ls = lm[11], rs = lm[12], le = lm[13], re = lm[14], lw = lm[15], rw = lm[16];
  if (!_visOk(ls) || !_visOk(rs)) return false;

  const leftVisible = _visOk(le) && _visOk(lw);
  const rightVisible = _visOk(re) && _visOk(rw);
  if (!leftVisible && !rightVisible) return false;

  const haveWorld = !!worldLm && worldLm.length >= 33;

  const sideStraight = (side: 'left' | 'right'): boolean => {
    if (haveWorld && worldLm) {
      const s = side === 'left' ? worldLm[11] : worldLm[12];
      const e = side === 'left' ? worldLm[13] : worldLm[14];
      const wr = side === 'left' ? worldLm[15] : worldLm[16];
      return _angleDeg3D(s, e, wr) >= HAND_ANGLE_MIN;
    }
    const s = side === 'left' ? ls : rs;
    const e = side === 'left' ? le : re;
    const wr = side === 'left' ? lw : rw;
    const total = _dist2d(s, e) + _dist2d(e, wr);
    if (total < 0.0001) return false;
    return _dist2d(s, wr) / total >= ARM_STRAIGHT_RATIO_MIN;
  };

  const leftOk = leftVisible ? sideStraight('left') : true;
  const rightOk = rightVisible ? sideStraight('right') : true;
  return leftOk && rightOk;
}

export function createCalibrationEngine(
  callbacks: CalibrationCallbacks, eventBus?: GameEventBus,
): CalibrationEngine {
  let calibrating      = false;
  let calibStartTime   = 0;
  let holdStartTime    = 0;
  let isHolding        = false;
  let risingTonePlayed = false;

  function _onFrame(
    landmarks: NormalizedLandmark[] | null,
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    worldLandmarks: WorldLandmark[] | null,
  ): void {
    if (!calibrating) return;

    const now     = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawPlankGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you');
      callbacks.onMessageUpdate('Get your full body in frame, in a plank position');
      callbacks.onChecklistUpdate([
        { label: 'Full body in frame',      pass: false },
        { label: 'Straight body line',      pass: false },
        { label: 'Starting in HANDS position', pass: false },
      ]);
      callbacks.onJointChecklistUpdate?.(_jointChecklist(null));
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const bodyVisible = computeBodyVisible(landmarks);
    const straightLine = bodyVisible ? computePlankStraight(landmarks, worldLandmarks) : false;
    const handsHeld = bodyVisible ? computeHandsHeld(landmarks, worldLandmarks) : false;

    const allPassed = bodyVisible && straightLine && handsHeld;

    let msg: string;
    if (!bodyVisible) {
      const missing = _missingJointNames(landmarks);
      msg = missing.length > 0
        ? `Can't see your ${missing.join(', ').toLowerCase()} — shift so your shoulders, elbows, wrists and hips are all in frame`
        : 'Get your shoulders, elbows, wrists and hips all in frame';
    } else if (!straightLine) {
      msg = 'Line your body up so the camera sees the full plank, head to feet';
    } else if (!handsHeld) {
      msg = 'Start in the HANDS position — arms straight, wrists under shoulders';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Full body in frame',         pass: bodyVisible },
      { label: 'Straight body line',         pass: straightLine },
      { label: 'Starting in HANDS position', pass: handsHeld },
    ]);
    callbacks.onJointChecklistUpdate?.(_jointChecklist(landmarks));

    if (allPassed) {
      if (!isHolding) {
        holdStartTime    = now;
        isHolding        = true;
        risingTonePlayed = false;
      }
      if (!risingTonePlayed) {
        playRisingTone(CONFIRM_DURATION);
        risingTonePlayed = true;
      }
      const frac = Math.min(1, (now - holdStartTime) / CONFIRM_DURATION);
      callbacks.onProgressUpdate(frac);
      eventBus?.emit('calibrationProgress', { fraction: frac });
      if (now - holdStartTime >= CONFIRM_DURATION) {
        _calibSuccess(landmarks);
      }
    } else {
      holdStartTime    = 0;
      isHolding        = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
    }
  }

  function _calibSuccess(landmarks: NormalizedLandmark[]): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const ls = landmarks[11], rs = landmarks[12];
    const lh = landmarks[23], rh = landmarks[24];

    const data: CalibrationData = {
      shoulderWidth: Math.abs(ls.x - rs.x),
      hipY:          (lh.y + rh.y) / 2,
      timestamp:     Date.now(),
    };

    playCalibrationBeep();
    callbacks.onComplete(data);
  }

  return {
    start(): void {
      calibrating      = true;
      calibStartTime   = performance.now();
      holdStartTime    = 0;
      isHolding        = false;
      risingTonePlayed = false;

      const msg = 'Get into a plank — full body in frame, arms straight';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onJointChecklistUpdate?.([]);
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      callbacks.onTimerUpdate('');
      speak('Get into a plank position with your full body visible, starting on straight arms. Then hold still to begin the duel.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
