'use client';

/**
 * MissionIntroLayer — redesigned Layer 2a pre-game screen for the 9 Great
 * Warrior Mission games.
 *
 * Replaces <MissionBasicInfoLayer>'s hero photo + three-tab wall of rules
 * with an animated vector scene, a 3-4 sentence hook, exactly 4 measure
 * tiles and exactly 4 steps. Rendered by <GameShell> only when
 * `getMissionIntro(config.id)` returns an entry — see mission-intro.ts.
 *
 * Content lives entirely in the `intro` prop (from MISSION_INTRO). This
 * component holds no per-game strings.
 */

import React from 'react';
import { ChevronRight, ChevronLeft, Clock, Sparkles, User2, ShieldCheck } from 'lucide-react';
import type { MissionIntro } from '@/config/games/mission-intro';
import { MissionScene } from './mission-scene';

const PRIVACY_NOTE =
  'The camera never leaves your phone. Everything is worked out on your device. No video is sent anywhere — only the score you choose to save.';

type PanelKey = 'mission' | 'howto';

export interface MissionIntroLayerProps {
  intro: MissionIntro;
  onContinue: () => void;
  onBack?: () => void;
}

/** "Mission 1 of 5" → "1 OF 5" — the eyebrow already says "MISSION". */
function chapterTail(chapter: string): string {
  return chapter.replace(/^mission\s+/i, '').toUpperCase();
}

function FadeUp({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <div
      className="animate-[cardIn_0.45s_cubic-bezier(0.2,0.7,0.2,1)_backwards]"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      {children}
    </div>
  );
}

