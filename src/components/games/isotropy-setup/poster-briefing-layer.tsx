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

import React, { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { GameCategory, GameConfig } from '@/config/games/types';
import type { GamePalette } from '@/config/games/palette';
import { FallbackImage } from './fallback-image';
import { PillButton } from './pill-button';
import { SectionLabel } from './section-label';
import { SafetyStrip } from './safety-strip';
import { BrandLockup } from './brand-lockup';
import { ShareRow } from './share-row';

/** Base background colour the hero image dissolves into — matches every other screen. */
const BASE_BG = '#0A0E17';

/** The hero photographs are 16:9 landscape with their subject at the edges. */
const HERO_ASPECT = '1672 / 941';

/**
 * The sharp photo dissolves into the blurred fill layer below it via a mask
 * rather than an opaque scrim — a painted-on scrim can only hide a seam
 * against flat base colour, and below the photo is now a blurred image, not
 * flat colour, so painting over it would put the void back.
 */
const HERO_MASK = 'linear-gradient(180deg, #000 0%, #000 68%, transparent 100%)';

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
  /**
   * Skip the mission-brief screen: the poster's CTA calls `onContinue`
   * directly. Used by the isotropy flow, which follows the reference flow
   * (no briefing screen). Default false keeps the two-screen behaviour.
   */
  skipBriefing?: boolean;
}

type Step = 'poster' | 'briefing';

/** Screens 1+2 of the isotropy-styled reskin: mission poster then mission brief. */
export function PosterBriefingLayer({ config, palette, onContinue, skipBriefing = false }: PosterBriefingLayerProps) {
  const [step, setStep] = useState<Step>('poster');
  const [shareUrl, setShareUrl] = useState('');
  const content = config.isotropySetup;

  useEffect(() => {
    if (!content) return;
    setShareUrl((current) => current || `${window.location.origin}/app/games/${config.id}`);
  }, [config.id, content]);

  if (!content) return null;

  const eyebrow = EYEBROW_LABEL[config.category];

  if (step === 'poster') {
    const heroFit = content.poster.heroFit ?? 'top-blend';

    return (
      <div
        className="relative flex flex-col justify-between overflow-hidden"
        style={{ minHeight: '100svh', background: BASE_BG }}
      >
        {/* ── BACKGROUND ────────────────────────────────────────────────── */}
        <div className="absolute inset-0 z-0" style={{ background: BASE_BG }}>
          {heroFit === 'cover' ? (
            <>
              <FallbackImage
                src={content.poster.heroImage}
                alt={`${config.name} hero`}
                palette={palette}
                className="absolute inset-0 w-full h-full"
                fit="cover"
                objectPosition={content.poster.heroObjectPosition ?? 'center'}
              />
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(180deg, ${BASE_BG} 0%, transparent 22%, transparent 44%, ${BASE_BG} 94%)`,
                }}
              />
            </>
          ) : (
            <>
              {/* Layer 1 — a massively blurred, scaled-up copy of the same photo fills
                  the entire viewport with its colour and light, so a 16:9 image can
                  cover a 9:19.5 phone screen without a flat-colour void beneath it. */}
              <div className="absolute inset-0" aria-hidden="true">
                <FallbackImage
                  src={content.poster.heroImage}
                  alt=""
                  palette={palette}
                  className="absolute inset-0 w-full h-full"
                  fit="cover"
                  objectPosition={content.poster.heroObjectPosition ?? 'center'}
                  style={{ transform: 'scale(1.15)', filter: 'blur(48px) saturate(1.15) brightness(0.55)' }}
                />
              </div>

              {/* Layer 2 — depth wash: darkens the lower screen so the title, hook and
                  CTA stay readable against the blurred fill. */}
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(180deg, transparent 0%, rgba(10,14,23,0.35) 45%, rgba(10,14,23,0.92) 100%)`,
                }}
              />

              {/* Layer 3 — the sharp photo, full width at its own aspect ratio so the
                  subject at its left/right edges survives, dissolved into the blurred
                  fill by a mask (not a scrim) so there is no seam. */}
              <FallbackImage
                src={content.poster.heroImage}
                alt={`${config.name} hero`}
                palette={palette}
                className="absolute inset-x-0 top-0 left-0 right-0 w-full block"
                style={{
                  aspectRatio: HERO_ASPECT,
                  maskImage: HERO_MASK,
                  WebkitMaskImage: HERO_MASK,
                }}
                fit="cover"
                objectPosition={content.poster.heroObjectPosition ?? 'center'}
              />

              {/* Layer 4 — top scrim keeps the lockup legible over a bright sky. */}
              <div
                className="absolute inset-x-0 top-0"
                style={{
                  height: 180,
                  background: 'linear-gradient(180deg, rgba(10,14,23,0.55) 0%, transparent 100%)',
                }}
              />
            </>
          )}
        </div>

        {/* ── LOCKUP ────────────────────────────────────────────────────── */}
        <header
          className="relative z-10 px-5"
          style={{ paddingTop: 'calc(18px + env(safe-area-inset-top))' }}
        >
          <BrandLockup size="md" tagline />
        </header>

        {/* ── TITLE, HOOK, CTA, SHARE ───────────────────────────────────── */}
        <div
          className="relative z-10 px-5"
          style={{ paddingBottom: 'calc(28px + env(safe-area-inset-bottom))' }}
        >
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
            <PillButton palette={palette} onClick={skipBriefing ? onContinue : () => setStep('briefing')}>
              {content.poster.ctaLabel}
            </PillButton>
          </div>

          {shareUrl !== '' && (
            <div className="mt-4">
              <ShareRow url={shareUrl} text={content.poster.hook} />
            </div>
          )}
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
