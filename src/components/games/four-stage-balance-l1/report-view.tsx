'use client';

/**
 * ReportView — Four-Stage Balance · Level 1. The same report screen the
 * isotropy shell shows (the Stapu Champion report), with Level 1's score from
 * the shared score-card inputs.
 */
import React from 'react';
import { StapuReportView } from '@/components/games/shared/stapu-report-view';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView(props: ReportViewProps) {
  return <StapuReportView gameId="four-stage-balance-l1" {...props} />;
}
