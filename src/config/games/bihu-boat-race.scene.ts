/**
 * bihu-boat-race.scene.ts — the Brahmaputra at Bihu, as pure data.
 *
 * A rival boat runs beside yours. Each clean stroke surges you ahead; a miss lets it
 * edge back a little; it always catches up gently, so it never runs away and you never
 * win by doing nothing. The Final Stretch flies finish-line bunting over the water.
 */
import { boat, figure, stalks } from '@/lib/fun/scene/sprite-kit';
import type { SceneDescription, VectorSprite } from '@/lib/fun/scene/types';

const oar: VectorSprite = {
  w: 60, h: 100,
  ops: [
    { t: 'line', pts: [-22, -8, 16, -84], stroke: 'ink', width: 5 },
    { t: 'poly', pts: [10, -96, 26, -74, 18, -66, 4, -86], fill: 'accent' },
    { t: 'line', pts: [-26, -4, -20, -14], stroke: 'accent', width: 6 },
  ],
};

const dolphin: VectorSprite = {
  w: 100, h: 100,
  ops: [
    { t: 'poly', pts: [-40, -10, -20, -40, 10, -46, 34, -30, 44, -8, 30, -18, 6, -22, -18, -14], fill: 'ink' },
    { t: 'poly', pts: [-4, -44, 8, -62, 12, -42], fill: 'ink' },
    { t: 'poly', pts: [-44, -8, -56, -22, -48, -2], fill: 'ink' },
  ],
};

const egret: VectorSprite = {
  w: 90, h: 100,
  ops: [
    { t: 'poly', pts: [0, -50, -36, -76, -22, -46, -6, -42], fill: 'light', rot: { ch: 'bob', px: 0, py: -48, deg: 20 } },
    { t: 'poly', pts: [0, -50, 34, -78, 22, -46, 6, -42], fill: 'light', rot: { ch: 'bob', px: 0, py: -48, deg: -20 } },
    { t: 'ell', cx: 0, cy: -44, rx: 12, ry: 6, fill: 'light' },
    { t: 'line', pts: [10, -46, 24, -52], stroke: 'accent', width: 3 },
  ],
};

const hills: VectorSprite = {
  w: 150, h: 100,
  ops: [
    { t: 'poly', pts: [-70, 0, -46, -46, -22, -20, 4, -60, 34, -24, 60, -44, 74, 0], fill: 'far' },
    { t: 'poly', pts: [-70, 0, -46, -30, -22, -10, 4, -36, 34, -12, 60, -26, 74, 0], fill: 'ground', alpha: 0.6 },
  ],
};

const fisherman: VectorSprite = {
  w: 110, h: 100,
  ops: [
    ...figure({ body: 'ink', accent: 'accent', hat: 'cap', arms: 'reach' }).ops,
    { t: 'poly', pts: [10, -80, 50, -70, 44, -36, 16, -46], fill: 'light', alpha: 0.5 },
    { t: 'line', pts: [10, -80, 50, -70, 44, -36, 16, -46, 10, -80], stroke: 'light', width: 2 },
  ],
};

const rhino: VectorSprite = {
  w: 120, h: 100,
  ops: [
    { t: 'rect', x: -44, y: -54, w: 78, h: 34, r: 14, fill: 'ink' },
    { t: 'ell', cx: 40, cy: -40, rx: 20, ry: 16, fill: 'ink' },
    { t: 'poly', pts: [54, -46, 74, -58, 60, -38], fill: 'light' },
    { t: 'rect', x: -36, y: -24, w: 10, h: 24, r: 3, fill: 'ink' },
    { t: 'rect', x: -12, y: -24, w: 10, h: 24, r: 3, fill: 'ink' },
    { t: 'rect', x: 12, y: -24, w: 10, h: 24, r: 3, fill: 'ink' },
    { t: 'rect', x: 28, y: -24, w: 10, h: 24, r: 3, fill: 'ink' },
  ],
};

