'use client';

/**
 * WorldHarness — plays a recorded REAL-engine event timeline into the same world
 * runtime, overlay and end screen the game layers use, over a synthetic camera view.
 *
 *   /dev/worlds?game=<slug>            then drive it from window.__world:
 *     seek(ms)        deterministic: steps 16 ms frames from 0 to `ms`, then holds
 *     showEnd()       the end screen
 *     play(ms, mode)  real-time playback; resolves with measured per-frame cost
 *                     (mode 'before' draws only what the old fun layer drew)
 *     info()          event times for choosing screenshot moments
 *
 * The camera is synthetic (a figure drawn from the timeline's landmarks): it is a
 * stand-in for the patient, not a claim about MediaPipe.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameEventBus, type GameEventName } from '@/lib/fun/event-bus';
import { ParticlePool } from '@/lib/fun/particles';
import { StreakMeter } from '@/lib/fun/streak-meter';
import { createWorldRuntime, type WorldRuntime } from '@/lib/fun/scene/world-runtime';
import type { Timeline, TimelineFrame } from '@/lib/fun/scene/timeline-types';
import { arcFillFrom, drawRangeArc } from '@/lib/joint-focus/range-arc';
import { BODY_MAP_IDLE, type BodyMapState } from '@/lib/joint-focus/body-map';
import { WorldOverlay } from '@/components/games/shared/world/world-overlay';
import { WorldEndScreen } from '@/components/games/shared/world/end-screen';
import { useWorldUi } from '@/components/games/shared/world/use-world-ui';
import ActivityHud from '@/components/games/shared/activity-hud';
import { HUD_BELOW_MESSAGE_PX, HUD_ROW2_TOP_CSS, HUD_SCORE_RIGHT_CSS } from '@/lib/game/hud-regions';
import { SceneRenderer } from '@/lib/fun/scene/renderer';
import { keepOutRects } from '@/lib/fun/scene/safe-rect';
import { HARNESS_GAMES, type HarnessGame } from './games';

const CW = 750; const CH = 1624; // canvas px for a 375 x 812 CSS viewport at 2x

interface HarnessApi {
  seek: (ms: number) => void;
  showEnd: () => void;
  play: (ms: number, mode: 'after' | 'before') => Promise<{ frames: number; avgMs: number; p95Ms: number; maxMs: number }>;
  info: () => { events: { t: number; name: string }[]; durationMs: number; ready: boolean };
  /** Renders elements only (no atmosphere) and reports any painted pixel inside a keep-out or the centre. */
  pixelAudit: () => { checked: number; violations: { where: string; alpha: number }[] };
  /** Replays with a repScored every `cadenceMs` plus the finale, measuring luminance reversals per second. */
  flashProbe: (ms: number, cadenceMs: number) => Promise<{ maxReversalsPerSecond: number; samples: number }>;
}

function drawCamera(ctx: CanvasRenderingContext2D, lm: number[] | null): void {
  const g = ctx.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, '#3a3f4a'); g.addColorStop(0.6, '#2a2e37'); g.addColorStop(1, '#1d2027');
  ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, CH * 0.78, CW, CH * 0.22);
  if (!lm) return;
  const P = (i: number): [number, number] => [lm[i * 2] * CW, lm[i * 2 + 1] * CH];
  const limb = (a: number, b: number, w: number, c: string): void => {
    const [x0, y0] = P(a); const [x1, y1] = P(b);
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };
  const body = '#8d939e'; const dark = '#6c727d';
  limb(23, 25, 44, dark); limb(25, 27, 36, dark); limb(24, 26, 44, body); limb(26, 28, 36, body);
  const [sx0, sy0] = P(11); const [sx1, sy1] = P(12); const [hx0, hy0] = P(23); const [hx1, hy1] = P(24);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx1, sy1); ctx.lineTo(hx1, hy1); ctx.lineTo(hx0, hy0); ctx.closePath(); ctx.fill();
  limb(11, 13, 26, dark); limb(13, 15, 22, dark); limb(12, 14, 26, body); limb(14, 16, 22, body);
  const [nx, ny] = P(0);
  ctx.fillStyle = '#b3a494'; ctx.beginPath(); ctx.arc(nx, ny, 40, 0, Math.PI * 2); ctx.fill();
}

function frameAt(tl: Timeline, t: number): TimelineFrame | null {
  let lo = 0; let hi = tl.frames.length - 1; let best = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (tl.frames[mid].t <= t) { best = mid; lo = mid + 1; } else hi = mid - 1; }
  return best >= 0 ? tl.frames[best] : null;
}

