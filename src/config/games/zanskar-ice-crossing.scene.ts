/**
 * zanskar-ice-crossing.scene.ts — the frozen Chadar at the bottom of the gorge, as pure data.
 *
 * A rest stop on the frozen Zanskar, from blue dark to first light, with the cold pressing in
 * whenever the hips drop. Two layers of paint share this file:
 *
 *  - `ZANSKAR_SCENE` — the shared scene renderer's data (palettes per act, the act-scoped gorge
 *    furniture, the Frozen Crossing snow, cosmetics, particles). No stake element (`goal`): the
 *    trekker figure read as unlabelled chrome rather than telling the story, and has been removed.
 *    The palettes are cold throughout: there is no warm colour in them at all.
 *  - `ZANSKAR_LIGHT_RAMP` — the continuous dawn under everything (sky strip, walls, ice), sampled
 *    by run progress and painted by the game's gorge painter through the world runtime's
 *    `painter` hook. The ONE warm colour in the whole game — the amber of low sun on the wall
 *    tops — lives only here, held at zero until the last third.
 *
 * PAINT ONLY: nothing in this file, the ramp included, is read by the engine or any score.
 */
import { animal, figure, flag, gem } from '@/lib/fun/scene/sprite-kit';
import type { SceneDescription, VectorSprite } from '@/lib/fun/scene/types';
import { ACT_BOUNDS } from '@/lib/fun/narrative/acts';
import { compileLightRamp, deriveBrightThreshold, type LightRamp } from '@/lib/fun/narrative/light-ramp';
import { GAME } from '@/games/zanskar-ice-crossing/activity';
import type { FrostConfig } from '@/components/games/zanskar-ice-crossing/frost';

// ── the light ramp ─────────────────────────────────────────────────────────

/**
 * Blue hour → grey morning → the wind (pale and cold) → first light on the wall tops.
 * Colours are the art-direction table's; stops are fractions of the run.
 *  - Grey morning fully owns the light a little before the middle of Act II.
 *  - The wind arrives pale and cold at exactly the Act III boundary, sun still at zero.
 *  - The sun then climbs the wall tops through the Frozen Crossing and is full when it ends
 *    (the engine's own FROZEN_END_MS, read, never re-declared), and holds for the last beat.
 */
export const ZANSKAR_LIGHT_RAMP: LightRamp = {
  sunColor: '#E8B04B',
  stops: [
    { at: 0, sky: '#24344F', wall: '#1A2436', iceNear: '#3E5673', iceFar: '#2E4159', ambient: '#6F8FBF', intensity: 0.2, sun: 0 },
    { at: 0.45, sky: '#8FA3B5', wall: '#5A6A78', iceNear: '#B8C9D6', iceFar: '#9AAFBF', ambient: '#C9D6E0', intensity: 0.55, sun: 0 },
    { at: ACT_BOUNDS.ACT3_START, sky: '#C8D8E4', wall: '#6E7C88', iceNear: '#DCE9F2', iceFar: '#C4D6E4', ambient: '#E4EEF5', intensity: 0.8, sun: 0 },
    { at: GAME.FROZEN_END_MS / GAME.DURATION_MS, sky: '#C8D8E4', wall: '#6E7C88', iceNear: '#DCE9F2', iceFar: '#C4D6E4', ambient: '#F2F7FB', intensity: 1, sun: 1 },
  ],
};

export const ZANSKAR_LIGHT = compileLightRamp(ZANSKAR_LIGHT_RAMP);

/**
 * Run progress at which HUD chips switch to their `bright` variant — DERIVED from the ramp
 * (the first progress at which white-on-sky contrast drops under WCAG large-text AA, minus one
 * act blend band so the chrome firms up before the sky turns). Never a guessed literal.
 */
export const ZANSKAR_BRIGHT_SKY_START = deriveBrightThreshold(ZANSKAR_LIGHT);

// ── the stake: frost ───────────────────────────────────────────────────────

