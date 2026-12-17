/**
 * light-ramp.test.ts — the continuous dawn under The Zanskar Ice Crossing: continuous (no
 * discontinuity between adjacent samples), monotonic in brightness, the HUD contrast threshold
 * DERIVED from the ramp (not a literal), and the one warm colour held back for the last third.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  BRIGHT_SKY_LUMINANCE, WHITE_ON_SKY_MIN_CONTRAST, compileLightRamp, createLightSample, deriveBrightThreshold,
  relativeLuminance, sampleLightRamp, skyLuminanceAt, type LightSample,
} from '@/lib/fun/narrative/light-ramp';
import { ACT_BLEND_BAND, ACT_BOUNDS } from '@/lib/fun/narrative/acts';
import {
  ZANSKAR_BRIGHT_SKY_START, ZANSKAR_FROST, ZANSKAR_LIGHT, ZANSKAR_LIGHT_RAMP, ZANSKAR_SCENE,
} from '@/config/games/zanskar-ice-crossing.scene';
import { GAME } from '@/games/zanskar-ice-crossing/activity';

const N = 1000;
const EPS = 1.5; // max per-channel change (0..255) between adjacent samples 1/N apart

function samples(): LightSample[] {
  return Array.from({ length: N + 1 }, (_, i) => {
    const s = createLightSample();
    sampleLightRamp(ZANSKAR_LIGHT, i / N, s);
    return s;
  });
}

describe('light-ramp — the light coming up the gorge', () => {
  const all = samples();

  it('is continuous: no discontinuity above a small epsilon between adjacent sampled progress values', () => {
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1]; const b = all[i];
      for (const k of ['sky', 'wall', 'iceNear', 'iceFar', 'ambient'] as const) {
        expect(Math.abs(a[k].r - b[k].r)).toBeLessThan(EPS);
        expect(Math.abs(a[k].g - b[k].g)).toBeLessThan(EPS);
        expect(Math.abs(a[k].b - b[k].b)).toBeLessThan(EPS);
      }
      expect(Math.abs(a.intensity - b.intensity)).toBeLessThan(0.01);
      expect(Math.abs(a.sun - b.sun)).toBeLessThan(0.01);
    }
  });

  it('is monotonic in brightness: sky, ice and intensity never dim as the run goes on', () => {
    for (let i = 1; i < all.length; i++) {
      expect(relativeLuminance(all[i].sky)).toBeGreaterThanOrEqual(relativeLuminance(all[i - 1].sky) - 1e-12);
      expect(relativeLuminance(all[i].iceNear)).toBeGreaterThanOrEqual(relativeLuminance(all[i - 1].iceNear) - 1e-12);
      expect(all[i].intensity).toBeGreaterThanOrEqual(all[i - 1].intensity - 1e-12);
      expect(all[i].sun).toBeGreaterThanOrEqual(all[i - 1].sun - 1e-12);
    }
    expect(relativeLuminance(all[N].sky)).toBeGreaterThan(relativeLuminance(all[0].sky) * 10);
  });

  it('uses the art-direction stops: blue hour, grey morning, the wind', () => {
    const skies = ZANSKAR_LIGHT_RAMP.stops.map((s) => s.sky);
    expect(skies.slice(0, 3)).toEqual(['#24344F', '#8FA3B5', '#C8D8E4']);
    expect(ZANSKAR_LIGHT_RAMP.stops.map((s) => s.wall).slice(0, 3)).toEqual(['#1A2436', '#5A6A78', '#6E7C88']);
    expect(ZANSKAR_LIGHT_RAMP.stops.map((s) => s.iceNear).slice(0, 3)).toEqual(['#3E5673', '#B8C9D6', '#DCE9F2']);
    expect(ZANSKAR_LIGHT_RAMP.stops.map((s) => s.iceFar).slice(0, 3)).toEqual(['#2E4159', '#9AAFBF', '#C4D6E4']);
    expect(ZANSKAR_LIGHT_RAMP.sunColor).toBe('#E8B04B');
  });

  it('the amber is held back: zero sun until the Act III boundary, rising only after, full when the Frozen Crossing ends, then held', () => {
    const s = createLightSample();
    for (let i = 0; i <= 1000; i++) {
      const p = (i / 1000) * ACT_BOUNDS.ACT3_START;
      sampleLightRamp(ZANSKAR_LIGHT, p, s);
      expect(s.sun).toBe(0);
    }
    sampleLightRamp(ZANSKAR_LIGHT, ACT_BOUNDS.ACT3_START + 0.05, s);
    expect(s.sun).toBeGreaterThan(0);
    sampleLightRamp(ZANSKAR_LIGHT, GAME.FROZEN_END_MS / GAME.DURATION_MS, s);
    expect(s.sun).toBe(1);
    sampleLightRamp(ZANSKAR_LIGHT, 1, s);
    expect(s.sun).toBe(1);
  });

  it('the amber on the wall tops is the ONLY warm colour in the world — every other scene, ramp and frost colour is cool', () => {
    const warm = (hex: string) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) & 255) > (n & 255) + 8; };
    const colours: string[] = [
      ...ZANSKAR_SCENE.palettes.flatMap((p) => Object.values(p)),
      ...ZANSKAR_LIGHT_RAMP.stops.flatMap((s) => [s.sky, s.wall, s.iceNear, s.iceFar, s.ambient]),
      ZANSKAR_FROST.color, ZANSKAR_SCENE.spotlightColor,
    ];
    for (const c of colours) expect(warm(c), c).toBe(false);
    expect(warm(ZANSKAR_LIGHT_RAMP.sunColor)).toBe(true);
  });

  it('nothing decorative takes a colour that means "act now" (the knee ring, the orb, the hip line)', () => {
    const orbSrc = fs.readFileSync(path.resolve(__dirname, '../../../../lib/joint-focus/orbs-draw.ts'), 'utf8');
    const jointFocus = new Set(
      Array.from(orbSrc.matchAll(/const (GREEN|GREEN_LIGHT|RED|BLUE) = '(#[0-9A-Fa-f]{6})'/g)).map((m) => m[2].toUpperCase()),
    );
    expect(jointFocus.size).toBe(4);
    jointFocus.add(ZANSKAR_SCENE.spotlightColor.toUpperCase());
    const decorative = [
      ...ZANSKAR_SCENE.palettes.flatMap((p) => Object.values(p)),
      ...ZANSKAR_LIGHT_RAMP.stops.flatMap((s) => [s.sky, s.wall, s.iceNear, s.iceFar, s.ambient]),
      ZANSKAR_LIGHT_RAMP.sunColor, ZANSKAR_FROST.color,
    ];
    for (const c of decorative) expect(jointFocus.has(c.toUpperCase()), c).toBe(false);
  });

  describe('the HUD contrast threshold', () => {
    it('is DERIVED from the ramp: the first progress at which white-on-sky contrast drops under WCAG large-text AA, minus one blend band', () => {
      expect(BRIGHT_SKY_LUMINANCE).toBeCloseTo(1.05 / WHITE_ON_SKY_MIN_CONTRAST - 0.05, 12);
      expect(ZANSKAR_BRIGHT_SKY_START).toBe(deriveBrightThreshold(ZANSKAR_LIGHT));
      const crossing = ZANSKAR_BRIGHT_SKY_START + ACT_BLEND_BAND;
      expect(skyLuminanceAt(ZANSKAR_LIGHT, crossing + 1e-6)).toBeGreaterThanOrEqual(BRIGHT_SKY_LUMINANCE - 1e-6);
      expect(skyLuminanceAt(ZANSKAR_LIGHT, crossing - 1e-3)).toBeLessThan(BRIGHT_SKY_LUMINANCE);
    });

    it('firms the chrome up BEFORE the sky turns, and well before Act III', () => {
      expect(skyLuminanceAt(ZANSKAR_LIGHT, ZANSKAR_BRIGHT_SKY_START)).toBeLessThan(BRIGHT_SKY_LUMINANCE);
      expect(ZANSKAR_BRIGHT_SKY_START).toBeGreaterThan(0);
      expect(ZANSKAR_BRIGHT_SKY_START).toBeLessThan(ACT_BOUNDS.ACT3_START);
    });

    it('moves when the ramp moves — so it cannot be a literal', () => {
      const later = compileLightRamp({
        ...ZANSKAR_LIGHT_RAMP,
        stops: ZANSKAR_LIGHT_RAMP.stops.map((s, i) => (i === 1 ? { ...s, at: 0.6 } : s)),
      });
      expect(deriveBrightThreshold(later)).toBeGreaterThan(ZANSKAR_BRIGHT_SKY_START);
      const src = fs.readFileSync(path.resolve(__dirname, '../../../../config/games/zanskar-ice-crossing.scene.ts'), 'utf8');
      expect(src).toMatch(/export const ZANSKAR_BRIGHT_SKY_START = deriveBrightThreshold\(ZANSKAR_LIGHT\);/);
      const layer = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');
      expect(layer).toMatch(/runProgress >= ZANSKAR_BRIGHT_SKY_START \? 'bright' : 'dark'/);
    });
  });

  it('sampling allocates nothing per frame: it writes into an out-param and returns void', () => {
    const s = createLightSample();
    const ref = s.sky;
    expect(sampleLightRamp(ZANSKAR_LIGHT, 0.5, s)).toBeUndefined();
    expect(s.sky).toBe(ref);
  });

  it('a NaN / out-of-range progress lands on a real colour, never NaN', () => {
    const s = createLightSample();
    for (const p of [NaN, -1, 2, Infinity]) {
      sampleLightRamp(ZANSKAR_LIGHT, p, s);
      expect(Number.isFinite(s.sky.r + s.sky.g + s.sky.b + s.sun + s.intensity)).toBe(true);
    }
  });
});
