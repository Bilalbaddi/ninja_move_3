'use client';

/**
 * The Walk Speed preview: a level's real game layer in demo mode
 * (`?level=1`, `?level=2` or `?level=3`). When the round completes, the report the
 * player would see is shown above the raw data, with the score the score
 * card would show for a scored level. Client-only (the layer reads the URL
 * and the window size).
 */

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { GameLayer as Level1Layer, type GameLayerProps } from '@/components/games/walk-speed-l1/game-layer';
import { GameLayer as Level2Layer } from '@/components/games/walk-speed-l2/game-layer';
import { GameLayer as Level3Layer } from '@/components/games/walk-speed-l3/game-layer';
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { measuredRowsFor, practiceVerdictFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import type { GameResult } from '@/lib/game/use-game-store';

const AGE = 72;
const GENDER = 'female';

function Preview() {
  const [result, setResult] = useState<GameResult | null>(null);
  const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('level') : null;
  const level = q === '3' ? 3 : q === '2' ? 2 : 1;
  const id = `walk-speed-l${level}`;
  const config = getGameConfig(id);
  const Layer = (level === 3 ? Level3Layer : level === 2 ? Level2Layer : Level1Layer) as React.ComponentType<GameLayerProps>;
  const inputs = result && config ? scoreCardInputsFor(config, result.rawData, AGE) : null;
  return (
    <div className="iso" style={{ position: 'relative', overflow: 'hidden', width: '100vw', minHeight: '100vh', background: '#05060a' }}>
      {result && config ? (
        <div data-ghat-result="">
          <FiveReportScreen
            config={config}
            allConfigs={VISIBLE_GAME_CONFIGS}
            age={AGE}
            score={inputs?.score ?? null}
            musculage={inputs?.muscleAge ?? null}
            rows={measuredRowsFor(config.id, result.rawData)}
            practice={practiceVerdictFor(config.id, result.rawData)}
            onRetake={() => setResult(null)}
            onHome={() => setResult(null)}
            next={null}
            onNext={() => {}}
          />
          <pre style={{ color: '#e6edf3', font: '11px/1.45 ui-monospace, monospace', padding: 16, whiteSpace: 'pre-wrap' }}>
            {JSON.stringify({ scoreCard: inputs, rawData: result.rawData }, null, 2)}
          </pre>
        </div>
      ) : (
        <Layer age={AGE} gender={GENDER} demo onComplete={setResult} />
      )}
    </div>
  );
}

export const GhatsPreviewClient = dynamic(() => Promise.resolve(Preview), { ssr: false });
