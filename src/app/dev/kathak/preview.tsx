'use client';

/**
 * The Kathak preview: the level's real game layer in demo mode, inside a
 * phone-shaped box (without it a wide laptop window crops the portrait demo
 * frame and calibration never sees the feet). When the round completes, its
 * raw data is shown as formatted JSON.
 */

import React, { useState, type ComponentType } from 'react';
import { GameLayer as KathakL1Layer, type GameLayerProps } from '@/components/games/kathak-chakkar-l1/game-layer';
import { GameLayer as KathakL2Layer } from '@/components/games/kathak-chakkar-l2/game-layer';
import { GameLayer as KathakL3Layer } from '@/components/games/kathak-chakkar-l3/game-layer';
import type { GameResult } from '@/lib/game/use-game-store';

/** Each level's layer. The preview has no lock. */
const LAYERS: Record<number, ComponentType<GameLayerProps>> = {
  1: KathakL1Layer,
  2: KathakL2Layer,
  3: KathakL3Layer,
};

function levelFromUrl(): number {
  const raw = Number(new URLSearchParams(window.location.search).get('level') ?? '1');
  return raw in LAYERS ? raw : 1;
}

export function KathakPreview() {
  const [level] = useState(levelFromUrl);
  const [result, setResult] = useState<GameResult | null>(null);
  const Layer = LAYERS[level];

  return (
    <div style={{ background: '#05060a', minHeight: '100vh' }}>
      <div
        className="iso"
        style={{ position: 'relative', overflow: 'hidden', width: 'min(100vw, 430px)', minHeight: '100vh', margin: '0 auto' }}
      >
        {result ? (
          <pre style={{ color: '#e6edf3', font: '11px/1.45 ui-monospace, monospace', padding: 16, whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(result.rawData, null, 2)}
          </pre>
        ) : (
          <Layer age={30} gender="female" demo onComplete={setResult} />
        )}
      </div>
    </div>
  );
}
