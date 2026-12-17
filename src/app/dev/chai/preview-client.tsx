'use client';

/**
 * The Arm Curl preview: a level's real game layer in demo mode. When the
 * round completes, the report the player would see is shown above the raw
 * data. Client-only.
 *
 *   ?level=2          Level 2 (The Morning Train), both arms
 *   ?level=2&screen=1 the curl-weight check before Level 2
 *   ?level=3          Level 3 (The Onam Rush), both arms, the heavier load
 *   ?gender=female    the women's row and weight
 *   ?age=72           the player's age
 */

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { GameLayer as Level1Layer } from '@/components/games/arm-curl-l1/game-layer';
import { GameLayer as Level2Layer } from '@/components/games/arm-curl-l2/game-layer';
import { GameLayer as Level3Layer } from '@/components/games/arm-curl-l3/game-layer';
import { ChaiWeightScreen } from '@/components/games/shared/chai-weight-screen';
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { measuredRowsFor, practiceVerdictFor, resultVerdictFor } from '@/lib/isotropy/five-report-model';
import type { GameResult } from '@/lib/game/use-game-store';

function Preview() {
  const q = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const level = q.get('level') === '3' ? 3 : q.get('level') === '2' ? 2 : 1;
  const age = Number(q.get('age') ?? '') || 72;
  const gender = q.get('gender') ?? 'male';
  const [result, setResult] = useState<GameResult | null>(null);
  const [screenDone, setScreenDone] = useState(q.get('screen') !== '1');
  const id = `arm-curl-l${level}`;
  const config = getGameConfig(id);
  if (!screenDone && config) return <ChaiWeightScreen config={config} onReady={() => setScreenDone(true)} />;
  const Layer = level === 3 ? Level3Layer : level === 2 ? Level2Layer : Level1Layer;
  return (
    <div className="iso" style={{ position: 'relative', overflow: 'hidden', width: '100vw', minHeight: '100vh', background: '#05060a' }}>
      {result && config ? (
        <div data-ch-result="">
          <FiveReportScreen
            config={config}
            allConfigs={VISIBLE_GAME_CONFIGS}
            age={age}
            score={null}
            musculage={null}
            rows={measuredRowsFor(config.id, result.rawData)}
            practice={practiceVerdictFor(config.id, result.rawData)}
            result={resultVerdictFor(config.id, result.rawData)}
            onRetake={() => setResult(null)}
            onHome={() => setResult(null)}
            next={null}
            onNext={() => {}}
          />
          <pre style={{ color: '#e6edf3', font: '11px/1.45 ui-monospace, monospace', padding: 16, whiteSpace: 'pre-wrap' }}>
            {JSON.stringify({ rawData: result.rawData }, null, 2)}
          </pre>
        </div>
      ) : (
        <Layer age={age} gender={gender} demo onComplete={setResult} />
      )}
    </div>
  );
}

export const ChaiPreviewClient = dynamic(() => Promise.resolve(Preview), { ssr: false });
