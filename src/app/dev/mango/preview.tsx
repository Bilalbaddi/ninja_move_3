'use client';

/**
 * The Mango Season preview: the level's real game layer in demo mode, inside
 * a phone-shaped box (without it a wide laptop window crops the portrait demo
 * frame and calibration never sees the feet). When the round completes, its
 * raw data is shown as formatted JSON. `?wide=1` drops the box (landscape).
 * `?scene=1` shows only the level's painted orchard, still, with no round
 * (`&mango=<n>`, `&basket=<n>`, `&stage=<stage>`): the only way to look at the
 * scene in landscape, where the portrait demo never passes calibration.
 */

import React, { useState, type ComponentType } from 'react';
import { GameLayer as MangoL1Layer, type GameLayerProps } from '@/components/games/mango-season-l1/game-layer';
import { GameLayer as MangoL2Layer } from '@/components/games/mango-season-l2/game-layer';
import { GameLayer as MangoL3Layer } from '@/components/games/mango-season-l3/game-layer';
import type { GameResult } from '@/lib/game/use-game-store';
import MangoOrchard, { type MangoOrchardProps } from '@/components/games/shared/mango-orchard';
import MangoHeavyBough from '@/components/games/shared/mango-heavy-bough';
import MangoBeforeRain from '@/components/games/shared/mango-before-rain';
import type { MangoStage } from '@/lib/mango-season/mango-hud';

const SCENES: Record<number, { Scene: ComponentType<MangoOrchardProps>; scene: MangoOrchardProps['scene']; total: number }> = {
  1: { Scene: MangoOrchard, scene: 'low-branches', total: 3 },
  2: { Scene: MangoHeavyBough, scene: 'heavy-bough', total: 5 },
  3: { Scene: MangoBeforeRain, scene: 'before-rain', total: 8 },
};

function StillScene({ level }: { level: number }) {
  const q = new URLSearchParams(window.location.search);
  const { Scene, scene, total } = SCENES[level] ?? SCENES[1];
  const stage = (q.get('stage') ?? 'pluck') as MangoStage;
  return (
    <div data-mango-scene-still="" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 40% 30%, #6B5A48 0%, #3A3026 60%, #221C16 100%)' }}>
      <Scene scene={scene} caption={null} allGolden={false} ending={stage === 'ending'} basket={Number(q.get('basket') ?? '0')}
        snatchKey={0} snatchFrom="hands" goldenKey={0} basketKey={0} held={false}
        mango={Number(q.get('mango') ?? '1')} total={total} snatched={0} stage={stage} />
    </div>
  );
}

const LAYERS: Record<number, ComponentType<GameLayerProps>> = {
  1: MangoL1Layer,
  2: MangoL2Layer,
  3: MangoL3Layer,
};

function levelFromUrl(): number {
  const raw = Number(new URLSearchParams(window.location.search).get('level') ?? '1');
  return raw in LAYERS ? raw : 1;
}

export function MangoPreview() {
  const [level] = useState(levelFromUrl);
  const [wide] = useState(() => new URLSearchParams(window.location.search).get('wide') === '1');
  const [result, setResult] = useState<GameResult | null>(null);
  const [still] = useState(() => new URLSearchParams(window.location.search).get('scene') === '1');
  const Layer = LAYERS[level];
  if (still) {
    return (
      <div className="iso" style={{ position: 'relative', overflow: 'hidden', width: '100vw', height: '100vh', background: '#05060a' }}>
        <StillScene level={level} />
      </div>
    );
  }

  return (
    <div style={{ background: '#05060a', minHeight: '100vh' }}>
      <div
        className="iso"
        style={{ position: 'relative', overflow: 'hidden', width: wide ? '100vw' : 'min(100vw, 430px)', minHeight: '100vh', margin: '0 auto' }}
      >
        {result ? (
          <pre data-mango-result="" style={{ color: '#e6edf3', font: '11px/1.45 ui-monospace, monospace', padding: 16, whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(result.rawData, null, 2)}
          </pre>
        ) : (
          <Layer age={30} gender="female" demo onComplete={setResult} />
        )}
      </div>
    </div>
  );
}
