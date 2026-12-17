/**
 * clip-types — what a motion clip IS.
 *
 * ── WHY A CLIP IS A TABLE OF ANGLES AND NOT AN ANIMATION FILE ──
 *
 * These movements are clinical, and none of them exists in any stock
 * animation library, so "download a clip" was never on the table, and
 * authoring one in Blender puts a binary nobody can review between the
 * clinical requirement and the screen.
 *
 * So a clip is source. It is a short table of joint angles in degrees, in
 * anatomical terms, and it has three properties that matter more than fidelity:
 *
 * 1. **It diffs.** A change to a movement is a changed number on a changed line.
 * 2. **A clinician can read it without a 3D tool.** "hip flexion 15°, knee
 *    flexion 95°" is a sentence a reviewer can agree or disagree with. A `.glb`
 *    is not.
 * 3. **It costs no bytes.** A clip adds nothing to the transfer size, which
 *    matters on the one screen that must never delay the camera.
 *
 * ── `scoredMovement` IS NOT A COMMENT ──
 *
 * A demonstration that teaches the wrong movement is a safety problem, not a
 * cosmetic one, so every clip has to state, in the file, what the ENGINE
 * actually measures and where that was read from.
 */

import type { JointId } from './rig-map';

/**
 * One joint's angles, in DEGREES, in the plane the movement happens in.
 *
 * Omitted axes are zero — the rest pose — so a clip only ever states what it
 * changes, and a reviewer reads only what the movement does.
 */
export interface JointPose {
  /**
   * Sagittal plane. Positive is FLEXION: the limb moves anteriorly (a hip
   * raising the thigh forward, an elbow closing, a spine bending forward).
   * Negative is extension. Same sign on both sides — flexion is flexion.
   */
  readonly flex?: number;
  /**
   * Frontal plane. Positive is ABDUCTION: away from the midline, on whichever
   * side the joint is. The solver mirrors it; a clip never writes a negative to
   * mean "the other side".
   */
  readonly abduct?: number;
  /**
   * Transverse plane. Positive is EXTERNAL rotation — the limb's anterior face
   * turning away from the midline. Mirrored by the solver, like abduction.
   */
  readonly twist?: number;
}

