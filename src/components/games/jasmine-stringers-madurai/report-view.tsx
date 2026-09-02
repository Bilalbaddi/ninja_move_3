'use client';

/**
 * ReportView — The Jasmine Stringers of Madurai.
 * V6 5-beat report. All per-game logic lives in ./report-adapter.
 */
import React, { useMemo } from 'react';
import { GameReportV6 } from '@/components/reports/v6/GameReportV6';
import { buildReportProps } from './report-adapter';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView({ rawData, profile, onPlayAgain }: ReportViewProps) {
  const props = useMemo(
    () => buildReportProps(rawData, profile),
    [rawData, profile],
  );
  return <GameReportV6 {...props} onRetake={onPlayAgain} />;
}
