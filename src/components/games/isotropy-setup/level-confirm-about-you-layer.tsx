'use client';

/**
 * LevelConfirmAboutYouLayer — Screens 3 (your run) + 4 (about you) of the
 * isotropy-styled pre-game reskin, combined into one component with an
 * internal two-step wizard, mirroring how REFERENCE combines its level
 * picker and about-you step into one `pearl-spot-hunt-setup.tsx` component.
 *
 * Single-level variant (see reskin spec §5): the activity has exactly one
 * run, so step 1 shows one card that is selected by default and cannot be
 * deselected — a confirmation, not a chooser. No carousel, no dot
 * indicator, no locked/empty siblings.
 *
 * The pain question here is presentation-only: REFERENCE persists the
 * answer and, for severe pain, redirects to a care route that does not
 * exist in this codebase (grepped — no `/app/care` route here). Per Hard
 * Rule 6 (no new routes) this build does not invent one; the answer only
 * changes the CTA label, exactly as REFERENCE's own UI copy does, and is
 * never written to the store, never sent anywhere, and never touches
 * scoring — confirmed against REFERENCE's `computeScore()` call, which
 * takes only `rawScoreInput`/`ageAtSession`.
 *
 * Age/gender land in the same `PlayerProfile` shape the standalone
 * `AgeGenderLayer` already produces, so scoring reads them unchanged.
 */

import React, { useCallback, useState } from 'react';
import { ChevronLeft, Check } from 'lucide-react';
import type { GameConfig } from '@/config/games/types';
import type { GamePalette } from '@/config/games/palette';
import type { PlayerProfile } from '@/lib/game/use-game-store';
import { FallbackImage } from './fallback-image';
import { PillButton } from './pill-button';
import { ProgressSteps } from './progress-steps';

export interface LevelConfirmAboutYouLayerProps {
  config: GameConfig;
  palette: GamePalette;
  /** User completed both steps — advance to the camera-consent gate. */
  onReady: (profile: PlayerProfile) => void;
  /** User backed out of step 1 — return to the briefing screen. */
  onBack: () => void;
}

type Step = 1 | 2;
type PainAnswer = 'none' | 'something';

const GENDER_OPTIONS: Array<{ value: PlayerProfile['gender']; label: string }> = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

