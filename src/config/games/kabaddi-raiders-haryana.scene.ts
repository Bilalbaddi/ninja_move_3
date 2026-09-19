/**
 * kabaddi-raiders-haryana.scene.ts — a floodlit mud pitch at night, as pure data.
 *
 * A line of defenders faces you. Each clean tuck, your raider ducks a lunging arm
 * and that defender grabs air; the crowd on the stands roars a little on every slip.
 * The Final Raid brightens the floodlights and the defenders close in.
 */
import { animal, cart, figure, kite, lamp, tractor } from '@/lib/fun/scene/sprite-kit';
import type { SceneDescription, SpriteOp, VectorSprite } from '@/lib/fun/scene/types';

const fireworks: VectorSprite = (() => {
  const ops: SpriteOp[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ops.push({ t: 'line', pts: [0, -60, Math.cos(a) * 34, -60 + Math.sin(a) * 34], stroke: i % 2 ? 'glow' : 'accent', width: 4, alpha: 0.9 });
  }
  ops.push({ t: 'ell', cx: 0, cy: -60, rx: 5, ry: 5, fill: 'light' });
  return { w: 90, h: 100, ops };
})();

const tinDrummer: VectorSprite = {
  w: 80, h: 100,
  ops: [
    ...figure({ body: 'ink', accent: 'accent', hat: 'cap', arms: 'clap', strikeArm: 'strike' }).ops,
    { t: 'rect', x: 14, y: -34, w: 26, h: 24, r: 3, fill: 'accent' },
    { t: 'rect', x: 14, y: -34, w: 26, h: 5, fill: 'light', alpha: 0.7 },
  ],
};

const raidPoint: VectorSprite = {
  w: 70, h: 100,
  ops: [
    { t: 'poly', pts: [-14, -6, -4, -44, 6, -44, 16, -6, 0, -18], fill: 'glow', alpha: 0.9 },
    { t: 'ell', cx: 0, cy: -62, rx: 26, ry: 26, fill: 'accent' },
    { t: 'ell', cx: 0, cy: -62, rx: 19, ry: 19, fill: 'ink', alpha: 0.35 },
    { t: 'poly', pts: [0, -80, 6, -66, 20, -66, 9, -57, 13, -43, 0, -52, -13, -43, -9, -57, -20, -66, -6, -66], fill: 'light' },
  ],
};

const kambal: VectorSprite = {
  w: 90, h: 100,
  ops: [
    { t: 'rect', x: -40, y: -70, w: 80, h: 60, r: 6, fill: 'accent' },
    { t: 'rect', x: -40, y: -56, w: 80, h: 8, fill: 'ink', alpha: 0.7 },
    { t: 'rect', x: -40, y: -34, w: 80, h: 8, fill: 'ink', alpha: 0.7 },
    { t: 'line', pts: [-30, -70, -30, -78, -18, -78], stroke: 'light', width: 3, alpha: 0.8 },
  ],
};

