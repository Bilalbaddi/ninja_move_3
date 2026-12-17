'use client';

/**
 * The Shikara on Dal Lake preview: the level's real game layer in demo mode,
 * inside a phone-shaped box (without it a wide laptop window crops the
 * portrait demo frame). When the round completes, its raw data is shown as
 * formatted JSON. `?wide=1` drops the box (landscape).
 */

import React, { useState, type ComponentType } from 'react';
import { GameLayer as ShikaraL1Layer, type GameLayerProps } from '@/components/games/shikara-dal-lake-l1/game-layer';
import { GameLayer as ShikaraL2Layer } from '@/components/games/shikara-dal-lake-l2/game-layer';
import { GameLayer as ShikaraL3Layer } from '@/components/games/shikara-dal-lake-l3/game-layer';
import type { GameResult } from '@/lib/game/use-game-store';

const LAYERS: Record<number, ComponentType<GameLayerProps>> = {
  1: ShikaraL1Layer,
  2: ShikaraL2Layer,
  3: ShikaraL3Layer,
};

function levelFromUrl(): number {
  const raw = Number(new URLSearchParams(window.location.search).get('level') ?? '1');
  return raw in LAYERS ? raw : 1;
}

export function ShikaraPreview() {
  const [level] = useState(levelFromUrl);
  const [wide] = useState(() => new URLSearchParams(window.location.search).get('wide') === '1');
  const [result, setResult] = useState<GameResult | null>(null);
  const Layer = LAYERS[level];

  return (
    <div style={{ background: '#05060a', minHeight: '100vh' }}>
      <div
        className="iso"
        style={{ position: 'relative', overflow: 'hidden', width: wide ? '100vw' : 'min(100vw, 430px)', minHeight: '100vh', margin: '0 auto' }}
      >
        {result ? (
          <pre data-shikara-result="" style={{ color: '#e6edf3', font: '11px/1.45 ui-monospace, monospace', padding: 16, whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(result.rawData, null, 2)}
          </pre>
        ) : (
          <Layer age={30} gender="female" demo onComplete={setResult} />
        )}
      </div>
    </div>
  );
}