/** Screens 3+4 of the isotropy-styled reskin: single-level confirm, then about-you. */
export function LevelConfirmAboutYouLayer({
  config,
  palette,
  onReady,
  onBack,
}: LevelConfirmAboutYouLayerProps) {
  const [step, setStep] = useState<Step>(1);
  const [pain, setPain] = useState<PainAnswer | null>(null);
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<PlayerProfile['gender'] | null>(null);
  const [ageError, setAgeError] = useState<string | undefined>(undefined);
  const [genderError, setGenderError] = useState<string | undefined>(undefined);

  const content = config.isotropySetup;

  const submitLabel =
    pain === 'none'
      ? 'Nothing hurts — start'
      : pain === 'something'
        ? 'Continue anyway'
        : 'Choose one to continue';

  const handleSubmit = useCallback(() => {
    const ageNum = parseInt(age, 10);
    let hasError = false;

    if (!age.trim()) {
      setAgeError('Age is required');
      hasError = true;
    } else if (isNaN(ageNum) || ageNum < 5 || ageNum > 120) {
      setAgeError('Enter a valid age (5–120)');
      hasError = true;
    } else {
      setAgeError(undefined);
    }

    if (!gender) {
      setGenderError('Please select your gender');
      hasError = true;
    } else {
      setGenderError(undefined);
    }

    if (hasError) return;
    onReady({ age: ageNum, gender: gender! });
  }, [age, gender, onReady]);

  if (!content) return null;

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0E17]">
      <div className="px-4 pt-6 pb-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => (step === 1 ? onBack() : setStep(1))}
          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-300 border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
          aria-label="Back"
        >
          <ChevronLeft size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-8">
        <div className="w-full max-w-[420px] mx-auto space-y-6">
          <div className="space-y-3">
            <p
              className="text-[9.5px] font-bold uppercase tracking-[0.2em]"
              style={{ color: palette.accent }}
            >
              {config.name}
            </p>
            <h1 className="text-[24px] font-extrabold text-slate-50 font-heading">
              {step === 1 ? 'Your run' : 'Anything hurting today?'}
            </h1>
            <p className="text-[13px] text-slate-400 leading-relaxed">
              {step === 1
                ? 'One run. Confirm it below.'
                : "Guarding a sore joint reads as a low score that isn't yours."}
            </p>
            <ProgressSteps
              labels={['1 · YOUR RUN', '2 · ABOUT YOU']}
              activeStep={step}
              palette={palette}
            />
          </div>

          {step === 1 ? (
            <div className="space-y-5">
              <div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-slate-500 mb-2">
                  Run
                </p>
                <div
                  className="relative rounded-2xl overflow-hidden border-2 transition-all"
                  style={{
                    borderColor: palette.accent,
                    boxShadow: `0 0 0 1px ${palette.accent}, 0 8px 28px ${palette.accentGlow}`,
                    background: palette.accentSoft,
                  }}
                >
                  <div className="relative w-full" style={{ height: 132 }}>
                    <FallbackImage
                      src={content.levelCard.cardImage}
                      alt={`${config.name} run`}
                      palette={palette}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
                    <p className="absolute left-3 bottom-2.5 text-[14px] font-bold text-white">
                      {config.name}
                    </p>
                    <span
                      className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ background: palette.accent }}
                    >
                      <Check size={14} color="#0B0E11" strokeWidth={3} />
                    </span>
                  </div>
                  <div className="p-4 space-y-2.5">
                    <p className="text-[13px] text-slate-200 leading-relaxed">
                      {content.levelCard.storyLine}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {content.levelCard.tags.map((tag) => (
                        <span
                          key={tag.label}
                          className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.06em]"
                          style={{
                            background: 'rgba(255,255,255,0.06)',
                            color: 'rgba(255,255,255,0.75)',
                          }}
                        >
                          {tag.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <PillButton palette={palette} onClick={() => setStep(2)}>
                Continue
              </PillButton>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-2.5">
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                  Today
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { value: 'none' as const, label: 'Nothing hurts' },
                      { value: 'something' as const, label: 'Something hurts' },
                    ]
                  ).map((opt) => {
                    const active = pain === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setPain(opt.value)}
                        className="py-3.5 rounded-xl text-[13px] font-semibold transition-all duration-200 active:scale-[0.97] border"
                        style={{
                          background: active ? palette.accentSoft : 'rgba(255,255,255,0.04)',
                          borderColor: active ? palette.accentBorder : 'rgba(255,255,255,0.1)',
                          color: active ? palette.accent : '#CBD5E1',
                        }}
                        aria-pressed={active}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                    About you
                  </p>
                  <p className="text-[12px] text-slate-500 leading-relaxed">
                    We need your age and gender to calculate your personalized score.
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="isotropy-age-input" className="text-[13px] font-semibold text-slate-300 block">
                    Age
                  </label>
                  <input
                    id="isotropy-age-input"
                    type="number"
                    inputMode="numeric"
                    min={5}
                    max={120}
                    placeholder="Enter your age"
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value);
                      if (ageError) setAgeError(undefined);
                    }}
                    className="w-full px-4 py-3 rounded-lg text-[15px] text-slate-50 font-medium bg-white/5 border transition-colors outline-none placeholder:text-slate-500"
                    style={{ borderColor: ageError ? '#EF4444' : 'rgba(255,255,255,0.1)' }}
                  />
                  {ageError && <p className="text-[11px] text-red-400 font-medium">{ageError}</p>}
                </div>

                <div className="space-y-2">
                  <label className="text-[13px] font-semibold text-slate-300 block">Gender</label>
                  <div className="grid grid-cols-3 gap-3">
                    {GENDER_OPTIONS.map((opt) => {
                      const active = gender === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setGender(opt.value);
                            if (genderError) setGenderError(undefined);
                          }}
                          className="py-3 rounded-lg text-[13px] font-semibold transition-all duration-200 active:scale-[0.97] border"
                          style={{
                            background: active ? palette.accentSoft : 'rgba(255,255,255,0.05)',
                            borderColor: active ? palette.accentBorder : 'rgba(255,255,255,0.1)',
                            color: active ? palette.accent : '#94A3B8',
                          }}
                          aria-pressed={active}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {genderError && <p className="text-[11px] text-red-400 font-medium">{genderError}</p>}
                </div>
              </div>

              <PillButton palette={palette} onClick={handleSubmit} disabled={pain === null} showArrow>
                {submitLabel}
              </PillButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
