'use client';

/**
 * ReportView — Arm Curl · Level 3. The same report screen the isotropy shell
 * shows (the Stapu Champion report). The Strength Isotropy is coming soon
 * (Build Spec A9), so the result is shown in plain units with its band
 * against the Isotropy target, each arm's curls (Code X p.130: "18 right,
 * 16 left with the heavier load."), and no Strength score.
 */
import React, { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import FiveReportScreen from '@/components/isotropy/screens/five-report';
import { VISIBLE_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { measuredRowsFor, resultVerdictFor } from '@/lib/isotropy/five-report-model';
import type { ReportViewProps } from '@/components/games/registry';

const GAME_ID = 'arm-curl-l3';

export function ReportView({ rawData, profile, onPlayAgain }: ReportViewProps) {
  const router = useRouter();
  const config = getGameConfig(GAME_ID);
  const rows = useMemo(() => measuredRowsFor(GAME_ID, rawData), [rawData]);
  const result = useMemo(() => resultVerdictFor(GAME_ID, rawData), [rawData]);
  if (!config) return null;

  return (
    <FiveReportScreen
      config={config}
      allConfigs={VISIBLE_GAME_CONFIGS}
      age={profile.age}
      score={null}
      musculage={null}
      rows={rows}
      result={result}
      onRetake={onPlayAgain}
      onHome={() => router.push('/')}
      next={null}
      onNext={() => {}}
    />
  );
}
