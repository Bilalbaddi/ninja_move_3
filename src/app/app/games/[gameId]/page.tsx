'use client';

/**
 * Dynamic game route — handles all game ids via /app/games/[gameId].
 * Replaces the static per-game route folders (mirrors Kriya V3 [testId]/page.tsx).
 */

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { getGameConfig } from '@/config/games';
import { GameShell } from '@/components/games/game-shell';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import { isLockGated } from '@/lib/stapu/stapu-lock';
import { StapuLevelGate } from '@/components/games/shared/stapu-level-gate';
import { isKathakGated } from '@/lib/kathak/kathak-lock';
import { KathakLevelGate } from '@/components/games/shared/kathak-level-gate';
import { isMangoGated } from '@/lib/mango-season/mango-lock';
import { MangoLevelGate } from '@/components/games/shared/mango-level-gate';
import { isMonsoonGated } from '@/lib/monsoon-lane/monsoon-lock';
import { MonsoonLevelGate } from '@/components/games/shared/monsoon-level-gate';
import { isShikaraGated } from '@/lib/shikara/shikara-lock';
import { ShikaraLevelGate } from '@/components/games/shared/shikara-level-gate';
import { isTeaGated } from '@/lib/tea-garden/tea-lock';
import { TeaLevelGate } from '@/components/games/shared/tea-level-gate';
import { isHampiGated } from '@/lib/hampi/hampi-lock';
import { HampiLevelGate } from '@/components/games/shared/hampi-level-gate';
import { needsFsbActivityScreen } from '@/lib/four-stage/fsb-activity-screen';
import { FourStageActivityScreen } from '@/components/games/shared/four-stage-activity-screen';
import { needsCurlWeightScreen } from '@/lib/arm-curl/curl-weight-screen';
import { ChaiWeightScreen } from '@/components/games/shared/chai-weight-screen';

export default function GamePage() {
  const params = useParams<{ gameId: string }>();
  const gameId = params?.gameId ?? '';
  const config = getGameConfig(gameId);

  if (!config) {
    return (
      <div className="min-h-screen bg-[#0A0E17] flex flex-col items-center justify-center gap-6 px-6">
        <div className="text-center space-y-2">
          <p className="text-[11px] text-slate-500 uppercase tracking-widest font-semibold">
            404 — Game Not Found
          </p>
          <h1 className="text-[24px] font-bold text-white font-heading">
            &quot;{gameId}&quot; doesn&apos;t exist
          </h1>
          <p className="text-slate-400 text-[14px]">
            Check the URL or return to the launcher.
          </p>
        </div>
        <Link
          href="/"
          className="px-6 py-3 rounded-lg bg-accent-teal text-[#0A0E17] font-bold text-[14px] hover:bg-accent-teal-hover transition-colors"
        >
          Back to Launcher
        </Link>
      </div>
    );
  }

  if (isLockGated(config.id)) return <StapuLevelGate config={config} />;
  if (isKathakGated(config.id)) return <KathakLevelGate config={config} />;
  if (isMangoGated(config.id)) return <MangoLevelGate config={config} />;
  if (isMonsoonGated(config.id)) return <MonsoonLevelGate config={config} />;
  if (isShikaraGated(config.id)) return <ShikaraLevelGate config={config} />;
  if (isTeaGated(config.id)) return <TeaLevelGate config={config} />;
  if (isHampiGated(config.id)) return <HampiLevelGate config={config} />;
  if (needsFsbActivityScreen(config.id)) return <FourStageActivityScreen config={config} />;
  if (needsCurlWeightScreen(config.id)) return <ChaiWeightScreen config={config} />;
  if (config.usesIsotropySetup) {
    return <IsotropyFlowShell key={config.id} config={config} />;
  }
  return <GameShell config={config} />;
}
