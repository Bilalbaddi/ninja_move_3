/**
 * bhangra-kickback.scene.ts — the village akhara at Baisakhi, as pure data for the
 * game-agnostic scene renderer (src/lib/fun/scene). Palettes, backdrop layers,
 * sprites, the rows you dance forward through, the Baisakhi Beat finale, and a
 * drawable for every id in the theme's cosmeticsPool.
 *
 * You start in the back row. Each clean kick moves you forward; the rows are drawn
 * from events the engine already emits — nothing here can touch a score.
 */
import { child, cart, dhol, figure, gem, kite, peacock, stalks, tractor } from '@/lib/fun/scene/sprite-kit';
import type { SceneDescription } from '@/lib/fun/scene/types';

export const BHANGRA_SCENE: SceneDescription = {
  palettes: [
    // Act 1 — Morning practice: low gold sun, dusty pink sky.
    { skyTop: '#F6A96B', skyBottom: '#FBD9A0', ground: '#6B4A2A', far: '#C99A4B', accent: '#F2B01E', glow: '#FFE28A', ink: '#3A2515', light: '#FFF3D0' },
    // Act 2 — Afternoon rehearsal: high bright blue sky, orange turbans.
    { skyTop: '#4FA3E8', skyBottom: '#BFE3F5', ground: '#7A5A2E', far: '#D9B04A', accent: '#FF7A1A', glow: '#FFF0A0', ink: '#2C2A20', light: '#FFFFFF' },
    // Act 3 — Festival eve: purple dusk, magenta sashes, lantern light.
    { skyTop: '#5B2A7A', skyBottom: '#F08A5D', ground: '#4A2A3A', far: '#B8564A', accent: '#FF3D8B', glow: '#FFC15E', ink: '#24102E', light: '#FFE1B0' },
    // Finale — Baisakhi Beat: the harvest opens in wheat-gold.
    { skyTop: '#E9A22B', skyBottom: '#FFE08A', ground: '#8A5A1A', far: '#E8B94A', accent: '#FFC400', glow: '#FFF1A8', ink: '#4A2E0C', light: '#FFF7D6' },
  ],
  actStartsMs: [0, 10000, 20000],
  backdrop: [
    { kind: 'sky', band: 'top', alpha: 0.35 },
    { kind: 'sky', band: 'bottom', alpha: 0.3 },
    { kind: 'lights', band: 'top', alpha: 0.35, acts: [0, 1], points: [{ x: 0.78, y: 0.6, r: 0.42, color: 'glow' }] },
    {
      kind: 'lights', band: 'top', alpha: 0.35, flickerHz: 1.2, acts: [2],
      points: [
        { x: 0.12, y: 0.7, r: 0.16, color: 'glow' }, { x: 0.34, y: 0.5, r: 0.14, color: 'glow' },
        { x: 0.58, y: 0.7, r: 0.16, color: 'glow' }, { x: 0.84, y: 0.5, r: 0.14, color: 'glow' },
      ],
    },
    { kind: 'ridge', band: 'bottom', profile: 'rolling', color: 'far', alpha: 0.45, heightFrac: 0.05, baseFrac: 0.3, parallax: 3, seed: 11 },
    { kind: 'stripes', band: 'bottom', count: 5, color: 'accent', alpha: 0.32, baseFrac: 0.3, heightFrac: 0.1, parallax: 5 },
    { kind: 'ridge', band: 'bottom', profile: 'rolling', color: 'ground', alpha: 0.5, heightFrac: 0.07, baseFrac: 1, parallax: 0, seed: 12 },
    { kind: 'ridge', band: 'edge', profile: 'crenellated', color: 'ground', alpha: 0.5, heightFrac: 0.1, baseFrac: 0, parallax: 0, seed: 13 },
    { kind: 'crowd', band: 'edge', rows: 2, count: 7, color: 'ink', alpha: 0.5, heightFrac: 0.05, baseFrac: 0.5, seed: 14 },
    {
      kind: 'props', band: 'bottom', alpha: 0.5,
      items: [{ sprite: 'field', x: 0.07, y: 0.8, heightFrac: 0.06, sway: true }, { sprite: 'field', x: 0.93, y: 0.8, heightFrac: 0.06, sway: true }],
    },
  ],
  sprites: {
    dancer: figure({ body: 'ink', accent: 'accent', hat: 'turban', arms: 'up' }),
    you: figure({ body: 'accent', accent: 'light', hat: 'turban', arms: 'up', broad: 1.1 }),
    dhol: dhol('accent', 'light', 'ink'),
    pin: gem('accent', 'light'),
    field: stalks('far', 'accent'),
    tractor: tractor('accent', 'ink', 'light'),
    peacock: peacock('ink', 'far', 'glow'),
    kite: kite('accent', 'light'),
    child: child('ink', 'accent'),
    stall: cart('far', 'accent', 'ink'),
  },
  goal: {
    kind: 'rows', band: 'bottom', yFrac: 0.4, you: 'you', foe: 'dancer', count: 3,
    start: 0, stepClean: 0.075, stepMiss: 0, neutral: 0, driftPerS: 0, heightFrac: 0.07,
  },
  finale: { paletteIndex: 3, ambient: { kind: 'petals', count: 36, edgeOnly: false, color: 'accent' } },
  cosmetics: {
    tractor: { sprite: 'tractor', band: 'bottom', yFrac: 0.2, heightFrac: 0.05, from: 'left', durationMs: 6500, alpha: 0.5 },
    'mustard-field-sway': { sprite: 'field', band: 'bottom', yFrac: 0.25, heightFrac: 0.06, from: 'right', durationMs: 5000, alpha: 0.45 },
    peacock: { sprite: 'peacock', band: 'bottom', yFrac: 0.25, heightFrac: 0.05, from: 'right', durationMs: 6000, alpha: 0.5 },
    kite: { sprite: 'kite', band: 'edge', yFrac: 0.5, heightFrac: 0.07, from: 'left', durationMs: 7000, alpha: 0.5 },
    'child-copying': { sprite: 'child', band: 'bottom', yFrac: 0.3, heightFrac: 0.04, from: 'left', durationMs: 5500, alpha: 0.5 },
    'jalebi-stall': { sprite: 'stall', band: 'bottom', yFrac: 0.2, heightFrac: 0.05, from: 'right', durationMs: 7000, alpha: 0.5 },
  },
  particles: {
    burst: { color: 'accent', radius: 0.009, shape: 'disc' },
    collect: { color: 'glow', radius: 0.011, shape: 'spark' },
    ambient: { color: 'light', radius: 0.007, shape: 'petal' },
  },
  spotlightColor: '#FFB627',
  collectible: { spriteId: 'dhol', label: 'Dhol beats' },
  captions: { miss: 'Almost!' },
};
