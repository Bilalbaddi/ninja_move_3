'use client';

/**
 * ReportView — Boulders of Hampi · Level 1. The shared Boulders of Hampi report view.
 */
import React from 'react';
import { HampiReportView } from '@/components/games/shared/hampi-report-view';
import type { ReportViewProps } from '@/components/games/registry';

export function ReportView(props: ReportViewProps) {
  return <HampiReportView gameId="boulders-hampi-l1" {...props} />;
}
