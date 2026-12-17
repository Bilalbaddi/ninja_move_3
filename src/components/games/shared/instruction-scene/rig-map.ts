import type { KachaSpec } from './costume';

/**
 * rig-map — the only file in this kit that knows a bone's NAME.
 *
 * ── WHY THIS FILE IS THE ONE THAT MATTERS ──
 *
 * The body is rigged once and demonstrates clips authored in anatomical terms.
 * If a clip were authored against a bone's own name, replacing the body would
 * throw every clip away. So nothing outside this file ever says
 * `Bip01_L_UpperArm`. A clip says `shoulderL`, in degrees of flexion, and this
 * file is the one row that has to change when a different body arrives.
 *
 * ── THE JOINTS ARE THE ONES A CLIP NEEDS, AND NO MORE ──
 *
 * Spine, neck, clavicles, shoulders, elbows, wrists, hips, knees, ankles. Fingers are
 * deliberately absent — no engine in this release reads a finger landmark and
 * MediaPipe Pose does not emit one.
 *
 * ── ANATOMICAL, NOT LOCAL ──
 *
 * A rigged model's bone-local axes are whatever its author's software
 * produced, so a clip written as bone-local Euler angles would be a table of
 * magic numbers nobody could check. Clips are therefore written in ANATOMICAL
 * terms (flexion, abduction, axial rotation, in degrees) and `pose-solver.ts`
 * resolves them into whatever local frame the body happens to use.
 */

/**
 * A joint a clip may pose.
 *
 * Named for the anatomy, not the rig, and `L`/`R` are the SUBJECT's left and
 * right — never the viewer's.
 */
export type JointId =
  | 'pelvis'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'clavicleL' | 'clavicleR'
  | 'shoulderL' | 'shoulderR'
  | 'elbowL' | 'elbowR'
  | 'wristL' | 'wristR'
  | 'hipL' | 'hipR'
  | 'kneeL' | 'kneeR'
  | 'ankleL' | 'ankleR';

/** Which side of the body a joint is on. Midline joints are `null`. */
export type Side = 'L' | 'R' | null;

/** Every joint, in root-to-leaf order. Iteration order matters to the solver. */
export const JOINT_IDS: readonly JointId[] = Object.freeze([
  'pelvis', 'spine', 'chest', 'neck', 'head',
  'clavicleL', 'shoulderL', 'elbowL', 'wristL',
  'clavicleR', 'shoulderR', 'elbowR', 'wristR',
  'hipL', 'kneeL', 'ankleL',
  'hipR', 'kneeR', 'ankleR',
]);

/**
 * Which way flexion carries the segment below the joint.
 *
 * `+1` is anterior — a hip raising the thigh forward, an elbow closing, a spine
 * bending forward. `−1` is posterior, and the knee is the one joint in the
 * body where flexion goes backwards: the heel travels toward the glute.
 */
export const JOINT_FLEXION_SIGN: Readonly<Record<JointId, number>> = Object.freeze({
  pelvis: 1, spine: 1, chest: 1, neck: 1, head: 1,
  clavicleL: 1, shoulderL: 1, elbowL: 1, wristL: 1,
  clavicleR: 1, shoulderR: 1, elbowR: 1, wristR: 1,
  hipL: 1, kneeL: -1, ankleL: 1,
  hipR: 1, kneeR: -1, ankleR: 1,
});

/** The side of each joint, so the solver can mirror abduction and rotation. */
export const JOINT_SIDE: Readonly<Record<JointId, Side>> = Object.freeze({
  pelvis: null, spine: null, chest: null, neck: null, head: null,
  clavicleL: 'L', shoulderL: 'L', elbowL: 'L', wristL: 'L',
  clavicleR: 'R', shoulderR: 'R', elbowR: 'R', wristR: 'R',
  hipL: 'L', kneeL: 'L', ankleL: 'L',
  hipR: 'R', kneeR: 'R', ankleR: 'R',
});

/**
 * A body: which file it lives in, and what its bones are called.
 *
 * `orientationHints` exists because the solver refuses to hard-code which way a
 * given model faces. It derives the body's own anatomical frame from the REST
 * POSE positions of these bones.
 */
export interface BodyRig {
  /** Public URL of the `.glb`. Never bundled; always fetched. */
  readonly url: string;
  /** For diagnostics. */
  readonly name: string;
  /** Anatomical joint to bone name. A joint with no bone is simply not posed. */
  readonly bones: Readonly<Partial<Record<JointId, string>>>;
  readonly orientationHints: {
    /** Low on the trunk and high on the trunk: gives the body's own UP. */
    readonly pelvis: string;
    readonly neck: string;
    /** Left and right shoulder: gives the body's own LATERAL axis. */
    readonly shoulderL: string;
    readonly shoulderR: string;
    /**
     * Ankle and toe on the same foot: gives ANTERIOR, and therefore which way
     * the body faces.
     */
     readonly ankle: string;
     readonly toe: string;
  };
  /**
   * The body's skin, by glTF material NAME, loaded beside the `.glb`.
   *
   * Kept OUT of the `.glb` on purpose: GLTFLoader decodes embedded images
   * through a `blob:` URL, which this app's `connect-src 'self'` CSP refuses.
   * Separate same-origin files load through `TextureLoader`, cache
   * independently, and can be re-encoded without touching the rig.
   */
  readonly materials?: Readonly<Record<string, BodyMaterial>>;
  /** A kacha tied at the waist (`costume.ts`). Absent means none. */
  readonly kacha?: KachaSpec;
  /**
   * The spine bone a pelvis roll pivots about (`pose-solver.ts`'s
   * `applyPose`): the pelvis and everything between it and this bone curl
   * together, and this bone and everything above it do not move. Absent means
   * the body cannot roll its pelvis.
   */
  readonly lumbarPivot?: string;
  /**
   * The spine bone a bridge lift pivots about (`pose-solver.ts`'s
   * `applyPose`): everything below it (lower trunk, pelvis, legs) rises as one
   * block, and this bone and everything above it do not move. Absent means
   * the body cannot bridge.
   */
  readonly bridgePivot?: string;
}

