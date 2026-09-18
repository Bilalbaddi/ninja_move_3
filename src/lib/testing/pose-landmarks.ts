/**
 * pose-landmarks.ts — shared synthetic-trace test harness (Section 8.1).
 *
 * Pure landmark builders for feeding a game engine's frame callback without a
 * real camera or MediaPipe model. MediaPipe's PoseLandmarker returns a
 * 33-point array; games in this repo only ever read indices 11-32 (torso and
 * limbs), so index 0-10 (face) are left as low-confidence filler here.
 *
 * No test-runner dependency — safe to import from any test file regardless
 * of environment.
 */

export interface RawLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export const LM = {
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

const POSE_LANDMARK_COUNT = 33;

/** A full 33-point frame with every landmark present but at visibility 0 —
 *  the "nothing usable is in frame yet" starting point for a builder. */
export function blankFrame(): RawLandmark[] {
  return Array.from({ length: POSE_LANDMARK_COUNT }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0 }));
}

export interface StandingPoseOptions {
  /** Hip mid-point x (canvas-fraction, unmirrored). Default 0.5. */
  hipX?: number;
  /** Hip mid-point y (canvas-fraction). Default 0.55. */
  hipY?: number;
  /** Aspect-corrected hip-to-knee length used everywhere else in the game's
   *  math. Default 0.15, matching a typical side-on standing frame. */
  thighLen?: number;
  /** Extra x-separation between the two anatomical hips, side-on. Default 0
   *  (side-on collapses hip width near to zero — see calibration.ts's
   *  SIDE_ON_MAX_RATIO). */
  hipWidthX?: number;
  /** Visibility to stamp on every tracked landmark. Default 1. */
  visibility?: number;
  /** Per-leg horizontal offset of the knee from directly under its hip, in
   *  the SAME units as thighLen (i.e. already aspect-corrected assuming
   *  aspect=1 in the test canvas) — 0 is the calibrated rest position.
   *  Positive moves the knee toward -x (a kickback, given facingSign=+1). */
  leftKneeBack?: number;
  rightKneeBack?: number;
}

/**
 * A standing, side-on pose with hips/knees/ankles populated. Ankles sit
 * directly below the knees by `thighLen` again, satisfying calibration's
 * "upright" (ankle well below hip) and "side-on" (tiny hip width relative to
 * thigh length) checks by construction when called with defaults.
 */
export function standingPose(opts: StandingPoseOptions = {}): RawLandmark[] {
  const {
    hipX = 0.5,
    hipY = 0.55,
    thighLen = 0.15,
    hipWidthX = 0,
    visibility = 1,
    leftKneeBack = 0,
    rightKneeBack = 0,
  } = opts;

  const lm = blankFrame();
  lm[LM.LEFT_HIP] = { x: hipX - hipWidthX / 2, y: hipY, z: 0, visibility };
  lm[LM.RIGHT_HIP] = { x: hipX + hipWidthX / 2, y: hipY, z: 0, visibility };
  lm[LM.LEFT_KNEE] = { x: hipX - hipWidthX / 2 - leftKneeBack, y: hipY + thighLen, z: 0, visibility };
  lm[LM.RIGHT_KNEE] = { x: hipX + hipWidthX / 2 - rightKneeBack, y: hipY + thighLen, z: 0, visibility };
  lm[LM.LEFT_ANKLE] = { x: hipX - hipWidthX / 2 - leftKneeBack, y: hipY + thighLen * 2, z: 0, visibility };
  lm[LM.RIGHT_ANKLE] = { x: hipX + hipWidthX / 2 - rightKneeBack, y: hipY + thighLen * 2, z: 0, visibility };
  return lm;
}

/** Deep-clones a landmark frame so mutation of one sample never leaks into another. */
export function cloneFrame(frame: RawLandmark[]): RawLandmark[] {
  return frame.map((l) => ({ ...l }));
}
