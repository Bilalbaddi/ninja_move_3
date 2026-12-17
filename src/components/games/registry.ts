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
  'nagada-duel': {
    GameLayer: dynamic(
      () => import('./nagada-duel/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./nagada-duel/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'flamingo-watch-rann': {
    GameLayer: dynamic(
      () => import('./flamingo-watch-rann/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./flamingo-watch-rann/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'ghat-akhada': {
    GameLayer: dynamic(
      () => import('./ghat-akhada/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./ghat-akhada/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'sonmarg-snow-signal': {
    GameLayer: dynamic(
      () => import('./sonmarg-snow-signal/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./sonmarg-snow-signal/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'living-root-bridge': {
    GameLayer: dynamic(
      () => import('./living-root-bridge/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./living-root-bridge/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'pugmark-trail': {
    GameLayer: dynamic(
      () => import('./pugmark-trail/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./pugmark-trail/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'konark-wheel': {
    GameLayer: dynamic(
      () => import('./konark-wheel/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./konark-wheel/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'jasmine-stringers-madurai': {
    GameLayer: dynamic(
      () => import('./jasmine-stringers-madurai/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./jasmine-stringers-madurai/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'ras-lila-manipur': {
    GameLayer: dynamic(
      () => import('./ras-lila-manipur/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./ras-lila-manipur/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'baisakhi-harvest': {
    GameLayer: dynamic(
      () => import('./baisakhi-harvest/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./baisakhi-harvest/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'mallakhamb-pole': {
    GameLayer: dynamic(
      () => import('./mallakhamb-pole/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./mallakhamb-pole/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'bihu-boat-race': {
    GameLayer: dynamic(
      () => import('./bihu-boat-race/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./bihu-boat-race/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'net-haulers-neil-island': {
    GameLayer: dynamic(
      () => import('./net-haulers-neil-island/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./net-haulers-neil-island/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'zanskar-ice-crossing': {
    GameLayer: dynamic(
      () => import('./zanskar-ice-crossing/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./zanskar-ice-crossing/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'mango-orchards-andhra': {
    GameLayer: dynamic(
      () => import('./mango-orchards-andhra/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./mango-orchards-andhra/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'yakshagana-count': {
    GameLayer: dynamic(
      () => import('./yakshagana-count/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./yakshagana-count/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'gaur-dance-bastar': {
    GameLayer: dynamic(
      () => import('./gaur-dance-bastar/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./gaur-dance-bastar/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'kandi-bearers-kedarnath': {
    GameLayer: dynamic(
      () => import('./kandi-bearers-kedarnath/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./kandi-bearers-kedarnath/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'coral-divers-lakshadweep': {
    GameLayer: dynamic(
      () => import('./coral-divers-lakshadweep/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./coral-divers-lakshadweep/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'hornbill-watch': {
    GameLayer: dynamic(
      () => import('./hornbill-watch/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./hornbill-watch/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'slate-roofers-naggar': {
    GameLayer: dynamic(
      () => import('./slate-roofers-naggar/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./slate-roofers-naggar/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'kabaddi-raiders-haryana': {
    GameLayer: dynamic(
      () => import('./kabaddi-raiders-haryana/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./kabaddi-raiders-haryana/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'net-menders-goa': {
    GameLayer: dynamic(
      () => import('./net-menders-goa/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./net-menders-goa/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'bathukamma-flower-stack': {
    GameLayer: dynamic(
      () => import('./bathukamma-flower-stack/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./bathukamma-flower-stack/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'seraikella-chhau': {
    GameLayer: dynamic(
      () => import('./seraikella-chhau/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./seraikella-chhau/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'kadai-stir-chandni-chowk': {
    GameLayer: dynamic(
      () => import('./kadai-stir-chandni-chowk/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./kadai-stir-chandni-chowk/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'potters-wheel-auroville': {
    GameLayer: dynamic(
      () => import('./potters-wheel-auroville/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./potters-wheel-auroville/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'hojagiri-dance': {
    GameLayer: dynamic(
      () => import('./hojagiri-dance/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./hojagiri-dance/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'cheraw-bamboo-dance': {
    GameLayer: dynamic(
      () => import('./cheraw-bamboo-dance/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./cheraw-bamboo-dance/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'yak-trail-sikkim': {
    GameLayer: dynamic(
      () => import('./yak-trail-sikkim/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./yak-trail-sikkim/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'bhangra-kickback': {
    GameLayer: dynamic(
      () => import('./bhangra-kickback/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./bhangra-kickback/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'stapu-champion-l1': {
    GameLayer: dynamic(
      () => import('./stapu-champion-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./stapu-champion-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'stapu-champion-l2': {
    GameLayer: dynamic(
      () => import('./stapu-champion-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./stapu-champion-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'stapu-champion-l3': {
    GameLayer: dynamic(
      () => import('./stapu-champion-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./stapu-champion-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'kathak-chakkar-l1': {
    GameLayer: dynamic(
      () => import('./kathak-chakkar-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./kathak-chakkar-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'kathak-chakkar-l2': {
    GameLayer: dynamic(
      () => import('./kathak-chakkar-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./kathak-chakkar-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'kathak-chakkar-l3': {
    GameLayer: dynamic(
      () => import('./kathak-chakkar-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./kathak-chakkar-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'mango-season-l1': {
    GameLayer: dynamic(
      () => import('./mango-season-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./mango-season-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'mango-season-l2': {
    GameLayer: dynamic(
      () => import('./mango-season-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./mango-season-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'mango-season-l3': {
    GameLayer: dynamic(
      () => import('./mango-season-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./mango-season-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'monsoon-lane-l1': {
    GameLayer: dynamic(
      () => import('./monsoon-lane-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./monsoon-lane-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'monsoon-lane-l2': {
    GameLayer: dynamic(
      () => import('./monsoon-lane-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./monsoon-lane-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'monsoon-lane-l3': {
    GameLayer: dynamic(
      () => import('./monsoon-lane-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./monsoon-lane-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'shikara-dal-lake-l1': {
    GameLayer: dynamic(
      () => import('./shikara-dal-lake-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./shikara-dal-lake-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'shikara-dal-lake-l2': {
    GameLayer: dynamic(
      () => import('./shikara-dal-lake-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./shikara-dal-lake-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'shikara-dal-lake-l3': {
    GameLayer: dynamic(
      () => import('./shikara-dal-lake-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./shikara-dal-lake-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'tea-garden-darjeeling-l1': {
    GameLayer: dynamic(
      () => import('./tea-garden-darjeeling-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./tea-garden-darjeeling-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'tea-garden-darjeeling-l2': {
    GameLayer: dynamic(
      () => import('./tea-garden-darjeeling-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./tea-garden-darjeeling-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'tea-garden-darjeeling-l3': {
    GameLayer: dynamic(
      () => import('./tea-garden-darjeeling-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./tea-garden-darjeeling-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'boulders-hampi-l1': {
    GameLayer: dynamic(
      () => import('./boulders-hampi-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./boulders-hampi-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'boulders-hampi-l2': {
    GameLayer: dynamic(
      () => import('./boulders-hampi-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./boulders-hampi-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'walk-speed-l1': {
    GameLayer: dynamic(
      () => import('./walk-speed-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./walk-speed-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'walk-speed-l2': {
    GameLayer: dynamic(
      () => import('./walk-speed-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./walk-speed-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'walk-speed-l3': {
    GameLayer: dynamic(
      () => import('./walk-speed-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./walk-speed-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'four-stage-balance-l1': {
    GameLayer: dynamic(
      () => import('./four-stage-balance-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./four-stage-balance-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'four-stage-balance-l2': {
    GameLayer: dynamic(
      () => import('./four-stage-balance-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./four-stage-balance-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'four-stage-balance-l3': {
    GameLayer: dynamic(
      () => import('./four-stage-balance-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./four-stage-balance-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'arm-curl-l1': {
    GameLayer: dynamic(
      () => import('./arm-curl-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./arm-curl-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'arm-curl-l2': {
    GameLayer: dynamic(
      () => import('./arm-curl-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./arm-curl-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'arm-curl-l3': {
    GameLayer: dynamic(
      () => import('./arm-curl-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./arm-curl-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'push-up-test-l1': {
    GameLayer: dynamic(
      () => import('./push-up-test-l1/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./push-up-test-l1/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'push-up-test-l2': {
    GameLayer: dynamic(
      () => import('./push-up-test-l2/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./push-up-test-l2/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
  'push-up-test-l3': {
    GameLayer: dynamic(
      () => import('./push-up-test-l3/game-layer').then(m => ({ default: m.GameLayer })),
      { ssr: false },
    ) as ComponentType<GameLayerProps>,
    ReportView: dynamic(
      () => import('./push-up-test-l3/report-view').then(m => ({ default: m.ReportView })),
      { ssr: false },
    ) as ComponentType<ReportViewProps>,
  },
};
