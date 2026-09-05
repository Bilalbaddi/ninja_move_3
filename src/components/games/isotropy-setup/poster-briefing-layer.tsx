'use client';

/**
 * PosterBriefingLayer — Screens 1 (mission poster) + 2 (mission brief) of
 * the isotropy-styled pre-game reskin, combined into one component with an
 * internal two-step wizard so the shared shell's `basic_info` layer only
 * ever hosts one component per game, exactly as the un-reskinned games do.
 *
 * Pattern traced from REFERENCE (kriya-v3 feat/pearl-spot-hunt-reskin):
 * `src/components/games/fish-tap/pearl-spot-hunt-preview.tsx` (poster) and
 * `src/components/games/fish-tap/pearl-spot-hunt-briefing.tsx` (briefing).
 * Fresh implementation — no code or copy carried over from those files.
 */

import React, { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { GameCategory, GameConfig } from '@/config/games/types';
import type { GamePalette } from '@/config/games/palette';
import { FallbackImage } from './fallback-image';
import { PillButton } from './pill-button';
import { SectionLabel } from './section-label';
import { SafetyStrip } from './safety-strip';

/**
 * Player-facing category labels for the poster eyebrow. Matches each
 * activity's own report `testLabel` (e.g. `report-adapter.ts`'s
 * `'Range of Motion · The Bhangra Kickback'`) and `isotropySetup.briefing
 * .outcomeLine` wording, not the launcher's `CATEGORY_LABEL` in
 * `src/components/move/game-catalog.tsx` — that chip says "FLEXIBILITY" for
 * `rom`, which would read as a different score than the "Range of Motion"
 * the player is told on the very next screen and then sees again on their
 * report. The eyebrow, the outcome line and the report must all agree.
 */
const EYEBROW_LABEL: Record<GameCategory, string> = {
  balance: 'BALANCE',
  reflex: 'REFLEX',
  rom: 'RANGE OF MOTION',
  mobility: 'MOBILITY',
  posture: 'POSTURE',
};

export interface PosterBriefingLayerProps {
  config: GameConfig;
  palette: GamePalette;
  /** User tapped the briefing screen's CTA — advance to the next shell layer. */
  onContinue: () => void;
}

type Step = 'poster' | 'briefing';

/** Screens 1+2 of the isotropy-styled reskin: mission poster then mission brief. */
export function PosterBriefingLayer({ config, palette, onContinue }: PosterBriefingLayerProps) {
  const [step, setStep] = useState<Step>('poster');
  const content = config.isotropySetup;
  if (!content) return null;

  const eyebrow = EYEBROW_LABEL[config.category];

  if (step === 'poster') {
    return (
      <div className="relative min-h-screen bg-[#0A0E17] overflow-hidden flex flex-col">
        <FallbackImage
          src={content.poster.heroImage}
          alt={`${config.name} hero`}
          palette={palette}
          className="absolute inset-x-0 top-0 w-full aspect-[1672/941]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(10,14,23,0.55) 0%, rgba(10,14,23,0.15) 35%, rgba(10,14,23,0.55) 65%, rgba(10,14,23,0.96) 100%)',
          }}
        />

        <div className="relative z-10 px-5 pt-6">
          <p className="text-[11px] font-bold tracking-[0.14em] text-slate-100">ISOTROPY</p>
          <p className="text-[9px] font-medium tracking-[0.12em] text-slate-400 mt-0.5">
            SCIENCE BEHIND MUSCLES
          </p>
        </div>

        <div className="relative z-10 flex-1 flex flex-col justify-end px-5 pb-6">
          <p
            className="text-[10px] font-bold uppercase tracking-[0.2em] mb-2"
            style={{ color: palette.accent }}
          >
            {eyebrow}
          </p>
          <h1 className="text-[34px] leading-[1.04] font-extrabold text-slate-50 font-heading tracking-tight">
            {config.name}
          </h1>
          <p className="text-[14px] text-slate-300 leading-relaxed mt-3 max-w-[38ch]">
            {content.poster.hook}
          </p>

          <div className="mt-6">
            <PillButton palette={palette} onClick={() => setStep('briefing')}>
              {content.poster.ctaLabel}
            </PillButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0E17]">
      <div className="px-4 pt-6 pb-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setStep('poster')}
          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-300 border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
          aria-label="Back"
        >
          <ChevronLeft size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-8">
        <div className="w-full max-w-[420px] mx-auto space-y-5">
          <div>
            <p
              className="text-[9.5px] font-bold uppercase tracking-[0.2em]"
              style={{ color: palette.accent }}
            >
              {content.briefing.runLabel}
            </p>
            <h1 className="text-[27px] font-extrabold text-slate-50 font-heading mt-1.5 leading-tight">
              {config.name}
            </h1>
            <p className="text-[13px] text-slate-400 mt-2 leading-relaxed">
              {config.basicInfo?.tagline ?? content.poster.hook}
            </p>
          </div>

          <div className="relative w-full rounded-2xl overflow-hidden border border-white/8" style={{ height: 232 }}>
            <FallbackImage
              src={content.briefing.sceneImage}
              alt={`${config.name} scene`}
              palette={palette}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 to-transparent" />
            <p className="absolute inset-x-0 bottom-0 p-4 text-[13.5px] font-medium text-white leading-snug">
              {content.briefing.sceneCaption}
            </p>
          </div>

          <div className="space-y-3">
            <SectionLabel>What you do</SectionLabel>
            <div className="grid grid-cols-2 gap-2.5">
              {content.briefing.doTiles.map((label) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-3 text-center"
                >
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-200">
                    {label}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-[13px] text-slate-300 leading-relaxed">
              {content.briefing.movementSentence}
            </p>
            <p className="text-[12px] text-slate-500 leading-relaxed">
              {content.briefing.outcomeLine}
            </p>
          </div>

          <div className="pt-1">
            <PillButton palette={palette} onClick={onContinue}>
              {content.briefing.ctaLabel}
            </PillButton>
          </div>

          <SafetyStrip />
        </div>
      </div>
    </div>
  );
}
