'use client';

/**
 * ReportView — Kathak Chakkar · Level 3. The shared Kathak report view.
 */
import React from 'react';
import { KathakReportView } from '@/components/games/shared/kathak-report-view';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView(props: ReportViewProps) {
  return <KathakReportView gameId="kathak-chakkar-l3" {...props} />;
}
