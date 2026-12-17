/**
 * clip-player — sample a clip at a time.
 *
 * ── WHY THE EASING IS NOT A DETAIL ──
 *
 * A demonstration is watched to be copied. Linear interpolation between two
 * keyframes gives a body that starts and stops instantaneously, which reads as
 * a mechanism rather than a person. So every segment is eased with a
 * smoothstep by default, and a clip author writes the two poses rather than
 * the six keys that would otherwise be needed to fake acceleration. A key may
 * instead ask to be reached by `launch` or `fall` — the two halves of a
 * ballistic arc.
 *
 * ── AND WHY IT IS PER-JOINT, NOT PER-BODY ──
 *
 * A joint absent from one key and present in the next has to travel from its
 * REST value, not hold the previous key's value and jump.
 */

import type { InstructionClip, JointPose, Keyframe } from './clip-types';
import type { JointId } from './rig-map';

/** A clip sampled at one instant. */
export interface SampledPose {
  readonly joints: Readonly<Partial<Record<JointId, JointPose>>>;
  /** Fraction of body height to lower the whole body by. */
  readonly rootDrop: number;
  /** Radians. Already converted; the world applies it directly. */
  readonly yaw: number;
  /** Fraction of body height to move the whole body toward the subject's left. */
  readonly rootShift: number;
  /** Fraction of body height to move the whole body toward where she faces. */
  readonly rootForward: number;
  /** Radians. Already converted; see `Keyframe.bodyPitch`. */
  readonly bodyPitch: number;
  /** Degrees, or null when neither key sets one; see `Keyframe.pelvisRoll`. */
  readonly pelvisRoll: number | null;
  /** Degrees, or null when neither key sets one; see `Keyframe.bridgeLift`. */
  readonly bridgeLift: number | null;
}

const DEG = Math.PI / 180;

/** Smoothstep. Zero velocity at both ends, which is what makes a body read alive. */
function smooth(u: number): number {
  return u * u * (3 - 2 * u);
}

/**
 * The curve that carries a segment INTO key `b` (see `Keyframe.ease`).
 *
 * `launch` and `fall` are a constant deceleration and a constant acceleration:
 * the rising and falling halves of a projectile's arc.
 */
function ease(u: number, kind: Keyframe['ease']): number {
  switch (kind) {
    case 'launch':
      return u * (2 - u);
    case 'fall':
      return u * u;
    case 'linear':
      return u;
    default:
      return smooth(u);
  }
}

/** A joint absent from a key is at rest, which is zero on every axis. */
const REST: JointPose = Object.freeze({});

function lerpJoint(a: JointPose, b: JointPose, u: number): JointPose {
  const mix = (x: number | undefined, y: number | undefined): number =>
    (x ?? 0) + ((y ?? 0) - (x ?? 0)) * u;
  return { flex: mix(a.flex, b.flex), abduct: mix(a.abduct, b.abduct), twist: mix(a.twist, b.twist) };
}

// Reused across frames: a sampler that allocates a pose object per joint per
// frame allocates objects sixty times a second on the screen before
// calibration.
const _joints: Partial<Record<JointId, JointPose>> = {};
const _result: {
  joints: typeof _joints; rootDrop: number; yaw: number; rootShift: number; rootForward: number; bodyPitch: number;
  pelvisRoll: number | null; bridgeLift: number | null;
} = { joints: _joints, rootDrop: 0, yaw: 0, rootShift: 0, rootForward: 0, bodyPitch: 0, pelvisRoll: null, bridgeLift: null };

/**
 * The body's pose at `tMs`.
 *
 * @param clip The clip.
 * @param tMs  Milliseconds into the clip. Callers wrap for looping; values past
 *             the last key clamp to it, which is what a non-looping clip wants.
 * @returns A pose valid until the next call. Do not retain it.
 */
