/**
 * shikara-types.ts — the shapes shared by the Shikara on Dal Lake
 * calibration, round, engines and report. Types only.
 */
import type { Lm, Side } from './shikara-geometry';

export type ShikaraFrameCallback = (lm: Lm[] | null, ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** What the calibration gate hands to the engine. Sizes in frame-height units, positions raw. */
export interface ShikaraCalibration {
  /** Shoulder width, hip width, trunk length and trunk height (hip line minus shoulder line). */
  SW: number;
  HW: number;
  TR: number;
  TRv: number;
  /** Seated hip mid-point, shoulder line, knee line and each ankle's resting y. */
  hipX: number;
  hipY: number;
  shoulderY: number;
  kneeY: number;
  floorL: number;
  floorR: number;
  noseY: number;
  /** The paddle at the chest: where the hands rested at the camera check (body frame). */
  homeU: number;
  homeV: number;
  /** Trunk tip and trunk lean at rest, degrees (each stroke is read against these). */
  tip0: number;
  lean0: number;
  /** Which way anatomical left lies along raw x. */
  leftDir: 1 | -1;
  timestamp: number;
}

/** What floats up beside the boat for a stroke. */
export type CueKind = 'basket' | 'lotus' | 'boat';

/** One planned stroke: the side to paddle on, and what is on the water there. */
export interface CuePlan {
  side: Side;
  kind: CueKind;
}

/** How steady the trunk stayed through one stroke. */
export type Steadiness = 'steady' | 'sway' | 'tip' | 'none';

/**
 * A rock, from the source: a missed stroke (every level); a foot put down
 * (Level 2); standing up or resting the hands on the thighs (Level 3). Level 1
 * has only the first.
 */
export type RockType = 'missed' | 'footDown' | 'stoodUp' | 'handsOnThighs';

export interface RockEntry {
  /** Seconds on the play clock, one decimal. */
  t: number;
  type: RockType;
  /** 1-based stroke number (of all the level's strokes). */
  cue: number;
  stretch: number;
  /** The side of the stroke under way. */
  side: Side;
  /** Level 2, a foot put down: which foot (the player's own left or right, or both). */
  foot?: Side | 'both';
}

/** One called stroke, from the arrow showing to the next one. */
export interface StrokeRecord {
  /** 1-based, of all the level's strokes. */
  cue: number;
  /** 1-based stretch of water. */
  stretch: number;
  side: Side;
  kind: CueKind;
  outcome: 'made' | 'missed';
  /** The hands swept down on the other side first. */
  wrongSide: boolean;
  /** Peak trunk tip through the stroke, degrees, against the rest position (absent if nothing was read). */
  tipDeg?: number;
  /** The tip leaned toward the paddling side (true) or away (false). */
  tipToStroke?: boolean;
  /** Peak trunk lean through the stroke, degrees. */
  leanDeg?: number;
  /** How far sideways the hands swept, % of shoulder width from the hip mid-point. */
  reachPct?: number;
  steadiness: Steadiness;
  /** Level 2: both feet stayed off the floor from the call to the next one (absent at Level 1). */
  feetUp?: boolean;
  /** Level 3: the sit was held from the call to the next one (no standing up, no hands on the thighs). */
  sitHeld?: boolean;
  points: number;
}

/** One stretch of water, as it went. */
export interface StretchRecord {
  stretch: number;
  planned: number;
  made: number;
  missed: number;
  /** Median of the strokes' peak trunk tip, degrees. */
  tipDeg?: number;
  /** Every stroke made, and none tipped (and no foot put down at Level 2, no stand-up or hands rest at Level 3): the kingfisher lands on the bow. */
  kingfisher: boolean;
  /** Level 2: feet put down, and the share of the stretch's readable time both feet were off the floor (%). */
  footDowns?: number;
  feetUpPct?: number;
  /** Level 3: stand-ups, hands rested on the thighs, and the share of the stretch's readable time the hips were held low (%). */
  standUps?: number;
  handsRests?: number;
  sitPct?: number;
}