export const KABADDI_SCENE: SceneDescription = {
  palettes: [
    // Act 1 — Warm-up at dusk.
    { skyTop: '#3B2A5C', skyBottom: '#E0794A', ground: '#5A3A26', far: '#2B1F3F', accent: '#F5C542', glow: '#FFD08A', ink: '#150E1F', light: '#FFF0D6' },
    // Act 2 — Floodlights on.
    { skyTop: '#0B1230', skyBottom: '#27366B', ground: '#4A3322', far: '#172047', accent: '#FFD23F', glow: '#FFF6C9', ink: '#080B1A', light: '#FFFFFF' },
    // Act 3 — Match point.
    { skyTop: '#1A0B2E', skyBottom: '#6B1F4A', ground: '#43241E', far: '#2A1040', accent: '#FF9A3D', glow: '#FFC58F', ink: '#0D0616', light: '#FFE9D0' },
    // Finale — Final Raid: floodlights at full, the crowd on its feet.
    { skyTop: '#0A1442', skyBottom: '#3E4FA8', ground: '#5A4230', far: '#1E2A6B', accent: '#FFC400', glow: '#FFFFFF', ink: '#04061A', light: '#FFFFFF' },
  ],
  actStartsMs: [0, 10000, 20000],
  backdrop: [
    { kind: 'sky', band: 'top', alpha: 0.35 },
    { kind: 'sky', band: 'bottom', alpha: 0.3 },
    { kind: 'lights', band: 'top', alpha: 0.3, acts: [0], points: [{ x: 0.5, y: 1, r: 0.6, color: 'glow' }] },
    {
      kind: 'lights', band: 'top', alpha: 0.35, flickerHz: 0.8, acts: [1, 2],
      points: [{ x: 0.1, y: 0.8, r: 0.32, color: 'glow' }, { x: 0.9, y: 0.8, r: 0.32, color: 'glow' }, { x: 0.5, y: 0.6, r: 0.3, color: 'glow' }],
    },
    { kind: 'crowd', band: 'bottom', rows: 2, count: 18, color: 'ink', alpha: 0.5, heightFrac: 0.032, baseFrac: 0.12, seed: 31 },
    { kind: 'crowd', band: 'edge', rows: 3, count: 9, color: 'ink', alpha: 0.5, heightFrac: 0.05, baseFrac: 0.5, seed: 32 },
    { kind: 'stripes', band: 'bottom', count: 3, color: 'light', alpha: 0.4, baseFrac: 0.56, heightFrac: 0.2, parallax: 0 },
    { kind: 'ridge', band: 'bottom', profile: 'flat', color: 'ground', alpha: 0.5, heightFrac: 0.09, baseFrac: 1, parallax: 0, seed: 33 },
    {
      kind: 'props', band: 'edge', alpha: 0.5,
      items: [{ sprite: 'lamp', x: 0.06, y: 0.62, heightFrac: 0.3 }, { sprite: 'lamp', x: 0.94, y: 0.62, heightFrac: 0.3 }],
    },
  ],
  sprites: {
    raider: figure({ body: 'accent', accent: 'light', hat: 'cloth', arms: 'reach', crouch: true, broad: 1.05 }),
    defender: figure({ body: 'ink', accent: 'accent', hat: 'none', arms: 'reach', strikeArm: 'lunge', crouch: true, broad: 1.1 }),
    point: raidPoint,
    kambal,
    lamp: lamp('ink', 'glow'),
    tractor: tractor('accent', 'ink', 'light'),
    fireworks,
    dog: animal('ink', false, true),
    kite: kite('accent', 'light'),
    tin: tinDrummer,
    stall: cart('far', 'accent', 'ink'),
  },
  goal: {
    kind: 'foe-line', band: 'bottom', yFrac: 0.3, you: 'raider', foe: 'defender', count: 5,
    start: 0, stepClean: 0.2, stepMiss: 0, neutral: 0, driftPerS: 0, heightFrac: 0.085,
  },
  finale: { paletteIndex: 3, ambient: { kind: 'embers', count: 32, edgeOnly: true, color: 'glow' } },
  cosmetics: {
    'tractor-passing': { sprite: 'tractor', band: 'bottom', yFrac: 0.15, heightFrac: 0.045, from: 'left', durationMs: 6500, alpha: 0.5 },
    'distant-fireworks': { sprite: 'fireworks', band: 'edge', yFrac: 0.5, heightFrac: 0.1, from: 'right', durationMs: 4500, alpha: 0.5 },
    'village-dog': { sprite: 'dog', band: 'bottom', yFrac: 0.85, heightFrac: 0.035, from: 'right', durationMs: 6000, alpha: 0.5 },
    kite: { sprite: 'kite', band: 'edge', yFrac: 0.5, heightFrac: 0.07, from: 'left', durationMs: 7000, alpha: 0.5 },
    'kid-drumming-on-a-tin': { sprite: 'tin', band: 'bottom', yFrac: 0.2, heightFrac: 0.045, from: 'left', durationMs: 5500, alpha: 0.5 },
    'lassi-stall': { sprite: 'stall', band: 'bottom', yFrac: 0.15, heightFrac: 0.045, from: 'right', durationMs: 7000, alpha: 0.5 },
  },
  particles: {
    burst: { color: 'accent', radius: 0.009, shape: 'disc' },
    collect: { color: 'glow', radius: 0.011, shape: 'spark' },
    ambient: { color: 'light', radius: 0.007, shape: 'disc' },
  },
  spotlightColor: '#E7C77D',
  collectible: { spriteId: 'point', label: 'Raid points' },
  captions: { miss: 'Almost — again!' },
};