export const BIHU_SCENE: SceneDescription = {
  palettes: [
    // Act 1 — Morning mist.
    { skyTop: '#B8C9D6', skyBottom: '#F2E6D0', ground: '#5C8F86', far: '#8FA9A3', accent: '#F2A03D', glow: '#FFF1D0', ink: '#1E3A3A', light: '#FFFFFF' },
    // Act 2 — Open water.
    { skyTop: '#5FB0E8', skyBottom: '#CDEBFA', ground: '#2F7FA5', far: '#4E9C8A', accent: '#FF8A3D', glow: '#FFFFFF', ink: '#10344A', light: '#E8F8FF' },
    // Act 3 — Race finale.
    { skyTop: '#F08A4B', skyBottom: '#FFD6A0', ground: '#2F6E8F', far: '#7A5C6A', accent: '#FFB200', glow: '#FFF1B0', ink: '#2B1D3A', light: '#FFF6E0' },
    // Finale — Final Stretch: finish flags, a bright gold sky.
    { skyTop: '#FF9F43', skyBottom: '#FFE29A', ground: '#2A7FA8', far: '#C0704A', accent: '#FFD400', glow: '#FFFFFF', ink: '#3A1E2E', light: '#FFFFFF' },
  ],
  actStartsMs: [0, 10000, 20000],
  backdrop: [
    { kind: 'sky', band: 'top', alpha: 0.35 },
    { kind: 'sky', band: 'bottom', alpha: 0.3 },
    { kind: 'lights', band: 'top', alpha: 0.3, points: [{ x: 0.3, y: 0.9, r: 0.5, color: 'glow' }] },
    { kind: 'ridge', band: 'bottom', profile: 'rolling', color: 'far', alpha: 0.45, heightFrac: 0.04, baseFrac: 0.14, parallax: 3, seed: 41 },
    { kind: 'crowd', band: 'bottom', rows: 2, count: 16, color: 'ink', alpha: 0.5, heightFrac: 0.03, baseFrac: 0.2, seed: 42 },
    { kind: 'ridge', band: 'bottom', profile: 'flat', color: 'ground', alpha: 0.45, heightFrac: 0.3, baseFrac: 1, parallax: 0, seed: 43 },
    { kind: 'stripes', band: 'bottom', count: 6, color: 'light', alpha: 0.35, baseFrac: 0.3, heightFrac: 0.3, parallax: 10 },
    {
      kind: 'props', band: 'edge', alpha: 0.5,
      items: [{ sprite: 'reed', x: 0.05, y: 0.62, heightFrac: 0.16, sway: true }, { sprite: 'reed', x: 0.95, y: 0.62, heightFrac: 0.16, sway: true }],
    },
  ],
  sprites: {
    boat: boat('accent', 'ink', 'ink', true),
    rival: boat('far', 'light', 'ink', false),
    reed: stalks('far', 'accent'),
    oar,
    dolphin,
    egret,
    ferry: boat('far', 'ink', 'ink', false),
    hills,
    fisherman,
    rhino,
  },
  goal: {
    kind: 'lane-race', band: 'bottom', yFrac: 0.45, you: 'boat', foe: 'rival', count: 1,
    start: 0.55, stepClean: 0.12, stepMiss: -0.08, neutral: 0.55, driftPerS: 0.05, heightFrac: 0.085,
  },
  finale: { paletteIndex: 3, ambient: { kind: 'bunting', count: 12, edgeOnly: false, color: 'accent' } },
  cosmetics: {
    'river-dolphin': { sprite: 'dolphin', band: 'bottom', yFrac: 0.85, heightFrac: 0.04, from: 'right', durationMs: 5000, alpha: 0.5 },
    'egrets-taking-off': { sprite: 'egret', band: 'edge', yFrac: 0.5, heightFrac: 0.05, from: 'left', durationMs: 5500, alpha: 0.5 },
    'ferry-crossing-far-behind': { sprite: 'ferry', band: 'bottom', yFrac: 0.1, heightFrac: 0.035, from: 'left', durationMs: 8000, alpha: 0.45 },
    'tea-garden-hills': { sprite: 'hills', band: 'bottom', yFrac: 0.12, heightFrac: 0.045, from: 'right', durationMs: 9000, alpha: 0.45 },
    'fisherman-casting-net': { sprite: 'fisherman', band: 'bottom', yFrac: 0.16, heightFrac: 0.045, from: 'left', durationMs: 6000, alpha: 0.5 },
    'rhino-grazing-far-bank': { sprite: 'rhino', band: 'bottom', yFrac: 0.13, heightFrac: 0.04, from: 'right', durationMs: 7500, alpha: 0.5 },
  },
  particles: {
    burst: { color: 'light', radius: 0.009, shape: 'disc' },
    collect: { color: 'glow', radius: 0.011, shape: 'spark' },
    ambient: { color: 'light', radius: 0.007, shape: 'disc' },
  },
  spotlightColor: '#9CF6C8',
  collectible: { spriteId: 'reed', label: 'River reeds' },
  captions: { miss: 'Almost — keep rowing!' },
};
