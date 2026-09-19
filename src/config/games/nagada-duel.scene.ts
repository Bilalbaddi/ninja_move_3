/**
 * nagada-duel.scene.ts — the Thar at dusk, a fort wall, and a fire between you and the
 * champion drummer, as pure data.
 *
 * The fire is a tug-of-war: every clean answer pushes it toward the champion, a miss
 * lets it drift back a little, and it always drifts back gently on its own. On a decoy
 * cue the champion lifts his stick and does not strike (the feint); holding still makes
 * him look surprised. The Chingari Toofan turns the sand ember-orange and swirls embers
 * at the screen edges only.
 */
import { animal, figure, flame, kettleDrum, lamp, peacock, streak, tower } from '@/lib/fun/scene/sprite-kit';
import type { SceneDescription, VectorSprite } from '@/lib/fun/scene/types';

/** The champion: a turbaned drummer. His right arm strikes; his left lifts the stick for a feint. */
const champion: VectorSprite = (() => {
  const base = figure({ body: 'ink', accent: 'accent', hat: 'turban', arms: 'down', strikeArm: 'strike', broad: 1.15 });
  return {
    w: base.w, h: 100,
    ops: [
      ...base.ops,
      { t: 'line', pts: [-13, -72, -30, -50], stroke: 'ink', width: 7, rot: { ch: 'lunge', px: -13, py: -72, deg: 80 } },
      { t: 'line', pts: [-30, -50, -38, -62], stroke: 'accent', width: 4, rot: { ch: 'lunge', px: -13, py: -72, deg: 80 } },
    ],
  };
})();

const lantern: VectorSprite = {
  w: 50, h: 100,
  ops: [
    { t: 'line', pts: [0, -100, 0, -76], stroke: 'light', width: 2, alpha: 0.7 },
    { t: 'poly', pts: [-14, -76, 14, -76, 18, -36, -18, -36], fill: 'accent', alpha: 0.95 },
    { t: 'ell', cx: 0, cy: -56, rx: 8, ry: 12, fill: 'light' },
    { t: 'rect', x: -14, y: -38, w: 28, h: 6, fill: 'ink' },
  ],
};

const ripples: VectorSprite = {
  w: 120, h: 100,
  ops: [
    { t: 'line', pts: [-50, -20, -30, -26, -10, -20, 10, -26, 30, -20], stroke: 'light', width: 3, alpha: 0.8 },
    { t: 'line', pts: [-30, -8, -10, -14, 10, -8, 30, -14, 50, -8], stroke: 'light', width: 3, alpha: 0.6 },
  ],
};

const tilak: VectorSprite = {
  w: 70, h: 100,
  ops: [
    { t: 'ell', cx: 0, cy: -62, rx: 26, ry: 30, fill: 'accent' },
    { t: 'ell', cx: 0, cy: -62, rx: 14, ry: 17, fill: 'ink', alpha: 0.85 },
    { t: 'poly', pts: [0, -96, 8, -78, -8, -78], fill: 'light' },
    { t: 'ell', cx: 0, cy: -62, rx: 5, ry: 6, fill: 'light' },
  ],
};

