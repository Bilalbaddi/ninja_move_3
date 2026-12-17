'use client';

/**
 * The Four-Stage Balance preview: a level's real game layer in demo mode.
 * `?level=2` plays Up on the Low Rope, `?level=3` The Night Show (Level 1
 * otherwise); `?screen=1` shows
 * the level's activity screen first (Level 2), as the game route does. When
 * the round completes, the report the player would see is shown above the raw
 * data, with the score the score card would show. Client-only.
 */

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { GameLayer as Level1Layer } from '@/components/games/four-stage-balance-l1/game-layer';
import { GameLayer as Level2Layer } from '@/components/games/four-stage-balance-l2/game-layer';
import { GameLayer as Level3Layer } from '@/components/games/four-stage-balance-l3/game-layer';
import { FourStageActivityScreen } from '@/components/games/shared/four-stage-activity-screen';
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import type { GameResult } from '@/lib/game/use-game-store';

const AGE = 72;
const GENDER = 'female';

function Preview() {
  const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const level = q?.get('level') === '3' ? 3 : q?.get('level') === '2' ? 2 : 1;
  const [result, setResult] = useState<GameResult | null>(null);
  const [screenDone, setScreenDone] = useState(q?.get('screen') !== '1');
  const id = `four-stage-balance-l${level}`;
  const config = getGameConfig(id);
  const inputs = result && config ? scoreCardInputsFor(config, result.rawData, AGE) : null;
  const Layer = level === 3 ? Level3Layer : level === 2 ? Level2Layer : Level1Layer;
  if (!screenDone && config) return <FourStageActivityScreen config={config} onReady={() => setScreenDone(true)} />;
  return (
    <div className="iso" style={{ position: 'relative', overflow: 'hidden', width: '100vw', minHeight: '100vh', background: '#05060a' }}>
      {result && config ? (
        <div data-pk-result="">
          <FiveReportScreen
            config={config}
            allConfigs={VISIBLE_GAME_CONFIGS}
            age={AGE}
            score={inputs?.score ?? null}
            musculage={inputs?.muscleAge ?? null}
            rows={measuredRowsFor(config.id, result.rawData)}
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

export const PushkarPreviewClient = dynamic(() => Promise.resolve(Preview), { ssr: false });