export function WorldHarness() {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const slug = params.get('game') ?? 'bhangra-kickback';
  const game: HarnessGame | undefined = HARNESS_GAMES[slug];
  const reduced = params.get('reduced') === '1';
  const sceneOn = params.get('scene') !== '0';

  const camRef = useRef<HTMLCanvasElement>(null);
  const funRef = useRef<HTMLCanvasElement>(null);
  const tlRef = useRef<Timeline | null>(null);
  const [ready, setReady] = useState(false);
  const [bodyMap, setBodyMap] = useState<BodyMapState>(BODY_MAP_IDLE);
  const [streak, setStreak] = useState(0);
  const [hud, setHud] = useState<Record<string, unknown>>({});
  const [ended, setEnded] = useState<{ haul: number; score: number } | null>(null);
  const ui = useWorldUi();
  const uiRef = useRef(ui);
  useEffect(() => { uiRef.current = ui; });

  // Build a fresh bus/world for a run; returns everything needed to step it.
  const build = useCallback(() => {
    if (!game) return null;
    const bus = new GameEventBus();
    const particles = new ParticlePool(48);
    const meter = new StreakMeter({ windowSize: game.streakWindow, maxCollections: game.maxCollectibles });
    let jointNow: [number, number] | null = null;
    let tNow = 0; // timeline ms since the run started — the game clock, for a game's own painter
    const world: WorldRuntime = createWorldRuntime({
      bus, scene: game.scene, particles, reducedMotion: () => reduced, sceneEnabled: sceneOn,
      getJoint: () => (jointNow ? { x: jointNow[0], y: jointNow[1] } : null),
      onCaption: (t) => uiRef.current.onCaption(t),
      onCollectArrive: (n) => uiRef.current.onCollectArrive(n),
      cosmeticSeed: 12345,
      ...(game.worldExtras?.(() => tNow / 30000) ?? {}),
    });
    bus.on('repScored', () => { meter.onClean(); setStreak(meter.state.progress); });
    bus.on('repMissed', () => { meter.onMiss(); setStreak(meter.state.progress); });
    return {
      bus, particles, world,
      setJoint: (j: [number, number] | null) => { jointNow = j; },
      setTime: (t: number) => { tNow = t; },
    };
  }, [game, reduced, sceneOn]);

  const paintFrame = useCallback((world: WorldRuntime, t: number, fr: TimelineFrame | null, mode: 'after' | 'before', particles: ParticlePool): number => {
    const fun = funRef.current; const cam = camRef.current; if (!fun || !cam || !game) return 0;
    const ctx = fun.getContext('2d'); const cctx = cam.getContext('2d'); if (!ctx || !cctx) return 0;
    const t0 = performance.now();
    ctx.clearRect(0, 0, CW, CH);
    if (mode === 'after') world.frame(ctx, CW, CH, t);
    else { particles.update(16); particles.forEachActive(() => undefined); }
    if (fr?.joint) {
      const cx = fr.joint[0] * CW; const cy = fr.joint[1] * CH;
      ctx.save(); ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(cx, cy, CW * 0.02, 0, Math.PI * 2);
      ctx.strokeStyle = game.scene.spotlightColor; ctx.lineWidth = 3; ctx.shadowColor = game.scene.spotlightColor; ctx.shadowBlur = 12; ctx.stroke(); ctx.restore();
      if (mode === 'after') {
        const fill = arcFillFrom(fr.hud.liveRangeFrac as number | null | undefined);
        if (fill !== null) drawRangeArc(ctx, cx, cy, CW * 0.045, fill, game.scene.spotlightColor, 0.95, reduced);
      }
    }
    return performance.now() - t0;
  }, [game, reduced]);

  const stateRef = useRef<ReturnType<typeof build> | null>(null);

  useEffect(() => {
    if (!game) return undefined;
    let cancelled = false;
    fetch(`/api/dev/worlds/${slug}`).then((r) => r.json()).then((tl: Timeline) => {
      if (cancelled) return;
      tlRef.current = tl;
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [game, slug]);

  useEffect(() => {
    if (!ready || !game) return undefined;
    const tl = tlRef.current as Timeline;

    const applyEvent = (b: NonNullable<ReturnType<typeof build>>, i: number): void => {
      const e = tl.events[i];
      b.bus.emit(e.name as GameEventName, e.payload as never);
      const bm = game.bodyMapFor(e.name, (e.payload ?? {}) as Record<string, unknown>);
      if (bm) setBodyMap(bm);
    };

    const seek = (ms: number): void => {
      stateRef.current?.world.dispose();
      uiRef.current.onCaption(null);
      setEnded(null);
      const b = build(); if (!b) return;
      stateRef.current = b;
      let ei = 0; let last: TimelineFrame | null = null;
      b.world.start(0);
      for (let t = 0; t <= ms; t += 16) {
        while (ei < tl.events.length && tl.events[ei].t <= t) applyEvent(b, ei++);
        last = frameAt(tl, t);
        b.setJoint(last?.joint ?? null);
        b.setTime(t);
        paintFrame(b.world, t, last, 'after', b.particles);
      }
      const cam = camRef.current?.getContext('2d');
      if (cam) drawCamera(cam, last?.lm ?? null);
      setHud(last?.hud ?? {});
    };

    const play = (ms: number, mode: 'after' | 'before') => new Promise<{ frames: number; avgMs: number; p95Ms: number; maxMs: number }>((resolve) => {
      stateRef.current?.world.dispose();
      const b = build(); if (!b) return;
      stateRef.current = b;
      let ei = 0; const costs: number[] = []; const t0 = performance.now(); b.world.start(0);
      const tick = (): void => {
        const t = performance.now() - t0;
        while (ei < tl.events.length && tl.events[ei].t <= t) applyEvent(b, ei++);
        const fr = frameAt(tl, t);
        b.setJoint(fr?.joint ?? null);
        b.setTime(t);
        costs.push(paintFrame(b.world, t, fr, mode, b.particles));
        if (t < ms) requestAnimationFrame(tick);
        else {
          const sorted = [...costs].sort((a, c) => a - c);
          resolve({
            frames: costs.length, avgMs: costs.reduce((a, c) => a + c, 0) / Math.max(1, costs.length),
            p95Ms: sorted[Math.floor(sorted.length * 0.95)] ?? 0, maxMs: sorted[sorted.length - 1] ?? 0,
          });
        }
      };
      requestAnimationFrame(tick);
    });

    const pixelAudit = (): { checked: number; violations: { where: string; alpha: number }[] } => {
      const c = document.createElement('canvas'); c.width = CW; c.height = CH;
      const cx = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
      const r = new SceneRenderer(game.scene, true);
      r.atmosphereOn = false;
      r.resize(cx, CW, CH);
      const keeps = keepOutRects(true);
      const violations: { where: string; alpha: number }[] = [];
      let checked = 0;
      const times = [500, 5000, 9500, 10500, 15000, 19500, 20500, 24000, 28000];
      for (const t of times) {
        r.setTarget(t >= 20000 ? game.scene.finale.paletteIndex : t >= 10000 ? 1 : 0, t >= 20000 ? 2 : t >= 10000 ? 1 : 0, t - 1000);
        r.ambientLevel = t >= 20000 ? 1 : 0;
        r.onClean(t - 100); r.onMiss(t - 50); r.startCosmetic(Object.keys(game.scene.cosmetics)[0], t - 200);
        cx.clearRect(0, 0, CW, CH);
        for (let f = t - 240; f <= t; f += 16) { cx.clearRect(0, 0, CW, CH); r.frame(cx, { nowMs: f, dtMs: 16, intensity: 1, finale: 0, reduced: false, quality: 3, sceneOn: true }); }
        keeps.forEach((k, ki) => {
          // Inset by 1 px: a clip edge that falls between pixels antialiases the boundary row.
          const x = Math.ceil(k.x * CW) + 1; const y = Math.ceil(k.y * CH) + 1;
          const w = Math.max(1, Math.floor((k.x + k.w) * CW) - 1 - x); const h = Math.max(1, Math.floor((k.y + k.h) * CH) - 1 - y);
          const d = cx.getImageData(x, y, Math.min(w, CW - x), Math.min(h, CH - y)).data;
          for (let i = 3; i < d.length; i += 4) { checked++; if (d[i] > 0) { violations.push({ where: `keepout#${ki}@t${t}`, alpha: d[i] }); break; } }
        });
      }
      return { checked, violations };
    };

    const flashProbe = (ms: number, cadenceMs: number) => new Promise<{ maxReversalsPerSecond: number; samples: number }>((resolve) => {
      stateRef.current?.world.dispose();
      const b = build(); if (!b) return;
      stateRef.current = b;
      const probe = document.createElement('canvas'); probe.width = 24; probe.height = 48;
      const pc = probe.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
      const lum: { t: number; v: number }[] = [];
      const t0 = performance.now(); let nextRep = 0; b.world.start(0);
      b.bus.emit('phaseChanged', { phaseIndex: 2 }); b.bus.emit('specialStart', { specialId: 'probe', durationMs: ms });
      const tick = (): void => {
        const t = performance.now() - t0;
        while (nextRep <= t) { b.bus.emit('cue', { cueId: 'p', windowMs: 400 }); b.bus.emit('repScored', { cueId: 'p' }); nextRep += cadenceMs; }
        b.setTime(t);
        paintFrame(b.world, t, null, 'after', b.particles);
        pc.fillStyle = '#404040'; pc.fillRect(0, 0, 24, 48);
        if (funRef.current) pc.drawImage(funRef.current, 0, 0, 24, 48);
        const d = pc.getImageData(0, 0, 24, 48).data; let s = 0;
        for (let i = 0; i < d.length; i += 4) s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        lum.push({ t, v: s / (d.length / 4) });
        if (t < ms) requestAnimationFrame(tick);
        else {
          // A reversal = the direction of change flips with an excursion of >= 10 % of the frame's luminance.
          const rev: number[] = []; let dir = 0; let anchor = lum[0].v;
          for (const p of lum) {
            const delta = p.v - anchor;
            if (Math.abs(delta) >= 0.1 * Math.max(0.2, anchor)) {
              const nd = delta > 0 ? 1 : -1;
              if (dir !== 0 && nd !== dir) rev.push(p.t);
              dir = nd; anchor = p.v;
            }
          }
          let max = 0;
          for (const t of rev) max = Math.max(max, rev.filter((x) => x >= t && x < t + 1000).length);
          resolve({ maxReversalsPerSecond: max, samples: lum.length });
        }
      };
      requestAnimationFrame(tick);
    });

    const api: HarnessApi = {
      pixelAudit, flashProbe,
      seek,
      showEnd: () => {
        const haul = tl.events.filter((e) => e.name === 'collectibleEarned').length;
        setEnded({ haul, score: 78 });
      },
      play,
      info: () => ({ events: tl.events.map((e) => ({ t: e.t, name: e.name })), durationMs: tl.durationMs, ready: true }),
    };
    (window as unknown as { __world: HarnessApi }).__world = api;
    const at = params.get('t');
    if (at) seek(Number(at));
    return () => { delete (window as unknown as { __world?: HarnessApi }).__world; stateRef.current?.world.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, game, build, paintFrame]);

  if (!game) return <p style={{ color: 'white' }}>Unknown game.</p>;
  const num = (k: string, d: number): number => (typeof hud[k] === 'number' ? (hud[k] as number) : d);
  return (
    <div style={{ background: '#000', minHeight: '100vh', display: 'flex', justifyContent: 'center' }}>
      <div className="relative bg-black overflow-hidden" style={{ width: 375, height: 812 }} data-testid="harness-stage">
        <canvas ref={camRef} width={CW} height={CH} className="absolute inset-0 w-full h-full" style={{ transform: 'scaleX(-1)' }} />
        <canvas ref={funRef} width={CW} height={CH} className="absolute inset-0 w-full h-full pointer-events-none" style={{ transform: 'scaleX(-1)' }} />
        <ActivityHud
          remainMs={num('remainingMs', 30000)} durationMs={30000}
          phase={{ label: game.streakLabel, count: num('streakSize', game.streakWindow), lit: num('streakLit', 0) }}
          score={null} tally={{ value: num('countValue', 0), total: num('countTotal', 0) || null, label: game.tallyLabel }}
          paused={false} scoreRightCss={HUD_SCORE_RIGHT_CSS} row2TopCss={HUD_ROW2_TOP_CSS}
          belowMessageTopCss={`calc(${HUD_BELOW_MESSAGE_PX}px + env(safe-area-inset-top, 0px))`}
        />
        <WorldOverlay
          scene={game.scene} bodyMap={bodyMap} streak={{ progress: streak, window: game.streakWindow }} streakLabel={game.streakLabel}
          collect={{ count: ui.collectCount, max: game.maxCollectibles, popKey: ui.popKey }} caption={ui.caption} reducedMotion={reduced}
        />
        {ended && (
          <WorldEndScreen
            scene={game.scene} gameName={game.name} haul={{ count: ended.haul, max: game.maxCollectibles }}
            earned={ended.haul >= 1 ? game.earned : null} best={{ bestScore: 74, thisScore: ended.score, isNewBest: true }}
            reducedMotion={reduced} onPerformAgain={() => undefined} onContinue={() => undefined} continueAfterMs={3_600_000}
          />
        )}
      </div>
    </div>
  );
}