/** The frost vignette. Display only — see frost.ts. */
export const ZANSKAR_FROST = {
  color: '#DCE9F2',
  /** Peak opacity at the screen edge at full frost. */
  maxAlpha: 0.35,
  model: {
    baseCold: 0.3,
    liftWarmth: 0.6,
    creepInMs: 1400,
    easeOutMs: 450,
    warmthPushMs: 900,
  } satisfies FrostConfig,
} as const;

// ── gorge furniture: something in every slot, every act ───────────────────

export type GorgeSlot = 'far' | 'midLeft' | 'midRight' | 'near';
export type GorgePropKind =
  | 'gorge-narrowing' | 'sunlit-wall-tops' | 'sky-strip'
  | 'frozen-waterfall' | 'frozen-waterfall-detail' | 'ibex-ledge' | 'icicles' | 'porters'
  | 'ice';

/** The big set pieces — at most one per act (pinned by act-boundaries.test.ts). */
export const GORGE_LARGE_PROPS: ReadonlySet<GorgePropKind> = new Set<GorgePropKind>([
  'gorge-narrowing', 'frozen-waterfall', 'frozen-waterfall-detail', 'sunlit-wall-tops',
]);

/**
 * `propKindFor` discipline, 0-indexed acts (matching `actStartsMs`): every slot filled in every
 * act, the nearest ice identical in every act so the sense of position never glitches, one
 * large element per act. I: the gorge narrowing in the dark. II: the frozen waterfall (porters
 * far off). III: the sunlit wall tops (the waterfall, more detailed, still there; the porters
 * have passed). `far` is painted by the gorge painter from the ramp; `mid*` are scene props.
 */
export const GORGE_PROP_SLOTS: Readonly<Record<GorgeSlot, readonly [GorgePropKind, GorgePropKind, GorgePropKind]>> = {
  far: ['gorge-narrowing', 'sky-strip', 'sunlit-wall-tops'],
  midLeft: ['icicles', 'frozen-waterfall', 'frozen-waterfall-detail'],
  midRight: ['ibex-ledge', 'porters', 'ibex-ledge'],
  near: ['ice', 'ice', 'ice'],
};

export function propKindFor(slot: GorgeSlot, actIndex: number): GorgePropKind {
  const row = GORGE_PROP_SLOTS[slot];
  return row[Math.max(0, Math.min(row.length - 1, actIndex))];
}

// ── sprites ────────────────────────────────────────────────────────────────

const waterfall: VectorSprite = {
  w: 60, h: 100,
  ops: [
    { t: 'poly', pts: [-20, -100, 20, -100, 16, -60, 10, -30, 6, 0, -4, -24, -10, -50, -18, -70], fill: 'light', alpha: 0.9 },
    { t: 'poly', pts: [-8, -100, 8, -100, 5, -40, 0, -4, -4, -44], fill: 'far', alpha: 0.5 },
    { t: 'poly', pts: [-24, -100, -14, -100, -18, -46], fill: 'light', alpha: 0.8 },
  ],
};

/** The same fall with the light on it: more columns, more icicle detail. */
const waterfallDetail: VectorSprite = {
  w: 60, h: 100,
  ops: [
    ...waterfall.ops,
    { t: 'poly', pts: [12, -100, 22, -100, 18, -52], fill: 'light', alpha: 0.85 },
    { t: 'line', pts: [-14, -88, -12, -62, -15, -40], stroke: 'glow', width: 2, alpha: 0.8 },
    { t: 'line', pts: [4, -92, 6, -66, 3, -30], stroke: 'glow', width: 2, alpha: 0.7 },
    { t: 'poly', pts: [-26, -6, 26, -6, 20, 0, -20, 0], fill: 'light', alpha: 0.7 },
  ],
};

const icicles: VectorSprite = {
  w: 60, h: 100,
  ops: [
    { t: 'poly', pts: [-24, -100, -16, -100, -20, -58], fill: 'light', alpha: 0.7 },
    { t: 'poly', pts: [-8, -100, 2, -100, -3, -44], fill: 'light', alpha: 0.75 },
    { t: 'poly', pts: [10, -100, 20, -100, 15, -66], fill: 'light', alpha: 0.7 },
  ],
};

