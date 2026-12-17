'use client';

/**
 * ReportView — Tea Garden of Darjeeling · Level 2. The shared Tea Garden report view.
 */
import React from 'react';
import { TeaReportView } from '@/components/games/shared/tea-report-view';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView(props: ReportViewProps) {
  return <TeaReportView gameId="tea-garden-darjeeling-l2" {...props} />;
}
