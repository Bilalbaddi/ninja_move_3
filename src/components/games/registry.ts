'use client';

/**
 * Game component registry — maps each game id to its (GameLayer, ReportView) pair.
 * Dynamic imports keep the heavy MediaPipe bundle out of the initial load.
 * Add an entry here as each Phase B game is ported.
 */

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { GameResult } from '@/lib/game/use-game-store';

export interface GameLayerProps {
  age: number;
  gender: string;
  onComplete: (result: GameResult) => void;
}

export interface ReportViewProps {
  rawData: Record<string, unknown>;
  profile: { age: number; gender: string };
  onPlayAgain: () => void;
}

export interface GameComponents {
  GameLayer: ComponentType<GameLayerProps>;
  ReportView: ComponentType<ReportViewProps>;
}

export const GAME_COMPONENTS: Record<string, GameComponents> = {
  'cat-stance': {
    GameLayer: dynamic(
      () => import('./cat-stance/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./cat-stance/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'peacock-stance': {
    GameLayer: dynamic(
      () => import('./peacock-stance/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./peacock-stance/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'fish-tap-l1': {
    GameLayer: dynamic(
      () => import('./fish-tap-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./fish-tap-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'fish-tap-l2': {
    GameLayer: dynamic(
      () => import('./fish-tap-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./fish-tap-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'fish-tap': {
    GameLayer: dynamic(
      () => import('./fish-tap/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./fish-tap/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'fish-tap-l4': {
    GameLayer: dynamic(
      () => import('./fish-tap-l4/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./fish-tap-l4/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'flamingo-shoulder-sunrise': {
    GameLayer: dynamic(
      () => import('./flamingo-shoulder-sunrise/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./flamingo-shoulder-sunrise/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'great-warrior-l1': {
    GameLayer: dynamic(
      () => import('./great-warrior-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./great-warrior-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'great-warrior-l2': {
    GameLayer: dynamic(
      () => import('./great-warrior-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./great-warrior-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'high-kick': {
    GameLayer: dynamic(
      () => import('./high-kick/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./high-kick/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'horse-stance-sidebend': {
    GameLayer: dynamic(
      () => import('./horse-stance-sidebend/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./horse-stance-sidebend/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'elephant-stance': {
    GameLayer: dynamic(
      () => import('./elephant-stance/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./elephant-stance/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'chuvadukal-footwork-l1': {
    GameLayer: dynamic(
      () => import('./chuvadukal-footwork-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./chuvadukal-footwork-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'chuvadukal-footwork-l2': {
    GameLayer: dynamic(
      () => import('./chuvadukal-footwork-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./chuvadukal-footwork-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'chuvadukal-footwork': {
    GameLayer: dynamic(
      () => import('./chuvadukal-footwork/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./chuvadukal-footwork/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'snake-strike-l1': {
    GameLayer: dynamic(
      () => import('./snake-strike-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./snake-strike-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'snake-strike-l2': {
    GameLayer: dynamic(
      () => import('./snake-strike-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./snake-strike-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'snake-strike': {
    GameLayer: dynamic(
      () => import('./snake-strike/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./snake-strike/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'meipayattu-bodywave': {
    GameLayer: dynamic(
      () => import('./meipayattu-bodywave/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./meipayattu-bodywave/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'snake-coil': {
    GameLayer: dynamic(
      () => import('./snake-coil/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./snake-coil/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'ankle-rocker': {
    GameLayer: dynamic(
      () => import('./ankle-rocker/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./ankle-rocker/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'standing-hip-opener': {
    GameLayer: dynamic(
      () => import('./standing-hip-opener/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./standing-hip-opener/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'reach-and-rise': {
    GameLayer: dynamic(
      () => import('./reach-and-rise/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./reach-and-rise/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'cross-body-reach': {
    GameLayer: dynamic(
      () => import('./cross-body-reach/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./cross-body-reach/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'wave-sweep-l2': {
    GameLayer: dynamic(
      () => import('./wave-sweep-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./wave-sweep-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'wave-sweep-l3': {
    GameLayer: dynamic(
      () => import('./wave-sweep-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./wave-sweep-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'wave-sweep-l4': {
    GameLayer: dynamic(
      () => import('./wave-sweep-l4/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./wave-sweep-l4/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
};