export function poseAt(clip: InstructionClip, tMs: number): SampledPose {
  const keys = clip.keys;
  for (const k of Object.keys(_joints) as JointId[]) delete _joints[k];

  if (keys.length === 0) {
    _result.rootDrop = 0;
    _result.yaw = 0;
    _result.rootShift = 0;
    _result.rootForward = 0;
    _result.bodyPitch = 0;
    _result.pelvisRoll = null;
    _result.bridgeLift = null;
    return _result;
  }

  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= tMs) i += 1;
  const a: Keyframe = keys[i];
  const b: Keyframe = keys[Math.min(i + 1, keys.length - 1)];
  const span = b.t - a.t;
  const u = span > 0 ? ease(Math.min(1, Math.max(0, (tMs - a.t) / span)), b.ease) : 0;

  // The union of both keys' joints, so a joint that appears or disappears
  // between them travels from or to its rest value rather than popping.
  for (const id of Object.keys(a.joints) as JointId[]) {
    _joints[id] = lerpJoint(a.joints[id] ?? REST, b.joints[id] ?? REST, u);
  }
  for (const id of Object.keys(b.joints) as JointId[]) {
    if (_joints[id]) continue;
    _joints[id] = lerpJoint(a.joints[id] ?? REST, b.joints[id] ?? REST, u);
  }

  _result.rootDrop = (a.rootDrop ?? 0) + ((b.rootDrop ?? 0) - (a.rootDrop ?? 0)) * u;
  _result.yaw = ((a.yaw ?? 0) + ((b.yaw ?? 0) - (a.yaw ?? 0)) * u) * DEG;
  _result.rootShift = (a.rootShift ?? 0) + ((b.rootShift ?? 0) - (a.rootShift ?? 0)) * u;
  _result.rootForward = (a.rootForward ?? 0) + ((b.rootForward ?? 0) - (a.rootForward ?? 0)) * u;
  _result.bodyPitch = ((a.bodyPitch ?? 0) + ((b.bodyPitch ?? 0) - (a.bodyPitch ?? 0)) * u) * DEG;
  _result.pelvisRoll = a.pelvisRoll === undefined && b.pelvisRoll === undefined
    ? null
    : (a.pelvisRoll ?? 0) + ((b.pelvisRoll ?? 0) - (a.pelvisRoll ?? 0)) * u;
  _result.bridgeLift = a.bridgeLift === undefined && b.bridgeLift === undefined
    ? null
    : (a.bridgeLift ?? 0) + ((b.bridgeLift ?? 0) - (a.bridgeLift ?? 0)) * u;
  return _result;
}

/**
 * Clip time for a free-running loop: the whole clip once, then only
 * `[loopFromMs, durationMs]` forever (see `InstructionClip.loopFromMs`).
 */
export function loopTime(clip: InstructionClip, elapsedMs: number): number {
  const from = Math.max(0, Math.min(clip.loopFromMs ?? 0, clip.durationMs));
  if (elapsedMs < clip.durationMs) return Math.max(0, elapsedMs);
  const span = clip.durationMs - from;
  return span > 0 ? from + ((elapsedMs - from) % span) : clip.durationMs;
}

/**
 * Clip time for a clip played by the deck (see `ClipChapter`): the chapter for
 * `card`, `cardElapsedMs` into it at its rate, held on its last frame once it
 * has played.
 *
 * @returns Null when the clip has no chapters, so the caller loops as before.
 */
export function chapterTime(clip: InstructionClip, card: number, cardElapsedMs: number): number | null {
  const chapters = clip.chapters;
  if (!chapters || chapters.length === 0) return null;
  const ch = chapters[Math.max(0, Math.min(chapters.length - 1, Math.floor(card)))];
  const span = Math.max(0, ch.toMs - ch.fromMs);
  return ch.fromMs + Math.min(span, Math.max(0, cardElapsedMs) * (ch.rate ?? 1));
}

/**
 * Which chapter clip time `tMs` falls in, or null for a clip without chapters.
 * A time between two chapters belongs to the earlier one.
 */
export function chapterAt(clip: InstructionClip, tMs: number): number | null {
  const chapters = clip.chapters;
  if (!chapters || chapters.length === 0) return null;
  let found = 0;
  for (let i = 0; i < chapters.length; i += 1) if (tMs >= chapters[i].fromMs) found = i;
  return found;
}
