// calibration.ts — The Bhangra Kickback: standing, side-on calibration gate
// (see build spec §1 — "The user calibrates standing with support, hips,
// knees and belly tracked.")
//
// FIX (see FIX_BHANGRA_KICKBACK.md §2 Option A): the game was originally
// front-facing, gating the kickback on vertical knee lift. A bent-leg
// kickback is hip EXTENSION — the knee travels backward, along the camera's
// z axis in a front view, which has no image-plane projection at all. A
// player following the spoken instruction ("kick your bent leg back and
// up") scored zero, forever. Side-on, hip extension is a real, measurable
// horizontal (x) displacement — the same convention already used by The
// Zanskar Ice Crossing, The Mallakhamb Pole and The Kabaddi Raiders of
// Haryana in this repo — so calibration now asks for a side-on stance and
// adds the ankle pair to the tracked landmarks (needed to validate the
// side-on turn; see _sideOnRatio below).
//
// "Belly" is the derived hip midpoint (see types.ts CalibrationData note),
// so it is satisfied by the same hip visibility check rather than a separate
// landmark. "Standing upright" is checked via the hip-to-ankle vertical
// span rather than a shoulder-hip line, for the same build-prompt landmark
// budget reason.

import { drawSkeleton, drawStandingKickbackGhost, drawCalibrationInstruction } from './ui';
import { playCalibrationBeep, playRisingTone, speak } from './audio';
import type { NormalizedLandmark, CalibrationData, CheckItem, FrameCallback, LandmarkRoles, JointCheckItem } from './types';
import type { GameEventBus } from '@/lib/fun/event-bus';

const GAME = {
  VIS_MIN: 0.4,
  MIN_HIP_ANKLE_GAP: 0.20,
  // Side-on validation: viewed from the side, the two anatomical hip
  // landmarks nearly coincide in image x (the body's left-right axis now
  // points into/out of the camera), so hipWidth collapses to a small
  // fraction of thighLen. Front-on, hipWidth is a much larger fraction of
  // thighLen. This ratio is a genuine geometric side-on/front-on
  // discriminator — unlike a static stance's hip-knee x-offset, which
  // carries no reliable facing-direction signal (see types.ts CalibrationData
  // note on facingSign).
  SIDE_ON_MAX_RATIO: 0.45,
  MARK_RADIUS_K: 0.5,
  // Fixed facing convention (see types.ts CalibrationData note): the ghost
  // overlay and instruction copy commit the player to one orientation, so
  // facingSign does not need to be measured per-player.
  DEFAULT_FACING_SIGN: 1 as const,
};

const CONFIRM_DURATION = 700;
const TIMEOUT_DURATION = 30000;

export interface CalibrationCallbacks {
  startDetectionLoop: (cb: FrameCallback) => void;
  stopDetectionLoop: () => void;
  onMessageUpdate: (msg: string) => void;
  onChecklistUpdate: (items: CheckItem[]) => void;
  onProgressUpdate: (frac: number) => void;
  onTimerUpdate: (text: string) => void;
  onTimeout: () => void;
  onComplete: (data: CalibrationData) => void;
  /** Read-only, additive (Section 4's Joint Focus calibration checklist):
   *  per-joint visibility, alongside the existing aggregate `onChecklistUpdate`.
   *  Optional so this stays backward-compatible with any caller that
   *  doesn't supply it. Never affects whether calibration passes. */
  onJointChecklistUpdate?: (items: JointCheckItem[]) => void;
}

export interface CalibrationEngine {
  start: () => void;
  stop: () => void;
}

