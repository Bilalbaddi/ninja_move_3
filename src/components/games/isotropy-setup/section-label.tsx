'use client';

/**
 * SectionLabel — small-caps section heading used to divide content blocks
 * on the briefing screen ("WHAT YOU DO", "LEVEL", etc.).
 */

import React from 'react';

export interface SectionLabelProps {
  children: React.ReactNode;
}

/** Small-caps section divider heading. */
export function SectionLabel({ children }: SectionLabelProps) {
  return (
    <p
      className="text-[9.5px] font-semibold uppercase tracking-[0.22em] pt-4 mt-1 border-t"
      style={{ color: 'rgba(255,255,255,0.45)', borderColor: 'rgba(255,255,255,0.06)' }}
    >
      {children}
    </p>
  );
}
