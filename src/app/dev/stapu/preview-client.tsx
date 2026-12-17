'use client';

/**
 * StapuPreviewClient — drives the real Stapu engine with the scripted demo
 * body (no camera) and renders the same scenery, canvas and HUD as the game
 * layer, over a painted stand-in room. Dev only.
 *
 *   ?level=2       Level 2 (The Big Court); ?level=3 Level 3 (The Final, no lock here); Level 1 otherwise
 *   ?mock=switch   show the leg-switch card with sample values
 *   ?bg=<url>      a photo in place of the camera (and no stand-in body)
 *
 * A scripted run is never the player's record: no stored best is read and
 * nothing is written.
 */
import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { createActivityEngine } from '@/games/stapu-champion-l1/activity';
import { createActivityEngine as createL2Engine, initialL2Hud } from '@/games/stapu-champion-l2/activity';
import { courtBoardOf } from '@/games/stapu-champion-l2/ui';
import type { HUDState as L2Hud } from '@/games/stapu-champion-l2/types';
import { createActivityEngine as createL3Engine } from '@/games/stapu-champion-l3/activity';
import type { HUDState as L3Hud } from '@/games/stapu-champion-l3/types';
import { SWITCH_SUBTITLE_L3, SWITCH_TITLE_L3, initialL3Hud } from '@/components/games/stapu-champion-l3/game-layer';
import StapuLane from '@/components/games/shared/stapu-lane';
import { StapuChrome, StapuPlayHud } from '@/components/games/shared/stapu-overlay';
import { StapuFinalBoard } from '@/components/games/shared/stapu-final-board';
import PauseButton from '@/components/games/shared/pause-button';
import { IDX, bodySizes, leftDirOf, visibleFrame, type Lm } from '@/lib/stapu/stapu-geometry';
import { stapuBody, stapuDemoFrame } from '@/lib/stapu/stapu-test-body';

