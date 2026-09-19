/**
 * test-utils.ts — jsdom has no canvas and no Path2D. These stand-ins record what a
 * renderer does so a test can assert the ORDER of clip/draw calls and that nothing
 * throws. (Pixel-level checks run in a real browser, see scripts/worlds/.)
 * Only imported by *.test.ts files.
 */
import type { ActPalette, SceneDescription } from './types';

export interface CallRecord { name: string; args: unknown[] }

export class FakePath2D {
  readonly ops: string[] = [];
  moveTo(): void { this.ops.push('moveTo'); }
  lineTo(): void { this.ops.push('lineTo'); }
  rect(x: number, y: number, w: number, h: number): void { this.ops.push(`rect:${x},${y},${w},${h}`); }
  ellipse(): void { this.ops.push('ellipse'); }
  closePath(): void { this.ops.push('closePath'); }
}

export function installFakePath2D(): void {
  (globalThis as unknown as { Path2D: typeof FakePath2D }).Path2D = FakePath2D;
}

const gradient = { addColorStop: () => undefined };

/** A recording 2D context: every method call is logged, properties are plain fields. */
export function makeFakeCtx(width = 375, height = 812): { ctx: CanvasRenderingContext2D; calls: CallRecord[] } {
  const calls: CallRecord[] = [];
  const store: Record<string, unknown> = { canvas: { width, height } };
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return (...args: unknown[]) => { calls.push({ name: prop, args }); return gradient; };
      }
      return (...args: unknown[]) => { calls.push({ name: prop, args }); return undefined; };
    },
    set(target, prop: string, value: unknown) { target[prop] = value; return true; },
  };
  return { ctx: new Proxy(store, handler) as unknown as CanvasRenderingContext2D, calls };
}

const P = (over: Partial<ActPalette> = {}): ActPalette => ({
  skyTop: '#101830', skyBottom: '#304060', ground: '#402810', far: '#203050',
  accent: '#FFB040', glow: '#FFD080', ink: '#0A0A12', light: '#FFE8C0', ...over,
});

/** A minimal but complete scene, for tests of the shared code that need no particular game. */
export function fixtureScene(over: Partial<SceneDescription> = {}): SceneDescription {
  return {
    palettes: [P(), P({ accent: '#40B0FF' }), P({ accent: '#FF6090' }), P({ accent: '#FFFFFF' })],
    actStartsMs: [0, 10000, 20000],
    backdrop: [
      { kind: 'sky', band: 'top', alpha: 0.3 },
      { kind: 'sky', band: 'bottom', alpha: 0.3 },
      { kind: 'lights', band: 'top', alpha: 0.3, flickerHz: 1, points: [{ x: 0.5, y: 0.5, r: 0.2, color: 'glow' }] },
      { kind: 'ridge', band: 'bottom', profile: 'dunes', color: 'ground', alpha: 0.5, heightFrac: 0.05, baseFrac: 0.6, parallax: 6, seed: 3 },
      { kind: 'ridge', band: 'edge', profile: 'jagged', color: 'far', alpha: 0.4, heightFrac: 0.1, baseFrac: 0, parallax: 0, seed: 4 },
      { kind: 'crowd', band: 'bottom', rows: 2, count: 12, color: 'ink', alpha: 0.4, heightFrac: 0.03, baseFrac: 0.5, seed: 5 },
      { kind: 'stripes', band: 'bottom', count: 4, color: 'light', alpha: 0.3, baseFrac: 0.4, heightFrac: 0.1, parallax: 8 },
      { kind: 'props', band: 'bottom', alpha: 0.5, items: [{ sprite: 'dot', x: 0.2, y: 0.5, heightFrac: 0.04, sway: true }] },
    ],
    sprites: {
      dot: { w: 40, h: 100, ops: [{ t: 'ell', cx: 0, cy: -50, rx: 20, ry: 50, fill: 'accent' }] },
      person: {
        w: 40, h: 100,
        ops: [
          { t: 'ell', cx: 0, cy: -88, rx: 10, ry: 10, fill: 'ink' },
          { t: 'rect', x: -12, y: -75, w: 24, h: 45, r: 8, fill: 'ink' },
          { t: 'line', pts: [8, -68, 26, -50], stroke: 'ink', width: 6, rot: { ch: 'strike', px: 8, py: -68, deg: -40 } },
          { t: 'poly', pts: [-10, -30, 10, -30, 6, 0, -6, 0], fill: 'ink' },
        ],
      },
    },
    goal: {
      kind: 'tug', band: 'bottom', yFrac: 0.45, you: 'person', foe: 'person', mid: 'dot', count: 3,
      start: 0.5, stepClean: 0.05, stepMiss: -0.03, neutral: 0.5, driftPerS: 0.05, heightFrac: 0.07,
    },
    finale: { paletteIndex: 3, ambient: { kind: 'embers', count: 24, edgeOnly: true, color: 'accent' }, goalPush: 0.1 },
    cosmetics: {
      dot: { sprite: 'dot', band: 'bottom', yFrac: 0.4, heightFrac: 0.03, from: 'left', durationMs: 4000, alpha: 0.4 },
    },
    particles: {
      burst: { color: 'accent', radius: 0.008, shape: 'disc' },
      collect: { color: 'glow', radius: 0.01, shape: 'spark' },
      ambient: { color: 'light', radius: 0.006, shape: 'disc' },
    },
    spotlightColor: '#FFB040',
    collectible: { spriteId: 'dot', label: 'Beats' },
    captions: { miss: 'Almost!', decoy: 'Steady!' },
    ...over,
  };
}
