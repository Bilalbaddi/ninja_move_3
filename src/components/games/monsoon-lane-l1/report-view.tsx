'use client';

/**
 * ReportView — Monsoon Lane · Level 1. The shared Monsoon Lane report view.
 */
import React from 'react';
import { MonsoonReportView } from '@/components/games/shared/monsoon-report-view';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView(props: ReportViewProps) {
  return <MonsoonReportView gameId="monsoon-lane-l1" {...props} />;
}
