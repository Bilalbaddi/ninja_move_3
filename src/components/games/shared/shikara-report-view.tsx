'use client';

/**
 * ShikaraReportView — the registry's report view for every Shikara on Dal
 * Lake level. The isotropy shell renders FiveReportScreen itself; this renders
 * the same screen from the same inputs for any caller that goes through the
 * registry (the same shape as the Stapu Champion and Monsoon Lane report
 * views).
 */
import React, { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { scoreCardInputsFor } from '@/lib/isotropy/five-score-card';
import { measuredRowsFor } from '@/lib/isotropy/five-report-model';
import type { ReportViewProps } from '@/components/games/registry';

export interface ShikaraReportViewProps extends ReportViewProps {
  gameId: string;
}

export function ShikaraReportView({ gameId, rawData, profile, onPlayAgain }: ShikaraReportViewProps) {
  const router = useRouter();
  const config = getGameConfig(gameId);
  const inputs = useMemo(
    () => (config ? scoreCardInputsFor(config, rawData, profile.age) : null),
    [config, rawData, profile.age],
  );
  const rows = useMemo(() => measuredRowsFor(gameId, rawData), [gameId, rawData]);
  if (!config) return null;

  return (
    <FiveReportScreen
      config={config}
      allConfigs={VISIBLE_GAME_CONFIGS}
      age={profile.age}
      score={inputs?.score ?? null}
      musculage={inputs?.muscleAge ?? null}
      rows={rows}
      onRetake={onPlayAgain}
      onHome={() => router.push('/')}
      next={null}
      onNext={() => {}}
    />
  );
}

export default ShikaraReportView;