const LIMBS: [number, number][] = [[11, 23], [12, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];

/** A soft stand-in body where the camera would show the player. */
function drawStandIn(ctx: CanvasRenderingContext2D, lm: readonly Lm[], w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  const L = 0.25 * h;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(52, 58, 70, 0.92)';
  ctx.fillStyle = 'rgba(52, 58, 70, 0.92)';
  ctx.beginPath();
  ctx.moveTo(lm[11].x * w, lm[11].y * h);
  ctx.lineTo(lm[12].x * w, lm[12].y * h);
  ctx.lineTo(lm[24].x * w, lm[24].y * h);
  ctx.lineTo(lm[23].x * w, lm[23].y * h);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 0.17 * L;
  ctx.stroke();
  for (const [a, b] of LIMBS) {
    ctx.lineWidth = a >= 23 ? 0.15 * L : 0.09 * L;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(lm[IDX.NOSE].x * w, lm[IDX.NOSE].y * h + 0.04 * L, 0.13 * L, 0, Math.PI * 2);
  ctx.fill();
}

export function StapuPreviewClient() {
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState<L2Hud>(initialL2Hud);
  const [mock, setMock] = useState<string | null>(null);
  const [bg, setBg] = useState<string | null>(null);
  const [hud3, setHud3] = useState<L3Hud>(initialL3Hud);
  const [level, setLevel] = useState<1 | 2 | 3>(1);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setMock(params.get('mock'));
    setBg(params.get('bg'));
    const lvlParam = params.get('level');
    const lvl: 1 | 2 | 3 = lvlParam === '3' ? 3 : lvlParam === '2' ? 2 : 1;
    setLevel(lvl);
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const bodyCanvas = bodyRef.current;
    if (!root || !canvas || !bodyCanvas) return;
    const portrait = root.clientHeight > root.clientWidth;
    const W = portrait ? 720 : 1280;
    const H = portrait ? 1280 : 720;
    canvas.width = bodyCanvas.width = W;
    canvas.height = bodyCanvas.height = H;
    const aspect = W / H;
    const ctx = canvas.getContext('2d');
    const bctx = bodyCanvas.getContext('2d');
    if (!ctx || !bctx) return;

    let loop: ((lm: Lm[] | null, c: CanvasRenderingContext2D, w: number, h: number) => void) | null = null;
    const callbacks = {
      startDetectionLoop: (cb: typeof loop) => { loop = cb; },
      stopDetectionLoop: () => { loop = null; },
      onPoseLost: () => {},
      onComplete: () => {},
    };
    const engine = lvl === 3
      ? createL3Engine({ ...callbacks, onHUDUpdate: setHud3 })
      : lvl === 2
        ? createL2Engine({ ...callbacks, onHUDUpdate: setHud })
        : createActivityEngine({ ...callbacks, onHUDUpdate: h => setHud({ ...initialL2Hud(), ...h }) });
    engine.setVisibleFrame(visibleFrame(W, H, root.clientWidth, root.clientHeight));
    const rest = stapuBody({ aspect });
    const s = bodySizes(rest, aspect);
    engine.startGame({
      LL: s.LL, SW: s.SW, HW: s.HW, TR: s.TR,
      ankleFloorY: (rest[IDX.L_ANKLE].y + rest[IDX.R_ANKLE].y) / 2,
      toeFloorY: (rest[IDX.L_TOE].y + rest[IDX.R_TOE].y) / 2,
      leftDir: leftDirOf(rest),
      wristBaseL: 0.12, wristBaseR: 0.12, hipDiffBase: 0, timestamp: 0,
    });

    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const lm = stapuDemoFrame(lvl, performance.now() - t0, aspect);
      drawStandIn(bctx, lm, W, H);
      loop?.(lm, ctx, W, H);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      engine.stop();
    };
  }, []);

  const shown: L2Hud = mock === 'switch'
    ? { ...hud, stage: 'switch', switchSecs: 4, switchGemsLit: 8, outcomesLeg1: 'cccsccmccc', cleanTaps: 8, slips: 1 }
    : hud;

  return (
    <div className="iso relative" style={{ minHeight: '100svh' }}>
      <div ref={rootRef} data-stapu-layer="" data-stapu-final={level === 3 ? '' : undefined} className="relative w-full overflow-hidden" style={{ height: '100dvh' }}>
        <StapuChrome />
        {/* A painted stand-in for a room: warm wall, tiled floor. */}
        <div className="absolute inset-0" style={{
          background: [
            'linear-gradient(to bottom, rgba(0,0,0,0) 62%, rgba(0,0,0,0.12) 62.3%, rgba(0,0,0,0) 63%)',
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.05) 0 2px, rgba(0,0,0,0) 2px 120px)',
            'linear-gradient(to bottom, rgb(112,128,140) 0%, rgb(138,150,156) 62%, rgb(196,190,178) 62%, rgb(168,160,148) 100%)',
          ].join(', '),
        }} />
        {bg && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={bg} alt="" className="absolute inset-0 w-full h-full object-cover" />
        )}
        <canvas ref={bodyRef} className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={{ transform: 'scaleX(-1)', opacity: bg ? 0 : 1 }} />
        {level === 3 ? (
          <StapuLane
            scene="dusk" cheerKey={hud3.cheerKey} slipKey={hud3.slipKey} held={hud3.held} bigCheerKey={hud3.bigCheerKey}
            storyKey={hud3.storyKey} storyLeg={hud3.leg} holding={hud3.holding}
          />
        ) : (
          <StapuLane scene={level === 2 ? 'golden' : 'afternoon'} cheerKey={shown.cheerKey} slipKey={shown.slipKey} held={shown.held} nodKey={shown.nodKey} storyKey={level === 2 ? shown.storyKey : 0} />
        )}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full object-cover pointer-events-none" style={{ transform: 'scaleX(-1)' }} />
        {level === 3 ? (
          <StapuPlayHud
            hud={hud3} poseLost={false} levelNumber={3} levelName="The Final" perLeg={0} champion={20}
            tally={{ value: hud3.cleanLandings, label: 'landings' }}
            switchTitle={SWITCH_TITLE_L3} switchSubtitle={SWITCH_SUBTITLE_L3}
            restSecs={hud3.resting ? hud3.restSecs : null}
            board={(
              <StapuFinalBoard
                outcomes={[hud3.outcomesLeg1, hud3.outcomesLeg2]} perLeg={10} leg={hud3.leg} legs={['right', 'left']}
                active={hud3.stage === 'playing'} you={hud3.cleanLandings} champion={20}
              />
            )}
          />
        ) : level === 2 ? (
          <StapuPlayHud
            hud={shown} poseLost={false} levelNumber={2} levelName="The Big Court" perLeg={0} champion={28}
            tally={{ value: shown.reachSteps, label: 'boxes' }}
            court={courtBoardOf(shown)}
          />
        ) : (
          <StapuPlayHud hud={shown} poseLost={false} levelNumber={1} levelName="Lane Practice" perLeg={10} champion={20} />
        )}
      </div>
      <button
        type="button"
        aria-label="Exit"
        className="absolute top-3 right-3 z-50 w-9 h-9 rounded-full bg-black/50 border border-white/10 text-slate-300 flex items-center justify-center"
      >
        <X size={18} />
      </button>
      <PauseButton onPause={() => {}} />
    </div>
  );
}
