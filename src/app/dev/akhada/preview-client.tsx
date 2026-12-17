'use client';

/**
 * The Push-up Test preview: a level's real game layer in demo mode. When the
 * round completes, the report the player would see is shown above the raw
 * data. Client-only.
 *
 *   ?age=78           the player's age
 *   ?gender=female    the player's sex
 *   ?level=2          Level 2, Kneeling Dands, on the mat (`?demoEnd=sag|pike|up|sitBack|rest`, `?demoWobble=9`)
 *   ?level=3          Level 3, Full Dands, on the toes (`?demoEnd=knees|sag|pike|sitBack|rest`)
 */

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { GameLayer as Level1Layer } from '@/components/games/push-up-test-l1/game-layer';
import { GameLayer as Level2Layer } from '@/components/games/push-up-test-l2/game-layer';
import { GameLayer as Level3Layer } from '@/components/games/push-up-test-l3/game-layer';
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { measuredRowsFor, practiceVerdictFor, resultVerdictFor } from '@/lib/isotropy/five-report-model';
import type { GameResult } from '@/lib/game/use-game-store';

function Preview() {
  const q = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const age = Number(q.get('age') ?? '') || 78;
  const level = q.get('level') === '3' ? 3 : q.get('level') === '2' ? 2 : 1;
  const gender = q.get('gender') ?? (level === 2 ? 'female' : 'male');
  const Layer = level === 3 ? Level3Layer : level === 2 ? Level2Layer : Level1Layer;
  const [result, setResult] = useState<GameResult | null>(null);
  const config = getGameConfig(`push-up-test-l${level}`);
  return (
    <div className="iso" style={{ position: 'relative', overflow: 'hidden', width: '100vw', minHeight: '100vh', background: '#05060a' }}>
      {result && config ? (
        <div data-ak-result="">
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

export const AkhadaPreviewClient = dynamic(() => Promise.resolve(Preview), { ssr: false });