const ledge: VectorSprite = (() => {
  const ibex = animal('ink', false, true);
  return {
    w: 90, h: 100,
    ops: [
      { t: 'poly', pts: [-44, -6, 44, -6, 36, 0, -40, 0], fill: 'far', alpha: 0.9 },
      ...ibex.ops,
    ],
  };
})();

const porters: VectorSprite = {
  w: 140, h: 100,
  ops: [
    ...figure({ body: 'ink', accent: 'accent', hat: 'hood', arms: 'reach' }).ops.map((o) => shiftOp(o, -40)),
    { t: 'line', pts: [-24, -28, 20, -28], stroke: 'ink', width: 3 },
    { t: 'rect', x: 20, y: -40, w: 44, h: 26, r: 3, fill: 'accent' },
    { t: 'poly', pts: [16, -12, 70, -12, 78, -4, 12, -4], fill: 'ink' },
  ],
};

const thermos: VectorSprite = {
  w: 50, h: 100,
  ops: [
    { t: 'rect', x: -12, y: -60, w: 24, h: 60, r: 8, fill: 'accent' },
    { t: 'rect', x: -8, y: -70, w: 16, h: 12, r: 3, fill: 'ink' },
    { t: 'line', pts: [-4, -76, 4, -90, -4, -102], stroke: 'light', width: 4, alpha: 0.7, rot: { ch: 'sway', px: 0, py: -76, deg: 10 } },
    { t: 'line', pts: [6, -78, 12, -92, 6, -104], stroke: 'light', width: 3, alpha: 0.5, rot: { ch: 'sway', px: 0, py: -78, deg: -10 } },
  ],
};

const scarf: VectorSprite = {
  w: 90, h: 100,
  ops: [
    { t: 'poly', pts: [-40, -70, 40, -70, 44, -50, -36, -46], fill: 'accent' },
    { t: 'poly', pts: [20, -56, 40, -56, 44, -6, 26, -2], fill: 'accent' },
    { t: 'line', pts: [-30, -60, 30, -58], stroke: 'light', width: 3, alpha: 0.7 },
    { t: 'line', pts: [27, -30, 40, -30], stroke: 'light', width: 3, alpha: 0.7 },
  ],
};

/** Shift a sprite op horizontally (used to place a figure inside a composite sprite). */
function shiftOp<T extends VectorSprite['ops'][number]>(o: T, dx: number): T {
  if (o.t === 'poly' || o.t === 'line') {
    const pts = o.pts.map((v, i) => (i % 2 === 0 ? v + dx : v));
    return { ...o, pts, rot: o.rot ? { ...o.rot, px: o.rot.px + dx } : undefined } as T;
  }
  if (o.t === 'ell') return { ...o, cx: o.cx + dx, rot: o.rot ? { ...o.rot, px: o.rot.px + dx } : undefined } as T;
  return { ...o, x: o.x + dx, rot: o.rot ? { ...o.rot, px: o.rot.px + dx } : undefined } as T;
}

/** Where each mid-slot prop kind stands in the side strips (band 'edge': x/y are fractions of the frame). */
const MID_PLACEMENT: Readonly<Partial<Record<GorgePropKind, { sprite: string; x: number; y: number; heightFrac: number }>>> = {
  icicles: { sprite: 'icicles', x: 0.07, y: 0.42, heightFrac: 0.1 },
  'frozen-waterfall': { sprite: 'waterfall', x: 0.07, y: 0.62, heightFrac: 0.2 },
  'frozen-waterfall-detail': { sprite: 'waterfallDetail', x: 0.07, y: 0.62, heightFrac: 0.2 },
  'ibex-ledge': { sprite: 'ledge', x: 0.93, y: 0.46, heightFrac: 0.06 },
  porters: { sprite: 'porters', x: 0.93, y: 0.56, heightFrac: 0.05 },
};