/** The body's pose at one instant. */
export interface Keyframe {
  /** Milliseconds from the start of the clip. Keys must be in ascending order. */
  readonly t: number;
  /** Joints that differ from the rest pose. Anything absent is at rest. */
  readonly joints: Readonly<Partial<Record<JointId, JointPose>>>;
  /**
   * Whole-body vertical offset, in units of the body's own standing height.
   *
   * Positive lowers the body — a squat, or the small drop of settling onto one
   * leg. Expressed as a fraction of body height rather than in metres so a
   * replacement body of a different size needs no change to any clip.
   */
  readonly rootDrop?: number;
  /**
   * How the body ARRIVES at this key from the one before it. Omitted means
   * `smooth`.
   *
   *   smooth  zero velocity at both ends. A held position reached and left.
   *   launch  fastest at the start, slowing to rest at this key — the shape of
   *           anything thrown upward against gravity (a constant deceleration,
   *           `2u - u²`).
   *   fall    at rest at the start, fastest arriving here — a constant
   *           acceleration (`u²`).
   *   linear  constant velocity. For densely sampled built timelines only.
   */
  readonly ease?: 'smooth' | 'launch' | 'fall' | 'linear';
  /**
   * Whole-body yaw, degrees, positive turning the body's left toward the reader.
   *
   * For a movement that only reads from an angle. Absent means facing the
   * reader.
   */
  readonly yaw?: number;
  /**
   * Whole-body sideways offset, in units of standing height, positive toward
   * the SUBJECT's left.
   *
   * The weight shift before a foot leaves the floor. There is no IK here, so a
   * clip that shifts the body must also tilt the legs by exactly the angle
   * that keeps both feet where they were.
   */
  readonly rootShift?: number;
  /**
   * Whole-body offset along the body's OWN anterior axis, in units of
   * standing height, positive toward where she faces. With `rootShift` it
   * places her anywhere on the floor while `yaw` turns her: a turn on the
   * spot pivots about the planted foot, not about her origin, and a clip
   * that turns sets both offsets so that foot stays on its spot. A clip that
   * never sets it is untouched.
   */
  readonly rootForward?: number;
  /**
   * Whole-body PITCH, degrees, tipping the whole rigid figure forward about a
   * pivot at her ankles — the standing rig has no other way to leave vertical.
   *
   * Every clip before the Nagada Duel demonstrates a standing, seated or
   * kneeling movement, where the body's own long axis stays close to +Y and
   * per-joint flexion is enough. The Nagada Duel's plank is a different pose
   * family: the whole figure lies close to horizontal. Rather than fake that
   * with leg or spine flexion (which would bend at the hip or the waist and
   * read as a fold, not a plank), the world rotates the RIGID standing figure
   * — spine, hips and legs all still at their own rest angles relative to each
   * other — about a fixed point at the floor under her feet. That is what
   * keeps "no sagging hips, no piking" structurally true at every angle: the
   * body cannot bend, because nothing here bends it, it only tips.
   *
   * 0 is standing. A clip that never sets this is completely unaffected — see
   * `clip-player.ts`'s `poseAt`, which defaults it to 0 and every other clip in
   * the release keeps demonstrating exactly as it did.
   */
  readonly bodyPitch?: number;
  /**
   * Posterior pelvic tilt, degrees, about the body's lumbar pivot — the
   * tailbone curling up off the mat while the back above the pivot stays down
   * (`pose-solver.ts`'s `applyPose`). A clip that never sets it is untouched.
   */
  readonly pelvisRoll?: number;
  /**
   * Bridge lift, degrees, about the body's bridge pivot (`BodyRig.bridgePivot`,
   * the upper back where the shoulder blades meet the mat): the pelvis and the
   * whole trunk below the pivot rise off the mat as one block while the pivot
   * and everything above it (chest, neck, head, clavicles, arms) stay exactly
   * where they were (`pose-solver.ts`'s `applyPose`). Posed leg joints are
   * absolute, so a clip that lifts must also re-solve the legs to keep the
   * feet on their spots. A clip that never sets it is untouched.
   */
  readonly bridgeLift?: number;
}

/**
 * One instruction card's stretch of a clip.
 *
 * A clip with chapters is played BY THE DECK: the world is told which card is
 * up, plays that card's chapter from its start, holds its last frame once it
 * has played, and restarts it when the reader swipes back to the card. A clip
 * without chapters loops on its own behind every card, as every clip before
 * the Bihu Boat Race does.
 */
export interface ClipChapter {
  /** Clip time the card's animation starts at. */
  readonly fromMs: number;
  /** Clip time it ends at. The card holds this frame once it is reached. */
  readonly toMs: number;
  /** Playback rate. 0.5 is half-speed slow motion. Absent means 1. */
  readonly rate?: number;
}

/** A motion clip: one activity's movement, demonstrated. */
export interface InstructionClip {
  /**
   * The `gameId` this demonstrates, so a caller asks for the activity and never
   * for a clip name.
   */
  readonly id: string;
  /** The activity's public name, for diagnostics and the flagged route. */
  readonly activityName: string;
  /** Total length. The clip loops at this point. */
  readonly durationMs: number;
  /**
   * Where the loop goes back to. Absent means 0, the whole clip. A clip with a
   * one-off setup (getting into the start position) plays it once and then
   * loops only `[loopFromMs, durationMs]`, so the setup is never repeated.
   */
  readonly loopFromMs?: number;
  /**
   * The instant a still is taken from under `prefers-reduced-motion`.
   *
   * A pose, not a frame index, and deliberately author-chosen: the still has to
   * be the moment that TEACHES the movement, which is almost never t=0 and is
   * usually the held position rather than the transition into it.
   */
  readonly stillAtMs: number;
  /** The keyframes, ascending in `t`. */
  readonly keys: readonly Keyframe[];
  /**
   * One chapter per instruction card, in deck order (see `ClipChapter`).
   * Absent: the clip loops behind every card.
   */
  readonly chapters?: readonly ClipChapter[];
  /**
   * What the engine measures, and where that was read. See the header — this is
   * the clip's clinical claim and it is checked, not decorative.
   */
  readonly scoredMovement: string;
}