// MediaPipe normalises x by frame width and y by frame height. On a 16:9
// feed those are different units — a physical length lying partly along x
// reads a different scale than the same length lying along y. `aspect`
// (frameWidth / frameHeight) rescales the x delta into y-normalised units so
// distances are comparable. Same helper as kabaddi-raiders-haryana/calibration.ts.
function _dist2d(a: { x: number; y: number }, b: { x: number; y: number }, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

function _getRoles(lm: NormalizedLandmark[]): LandmarkRoles | null {
  const vis = (l: NormalizedLandmark | undefined) => (l?.visibility ?? 0) >= GAME.VIS_MIN;
  const lh = lm[23], rh = lm[24], lk = lm[25], rk = lm[26], la = lm[27], ra = lm[28];
  if (![lh, rh, lk, rk, la, ra].every(vis)) return null;
  return { leftHip: lh, rightHip: rh, leftKnee: lk, rightKnee: rk, leftAnkle: la, rightAnkle: ra };
}

// Read-only, additive (Section 4's Joint Focus calibration checklist):
// per-joint visibility computed straight from raw landmarks, independent
// of `_getRoles`'s all-or-nothing aggregate — so the UI can say WHICH
// joint is hidden even while `_getRoles` returns null for everyone. Never
// read by `_onFrame`'s own pass/fail decision.
const JOINT_LABELS: [number, string][] = [
  [23, 'Left hip'], [24, 'Right hip'], [25, 'Left knee'],
  [26, 'Right knee'], [27, 'Left ankle'], [28, 'Right ankle'],
];

function _jointChecklist(lm: NormalizedLandmark[] | null): JointCheckItem[] {
  return JOINT_LABELS.map(([idx, jointLabel]) => ({
    jointLabel,
    pass: !!lm && (lm[idx]?.visibility ?? 0) >= GAME.VIS_MIN,
  }));
}

export function createCalibrationEngine(callbacks: CalibrationCallbacks, eventBus?: GameEventBus): CalibrationEngine {
  let calibrating = false;
  let calibStartTime = 0;
  let holdStartTime = 0;
  let isHolding = false;
  let risingTonePlayed = false;

  function _onFrame(landmarks: NormalizedLandmark[] | null, ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (!calibrating) return;

    const now = performance.now();
    const elapsed = now - calibStartTime;

    callbacks.onTimerUpdate((elapsed / 1000).toFixed(0) + 's / 30s');
    drawStandingKickbackGhost(ctx, w, h);

    if (elapsed > TIMEOUT_DURATION) {
      calibrating = false;
      callbacks.stopDetectionLoop();
      callbacks.onTimeout();
      speak('Calibration timed out. Please try again.', 'high');
      return;
    }

    if (!landmarks) {
      drawCalibrationInstruction(ctx, w, h, 'Step back — camera cannot see you, side-on');
      callbacks.onMessageUpdate('Stand side-on so your hips, knees and ankles are all in frame');
      callbacks.onChecklistUpdate([
        { label: 'Hips, knees and ankles in frame, side-on', pass: false },
        { label: 'Turned side-on to the camera', pass: false },
        { label: 'Standing tall and upright', pass: false },
      ]);
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      callbacks.onJointChecklistUpdate?.(_jointChecklist(null));
      holdStartTime = 0; isHolding = false; risingTonePlayed = false;
      return;
    }

    drawSkeleton(landmarks, ctx, w, h);

    const roles = _getRoles(landmarks);
    const bodyVisible = !!roles;
    const aspect = w / h;

    let sideOn = false;
    let upright = false;

    if (roles) {
      const hipMidY = (roles.leftHip.y + roles.rightHip.y) / 2;
      const ankleMidY = (roles.leftAnkle.y + roles.rightAnkle.y) / 2;
      const hipWidth = _dist2d(roles.leftHip, roles.rightHip, aspect);
      const thighLen = (
        _dist2d(roles.leftHip, roles.leftKnee, aspect) + _dist2d(roles.rightHip, roles.rightKnee, aspect)
      ) / 2;
      sideOn = hipWidth <= Math.max(0.03, thighLen * GAME.SIDE_ON_MAX_RATIO);
      // Standard image convention: y grows downward, so an upright standing
      // body has ankles visibly below (larger y than) the hips.
      upright = (ankleMidY - hipMidY) > GAME.MIN_HIP_ANKLE_GAP;
    }

    const allPassed = bodyVisible && sideOn && upright;

    let msg: string;
    if (!bodyVisible) {
      msg = 'Get your hips, knees and ankles all in frame, side-on';
    } else if (!sideOn) {
      msg = 'Turn side-on to the camera, as shown';
    } else if (!upright) {
      msg = 'Stand up tall, side-on to the camera';
    } else {
      msg = 'Hold still…';
    }

    drawCalibrationInstruction(ctx, w, h, msg);
    callbacks.onMessageUpdate(msg);
    callbacks.onChecklistUpdate([
      { label: 'Hips, knees and ankles in frame, side-on', pass: bodyVisible },
      { label: 'Turned side-on to the camera', pass: sideOn },
      { label: 'Standing tall and upright', pass: upright },
    ]);
    callbacks.onJointChecklistUpdate?.(_jointChecklist(landmarks));

    if (allPassed && roles) {
      if (!isHolding) {
        holdStartTime = now;
        isHolding = true;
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
        _calibSuccess(roles, aspect);
      }
    } else {
      holdStartTime = 0;
      isHolding = false;
      risingTonePlayed = false;
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
    }
  }

  function _calibSuccess(roles: LandmarkRoles, aspect: number): void {
    calibrating = false;
    callbacks.stopDetectionLoop();

    const hipMid = {
      x: (roles.leftHip.x + roles.rightHip.x) / 2,
      y: (roles.leftHip.y + roles.rightHip.y) / 2,
    };
    const hipWidth = _dist2d(roles.leftHip, roles.rightHip, aspect);
    const thighLen = (
      _dist2d(roles.leftHip, roles.leftKnee, aspect) + _dist2d(roles.rightHip, roles.rightKnee, aspect)
    ) / 2;

    const data: CalibrationData = {
      hipMid,
      hipWidth: Math.max(0.02, hipWidth),
      thighLen: Math.max(0.12, thighLen),
      facingSign: GAME.DEFAULT_FACING_SIGN,
      leftKneeRestOffsetY: roles.leftKnee.y - roles.leftHip.y,
      rightKneeRestOffsetY: roles.rightKnee.y - roles.rightHip.y,
      markRadius: Math.max(0.03, thighLen * GAME.MARK_RADIUS_K),
      bellyNeutral: hipMid,
      timestamp: Date.now(),
    };

    playCalibrationBeep();
    callbacks.onComplete(data);
  }

  return {
    start(): void {
      calibrating = true;
      calibStartTime = performance.now();
      holdStartTime = 0;
      isHolding = false;
      risingTonePlayed = false;

      const msg = 'Turn side-on to the camera, facing the left edge of your screen, with support like a wall or chair nearby — hips, knees and ankles in frame';
      callbacks.onMessageUpdate(msg);
      callbacks.onChecklistUpdate([]);
      callbacks.onProgressUpdate(0);
      eventBus?.emit('calibrationProgress', { fraction: 0 });
      callbacks.onTimerUpdate('');
      speak('Turn side-on to the camera, facing the left edge of your screen, with a wall or chair nearby for support. Keep your hips, knees and ankles clearly visible. Then hold still to begin.', 'high');
      callbacks.startDetectionLoop(_onFrame);
    },

    stop(): void {
      calibrating = false;
      callbacks.stopDetectionLoop();
    },
  };
}
