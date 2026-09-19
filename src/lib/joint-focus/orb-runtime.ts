/**
 * orb-runtime.ts — the one place a game layer plugs the orb layer in, so all
 * four games wire it identically: build the controller from the game's rules,
 * subscribe it to the game's event bus, and paint it each render frame.
 *
 * Only created when the fun layer is on (`?fun=0` never constructs it), and it
 * is fed only by bus events and the newest pose sample — it has no handle on
 * any engine.
 */
import type { GameEventBus } from '@/lib/fun/event-bus';
import type { ParticlePool } from '@/lib/fun/particles';
import { OrbController, wireOrbs, type OrbRules, type OrbSample, type OrbScale } from './orbs';
import { drawOrbs } from './orbs-draw';
import { playOrbTone } from './orb-tones';

export interface OrbRuntimeOptions {
  bus: GameEventBus;
  rules: OrbRules;
  scale: OrbScale;
  reducedMotion: () => boolean;
  isMuted: () => boolean;
  particles: ParticlePool;
  /** Override the synthesized tones (tests). */
  playTone?: typeof playOrbTone;
}

export interface OrbRuntime {
  controller: OrbController;
  /** Ingest the newest pose sample and paint the orb layer for `nowMs`. */
  frame(ctx: CanvasRenderingContext2D, w: number, h: number, nowMs: number, sample: OrbSample | null): void;
  dispose(): void;
}

export function createOrbRuntime(o: OrbRuntimeOptions): OrbRuntime {
  const play = o.playTone ?? playOrbTone;
  const controller = new OrbController({
    rules: o.rules,
    scale: o.scale,
    reducedMotion: o.reducedMotion(),
    // Mute silences orb sounds too.
    onSound: (key) => { if (!o.isMuted()) play(key); },
    onBurst: (x, y) => {
      if (o.reducedMotion()) return; // reduced motion: the ring/tick just fades, no particles
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        o.particles.spawn({ x, y, vx: Math.cos(a) * 0.25, vy: Math.sin(a) * 0.25, lifeMs: 500, kind: 'orb-burst' });
      }
    },
  });
  const off = wireOrbs(o.bus, controller);
  return {
    controller,
    frame(ctx, w, h, nowMs, sample) {
      const reduced = o.reducedMotion();
      controller.setReducedMotion(reduced);
      controller.ingest(nowMs, sample, w / h);
      drawOrbs(ctx, w, h, controller.render(nowMs), reduced);
    },
    dispose: off,
  };
}
