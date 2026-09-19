/**
 * record-timeline.test.ts — records what the REAL engines emit.
 *
 * Runs each game's unmodified activity engine through its own test harness with a
 * scripted performer on a fake clock, listening to every event on the bus, and
 * writes `docs/worlds/timelines/<slug>.json`: the events (with round-relative
 * times), the HUD snapshots and a synthetic landmark stream. The browser harness
 * (src/app/dev/worlds) replays that file into the SAME world runtime, overlay and
 * end screen the game layers use, so the contact sheets show real event timing.
 *
 * Only writes when RECORD_TIMELINES=1; otherwise it just checks the committed
 * timelines still hold what a round must emit.
 */
import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { installFakeClock, type FakeClock } from '@/lib/testing/fake-clock';
import { GameEventBus, type GameEventName } from '@/lib/fun/event-bus';
import type { Timeline, TimelineEvent, TimelineFrame } from './timeline-types';

vi.mock('@/games/bhangra-kickback/audio', async (orig) => {
  const m = await orig<Record<string, unknown>>();
  return Object.fromEntries(Object.keys(m).map((k) => [k, vi.fn()]));
});

type Lm = ReadonlyArray<{ x: number; y: number }>;

const EVENT_NAMES: GameEventName[] = [
  'cue', 'repScored', 'repMissed', 'streakChanged', 'collectibleEarned', 'phaseChanged', 'specialStart',
  'specialEnd', 'gameEnd', 'sideCalled', 'wrongSide', 'swayWarning', 'repStage', 'compensation', 'decoyIgnored',
];

const OUT_DIR = path.resolve(__dirname, '../../../../docs/worlds/timelines');

interface RunContext {
  bus: GameEventBus;
  clock: FakeClock;
  /** Call once, right before the engine's startGame, to fix t = 0. */
  begin: () => void;
  /** Call after every fed frame with the landmarks and the latest HUD state. */
  frame: (lm: Lm, hud: Record<string, unknown>) => void;
}

interface RecorderAdapter {
  slug: string;
  run: (c: RunContext) => Promise<void>;
  /** The working joint (canvas-normalised) at this instant, for the spotlight and burst anchor. */
  joint: (lm: Lm, hud: Record<string, unknown>) => [number, number] | null;
}

async function record(adapter: RecorderAdapter): Promise<Timeline> {
  const clock = installFakeClock(1000);
  const bus = new GameEventBus();
  const events: TimelineEvent[] = [];
  const frames: TimelineFrame[] = [];
  let startAt = 1000;
  let lastKept = -1e9;
  for (const name of EVENT_NAMES) {
    bus.on(name, (payload) => { events.push({ t: Math.round(clock.now() - startAt), name, payload }); });
  }
  try {
    await adapter.run({
      bus, clock,
      begin: () => { startAt = clock.now(); },
      frame: (lm, hud) => {
        const t = Math.round(clock.now() - startAt);
        if (t - lastKept < 60) return;
        lastKept = t;
        const flat: number[] = [];
        for (const p of lm) flat.push(Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000);
        frames.push({ t, lm: flat, joint: adapter.joint(lm, hud), hud: JSON.parse(JSON.stringify(hud)) });
      },
    });
  } finally {
    clock.restore();
  }
  const durationMs = events.length ? events[events.length - 1].t : 0;
  return { slug: adapter.slug, durationMs, events, frames };
}

const adapters: RecorderAdapter[] = [];

