'use client';

/**
 * ReportView — Shikara on Dal Lake · Level 2. The shared Shikara report view.
 */
import React from 'react';
import { ShikaraReportView } from '@/components/games/shared/shikara-report-view';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView(props: ReportViewProps) {
  return <ShikaraReportView gameId="shikara-dal-lake-l2" {...props} />;
}
