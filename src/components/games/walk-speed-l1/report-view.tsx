'use client';

/**
 * ReportView — Walk Speed · Level 1. The same report screen the isotropy
 * shell shows (the Stapu Champion report), with the practice verdict in place
 * of a score: a practice level is recorded, not scored.
 */
import React, { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { measuredRowsFor, practiceVerdictFor } from '@/lib/isotropy/five-report-model';
import type { ReportViewProps } from '@/components/games/registry';

const GAME_ID = 'walk-speed-l1';

export function ReportView({ rawData, profile, onPlayAgain }: ReportViewProps) {
  const router = useRouter();
  const config = getGameConfig(GAME_ID);
  const rows = useMemo(() => measuredRowsFor(GAME_ID, rawData), [rawData]);
  const practice = useMemo(() => practiceVerdictFor(GAME_ID, rawData), [rawData]);
  if (!config) return null;

  return (
    <FiveReportScreen
      config={config}
      allConfigs={VISIBLE_GAME_CONFIGS}
      age={profile.age}
      score={null}
      musculage={null}
      rows={rows}
      practice={practice}
      onRetake={onPlayAgain}
      onHome={() => router.push('/')}
      next={null}
      onNext={() => {}}
    />
  );
}
