/**
 * scene/types.ts — the pure-data description of a game's world.
 *
 * A theme file (`src/config/games/<slug>.theme.ts`) supplies one `SceneDescription`;
 * the game-agnostic renderer in this folder draws it. Nothing here names a
 * game — a "dhol", a "boat" or a "defender" is just a sprite id the theme defines.
 */

/** Names a colour slot in an act palette. Sprites and layers refer to slots, never to literals. */
export type ColorKey = 'skyTop' | 'skyBottom' | 'ground' | 'far' | 'accent' | 'glow' | 'ink' | 'light';

/** One act's colours. `light` is the warm/cool highlight used by lights and rims. */
export type ActPalette = Record<ColorKey, string>;

/** Where a layer lives. `top` = sky/horizon band, `bottom` = foreground band, `edge` = the two side strips. */
export type Band = 'top' | 'bottom' | 'edge';

/** A normalised (0..1) rectangle in canvas space. */
export interface NRect { x: number; y: number; w: number; h: number }

/** The pose channels a sprite part may be driven by (each 0..1, animated by the goal drawers). */
export type PoseChannel = 'strike' | 'lunge' | 'sway' | 'bob' | 'pulse';

export interface RotDef { ch: PoseChannel; px: number; py: number; deg: number }

/** Vector sprite operations, in sprite-local units (nominal height 100, origin at bottom-centre). */
export type SpriteOp =
  | { t: 'poly'; pts: readonly number[]; fill: ColorKey; alpha?: number; rot?: RotDef }
  | { t: 'ell'; cx: number; cy: number; rx: number; ry: number; fill: ColorKey; alpha?: number; rot?: RotDef }
  | { t: 'rect'; x: number; y: number; w: number; h: number; r?: number; fill: ColorKey; alpha?: number; rot?: RotDef }
  | { t: 'line'; pts: readonly number[]; stroke: ColorKey; width: number; alpha?: number; rot?: RotDef };

export interface VectorSprite {
  /** Nominal footprint in sprite units — used for sizing only. */
  w: number;
  h: number;
  ops: readonly SpriteOp[];
}

export type RidgeProfile = 'dunes' | 'crenellated' | 'gorge' | 'jagged' | 'rolling' | 'flat' | 'rows';

export type BackdropLayer =
  | { kind: 'sky'; band: Band; alpha: number; acts?: readonly number[] }
  | {
      kind: 'ridge'; band: Band; profile: RidgeProfile; color: ColorKey; alpha: number;
      /** Height of the ridge as a fraction of the screen height. */
      heightFrac: number;
      /** Where the ridge's baseline sits inside the band, 0 (band top) .. 1 (band bottom). */
      baseFrac: number;
      /** Horizontal drift in px/s (0 = still). Ignored under reduced motion. */
      parallax: number;
      seed: number;
      acts?: readonly number[];
    }
  | {
      kind: 'crowd'; band: Band; rows: number; count: number; color: ColorKey; alpha: number;
      heightFrac: number; baseFrac: number; seed: number; acts?: readonly number[];
    }
  | {
      kind: 'lights'; band: Band; alpha: number; flickerHz?: number; acts?: readonly number[];
      points: readonly { x: number; y: number; r: number; color: ColorKey }[];
    }
  | {
      kind: 'stripes'; band: Band; count: number; color: ColorKey; alpha: number; baseFrac: number;
      heightFrac: number; parallax: number; acts?: readonly number[];
    }
  | {
      kind: 'props'; band: Band; alpha: number; acts?: readonly number[];
      items: readonly { sprite: string; x: number; y: number; heightFrac: number; sway?: boolean }[];
    };

export type GoalKind = 'tug' | 'lane-race' | 'foe-line' | 'rows' | 'creep';

/**
 * The thing you are winning against. A single presentation-only value `v` in 0..1
 * is nudged by the events the engine already emits; nothing reads it back.
 */
export interface GoalDef {
  kind: GoalKind;
  band: Band;
  /** y of the goal's centre line inside its band, 0..1 (edge goals ignore it). */
  yFrac: number;
  /** Sprite ids. `you` is the patient's stand-in, `foe` the rival / defender / champion. */
  you?: string;
  foe?: string;
  /** Extra sprite drawn on the tug line / between the two sides (the fire). */
  mid?: string;
  /** Defenders in a foe-line; rows in a rows goal. */
  count: number;
  start: number;
  stepClean: number;
  stepMiss: number;
  /** v drifts back toward `neutral` at `driftPerS` — soft catch-up both ways. */
  neutral: number;
  driftPerS: number;
  /** Sprite height as a fraction of screen height. */
  heightFrac: number;
  /** `creep` only: false = the renderer does not draw its own event-stepped edge frost (a game
   *  paints its own through the world runtime's `painter` hook). Default true. */
  edgeFrost?: boolean;
}

export type AmbientKind = 'embers' | 'petals' | 'snow' | 'wind' | 'bunting';

export interface FinaleDef {
  /** Index into `palettes` the world crossfades to for the special moment. */
  paletteIndex: number;
  ambient: {
    kind: AmbientKind;
    count: number;
    /** true = only the outer strips of the screen, never the middle. */
    edgeOnly: boolean;
    color: ColorKey;
  };
  /** How much the goal's `v` is pushed while the special runs (e.g. fire races to the champion). */
  goalPush?: number;
}

export interface CosmeticDef {
  sprite: string;
  band: Band;
  /** y inside the band, 0..1. */
  yFrac: number;
  heightFrac: number;
  from: 'left' | 'right';
  durationMs: number;
  /** Peak alpha — cosmetics are never loud. */
  alpha: number;
}

export interface ParticleStyle {
  color: ColorKey;
  /** Radius as a fraction of the screen width. */
  radius: number;
  shape: 'disc' | 'petal' | 'spark' | 'flake';
}

export interface SceneDescription {
  /** Palettes: acts 0..n-1 first, then the finale palette(s). */
  palettes: readonly ActPalette[];
  /** Act boundary times in ms — the same ones the theme's `acts` declare. */
  actStartsMs: readonly number[];
  backdrop: readonly BackdropLayer[];
  sprites: Readonly<Record<string, VectorSprite>>;
  /** The stake element (tug-of-war, defenders, ...). Omitted = the world has no stake element. */
  goal?: GoalDef;
  finale: FinaleDef;
  /** Cosmetic id → drawable definition. Ids match the theme's `cosmeticsPool`. */
  cosmetics: Readonly<Record<string, CosmeticDef>>;
  particles: Readonly<Record<'burst' | 'collect' | 'ambient', ParticleStyle>>;
  /** Colour of the joint spotlight ring and the range arc. Also the burst colour. */
  spotlightColor: string;
  /** The collectible icon shown in the tally and flown to it. */
  collectible: { spriteId: string; label: string };
  /** Short, encouraging captions (never red, never a cross). */
  captions: { miss: string; decoy?: string };
}

/** Where the world reads the working joint from, in canvas-normalised 0..1. */
export interface JointPoint { x: number; y: number }
