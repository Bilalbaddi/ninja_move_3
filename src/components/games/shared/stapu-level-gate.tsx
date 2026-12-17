'use client';

/**
 * StapuLevelGate — the lock in front of a gated Stapu level. Level 3 opens
 * only when this device holds a clean Level 2 record; outside production
 * `?unlock=1` opens it for testing. While locked the shell is not mounted, so
 * no camera is requested.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import { PillButton } from '@/components/games/isotropy-setup/pill-button';
import { getGamePalette } from '@/config/games/palette';
import type { GameConfig } from '@/config/games/types';
import { hasCleanRun, resolveLock } from '@/lib/stapu/stapu-lock';

export const LOCK_TITLE = 'Level 3 opens after a clean Level 2';
export const LOCK_LINE = 'Perform The Big Court on both legs with no slips and without reaching for the chair, and The Final unlocks.';
export const LOCK_SAFETY = 'The Final is a hop. Skip it if your leg, knee or ankle has been sore lately, unless your clinician has cleared you.';
export const LOCK_CTA = 'Go to Level 2';
export const LOCK_BACK = 'Back';

export interface StapuLevelGateProps {
  config: GameConfig;
}

export function StapuLevelGate({ config }: StapuLevelGateProps) {
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'open' | 'locked'>('checking');

  useEffect(() => {
    setState(resolveLock(
      config.id,
      hasCleanRun,
      new URLSearchParams(window.location.search).get('unlock'),
      process.env.NODE_ENV === 'production',
    ));
  }, [config.id]);

  if (state === 'checking') return <div className="min-h-screen bg-[#0A0E17]" />;
  if (state === 'open') return <IsotropyFlowShell key={config.id} config={config} />;

  const palette = getGamePalette(config.id);
  return (
    <div className="min-h-screen flex flex-col justify-end bg-[#0A0E17]" data-testid="stapu-lock">
      <div className="px-5" style={{ paddingBottom: 'calc(28px + env(safe-area-inset-bottom))' }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] mb-2" style={{ color: palette.accent }}>
          {config.name}
        </p>
        <h1 className="text-[34px] leading-[1.04] font-extrabold text-slate-50 font-heading tracking-tight">
          {LOCK_TITLE}
        </h1>
        <p className="text-[14px] text-slate-300 leading-relaxed mt-3 max-w-[38ch]">
          {LOCK_LINE}
        </p>
        <p className="text-[12px] text-slate-400 leading-relaxed mt-3 max-w-[42ch]">
          {LOCK_SAFETY}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <PillButton palette={palette} onClick={() => router.push('/app/games/stapu-champion-l2')}>
            {LOCK_CTA}
          </PillButton>
          <PillButton palette={palette} variant="ghost" onClick={() => router.push('/')}>
            {LOCK_BACK}
          </PillButton>
        </div>
      </div>
    </div>
  );
}

export default StapuLevelGate;
