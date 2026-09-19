/**
 * zanskar-ice-crossing.scene.ts — the frozen Chadar in low winter light, as pure data.
 *
 * The thing you are winning against is the cold: frost creeps in from the edges of
 * the screen, every clean march pushes it back and pulses warmth through the trekker.
 * The finale, Frozen Crossing, sweeps snow across and ends in first light over the gorge.
 */
import { animal, figure, flag, gem } from '@/lib/fun/scene/sprite-kit';
import type { SceneDescription, VectorSprite } from '@/lib/fun/scene/types';

const vulture: VectorSprite = {
  w: 110, h: 100,
  ops: [
    { t: 'poly', pts: [0, -60, -50, -76, -30, -56, -8, -50], fill: 'ink', rot: { ch: 'bob', px: 0, py: -58, deg: 18 } },
    { t: 'poly', pts: [0, -60, 50, -76, 30, -56, 8, -50], fill: 'ink', rot: { ch: 'bob', px: 0, py: -58, deg: -18 } },
    { t: 'ell', cx: 0, cy: -54, rx: 12, ry: 6, fill: 'ink' },
    { t: 'ell', cx: 13, cy: -57, rx: 5, ry: 4, fill: 'ink' },
  ],
};

const waterfall: VectorSprite = {
  w: 60, h: 100,
  ops: [
    { t: 'poly', pts: [-20, -100, 20, -100, 16, -60, 10, -30, 6, 0, -4, -24, -10, -50, -18, -70], fill: 'light', alpha: 0.9 },
    { t: 'poly', pts: [-8, -100, 8, -100, 5, -40, 0, -4, -4, -44], fill: 'far', alpha: 0.5 },
    { t: 'poly', pts: [-24, -100, -14, -100, -18, -46], fill: 'light', alpha: 0.8 },
  ],
};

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

export const ZANSKAR_SCENE: SceneDescription = {
  palettes: [
    // Act 1 — Blue before dawn.
    { skyTop: '#0E1B3D', skyBottom: '#2C4B7A', ground: '#A9C8E0', far: '#21375E', accent: '#FFA552', glow: '#FFD9A0', ink: '#0A1226', light: '#DDF1FF' },
    // Act 2 — Grey morning.
    { skyTop: '#3A4A5E', skyBottom: '#9DB0C2', ground: '#C9DCE8', far: '#55697F', accent: '#FF9A45', glow: '#FFE1B8', ink: '#1A2333', light: '#F0F8FF' },
    // Act 3 — The wind rises.
    { skyTop: '#5A5F6E', skyBottom: '#C3C7CF', ground: '#E4EEF5', far: '#6E7787', accent: '#FF8F3A', glow: '#FFE9CF', ink: '#232B3A', light: '#FFFFFF' },
    // Finale — Frozen Crossing ends in first light over the gorge.
    { skyTop: '#6E8FC9', skyBottom: '#FFC58A', ground: '#F3E6D2', far: '#8A7BA0', accent: '#FF8A3D', glow: '#FFE2A8', ink: '#2B2A3F', light: '#FFF6E6' },
  ],
  actStartsMs: [0, 10000, 20000],
  backdrop: [
    { kind: 'sky', band: 'top', alpha: 0.35 },
    { kind: 'sky', band: 'bottom', alpha: 0.3 },
    { kind: 'lights', band: 'top', alpha: 0.3, points: [{ x: 0.5, y: 1, r: 0.55, color: 'glow' }] },
    { kind: 'ridge', band: 'edge', profile: 'jagged', color: 'ink', alpha: 0.5, heightFrac: 0.13, baseFrac: 0, parallax: 0, seed: 21 },
    { kind: 'ridge', band: 'edge', profile: 'jagged', color: 'far', alpha: 0.45, heightFrac: 0.085, baseFrac: 0, parallax: 0, seed: 22 },
    { kind: 'stripes', band: 'bottom', count: 6, color: 'light', alpha: 0.32, baseFrac: 0.15, heightFrac: 0.16, parallax: 3 },
    { kind: 'ridge', band: 'bottom', profile: 'rolling', color: 'ground', alpha: 0.5, heightFrac: 0.05, baseFrac: 1, parallax: 0, seed: 23 },
  ],
  sprites: {
    trekker: figure({ body: 'ink', accent: 'accent', hat: 'hood', arms: 'down', broad: 1.2 }),
    crystal: gem('light', 'accent'),
    scarf,
    ibex: animal('ink', false, true),
    flags: flag('accent', 'ink'),
    vulture,
    waterfall,
    porters,
    thermos,
  },
  goal: {
    kind: 'creep', band: 'bottom', yFrac: 0.5, you: 'trekker', count: 1,
    start: 0.55, stepClean: -0.06, stepMiss: 0.05, neutral: 0.75, driftPerS: 0.012, heightFrac: 0.07,
  },
  finale: { paletteIndex: 3, ambient: { kind: 'snow', count: 44, edgeOnly: false, color: 'light' } },
  cosmetics: {
    'ibex-on-ledge': { sprite: 'ibex', band: 'edge', yFrac: 0.5, heightFrac: 0.05, from: 'left', durationMs: 6000, alpha: 0.5 },
    'prayer-flags': { sprite: 'flags', band: 'bottom', yFrac: 0.2, heightFrac: 0.06, from: 'right', durationMs: 5500, alpha: 0.5 },
    'bearded-vulture': { sprite: 'vulture', band: 'bottom', yFrac: 0.15, heightFrac: 0.05, from: 'left', durationMs: 6500, alpha: 0.5 },
    'frozen-waterfall': { sprite: 'waterfall', band: 'edge', yFrac: 0.5, heightFrac: 0.09, from: 'right', durationMs: 6000, alpha: 0.5 },
    'porters-with-sledge': { sprite: 'porters', band: 'bottom', yFrac: 0.3, heightFrac: 0.05, from: 'right', durationMs: 7500, alpha: 0.5 },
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
