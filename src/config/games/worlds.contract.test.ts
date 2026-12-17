/**
 * worlds.contract.test.ts — the per-game acceptance tests that a screenshot cannot give:
 * every theme's scene is complete and safe, and its world spawns particles on EVERY
 * repScored (the test that would have caught the last round's failure).
 * Add a game to WORLDS as its world lands.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { GameEventBus } from '@/lib/fun/event-bus';
import { ParticlePool } from '@/lib/fun/particles';
import { createWorldRuntime } from '@/lib/fun/scene/world-runtime';
import { SceneRenderer } from '@/lib/fun/scene/renderer';
import { BACKDROP_MAX_ALPHA, ATMOSPHERE_MAX_ALPHA } from '@/lib/fun/scene/safe-rect';
import { installFakePath2D, makeFakeCtx } from '@/lib/fun/scene/test-utils';
import type { SceneDescription } from '@/lib/fun/scene/types';
import { BHANGRA_KICKBACK_THEME } from './bhangra-kickback.theme';
import { ZANSKAR_ICE_CROSSING_THEME } from './zanskar-ice-crossing.theme';
import { KABADDI_RAIDERS_HARYANA_THEME } from './kabaddi-raiders-haryana.theme';
import { BIHU_BOAT_RACE_THEME } from './bihu-boat-race.theme';
import { NAGADA_DUEL_THEME } from './nagada-duel.theme';

interface WorldEntry {
  slug: string;
  scene: SceneDescription;
  cosmeticsPool: readonly string[];
  layerFile: string;
  spotlightWasHardCoded: boolean;
}

const WORLDS: WorldEntry[] = [
  {
    slug: 'bhangra-kickback', scene: BHANGRA_KICKBACK_THEME.scene, cosmeticsPool: BHANGRA_KICKBACK_THEME.cosmeticsPool,
    layerFile: 'bhangra-kickback', spotlightWasHardCoded: true,
  },
  {
    slug: 'zanskar-ice-crossing', scene: ZANSKAR_ICE_CROSSING_THEME.scene, cosmeticsPool: ZANSKAR_ICE_CROSSING_THEME.cosmeticsPool,
    layerFile: 'zanskar-ice-crossing', spotlightWasHardCoded: true,
  },
  {
    slug: 'kabaddi-raiders-haryana', scene: KABADDI_RAIDERS_HARYANA_THEME.scene, cosmeticsPool: KABADDI_RAIDERS_HARYANA_THEME.cosmeticsPool,
    layerFile: 'kabaddi-raiders-haryana', spotlightWasHardCoded: true,
  },
  {
    slug: 'bihu-boat-race', scene: BIHU_BOAT_RACE_THEME.scene, cosmeticsPool: BIHU_BOAT_RACE_THEME.cosmeticsPool,
    layerFile: 'bihu-boat-race', spotlightWasHardCoded: true,
  },
  {
    slug: 'nagada-duel', scene: NAGADA_DUEL_THEME.scene, cosmeticsPool: NAGADA_DUEL_THEME.cosmeticsPool,
    layerFile: 'nagada-duel', spotlightWasHardCoded: true,
  },
];

beforeEach(() => { installFakePath2D(); });

describe.each(WORLDS)('world contract — $slug', (w) => {
  it('has 3 act palettes + a finale, in 6-digit hex, and act starts 0/10/20 s', () => {
    expect(w.scene.palettes.length).toBeGreaterThanOrEqual(4);
    for (const p of w.scene.palettes) for (const v of Object.values(p)) expect(v).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(w.scene.actStartsMs).toEqual([0, 10000, 20000]);
  });

  it('the three acts differ in sky, so they read as a change of light, not just a banner', () => {
    const [a, b, c] = w.scene.palettes;
    expect(new Set([a.skyTop, b.skyTop, c.skyTop]).size).toBe(3);
    expect(w.scene.palettes[w.scene.finale.paletteIndex].skyTop).not.toBe(c.skyTop);
  });

  it('every sprite id referenced by layers, goal, cosmetics and the collectible exists', () => {
    const ids = new Set(Object.keys(w.scene.sprites));
    const used: string[] = [w.scene.collectible.spriteId, ...Object.values(w.scene.cosmetics).map((c) => c.sprite)];
    if (w.scene.goal) for (const k of ['you', 'foe', 'mid'] as const) { const v = w.scene.goal[k]; if (v) used.push(v); }
    for (const l of w.scene.backdrop) if (l.kind === 'props') for (const it of l.items) used.push(it.sprite);
    for (const id of used) expect(ids.has(id)).toBe(true);
  });

  it('a cosmetic is DRAWN (a shape) for every id in the theme cosmeticsPool — never a sentence', () => {
    for (const id of w.cosmeticsPool) {
      const def = w.scene.cosmetics[id];
      expect(def, `cosmetic ${id}`).toBeDefined();
      expect(w.scene.sprites[def.sprite].ops.length).toBeGreaterThanOrEqual(2);
      expect(def.alpha).toBeLessThanOrEqual(BACKDROP_MAX_ALPHA);
    }
  });

  it('every backdrop layer respects the alpha caps; element layers never sit in the top band', () => {
    for (const l of w.scene.backdrop) {
      const cap = l.kind === 'sky' || l.kind === 'lights' ? ATMOSPHERE_MAX_ALPHA : BACKDROP_MAX_ALPHA;
      expect(l.alpha).toBeLessThanOrEqual(cap);
      if (l.kind !== 'sky' && l.kind !== 'lights') expect(l.band).not.toBe('top');
    }
    if (w.scene.goal) expect(w.scene.goal.band).not.toBe('top');
  });

  it('flicker is at most 2 Hz and captions are encouraging', () => {
    for (const l of w.scene.backdrop) if (l.kind === 'lights' && l.flickerHz) expect(l.flickerHz).toBeLessThanOrEqual(2);
    expect(JSON.stringify(w.scene.captions)).not.toMatch(/wrong|fail|\bout\b|error|✗|×/i);
  });

  it('particles.spawn() is called at least once per repScored — normal and reduced motion', () => {
    for (const reduced of [false, true]) {
      const bus = new GameEventBus();
      const pool = new ParticlePool(48);
      const spawn = vi.spyOn(pool, 'spawn');
      const world = createWorldRuntime({
        bus, scene: w.scene, particles: pool, reducedMotion: () => reduced, sceneEnabled: true, getJoint: () => ({ x: 0.5, y: 0.5 }),
      });
      const { ctx } = makeFakeCtx();
      world.frame(ctx, 375, 812, 0);
      for (let i = 0; i < 12; i++) {
        const before = spawn.mock.calls.length;
        bus.emit('repScored', { cueId: `c${i}` });
        expect(spawn.mock.calls.length, `rep ${i} reduced=${reduced}`).toBeGreaterThan(before);
        world.frame(ctx, 375, 812, 100 + i * 500);
      }
      world.dispose();
    }
  });

  it('a full 30 s of events at the fastest cadence draws without throwing, every act and the finale', () => {
    const bus = new GameEventBus();
    const world = createWorldRuntime({
      bus, scene: w.scene, particles: new ParticlePool(48), reducedMotion: () => false, sceneEnabled: true,
      getJoint: () => ({ x: 0.5, y: 0.5 }), cosmeticSeed: 7,
    });
    const { ctx } = makeFakeCtx();
    world.start(0);
    for (let t = 0; t < 30000; t += 16) {
      if (t === 0) bus.emit('phaseChanged', { phaseIndex: 0 });
      if (t === 10000) bus.emit('phaseChanged', { phaseIndex: 1 });
      if (t === 20000) { bus.emit('phaseChanged', { phaseIndex: 2 }); bus.emit('specialStart', { specialId: 's', durationMs: 8000 }); }
      if (t === 28000) bus.emit('specialEnd', { specialId: 's' });
      if (t % 500 === 0) { bus.emit('cue', { cueId: 'c', windowMs: 400 }); bus.emit('repScored', { cueId: 'c' }); }
      if (t % 4000 === 0) bus.emit('repMissed', { cueId: 'm' });
      if (t === 6000) bus.emit('collectibleEarned', { collectibleId: 'x', count: 1, max: 3 });
      world.frame(ctx, 375, 812, t);
    }
    expect(world.stats().frames).toBeGreaterThan(1800);
  });

  it('the goal renderer builds against the real safe cells', () => {
    const r = new SceneRenderer(w.scene, true);
    const { ctx } = makeFakeCtx();
    r.resize(ctx, 375, 812);
    expect(r.safeCells.length).toBeGreaterThan(4);
  });

  it('the game layer uses the world (runtime, overlay, end screen), not a hard-coded spotlight colour', () => {
    const src = fs.readFileSync(path.resolve(__dirname, `../../components/games/${w.layerFile}/game-layer.tsx`), 'utf8');
    expect(src).toContain('createWorldRuntime');
    expect(src).toContain('<WorldOverlay');
    expect(src).toContain('<WorldEndScreen');
    expect(src).toContain('.scene.spotlightColor');
    expect(src).not.toContain('#00E5CC');
    expect(src).not.toMatch(/particles\.update\(16\)/);
    expect(src).toContain('world?.frame(');
  });

  // House treatment (see FIVE-GAMES-UI-PROMPT): the one message slot and the
  // one safety line, same as the world runtime above — one shared system per
  // concern, not a per-activity copy. Hex-literal, message-slot, chip-shell,
  // tabular-nums, reduced-motion and inertness checks each have their own
  // dedicated test file under components/games/shared/ — not duplicated here.
  it('the game layer uses the shared GameMessageSlot and PlaySafetyLine', () => {
    const src = fs.readFileSync(path.resolve(__dirname, `../../components/games/${w.layerFile}/game-layer.tsx`), 'utf8');
    expect(src).toContain('<GameMessageSlot');
    expect(src).toContain('<PlaySafetyLine');
  });
});

// Nagada Duel only — the in-play story/act-cross-fade layer this prompt adds.
// Standalone (not inside describe.each above) so it never asserts anything
// about the other four games' worlds, which don't carry this layer yet.
describe('world contract — nagada-duel in-play story layer', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../components/games/nagada-duel/game-layer.tsx'), 'utf8');

  it('uses the shared ActCard and ProgressStrip instead of a plain banner or a second fire number', () => {
    expect(src).toContain('<ActCard');
    expect(src).toContain('<ProgressStrip');
    expect(src).not.toMatch(/fireToward/);
  });

  it('sources its copy from nagada-duel.narrative.ts, not literal English in the game layer', () => {
    expect(src).toContain("from '@/config/games/nagada-duel.narrative'");
    expect(src).not.toContain('The crowd stirs.');
  });
});

// Kabaddi Raiders of Haryana only — the in-play story/act-cross-fade layer
// this prompt adds. Standalone so it never asserts anything about the other
// four games' worlds.
describe('world contract — kabaddi-raiders-haryana in-play story layer', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../components/games/kabaddi-raiders-haryana/game-layer.tsx'), 'utf8');

  it('uses the shared ActCard and ProgressStrip instead of a plain banner or a growing defender counter', () => {
    expect(src).toContain('<ActCard');
    expect(src).toContain('<ProgressStrip');
    expect(src).not.toMatch(/defendersSlipped/);
  });

  it('sources its copy from kabaddi-raiders-haryana.narrative.ts, not literal English in the game layer', () => {
    expect(src).toContain("from '@/config/games/kabaddi-raiders-haryana.narrative'");
    expect(src).not.toContain('The floodlights come on over the ground.');
    expect(src).not.toContain("speak('Raid point!'");
  });

  it('resolves the raid stake on gameEnd via the shared renderer, never a hard-coded card timing', () => {
    expect(src).toContain('world?.renderer.freezeGoal()');
  });
});

// Bihu Boat Race only — the in-play story/act-cross-fade layer this prompt
// adds. Standalone so it never asserts anything about the other four games'
// worlds.
describe('world contract — bihu-boat-race in-play story layer', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../components/games/bihu-boat-race/game-layer.tsx'), 'utf8');

  it('uses the shared ActCard and ProgressStrip instead of a plain banner or a second rival number', () => {
    expect(src).toContain('<ActCard');
    expect(src).toContain('<ProgressStrip');
    expect(src).not.toMatch(/rivalAheadBy/);
  });

  it('sources its copy from bihu-boat-race.narrative.ts, not literal English in the game layer', () => {
    expect(src).toContain("from '@/config/games/bihu-boat-race.narrative'");
    expect(src).not.toContain('The river widens ahead.');
    expect(src).not.toContain("speak('A river reed, tied onto the cord!'");
  });

  it('resolves the rival stake on gameEnd via the shared renderer, never a hard-coded card timing', () => {
    expect(src).toContain('world?.renderer.freezeGoal()');
  });

  it('never renders the rival as a bare number, and never narrates it', () => {
    expect(src).not.toMatch(/Rival ahead by/);
    expect(src).not.toMatch(/rivalFinishLine/);
  });
});

// Bhangra Kickback only — the in-play story/act-cross-fade layer this prompt
// adds. Standalone so it never asserts anything about the other four games'
// worlds.
describe('world contract — bhangra-kickback in-play story layer', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../components/games/bhangra-kickback/game-layer.tsx'), 'utf8');

  it('uses the shared ActCard and ProgressStrip instead of a plain banner or a second row number', () => {
    expect(src).toContain('<ActCard');
    expect(src).toContain('<ProgressStrip');
    expect(src).not.toMatch(/rowIndex|rowsRemaining/);
  });

  it('sources its copy from bhangra-kickback.narrative.ts, not literal English in the game layer', () => {
    expect(src).toContain("from '@/config/games/bhangra-kickback.narrative'");
    expect(src).not.toContain('A new part of the practice begins.');
    expect(src).not.toContain("speak('Let\\'s dance!'");
  });

  it('resolves the row stake on gameEnd via the shared renderer, never a hard-coded card timing', () => {
    expect(src).toContain('world?.renderer.freezeGoal()');
  });
});

// The Zanskar Ice Crossing only — the in-play story layer: act cards, the continuous light ramp
// under the scene and the live frost over it, both through the shared world runtime's `painter`
// hook (no new scene system). Standalone so it never asserts anything about the other worlds.
describe('world contract — zanskar-ice-crossing in-play story layer', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../components/games/zanskar-ice-crossing/game-layer.tsx'), 'utf8');

  it('uses the shared ActCard instead of the old centre-screen act banner', () => {
    expect(src).toContain('<ActCard');
    expect(src).not.toMatch(/currentAct\.label/);
  });

  it('sources its copy from zanskar-ice-crossing.narrative.ts, not literal English in the game layer', () => {
    expect(src).toContain("from '@/config/games/zanskar-ice-crossing.narrative'");
    expect(src).not.toContain('The light changes on the ice.');
    expect(src).not.toContain("let\'s cross the ice");
  });

  it('extends the shared world runtime (painter + progress hooks) rather than adding a scene system', () => {
    expect(src).toContain('painter: gorge');
    expect(src).toContain('progress: runProgressNow');
    expect(src).toContain('collectBurst: false');
  });

  it('the world runtime still spawns, draws and survives a full 30 s run with the gorge painter attached', async () => {
    const { createGorgePainter } = await import('@/components/games/zanskar-ice-crossing/gorge-painter');
    const { ZANSKAR_FROST, ZANSKAR_LIGHT } = await import('./zanskar-ice-crossing.scene');
    const bus = new GameEventBus();
    let t = 0;
    const world = createWorldRuntime({
      bus, scene: ZANSKAR_ICE_CROSSING_THEME.scene, particles: new ParticlePool(48), reducedMotion: () => false,
      sceneEnabled: true, getJoint: () => ({ x: 0.5, y: 0.5 }), cosmeticSeed: 7,
      progress: () => t / 30000,
      painter: createGorgePainter({ light: ZANSKAR_LIGHT, frost: ZANSKAR_FROST, hipLineDown: () => t % 6000 < 2000, liveLiftFrac: () => 0.5 }),
      collectBurst: false,
    });
    const { ctx } = makeFakeCtx();
    world.start(0);
    for (t = 0; t < 30000; t += 16) {
      if (t === 20000) bus.emit('specialStart', { specialId: 'frozen-crossing', durationMs: 8000 });
      if (t === 28000) bus.emit('specialEnd', { specialId: 'frozen-crossing' });
      if (t % 1000 === 0) bus.emit('repScored', { cueId: `base-${t}` });
      world.frame(ctx, 375, 812, t);
    }
    expect(world.stats().frames).toBeGreaterThan(1800);
    world.dispose();
  });
});
