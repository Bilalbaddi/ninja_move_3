'use client';

/**
 * ReportView — Mango Season · Level 1. The shared Mango Season report view.
 */
import React from 'react';
import { MangoReportView } from '@/components/games/shared/mango-report-view';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView(props: ReportViewProps) {
  return <MangoReportView gameId="mango-season-l1" {...props} />;
}
