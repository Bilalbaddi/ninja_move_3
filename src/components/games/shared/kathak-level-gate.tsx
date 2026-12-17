'use client';

/**
 * KathakLevelGate — the lock in front of a gated Kathak level. The Dress
 * Rehearsal opens only when this device holds a clean First Lesson record, and
 * Stage Night only with a clean Dress Rehearsal; outside production
 * `?unlock=1` opens either for testing. The lock screen's copy is chosen by the
 * game id. While locked the shell is not mounted, so no camera is requested.
 */
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IsotropyFlowShell } from '@/components/games/isotropy-flow/isotropy-flow-shell';
import { PillButton } from '@/components/games/isotropy-setup/pill-button';
import { getGamePalette } from '@/config/games/palette';
import type { GameConfig } from '@/config/games/types';
import { KATHAK_LOCK_COPY, hasCleanRun, kathakLockCopy, resolveLock } from '@/lib/kathak/kathak-lock';

/** The Dress Rehearsal's lock copy. */
const L2 = KATHAK_LOCK_COPY['kathak-chakkar-l2'];
export const LOCK_EYEBROW = L2.eyebrow;
export const LOCK_TITLE = L2.title;
export const LOCK_LINE = L2.line;
export const LOCK_SAFETY = L2.safety;
export const LOCK_CTA = L2.cta;
export const LOCK_BACK = L2.back;

export interface KathakLevelGateProps {
  config: GameConfig;
}

export function KathakLevelGate({ config }: KathakLevelGateProps) {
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
  const copy = kathakLockCopy(config.id);
  return (
    <div className="min-h-screen flex flex-col justify-end bg-[#0A0E17]" data-testid="kathak-lock">
      <div className="px-5" style={{ paddingBottom: 'calc(28px + env(safe-area-inset-bottom))' }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] mb-2" style={{ color: palette.accent }}>
          {copy.eyebrow}
        </p>
        <h1 className="text-[34px] leading-[1.04] font-extrabold text-slate-50 font-heading tracking-tight">
          {copy.title}
        </h1>
        <p className="text-[14px] text-slate-300 leading-relaxed mt-3 max-w-[38ch]">
          {copy.line}
        </p>
        <p className="text-[12px] text-slate-400 leading-relaxed mt-3 max-w-[42ch]">
          {copy.safety}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <PillButton palette={palette} onClick={() => router.push(copy.ctaHref)}>
            {copy.cta}
          </PillButton>
          <PillButton palette={palette} variant="ghost" onClick={() => router.push('/')}>
            {copy.back}
          </PillButton>
        </div>
      </div>
    </div>
  );
}

export default KathakLevelGate;
