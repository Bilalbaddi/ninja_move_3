'use client';

/**
 * ReportView — Stapu Champion · Level 3. The shared Stapu report view.
 */
import React from 'react';
import { StapuReportView } from '@/components/games/shared/stapu-report-view';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView(props: ReportViewProps) {
  return <StapuReportView gameId="stapu-champion-l3" {...props} />;
}
