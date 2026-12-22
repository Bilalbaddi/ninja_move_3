'use client';

/**
 * Drives the real form coach with a synthetic front-view person so the panel,
 * cues and layout can be checked on any screen without a camera. The tiny
 * "engine" below copies the game's own arm-up / touch / arm-down / foot-drop
 * thresholds from activity.ts closely enough for a visual check.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createFormCoach, type CoachSnapshot } from '@/games/flamingo-shoulder-sunrise/form-coach';
import type { NormalizedLandmark } from '@/games/flamingo-shoulder-sunrise/types';
import { drawSkeleton, drawGreenBall, drawRedBall } from '@/games/flamingo-shoulder-sunrise/ui';
import { FormPanel } from '@/components/games/flamingo-shoulder-sunrise/form-panel';

const W = 720, H = 960;
const REPS = 5;
const SHOULDER_HALF = 65, HIP_HALF = 45, TORSO = 211, ARM = 250;
const HIP_Y = 0.58 * H, ANKLE_Y = 0.9 * H;

interface RepPlan { lean?: number; tilt?: number; drop?: boolean; fastLower?: boolean; missFirst?: boolean }
const PLAN: Record<1 | 2, RepPlan[]> = {
  1: [{}, { lean: 19 }, { drop: true }, { fastLower: true }, { missFirst: true }],
  2: [{}, { tilt: 15 }, {}, { fastLower: true }, {}],
};

// One rep (or the miss before it): rest → raise → hold → lower. Times in ms.
function repShape(p: RepPlan, miss: boolean) {
  const rest = 900, raise = 1300, hold = miss ? 200 : 500, lower = p.fastLower && !miss ? 300 : 1300;
  return { rest, raise, hold, lower, total: rest + raise + hold + lower, top: miss ? 112 : 168 };
}
const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));

function makePose(theta: number, thetaR: number, lean: number, tilt: number, footY: number, lifted: 'left' | 'right'): NormalizedLandmark[] {
  const lm: NormalizedLandmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0 }));
  const set = (i: number, x: number, y: number) => { lm[i] = { x: x / W, y: y / H, z: 0, visibility: 0.95 }; };
  const t = tilt * Math.PI / 180, l = lean * Math.PI / 180;
  const hipL = { x: W / 2 + HIP_HALF, y: HIP_Y - Math.sin(t) * HIP_HALF };
  const hipR = { x: W / 2 - HIP_HALF, y: HIP_Y + Math.sin(t) * HIP_HALF };
  const sm = { x: W / 2 + Math.sin(l) * TORSO, y: HIP_Y - Math.cos(l) * TORSO };
  const shL = { x: sm.x + SHOULDER_HALF, y: sm.y }, shR = { x: sm.x - SHOULDER_HALF, y: sm.y };
  set(0, sm.x, sm.y - 95);
  set(11, shL.x, shL.y); set(12, shR.x, shR.y);
  set(23, hipL.x, hipL.y); set(24, hipR.x, hipR.y);
  const arm = (sh: { x: number; y: number }, deg: number, dir: 1 | -1, e: number, wr: number, ix: number) => {
    const a = deg * Math.PI / 180;
    set(e, sh.x + dir * Math.sin(a) * ARM * 0.5, sh.y + Math.cos(a) * ARM * 0.5);
    set(wr, sh.x + dir * Math.sin(a) * ARM, sh.y + Math.cos(a) * ARM);
    set(ix, sh.x + dir * Math.sin(a) * (ARM + 30), sh.y + Math.cos(a) * (ARM + 30));
  };
  arm(shL, theta, 1, 13, 15, 19);
  arm(shR, thetaR, -1, 14, 16, 20);
  const legL = lifted === 'left' ? footY : ANKLE_Y, legR = lifted === 'right' ? footY : ANKLE_Y;
  set(25, hipL.x + 4, (hipL.y + legL) / 2 - (lifted === 'left' ? 30 : 0)); set(27, hipL.x + 6, legL);
  set(26, hipR.x - 4, (hipR.y + legR) / 2 - (lifted === 'right' ? 30 : 0)); set(28, hipR.x - 6, legR);
  return lm;
}

export function FlamingoCoachPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [snap, setSnap] = useState<CoachSnapshot | null>(null);
  const [total, setTotal] = useState(0);
  const [stage, setStage] = useState<'setup' | 'playing' | 'switch'>('setup');

  useEffect(() => {
    const speed = Number(new URLSearchParams(window.location.search).get('speed')) || 1;
    const coach = createFormCoach(setSnap, { repsPerLeg: REPS });
    const t0 = performance.now();
    let raf = 0;
    let leg: 1 | 2 = 1;
    const legStart = 1500;               // ms of "setup" before leg 1
    let started = false, switching = false;
    let armsUp = false, hitL = false, hitR = false;
    let footDown = false, lastDrop = -1e9;
    let reps = 0, missDone = false;
    let repStart = legStart;
    const net = { 1: 0, 2: 0 } as Record<1 | 2, number>;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = (performance.now() - t0) * speed;
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);

      if (!started) {
        if (now < legStart) return;
        started = true; setStage('playing'); coach.startLeg(1, 'left', now); repStart = now;
      }
      if (switching) {
        if (now - repStart > 3000) { switching = false; leg = 2; coach.startLeg(2, 'right', now); setStage('playing'); repStart = now; reps = 0; missDone = false; }
        return;
      }
      if (leg === 2 && reps >= REPS) return;

      const plan = PLAN[leg][Math.min(reps, REPS - 1)];
      const miss = !!plan.missFirst && !missDone;
      const sh = repShape(plan, miss);
      const t = now - repStart;
      let theta = 15;
      if (t > sh.rest && t <= sh.rest + sh.raise) theta = 15 + (sh.top - 15) * ease((t - sh.rest) / sh.raise);
      else if (t > sh.rest + sh.raise && t <= sh.rest + sh.raise + sh.hold) theta = sh.top;
      else if (t > sh.rest + sh.raise + sh.hold) theta = sh.top - (sh.top - 15) * ease((t - sh.rest - sh.raise - sh.hold) / sh.lower);
      const thetaR = miss ? theta * 0.7 : theta;
      const lean = plan.lean ? plan.lean * ease((t - 300) / 700) : 0;
      const tilt = plan.tilt ? plan.tilt * ease((t - 300) / 700) : 0;
      const dropping = !!plan.drop && t > sh.rest + 400 && t < sh.rest + 1600;
      const lifted: 'left' | 'right' = leg === 1 ? 'left' : 'right';
      const footY = dropping ? ANKLE_Y - 4 : ANKLE_Y - 95;
      const lm = makePose(theta, thetaR, lean, tilt, footY, lifted);

      // ── the game's rules, simplified ──
      const shY = (lm[11].y + lm[12].y) / 2;
      const reachPx = TORSO * 1.25;
      const ballL = { x: lm[11].x * W, y: lm[11].y * H - reachPx };
      const ballR = { x: lm[12].x * W, y: lm[12].y * H - reachPx };
      const touch = Math.max(46, Math.abs(lm[11].x - lm[12].x) * W * 0.55);
      if (!armsUp && (lm[15].y < shY - 0.02 || lm[16].y < shY - 0.02)) { armsUp = true; hitL = hitR = false; coach.armsUp(now); }
      if (armsUp) {
        if (!hitL && Math.hypot(lm[19].x * W - ballL.x, lm[19].y * H - ballL.y) < touch) { hitL = true; coach.hit('left', now); net[leg] += 5; }
        if (!hitR && Math.hypot(lm[20].x * W - ballR.x, lm[20].y * H - ballR.y) < touch) { hitR = true; coach.hit('right', now); net[leg] += 5; }
        if (lm[15].y > shY + 0.14 && lm[16].y > shY + 0.14) {
          const counted = hitL && hitR;
          coach.armsDown(now, counted);
          armsUp = false; hitL = hitR = false;
          if (counted) reps++; else missDone = true;
        }
      }
      const liftedNorm = footY / H;
      const inDrop = liftedNorm > 0.9 - 0.05;
      if (inDrop && !footDown && now - lastDrop > 1200) { footDown = true; lastDrop = now; coach.drop(now); net[leg] -= 5; }
      else if (!inDrop && liftedNorm < 0.9 - 0.08) footDown = false;
      if (t >= sh.total) {
        repStart = now;
        if (leg === 1 && reps >= REPS) { switching = true; setStage('switch'); }
      }
      setTotal(Math.max(0, Math.min(50, net[1])) + Math.max(0, Math.min(50, net[2])));

      const smY = (lm[11].y + lm[12].y) / 2 * H;
      coach.frame({
        now, leg, landmarks: lm, w: W, h: H, poseLost: false, armsUp, footDown,
        liftedAnkleYNorm: liftedNorm, standingAnkleYNorm: 0.9,
        shoulderMidYpx: smY, targetYpx: smY - reachPx, reachPx,
        wristLYpx: lm[15].y * H, wristRYpx: lm[16].y * H,
      });

      drawSkeleton(lm, ctx, W, H);
      drawGreenBall(ctx, ballL.x, ballL.y, 26, hitL);
      drawGreenBall(ctx, ballR.x, ballR.y, 26, hitR);
      drawRedBall(ctx, (lifted === 'left' ? lm[27] : lm[28]).x * W, 0.9 * H, 22, footDown);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={`fsc${stage === 'setup' ? ' is-setup' : ''}`}>
      <div className="fsc-stage">
        <canvas ref={canvasRef} width={W} height={H} />
        <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-white/90 text-[#0E1B3D] text-[12px] font-semibold">
          preview · simulated person
        </div>
      </div>
      <FormPanel snap={snap} total={total} stage={stage} />
    </div>
  );
}
