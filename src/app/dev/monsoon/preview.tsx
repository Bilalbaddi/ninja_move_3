'use client';

/**
 * The Monsoon Lane preview: the level's real game layer in demo mode, inside
 * a phone-shaped box (without it a wide laptop window crops the portrait demo
 * frame and calibration never sees the feet). When the round completes, its
 * raw data is shown as formatted JSON. `?wide=1` drops the box (landscape).
 * `?scene=1` shows only the level's painted lane, still, with no round
 * (`&filed=<n>` street lights, `&ending=1` the family at the door): the only
 * way to look at the scene in landscape, where the portrait demo never passes
 * calibration. At Level 3, `&wave=<n>` sends the n-th scooter along the sea road.
 * All three levels are the march on the spot: their street lights are the
 * march's ten-second stretches (Level 3 adds its four waves).
 */

import React, { useState, type ComponentType } from 'react';
import { GameLayer as MonsoonL1Layer, type GameLayerProps } from '@/components/games/monsoon-lane-l1/game-layer';
import { GameLayer as MonsoonL2Layer } from '@/components/games/monsoon-lane-l2/game-layer';
import { GameLayer as MonsoonL3Layer } from '@/components/games/monsoon-lane-l3/game-layer';
import type { GameResult } from '@/lib/game/use-game-store';
import MonsoonLane, { type MonsoonLaneProps } from '@/components/games/shared/monsoon-lane-scene';
import MonsoonFloodedLane from '@/components/games/shared/monsoon-flooded-lane';
import MonsoonHighTide from '@/components/games/shared/monsoon-high-tide';
import { MARCH_LEVEL1_SCRIPT, MARCH_LEVEL2_SCRIPT, MARCH_LEVEL3_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';
import type { MonsoonLayerScript } from '@/components/games/shared/monsoon-game-layer';

const SCENES: Record<number, { Scene: ComponentType<MonsoonLaneProps>; scene: MonsoonLaneProps['scene']; total: number; script: MonsoonLayerScript }> = {
  1: { Scene: MonsoonLane, scene: 'first-showers', total: 12, script: MARCH_LEVEL1_SCRIPT },
  2: { Scene: MonsoonFloodedLane, scene: 'flooded-lane', total: 12, script: MARCH_LEVEL2_SCRIPT },
  3: { Scene: MonsoonHighTide, scene: 'high-tide', total: 12, script: MARCH_LEVEL3_SCRIPT },
};

function StillScene({ level }: { level: number }) {
  const q = new URLSearchParams(window.location.search);
  const { Scene, scene, total, script } = SCENES[level] ?? SCENES[1];
  const ending = q.get('ending') === '1';
  const caption = q.get('caption') === '1' ? (ending ? script.endingCaptionAll : script.introCaption) : null;
  return (
    <div data-monsoon-scene-still="" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 45% 35%, #5A6170 0%, #343A46 60%, #1C2028 100%)' }}>
      <Scene scene={scene} caption={caption} stage={ending ? 'ending' : 'march'} filed={Number(q.get('filed') ?? '0')} total={total}
        dryKey={Number(q.get('boat') ?? '0')} splashKey={0} ending={ending} allDry={ending} held={false}
        waveKey={Number(q.get('wave') ?? '0')} />
    </div>
  );
}

const LAYERS: Record<number, ComponentType<GameLayerProps>> = {
  1: MonsoonL1Layer,
  2: MonsoonL2Layer,
  3: MonsoonL3Layer,
};

function levelFromUrl(): number {
  const raw = Number(new URLSearchParams(window.location.search).get('level') ?? '1');
  return raw in LAYERS ? raw : 1;
}

export function MonsoonPreview() {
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
          <pre data-monsoon-result="" style={{ color: '#e6edf3', font: '11px/1.45 ui-monospace, monospace', padding: 16, whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(result.rawData, null, 2)}
          </pre>
        ) : (
          <Layer age={30} gender="female" demo onComplete={setResult} />
        )}
      </div>
    </div>
  );
}
