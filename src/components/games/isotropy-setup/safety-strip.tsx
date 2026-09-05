'use client';

/**
 * SafetyStrip — the amber-tinted "avoid if you have active pain" notice
 * shown at the bottom of the briefing screen. Wording and colour role are
 * fixed across every reskinned activity per the reskin spec.
 */

import React from 'react';
import { AlertTriangle } from 'lucide-react';

/** Amber safety notice shared verbatim across the reskinned pre-game screens. */
export function SafetyStrip() {
  return (
    <div
      className="flex items-start gap-2.5 px-4 py-3 rounded-xl"
      style={{
        background: 'rgba(245,181,68,0.06)',
        border: '1px solid rgba(245,181,68,0.2)',
      }}
    >
      <AlertTriangle size={14} className="shrink-0 mt-0.5" style={{ color: '#FFD9A0' }} />
      <p className="text-[11.5px] leading-relaxed" style={{ color: '#FFD9A0' }}>
        Avoid if you have active pain. Consult a physician first.
      </p>
    </div>
  );
}