export const NAGADA_SCENE: SceneDescription = {
  palettes: [
    // Act 1 — Dusk over the fort walls.
    { skyTop: '#7A3E5C', skyBottom: '#F29B4B', ground: '#B8743A', far: '#6B3A3F', accent: '#FF8A3D', glow: '#FFC777', ink: '#2A1420', light: '#FFE7C2' },
    // Act 2 — First stars; torches lit.
    { skyTop: '#0C1738', skyBottom: '#23417A', ground: '#7A5A46', far: '#16264F', accent: '#FFA040', glow: '#FFD08A', ink: '#0A1024', light: '#FFEBCB' },
    // Act 3 — Full night; the bonfire.
    { skyTop: '#050816', skyBottom: '#101C42', ground: '#5A4436', far: '#0B1230', accent: '#FF9430', glow: '#FFB55E', ink: '#04060F', light: '#FFE2B8' },
    // Finale — Spark Storm: the sand glows ember-orange.
    { skyTop: '#1A0A10', skyBottom: '#7A2A10', ground: '#C25A1E', far: '#3A1208', accent: '#FF6A00', glow: '#FFB347', ink: '#12060A', light: '#FFD9A0' },
  ],
  actStartsMs: [0, 10000, 20000],
  backdrop: [
    { kind: 'sky', band: 'top', alpha: 0.35 },
    { kind: 'sky', band: 'bottom', alpha: 0.3 },
    { kind: 'lights', band: 'top', alpha: 0.3, acts: [0], points: [{ x: 0.5, y: 1, r: 0.6, color: 'glow' }] },
    {
      kind: 'lights', band: 'top', alpha: 0.3, flickerHz: 0.7, acts: [1, 2],
      points: [
        { x: 0.08, y: 0.3, r: 0.02, color: 'light' }, { x: 0.3, y: 0.15, r: 0.02, color: 'light' },
        { x: 0.55, y: 0.35, r: 0.02, color: 'light' }, { x: 0.72, y: 0.12, r: 0.02, color: 'light' },
        { x: 0.92, y: 0.4, r: 0.02, color: 'light' }, { x: 0.45, y: 0.1, r: 0.02, color: 'light' },
      ],
    },
    { kind: 'ridge', band: 'bottom', profile: 'crenellated', color: 'far', alpha: 0.5, heightFrac: 0.05, baseFrac: 0.16, parallax: 0, seed: 51 },
    { kind: 'ridge', band: 'bottom', profile: 'dunes', color: 'far', alpha: 0.45, heightFrac: 0.05, baseFrac: 0.3, parallax: 2, seed: 52 },
    { kind: 'ridge', band: 'bottom', profile: 'dunes', color: 'ground', alpha: 0.5, heightFrac: 0.07, baseFrac: 1, parallax: 4, seed: 53 },
    { kind: 'ridge', band: 'edge', profile: 'crenellated', color: 'far', alpha: 0.45, heightFrac: 0.09, baseFrac: 0, parallax: 0, seed: 54 },
    {
      kind: 'props', band: 'edge', alpha: 0.5, acts: [1, 2],
      items: [{ sprite: 'torch', x: 0.06, y: 0.62, heightFrac: 0.25 }, { sprite: 'torch', x: 0.94, y: 0.62, heightFrac: 0.25 }],
    },
    {
      kind: 'props', band: 'edge', alpha: 0.5, acts: [0],
      items: [{ sprite: 'tower', x: 0.06, y: 0.62, heightFrac: 0.25 }, { sprite: 'tower', x: 0.94, y: 0.62, heightFrac: 0.25 }],
    },
  ],
  sprites: {
    drum: kettleDrum('accent', 'light', 'ink'),
    champion,
    fire: flame('accent', 'glow', 'light'),
    ember: flame('accent', 'glow', 'light'),
    tilak,
    torch: lamp('ink', 'accent'),
    tower: tower('far', 'far', true),
    camel: animal('ink', true, true),
    streak: streak('light', 'glow'),
    lantern,
    fox: animal('ink', false, true),
    ripples,
    peacock: peacock('ink', 'far', 'glow'),
  },
  goal: {
    kind: 'tug', band: 'bottom', yFrac: 0.42, you: 'drum', foe: 'champion', mid: 'fire', count: 1,
    start: 0.3, stepClean: 0.045, stepMiss: -0.03, neutral: 0.3, driftPerS: 0.03, heightFrac: 0.07,
  },
  // The fire races toward the champion during the Spark Storm.
  finale: { paletteIndex: 3, ambient: { kind: 'embers', count: 40, edgeOnly: true, color: 'glow' }, goalPush: 0.25 },
  cosmetics: {
    'camel-caravan': { sprite: 'camel', band: 'bottom', yFrac: 0.12, heightFrac: 0.045, from: 'left', durationMs: 7500, alpha: 0.5 },
    'shooting-star': { sprite: 'streak', band: 'edge', yFrac: 0.5, heightFrac: 0.06, from: 'left', durationMs: 2500, alpha: 0.5 },
    'sky-lantern': { sprite: 'lantern', band: 'edge', yFrac: 0.5, heightFrac: 0.06, from: 'right', durationMs: 7000, alpha: 0.5 },
    'desert-fox': { sprite: 'fox', band: 'bottom', yFrac: 0.85, heightFrac: 0.03, from: 'right', durationMs: 5500, alpha: 0.5 },
    'sand-ripples': { sprite: 'ripples', band: 'bottom', yFrac: 0.8, heightFrac: 0.03, from: 'left', durationMs: 5000, alpha: 0.45 },
    'fort-wall-peacock': { sprite: 'peacock', band: 'bottom', yFrac: 0.14, heightFrac: 0.05, from: 'right', durationMs: 6500, alpha: 0.5 },
  },
  particles: {
    burst: { color: 'accent', radius: 0.009, shape: 'spark' },
    collect: { color: 'glow', radius: 0.011, shape: 'spark' },
    ambient: { color: 'light', radius: 0.007, shape: 'disc' },
  },
  spotlightColor: '#FFA96B',
  collectible: { spriteId: 'ember', label: 'Embers' },
  captions: { miss: 'Almost!', decoy: 'Steady!' },
};