export function MissionIntroLayer({ intro, onContinue, onBack }: MissionIntroLayerProps) {
  const [panel, setPanel] = React.useState<PanelKey>('mission');
  const panelRef = React.useRef<HTMLDivElement | null>(null);

  const accentVars = {
    '--mi-accent': intro.accent[0],
    '--mi-accent-soft': intro.accent[1],
    '--mi-accent-border': intro.accent[2],
  } as React.CSSProperties;

  const openHowToPlay = () => {
    setPanel('howto');
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div key={intro.title + intro.level} className="min-h-screen flex flex-col bg-[#0A0E17]" style={accentVars}>
      {/* Scene with floating header */}
      <div className="relative w-full max-w-[420px] mx-auto">
        <div className="h-[306px] w-full">
          <MissionScene kind={intro.scene} level={intro.level} kickAngles={intro.kickAngles} />
        </div>

        <div className="absolute inset-x-0 top-0 pt-5 px-4 flex items-center justify-between">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="
                p-2 rounded-full text-slate-100
                bg-black/30 backdrop-blur-sm border border-white/10
                hover:bg-black/45 active:scale-95 transition-all
              "
            >
              <ChevronLeft size={20} />
            </button>
          ) : (
            <span />
          )}
          <span
            className="
              px-3 py-1.5 rounded-full text-[12px] font-semibold
              bg-black/30 backdrop-blur-sm border border-white/10 text-slate-100
            "
          >
            Lv {intro.level}
          </span>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-4 pb-32">
        <div className="w-full max-w-[420px] mx-auto space-y-5 -mt-1">
          <FadeUp index={0}>
            <div className="space-y-1">
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.12em]"
                style={{ color: 'var(--mi-accent)' }}
              >
                THE GREAT WARRIOR MISSION · {chapterTail(intro.chapter)}
              </p>
              <h1 className="text-[31px] font-bold text-slate-50 font-heading leading-tight">
                {intro.title}
              </h1>
              <p className="text-[14px] text-slate-400">{intro.subtitle}</p>
            </div>
          </FadeUp>

          <FadeUp index={1}>
            <div className="flex flex-wrap gap-2">
              <span
                className="
                  inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full
                  text-[12px] font-semibold border
                "
                style={{
                  background: 'var(--mi-accent-soft)',
                  borderColor: 'var(--mi-accent-border)',
                  color: 'var(--mi-accent)',
                }}
              >
                <Sparkles size={12} />
                {intro.chips[0]}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-slate-300 text-[12px] font-medium">
                <Clock size={12} />
                {intro.chips[1]}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-slate-300 text-[12px] font-medium">
                <User2 size={12} />
                {intro.chips[2]}
              </span>
            </div>
          </FadeUp>

          <FadeUp index={2}>
            <p className="text-[16.5px] leading-relaxed text-slate-300">
              <span className="font-bold text-slate-50">{intro.hook.lead} </span>
              {intro.hook.rest}
            </p>
          </FadeUp>

          <FadeUp index={3}>
            <div
              className="px-4 py-3.5 rounded-xl border"
              style={{ background: 'var(--color-accent-amber-soft)', borderColor: 'var(--color-accent-amber-border)' }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent-amber">
                You are building
              </p>
              <p className="text-[13.5px] text-slate-200 leading-relaxed mt-1">
                <span className="font-bold text-slate-50">{intro.forge.item}</span>
                {intro.forge.rest}
              </p>
            </div>
          </FadeUp>

          <FadeUp index={4}>
            <div
              ref={panelRef}
              className="flex gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/8"
              role="tablist"
              aria-label="Mission details"
            >
              {(
                [
                  ['mission', 'The mission'],
                  ['howto', 'How to play'],
                ] as const
              ).map(([key, label]) => {
                const active = panel === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPanel(key)}
                    className="flex-1 py-2.5 px-1.5 rounded-lg text-[12.5px] font-semibold transition-all duration-200 active:scale-[0.97]"
                    style={
                      active
                        ? { background: 'var(--mi-accent)', color: '#0A0E17' }
                        : { color: 'rgb(148 163 184)' }
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </FadeUp>

          <FadeUp index={5}>
            {panel === 'mission' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  {intro.measures.map((m, idx) => (
                    <div key={idx} className="rounded-xl border border-white/8 bg-white/[0.03] p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{m.key}</p>
                      <p className="text-[15px] font-bold text-slate-50 mt-0.5 leading-snug">{m.value}</p>
                      <p className="text-[11.5px] text-slate-400 mt-1 leading-snug">{m.note}</p>
                    </div>
                  ))}
                </div>

                {intro.ramp && (
                  <div className="rounded-xl border border-white/8 bg-white/[0.03] px-4 py-3.5">
                    <p
                      className="text-[10px] font-semibold uppercase tracking-[0.1em]"
                      style={{ color: 'var(--mi-accent)' }}
                    >
                      {intro.ramp.label}
                    </p>
                    <ol className="mt-2.5 space-y-2.5">
                      {intro.ramp.rows.map((row, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span
                            className="flex-shrink-0 mt-[3px] px-2 py-[3px] rounded-md text-[10px] font-bold tabular-nums leading-none border"
                            style={{
                              background: 'var(--mi-accent-soft)',
                              borderColor: 'var(--mi-accent-border)',
                              color: 'var(--mi-accent)',
                            }}
                          >
                            {row.at}
                          </span>
                          <p className="text-[12.5px] text-slate-300 leading-relaxed">{row.text}</p>
                        </li>
                      ))}
                    </ol>
                    <p className="text-[12px] text-slate-400 leading-relaxed mt-3 pt-3 border-t border-white/8">
                      {intro.ramp.tail}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <ol className="space-y-2.5">
                  {intro.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 px-4 py-3 rounded-xl bg-white/[0.03] border border-white/8"
                    >
                      <span
                        className="flex-shrink-0 w-5 h-5 rounded-full mt-0.5 flex items-center justify-center text-[10px] font-bold leading-none border"
                        style={{
                          background: 'var(--mi-accent-soft)',
                          borderColor: 'var(--mi-accent-border)',
                          color: 'var(--mi-accent)',
                        }}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-[14px] font-semibold text-slate-100 leading-snug">{step.title}</p>
                        <p className="text-[13px] text-slate-400 mt-0.5 leading-relaxed">{step.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-400/15">
                  <span
                    className="flex-shrink-0 w-7 h-7 rounded-lg mt-0.5 bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center"
                    aria-hidden="true"
                  >
                    <ShieldCheck size={14} className="text-emerald-300" />
                  </span>
                  <p className="text-[12px] text-emerald-200/85 leading-relaxed">{PRIVACY_NOTE}</p>
                </div>
              </div>
            )}
          </FadeUp>
        </div>
      </div>

      {/* Sticky footer */}
      <div className="sticky bottom-0 inset-x-0 z-30 px-4 pb-6 pt-4 bg-gradient-to-t from-[#0A0E17] via-[#0A0E17]/95 to-transparent">
        <div className="w-full max-w-[420px] mx-auto flex gap-2.5">
          <button
            type="button"
            onClick={openHowToPlay}
            className="
              flex-1 py-3.5 rounded-[12px] font-semibold text-[14px]
              bg-white/5 border border-white/10 text-slate-200
              hover:bg-white/10 active:scale-[0.97] transition-all duration-200
            "
          >
            How to play
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="
              flex-[1.4] py-3.5 rounded-[12px] font-bold text-[15px]
              text-[#0A0E17] flex items-center justify-center gap-2
              hover:opacity-90 active:scale-[0.97] transition-all duration-200
            "
            style={{ background: 'var(--mi-accent)' }}
          >
            Start Level {intro.level}
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