/** One `props` backdrop layer per (mid slot, act), built from `propKindFor` — never hand-listed. */
function midPropLayers(): SceneDescription['backdrop'] {
  const layers: SceneDescription['backdrop'][number][] = [];
  for (const slot of ['midLeft', 'midRight'] as const) {
    for (let act = 0; act < 3; act++) {
      const place = MID_PLACEMENT[propKindFor(slot, act)];
      if (!place) continue;
      layers.push({ kind: 'props', band: 'edge', alpha: 0.5, acts: [act], items: [place] });
    }
  }
  return layers;
}

// ── the scene ──────────────────────────────────────────────────────────────

export const ZANSKAR_SCENE: SceneDescription = {
  // Cold throughout. `ground`/`light` are identical in every palette so the nearest ice (the
  // crack stripes) is act-invariant. Accents never reuse a joint-focus colour (knee ring
  // #7DD8F0, hip line blue/red, orb green) — pinned by light-ramp.test.ts.
  palettes: [
    // Act 1 — Blue hour.
    { skyTop: '#24344F', skyBottom: '#2E4159', ground: '#B8C9D6', far: '#1A2436', accent: '#4A6FA5', glow: '#C4D6E4', ink: '#0E1624', light: '#DCE9F2' },
    // Act 2 — Grey morning.
    { skyTop: '#8FA3B5', skyBottom: '#9AAFBF', ground: '#B8C9D6', far: '#5A6A78', accent: '#6C8AA8', glow: '#E4EEF5', ink: '#1E2835', light: '#DCE9F2' },
    // Act 3 — The wind.
    { skyTop: '#C8D8E4', skyBottom: '#C4D6E4', ground: '#B8C9D6', far: '#6E7C88', accent: '#5E86A8', glow: '#F2F7FB', ink: '#26303C', light: '#DCE9F2' },
    // Finale — the Frozen Crossing: wind-whitened, still cold (the amber is the ramp's, on the walls).
    { skyTop: '#B4C8D8', skyBottom: '#D0DEE8', ground: '#B8C9D6', far: '#6E7C88', accent: '#5E86A8', glow: '#FFFFFF', ink: '#26303C', light: '#DCE9F2' },
  ],
  actStartsMs: [0, 10000, 20000],
  // Sky, walls and ice are painted continuously from ZANSKAR_LIGHT_RAMP by the gorge painter;
  // the renderer adds only the act-scoped furniture and the act-invariant ice cracks.
  backdrop: [
    ...midPropLayers(),
    { kind: 'stripes', band: 'bottom', count: 6, color: 'light', alpha: 0.32, baseFrac: 0.15, heightFrac: 0.16, parallax: 0 },
  ],
  sprites: {
    crystal: gem('light', 'accent'),
    scarf,
    flags: flag('accent', 'ink'),
    waterfall,
    waterfallDetail,
    icicles,
    ledge,
    porters,
    thermos,
  },
  // No stake element (`goal`): the frost is painted from the live hip signal by the gorge
  // painter, never the renderer's own event-stepped creep.
  // Wind-driven snow, clipped by the renderer to the safe cells — never the centre cue region.
  finale: { paletteIndex: 3, ambient: { kind: 'snow', count: 44, edgeOnly: false, color: 'light' } },
  cosmetics: {
    'prayer-flags': { sprite: 'flags', band: 'bottom', yFrac: 0.2, heightFrac: 0.06, from: 'right', durationMs: 5500, alpha: 0.5 },
    'thermos-steam': { sprite: 'thermos', band: 'bottom', yFrac: 0.25, heightFrac: 0.05, from: 'left', durationMs: 5000, alpha: 0.5 },
  },
  particles: {
    burst: { color: 'accent', radius: 0.009, shape: 'disc' },
    collect: { color: 'glow', radius: 0.011, shape: 'spark' },
    ambient: { color: 'light', radius: 0.007, shape: 'flake' },
  },
  spotlightColor: '#7DD8F0',
  collectible: { spriteId: 'crystal', label: 'Ice crystals' },
  captions: { miss: 'Almost — keep marching!' },
};