adapters.push({
  slug: 'bhangra-kickback',
  async run({ bus, clock, begin, frame }) {
    const h = await import('@/games/bhangra-kickback/test-helpers');
    const harness = h.makeActivityHarness(bus);
    const poseAt = h.scriptedBasePerformer(new Set([4, 11]));
    begin();
    harness.engine.startGame(h.fixtureCalibrationData());
    for (let t = 0; t <= 35000; t += 20) {
      if (harness.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      const lm = poseAt(t);
      harness.feed(lm);
      const calls = harness.onHUDUpdate.mock.calls;
      frame(lm, (calls.length ? calls[calls.length - 1][0] : {}) as unknown as Record<string, unknown>);
    }
  },
  joint(lm, hud) {
    const leg = hud.activeLeg as string | null | undefined;
    if (!leg) return null;
    const k = lm[leg === 'RIGHT' ? 26 : 25];
    return k ? [k.x, k.y] : null;
  },
});

adapters.push({
  slug: 'zanskar-ice-crossing',
  async run({ clock, bus, begin, frame }) {
    const h = await import('@/games/zanskar-ice-crossing/test-helpers');
    const harness = h.makeActivityHarness(bus);
    const poseAt = h.scriptedBasePerformer(new Set([5, 12]));
    begin();
    harness.engine.startGame(h.fixtureCalibrationData());
    for (let t = 0; t <= 35000; t += 20) {
      if (harness.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      const lm = poseAt(t);
      harness.feed(lm);
      const calls = harness.onHUDUpdate.mock.calls;
      const hud = (calls.length ? calls[calls.length - 1][0] : {}) as unknown as Record<string, unknown>;
      frame(lm, { ...hud, liveRangeFrac: hud.liveLiftFrac ?? null });
    }
  },
  joint(lm, hud) {
    const side = hud.activeSide as string | null | undefined;
    if (!side) return null;
    const k = lm[side === 'left' ? 25 : 26];
    return k ? [k.x, k.y] : null;
  },
});

adapters.push({
  slug: 'kabaddi-raiders-haryana',
  async run({ clock, bus, begin, frame }) {
    const h = await import('@/games/kabaddi-raiders-haryana/test-helpers');
    const harness = h.makeActivityHarness(bus);
    const poseAt = h.scriptedBasePerformer(new Set([3, 8]));
    begin();
    harness.engine.startGame(h.fixtureCalibrationData());
    for (let t = 0; t <= 35000; t += 20) {
      if (harness.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      const lm = poseAt(t);
      harness.feed(lm);
      const calls = harness.onHUDUpdate.mock.calls;
      frame(lm, (calls.length ? calls[calls.length - 1][0] : {}) as unknown as Record<string, unknown>);
    }
  },
  joint(lm) {
    const a = lm[25]; const b = lm[26];
    return a && b ? [(a.x + b.x) / 2, (a.y + b.y) / 2] : null;
  },
});

adapters.push({
  slug: 'bihu-boat-race',
  async run({ clock, bus, begin, frame }) {
    const h = await import('@/games/bihu-boat-race/test-helpers');
    const harness = h.makeActivityHarness(bus);
    const poseAt = h.scriptedBasePerformer(new Set([3, 9]));
    begin();
    harness.engine.startGame(h.fixtureCalibrationData());
    for (let t = 0; t <= 35000; t += 20) {
      if (harness.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      const lm = poseAt(t);
      harness.feed(lm);
      const calls = harness.onHUDUpdate.mock.calls;
      frame(lm, (calls.length ? calls[calls.length - 1][0] : {}) as unknown as Record<string, unknown>);
    }
  },
  joint(lm) {
    const a = lm[15]; const b = lm[16];
    return a && b ? [(a.x + b.x) / 2, (a.y + b.y) / 2] : null;
  },
});

adapters.push({
  slug: 'nagada-duel',
  async run({ clock, bus, begin, frame }) {
    const h = await import('@/games/nagada-duel/test-helpers');
    const harness = h.makeActivityHarness(bus);
    begin();
    harness.engine.startGame(h.fixtureCalibrationData());
    for (let t = 0; t <= 35000; t += 20) {
      if (harness.onComplete.mock.calls.length > 0) break;
      clock.advance(20);
      const lm = h.cleanPerformerFrame(t);
      harness.feed(lm);
      const calls = harness.onHUDUpdate.mock.calls;
      frame(lm, (calls.length ? calls[calls.length - 1][0] : {}) as unknown as Record<string, unknown>);
    }
  },
  joint(lm) {
    const a = lm[15]; const b = lm[16];
    return a && b ? [(a.x + b.x) / 2, (a.y + b.y) / 2] : null;
  },
});

const writing = process.env.RECORD_TIMELINES === '1';

describe.skipIf(!writing)('record real-engine event timelines', () => {
  for (const adapter of adapters) {
    it(`records ${adapter.slug}`, async () => {
      const tl = await record(adapter);
      fs.mkdirSync(OUT_DIR, { recursive: true });
      fs.writeFileSync(path.join(OUT_DIR, `${adapter.slug}.json`), JSON.stringify(tl));
      expect(tl.events.some((e) => e.name === 'repScored')).toBe(true);
    }, 120000);
  }
});

describe.skipIf(writing)('committed timelines', () => {
  for (const adapter of adapters) {
    it(`${adapter.slug} holds what a round emits`, () => {
      const file = path.join(OUT_DIR, `${adapter.slug}.json`);
      if (!fs.existsSync(file)) return; // not recorded on this checkout yet
      const tl = JSON.parse(fs.readFileSync(file, 'utf8')) as Timeline;
      const names = new Set(tl.events.map((e) => e.name));
      for (const n of ['cue', 'repScored', 'phaseChanged', 'specialStart', 'specialEnd'] as GameEventName[]) expect(names.has(n)).toBe(true);
      expect(tl.frames.length).toBeGreaterThan(100);
    });
  }
});
