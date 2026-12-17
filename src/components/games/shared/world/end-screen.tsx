'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { SceneDescription } from '@/lib/fun/scene/types';
import { SpriteSvg } from './sprite-svg';

/**
 * WorldEndScreen — the end of a round, drawn from the game's own world:
 *  - the collectible haul slides in and counts up, one item at a time,
 *  - the earned keepsake is presented when the run earned it,
 *  - "Your best so far" comes from the trophy shelf,
 *  - one large "Perform again".
 * After `continueAfterMs` it hands over to the results card by itself, so a patient
 * who cannot reach the screen (lying down) is never left waiting on a tap.
 * Encouraging tone only; every text is ≥ 18 px; under reduced motion nothing
 * slides — the numbers simply appear.
 */
export interface WorldEndScreenProps {
  scene: SceneDescription;
  paletteIndex?: number;
  gameName: string;
  haul: { count: number; max: number };
  earned: { name: string; spriteId: string } | null;
  best: { bestScore: number; thisScore: number; isNewBest: boolean };
  reducedMotion: boolean;
  onPerformAgain: () => void;
  onContinue: () => void;
  continueAfterMs?: number;
}

const CSS = `
@keyframes end-rise { 0% { opacity: 0; transform: translateY(18px); } 100% { opacity: 1; transform: translateY(0); } }
@keyframes end-item { 0% { opacity: 0; transform: scale(0.4); } 70% { transform: scale(1.18); } 100% { opacity: 1; transform: scale(1); } }
.end-rise { animation: end-rise 0.5s ease-out both; }
.end-item { animation: end-item 0.4s ease-out both; }
.end-still .end-rise, .end-still .end-item { animation: none; }
`;

export function WorldEndScreen(p: WorldEndScreenProps) {
  const pal = p.scene.palettes[p.paletteIndex ?? 0] ?? p.scene.palettes[0];
  const icon = p.scene.sprites[p.scene.collectible.spriteId];
  const earnedSprite = p.earned ? p.scene.sprites[p.earned.spriteId] : undefined;
  const [shown, setShown] = useState(p.reducedMotion ? p.haul.count : 0);
  const continueRef = useRef(p.onContinue);
  useEffect(() => { continueRef.current = p.onContinue; });

  // Count the haul up, one item at a time.
  useEffect(() => {
    if (p.reducedMotion || p.haul.count === 0) { setShown(p.haul.count); return undefined; }
    let n = 0;
    const id = setInterval(() => {
      n++;
      setShown(n);
      if (n >= p.haul.count) clearInterval(id);
    }, 380);
    return () => clearInterval(id);
  }, [p.haul.count, p.reducedMotion]);

  useEffect(() => {
    const id = setTimeout(() => continueRef.current(), p.continueAfterMs ?? 9000);
    return () => clearTimeout(id);
  }, [p.continueAfterMs]);

  return (
    <div
      className={`absolute inset-0 z-40 flex flex-col items-center justify-center gap-5 px-6 text-center ${p.reducedMotion ? 'end-still' : ''}`}
      style={{ background: 'rgba(8,10,16,0.82)' }}
      role="dialog" aria-label={`${p.gameName} finished`} data-testid="world-end-screen"
    >
      <style>{CSS}</style>
      <p className="end-rise text-[24px] font-black text-white">Well performed!</p>

      <div className="end-rise flex flex-wrap items-center justify-center gap-2" data-testid="end-haul" style={{ animationDelay: '0.15s' }}>
        {Array.from({ length: p.haul.max }, (_, i) => (
          <span
            key={i}
            className={i < shown ? 'end-item' : undefined}
            style={{
              display: 'inline-flex', opacity: i < shown ? 1 : 0.28, padding: 4, borderRadius: 10,
              border: `2px ${i < shown ? 'solid' : 'dashed'} rgba(255,255,255,0.7)`,
            }}
          >
            {icon ? <SpriteSvg sprite={icon} palette={pal} size={40} /> : null}
          </span>
        ))}
      </div>
      <p className="end-rise text-[20px] font-semibold text-white tabular-nums" style={{ animationDelay: '0.3s' }} data-testid="end-haul-count">
        {p.scene.collectible.label}: {shown} of {p.haul.max}
      </p>

      {p.earned && (
        <div className="end-rise flex items-center gap-3 rounded-xl bg-white/10 px-4 py-2" style={{ animationDelay: '0.5s' }} data-testid="end-earned">
          {earnedSprite ? <SpriteSvg sprite={earnedSprite} palette={pal} size={56} /> : null}
          <p className="text-[20px] font-black text-white">{p.earned.name} earned!</p>
        </div>
      )}

      <p className="end-rise text-[18px] text-white/85 tabular-nums" style={{ animationDelay: '0.7s' }} data-testid="end-best">
        {p.best.isNewBest ? `A new best: ${p.best.thisScore}` : `Your best so far: ${p.best.bestScore}`}
      </p>

      <button
        type="button"
        autoFocus
        onClick={p.onPerformAgain}
        className="end-rise w-full max-w-xs rounded-2xl px-6 py-5 text-[24px] font-black text-[#0A0E17]"
        style={{ background: p.scene.spotlightColor, animationDelay: '0.9s' }}
        data-testid="end-perform-again"
      >
        Perform again
      </button>
      <p className="text-[18px] text-white/70">Your results are coming up…</p>
    </div>
  );
}
