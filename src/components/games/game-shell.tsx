'use client';

/**
 * GameShell — layer orchestrator for all Kriya Move games.
 * Flow: Ayu activity setup (About you → How to play → Camera setup → 3-2-1,
 *   see components/ayu/launch-setup.tsx) → playing → complete (inline report)
 *
 * Game-agnostic: resolves GameLayer and ReportView from GAME_COMPONENTS
 * registry keyed by config.id. No hard-coded per-game imports.
 *
 * NOTE: Ninja has NO separate calibration layer — each game's GameLayer runs
 * its own init → loading → calib → playing internally. So every "start" CTA
 * on the instruction screens advances straight to the `playing` layer.
 *
 * The shell does NOT make session API calls — it drives the Zustand store
 * directly and renders the appropriate layer for each state.
 */

import React from 'react';
import { useGameStore, type PlayerProfile, type GameResult } from '@/lib/game/use-game-store';
import type { GameConfig } from '@/config/games/types';
import { GAME_COMPONENTS } from './registry';
import { LaunchSetup } from '@/components/ayu/launch-setup';

interface GameShellProps {
  config: GameConfig;
}

export function GameShell({ config }: GameShellProps) {
  const {
    currentLayer,
    playerProfile,
    gameResult,
    startGame,
    goToLayer,
    setPlayerProfile,
    setGameResult,
    reset,
  } = useGameStore();

  // Boot the store on first render if idle
  React.useEffect(() => {
    if (currentLayer === 'idle') {
      startGame(config);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Resolve per-game components from registry
  const components = GAME_COMPONENTS[config.id];
  const { GameLayer, ReportView } = components ?? {};

  // ── Layers 1–2: the Ayu activity setup ──────────────────────────────────────
  // About you → How to play → Camera setup → 3-2-1 (components/ayu/launch-setup).
  // It replaces the old age/gender, intro, instruction and camera-consent
  // screens for every game; when it finishes the GameLayer takes over.
  if (
    currentLayer === 'age_gender' ||
    currentLayer === 'basic_info' ||
    currentLayer === 'instructions' ||
    currentLayer === 'detailed_instructions' ||
    currentLayer === 'camera_consent'
  ) {
    return (
      <LaunchSetup
        key={config.id}
        config={config}
        onDone={(profile: PlayerProfile) => {
          setPlayerProfile(profile);
          goToLayer('playing');
        }}
      />
    );
  }

  // ── Layer 3: playing (calibration + activity, handled inside GameLayer) ─────
  if (currentLayer === 'playing' || currentLayer === 'calibration') {
    const profile = playerProfile ?? { age: 35, gender: 'other' as const };

    if (!GameLayer) {
      return (
        <div className="min-h-screen bg-[#0A0E17] flex items-center justify-center">
          <p className="text-red-400 text-[14px]">Game &quot;{config.id}&quot; not found in registry.</p>
        </div>
      );
    }

    return (
      <GameLayer
        age={profile.age}
        gender={profile.gender}
        onComplete={(result: GameResult) => {
          setGameResult(result);
        }}
      />
    );
  }

  // ── Layer 4: complete / report ───────────────────────────────────────────────
  if (currentLayer === 'complete' || currentLayer === 'report') {
    const profile = playerProfile ?? { age: 35, gender: 'other' as const };
    const rawData = gameResult?.rawData;

    if (!rawData || !ReportView) {
      return (
        <div className="min-h-screen bg-[#0A0E17] flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <p className="text-slate-400">Assessment complete.</p>
            <button
              type="button"
              onClick={() => { reset(); startGame(config); }}
              className="px-6 py-3 rounded-lg bg-accent-teal text-[#0A0E17] font-bold"
            >
              Play Again
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#0A0E17]">
        <ReportView
          rawData={rawData}
          profile={{ age: profile.age, gender: profile.gender }}
          onPlayAgain={() => {
            reset();
            startGame(config, profile);
          }}
        />
      </div>
    );
  }

  // ── Fallback: idle or unknown ─────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#0A0E17] flex items-center justify-center">
      <div className="space-y-3 text-center">
        <p className="text-slate-400 text-[14px]">Loading {config.name}…</p>
      </div>
    </div>
  );
}
