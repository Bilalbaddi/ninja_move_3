'use client';

import React from 'react';
import { HUD_ROW2_TOP_CSS } from '@/lib/game/hud-regions';
import type { BodyMapState } from '@/lib/joint-focus/body-map';
import type { SceneDescription } from '@/lib/fun/scene/types';
import { BodyMapFigure } from './body-map-figure';
import { SpriteSvg } from './sprite-svg';

/**
 * WorldOverlay — every DOM piece of the world, shared by all five games:
 *  - the mini body map (front + back, working region shaded) with its words,
 *  - the streak meter that visibly charges toward the collectible,
 *  - the collect tally (top right) that pops when a collectible lands,
 *  - a short encouraging caption ("Almost!", "Steady!").
 * All text is ≥ 18 px. Nothing here is red, and nothing flashes: the pop is a
 * single 0.35 s scale, and it is replaced by a static highlight under reduced motion.
 */
export interface WorldOverlayProps {
  scene: SceneDescription;
  paletteIndex?: number;
  bodyMap: BodyMapState;
  streak: { progress: number; window: number };
  streakLabel: string;
  collect: { count: number; max: number; popKey: number };
  caption: string | null;
  reducedMotion: boolean;
  /** Optional picture that replaces the tally's icon + "n/max" count (e.g. a vessel that fills),
   *  for a game whose tally should be an object from its world rather than a number. The tally
   *  box, its pop and its accessible label are unchanged. */
  tallyArt?: React.ReactNode;
}

const CSS = `
@keyframes world-pop { 0% { transform: scale(1); } 40% { transform: scale(1.28); } 100% { transform: scale(1); } }
@keyframes world-caption { 0% { opacity: 0; transform: translateY(6px); } 15% { opacity: 1; transform: translateY(0); } 85% { opacity: 1; } 100% { opacity: 0; } }
@keyframes world-charge { 0% { box-shadow: 0 0 0 0 var(--world-accent); } 100% { box-shadow: 0 0 0 8px transparent; } }
.world-pop { animation: world-pop 0.35s ease-out; }
.world-caption { animation: world-caption 1.5s ease-in-out forwards; }
.world-still .world-pop, .world-still .world-caption { animation: none; }
`;

export function WorldOverlay(p: WorldOverlayProps) {
  const pal = p.scene.palettes[p.paletteIndex ?? 0] ?? p.scene.palettes[0];
  const accent = p.scene.spotlightColor;
  const icon = p.scene.sprites[p.scene.collectible.spriteId];
  return (
    <div className={p.reducedMotion ? 'world-still' : undefined} style={{ ['--world-accent' as string]: accent }}>
      <style>{CSS}</style>

      {/* Mini body map — front + back, working region shaded, words beside it. */}
      <div
        className="absolute z-20 rounded-lg bg-black/55 px-2.5 py-1.5 pointer-events-none"
        style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '12px', width: 232 }}
        data-testid="world-body-map"
      >
        <BodyMapFigure regions={p.bodyMap.regions} accent={accent} />
        <p className="text-[18px] font-semibold leading-tight text-white">{p.bodyMap.label}</p>
      </div>

      {/* Streak meter — segments fill as clean reps chain; a full one glows once. */}
      <div
        className="absolute z-20 pointer-events-none"
        style={{ top: `calc(${HUD_ROW2_TOP_CSS} + 44px)`, left: '16px' }}
        role="img" aria-label={`${p.streakLabel} ${p.streak.progress} of ${p.streak.window}`}
        data-testid="world-streak"
      >
        <div className="flex items-center gap-1.5">
          {Array.from({ length: p.streak.window }, (_, i) => {
            const lit = i < p.streak.progress;
            return (
              <span
                key={i}
                className="block rounded-sm"
                style={{
                  width: 22, height: 12,
                  background: lit ? accent : 'rgba(255,255,255,0.18)',
                  border: `2px solid ${lit ? '#FFFFFF' : 'rgba(255,255,255,0.5)'}`,
                  transition: p.reducedMotion ? undefined : 'background 0.25s',
                }}
              />
            );
          })}
        </div>
        <p className="mt-1 text-[18px] font-semibold text-white" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}>
          {p.streakLabel}
        </p>
      </div>

      {/* Collect tally — the collectible flies here, then this pops. */}
      <div
        className="absolute z-20 flex items-center gap-2 rounded-lg bg-black/55 px-2.5 py-1 pointer-events-none"
        style={{ top: HUD_ROW2_TOP_CSS, right: '12px', width: 132, height: 48 }}
        role="status" aria-label={`${p.scene.collectible.label} ${p.collect.count} of ${p.collect.max}`}
        data-testid="world-tally"
      >
        <span key={p.collect.popKey} className={p.collect.popKey > 0 ? 'world-pop' : undefined} style={{ display: 'inline-flex' }}>
          {p.tallyArt ?? (icon ? <SpriteSvg sprite={icon} palette={pal} size={34} /> : null)}
        </span>
        {p.tallyArt ? null : (
          <span className="text-[20px] font-black text-white tabular-nums" data-testid="world-tally-count">
            {p.collect.count}/{p.collect.max}
          </span>
        )}
      </div>

      {p.caption && (
        <p
          key={p.caption}
          className="world-caption absolute inset-x-0 z-30 mx-auto w-fit max-w-[80%] rounded-full bg-black/60 px-4 py-1.5 text-center text-[20px] font-bold text-white pointer-events-none"
          style={{ top: '58%' }}
          role="status" aria-live="polite" data-testid="world-caption"
        >
          {p.caption}
        </p>
      )}
    </div>
  );
}