/** One material's look. Colour maps only: no normal maps, no specular. */
export type { KachaSpec };

export interface BodyMaterial {
  /** Public URL of the colour texture (sRGB). */
  readonly map: string;
  /** Alpha-tested cut-out, for hair cards. Omitted means opaque. */
  readonly alphaTest?: number;
  /** Render both faces — hair cards are single planes seen from either side. */
  readonly doubleSided?: boolean;
  /** PBR roughness, 0 to 1. Defaults to 0.8: cloth and skin, never glossy. */
  readonly roughness?: number;
}

/**
 * The realistic body: Microsoft Rocketbox `Female_Adult_09`, MIT licence — see
 * `public/models/CREDITS.md` for the source, the licence text and every
 * modification, and `src/config/legal/asset-attributions.ts` for the credit
 * this product ships.
 *
 * A 3ds Max biped. The glTF names are the biped's with spaces replaced by
 * underscores, because GLTFLoader sanitises node names that way. `Bip01_Spine1`
 * is deliberately unmapped: it follows `spine` and `chest` sets the upper
 * trunk. The face bones ship and are not posed.
 *
 * Its rest pose is an A-pose with the upper arm 42 degrees below horizontal.
 */
export const ADULT_FEMALE: BodyRig = Object.freeze({
  url: '/models/instruction-body/adult-female.glb',
  name: 'adult-female (Microsoft Rocketbox Female_Adult_09, MIT)',
  bones: Object.freeze({
    pelvis: 'Bip01_Pelvis',
    spine: 'Bip01_Spine',
    chest: 'Bip01_Spine2',
    neck: 'Bip01_Neck',
    head: 'Bip01_Head',

    // Mapped for the Bihu Boat Race's shoulder-blade retraction (a `twist`
    // swings the lateral end back). A clip that omits them leaves them at
    // rest, exactly as when they were unmapped.
    clavicleL: 'Bip01_L_Clavicle',
    clavicleR: 'Bip01_R_Clavicle',

    shoulderL: 'Bip01_L_UpperArm',
    elbowL: 'Bip01_L_Forearm',
    wristL: 'Bip01_L_Hand',

    shoulderR: 'Bip01_R_UpperArm',
    elbowR: 'Bip01_R_Forearm',
    wristR: 'Bip01_R_Hand',

    hipL: 'Bip01_L_Thigh',
    kneeL: 'Bip01_L_Calf',
    ankleL: 'Bip01_L_Foot',

    hipR: 'Bip01_R_Thigh',
    kneeR: 'Bip01_R_Calf',
    ankleR: 'Bip01_R_Foot',
  }),
  orientationHints: Object.freeze({
    pelvis: 'Bip01_Pelvis',
    neck: 'Bip01_Neck',
    shoulderL: 'Bip01_L_UpperArm',
    shoulderR: 'Bip01_R_UpperArm',
    ankle: 'Bip01_L_Foot',
    toe: 'Bip01_L_Toe0',
  }),
  materials: Object.freeze({
    body: Object.freeze({ map: '/models/instruction-body/adult-female-body.webp', roughness: 0.88 }),
    head: Object.freeze({ map: '/models/instruction-body/adult-female-head.webp', roughness: 0.7 }),
    hair: Object.freeze({
      map: '/models/instruction-body/adult-female-hair.webp',
      alphaTest: 0.42,
      doubleSided: true,
      roughness: 0.75,
    }),
  }),
  // The thoracolumbar junction: on a biped the thighs hang off `Bip01_Spine`,
  // not the pelvis, so the first bone that can stay put while the hips curl
  // is the one above it.
  lumbarPivot: 'Bip01_Spine1',
  // Where the shoulder blades meet the mat in a bridge: 9 cm below the
  // shoulder joints and 35 cm above the hip joints. With it as the pivot the
  // shoulders, head and arms stay flat while the trunk below lifts (measured
  // by `__tests__/zanskar-ice-crossing-physical-rules`).
  bridgePivot: 'Bip01_Spine2',
  // The red kacha tied at the waist, over the top — the same one every
  // clothed setting in this kit uses. Heights are fractions of her 1.70 m.
  kacha: Object.freeze({
    bone: 'Bip01_Pelvis',
    height: 0.575,
    depth: 0.045,
    standOff: 0.004,
    tail: 0.13,
    color: 0xa3121e,
    border: 0xc9a13a,
  }),
});
