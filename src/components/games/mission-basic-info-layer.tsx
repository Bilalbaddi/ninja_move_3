'use client';

/**
 * MissionBasicInfoLayer — Great Warrior Mission variant of Layer 2a.
 *
 * Same shell as <BasicInfoLayer> (header, hero, meta chips, privacy card,
 * sticky CTA) but the wall of tagline + highlight cards is replaced by a
 * three-tab control:
 *
 *   The game     → what this level is, what happens, and how points work
 *   How to play  → numbered, plain-English physical instructions
 *   The story    → the mission, what it collects, what it forges, the level
 *
 * Rendered by <GameShell> ONLY when `config.missionInfo` is present, which is
 * true for the 9 Great Warrior Mission games and nothing else. Every other
 * game continues to use <BasicInfoLayer>, which is untouched.
 *
 * Content lives entirely in the game config (`missionInfo`). This component
 * holds no per-game strings.
 */

import React from 'react';
import { ChevronRight, ChevronLeft, Clock, User2, Sparkles, ShieldCheck } from 'lucide-react';
import type { GameBasicInfo, GameMissionInfo } from '@/config/games/types';

/** Universal privacy reassurance — identical wording to <BasicInfoLayer>. */
const PRIVACY_HEADING = 'Your camera stays with you';
const PRIVACY_BODY =
  'Pose detection runs entirely on your device. No video and no photos ever leave your phone — nothing is uploaded, nothing is stored on our servers. We only see the final score you choose to save.';

type TabKey = 'about' | 'play' | 'story';

const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'about', label: 'The game' },
  { key: 'play', label: 'How to play' },
  { key: 'story', label: 'The story' },
];

export interface MissionBasicInfoLayerProps {
  /** Basic info content from the GameConfig (hero image + meta chips). */
  info: GameBasicInfo;
  /** Great Warrior Mission tab content from the GameConfig. */
  mission: GameMissionInfo;
  /** Game name shown in the eyebrow label. */
  gameName: string;
  /** Called when the user taps "Continue". */
  onContinue: () => void;
  /** Called when the user taps back. */
  onBack?: () => void;
}

function posturePrettyLabel(posture: GameBasicInfo['posture']): string | null {
  if (!posture) return null;
  switch (posture) {
    case 'standing':
      return 'Standing';
    case 'seated':
      return 'Seated';
    case 'any':
      return 'Any posture';
    default:
      return null;
  }
}

/** Section heading used inside a tab panel. */
function PanelHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-teal">
      {children}
    </p>
  );
}

/** Dot-bulleted list — used by "The game". */
function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((point, idx) => (
        <li
          key={idx}
          className="
            flex items-start gap-3 px-4 py-3 rounded-xl
            bg-white/[0.03] border border-white/8
            shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]
          "
        >
          <span
            className="
              flex-shrink-0 w-5 h-5 rounded-full mt-0.5
              bg-accent-teal-soft border border-accent-teal-border
              flex items-center justify-center
            "
          >
            <span className="w-1.5 h-1.5 rounded-full bg-accent-teal" />
          </span>
          <span className="text-[14px] text-slate-200 leading-relaxed">{point}</span>
        </li>
      ))}
    </ul>
  );
}

/** Numbered list — used by "How to play", where order matters. */
function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="space-y-2.5">
      {items.map((point, idx) => (
        <li
          key={idx}
          className="
            flex items-start gap-3 px-4 py-3 rounded-xl
            bg-white/[0.03] border border-white/8
            shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]
          "
        >
          <span
            className="
              flex-shrink-0 w-5 h-5 rounded-full mt-0.5
              bg-accent-teal-soft border border-accent-teal-border
              flex items-center justify-center
              text-[10px] font-bold text-accent-teal leading-none
            "
          >
            {idx + 1}
          </span>
          <span className="text-[14px] text-slate-200 leading-relaxed">{point}</span>
        </li>
      ))}
    </ol>
  );
}

/** Two-column points table — used by "The game". */
function ScoreTable({ rows }: { rows: GameMissionInfo['scoring'] }) {
  return (
    <div className="rounded-xl overflow-hidden border border-white/8 bg-white/[0.02]">
      {rows.map((row, idx) => (
        <div
          key={idx}
          className={[
            'flex items-start justify-between gap-4 px-4 py-2.5',
            idx > 0 ? 'border-t border-white/[0.06]' : '',
          ].join(' ')}
        >
          <span className="text-[13px] text-slate-300 leading-snug">{row.label}</span>
          <span className="text-[13px] font-semibold text-accent-teal leading-snug text-right whitespace-nowrap">
            {row.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function MissionBasicInfoLayer({
  info,
  mission,
  gameName,
  onContinue,
  onBack,
}: MissionBasicInfoLayerProps) {
  const [tab, setTab] = React.useState<TabKey>('about');
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const postureLabel = posturePrettyLabel(info.posture);

  // Switching tabs mid-scroll would otherwise strand the user deep in a
  // shorter panel. Reset to the top of the scroll container on every change.
  React.useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [tab]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0E17]">
      {/* Header */}
      <div className="px-4 pt-6 pb-3 flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="
              p-2 -ml-2 rounded-lg text-slate-400
              hover:bg-white/5 active:scale-95 transition-all
            "
            aria-label="Go back"
          >
            <ChevronLeft size={20} />
          </button>
        )}
        <div className="flex-1 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-teal">
            {gameName}
          </p>
          <h1 className="text-xl font-bold text-slate-50 mt-0.5 font-heading">
            What this game is
          </h1>
        </div>
        {onBack && <div className="w-9" />}
      </div>

      {/* Scrollable content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-32">
        <div className="w-full max-w-[420px] mx-auto space-y-5 pt-2">
          {/* Hero image */}
          <div
            className="
              relative w-full aspect-[3/4] rounded-2xl overflow-hidden
              border border-white/8 bg-[#0A0E17]
              shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]
            "
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={info.heroImage}
              alt={`${gameName} hero`}
              className="w-full h-full object-cover"
              loading="eager"
            />
            <div
              className="
                absolute inset-x-0 bottom-0 h-20
                bg-gradient-to-t from-[#0A0E17]/80 to-transparent
                pointer-events-none
              "
            />
          </div>

          {/* Meta row — outcome chip + duration + posture */}
          <div className="flex flex-wrap gap-2">
            <span
              className="
                inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full
                bg-accent-teal-soft border border-accent-teal-border
                text-accent-teal text-[12px] font-semibold
              "
            >
              <Sparkles size={12} />
              {info.outcome}
            </span>
            {info.durationLabel && (
              <span
                className="
                  inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full
                  bg-white/5 border border-white/10
                  text-slate-300 text-[12px] font-medium
                "
              >
                <Clock size={12} />
                {info.durationLabel}
              </span>
            )}
            {postureLabel && (
              <span
                className="
                  inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full
                  bg-white/5 border border-white/10
                  text-slate-300 text-[12px] font-medium
                "
              >
                <User2 size={12} />
                {postureLabel}
              </span>
            )}
          </div>

          {/* Tab bar */}
          <div
            role="tablist"
            aria-label="Game information"
            className="flex gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/8"
          >
            {TABS.map((t) => {
              const active = t.key === tab;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  id={`mission-tab-${t.key}`}
                  aria-selected={active}
                  aria-controls={`mission-panel-${t.key}`}
                  onClick={() => setTab(t.key)}
                  className={[
                    'flex-1 py-2.5 px-1.5 rounded-lg text-[12.5px] font-semibold',
                    'transition-all duration-200 active:scale-[0.97] whitespace-nowrap',
                    active
                      ? 'bg-accent-teal text-[#0A0E17] shadow-[0_2px_10px_var(--color-accent-teal-glow)]'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5',
                  ].join(' ')}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab panels */}
          <div
            role="tabpanel"
            id={`mission-panel-${tab}`}
            aria-labelledby={`mission-tab-${tab}`}
            className="space-y-5"
          >
            {tab === 'about' && (
              <>
                <div className="space-y-2.5">
                  <PanelHeading>Inside this level</PanelHeading>
                  <BulletList items={mission.about} />
                </div>
                <div className="space-y-2.5">
                  <PanelHeading>How points work</PanelHeading>
                  <ScoreTable rows={mission.scoring} />
                </div>
              </>
            )}

            {tab === 'play' && (
              <div className="space-y-2.5">
                <PanelHeading>Step by step</PanelHeading>
                <NumberedList items={mission.howToPlay} />
              </div>
            )}

            {tab === 'story' && (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-amber">
                    {mission.story.missionLine}
                  </p>
                  <h2 className="text-[19px] font-bold text-slate-50 font-heading leading-tight">
                    {mission.story.missionTitle}
                  </h2>
                </div>

                <div className="space-y-3">
                  {mission.story.missionParas.map((para, idx) => (
                    <p key={idx} className="text-[14px] text-slate-300 leading-relaxed">
                      {para}
                    </p>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <div
                    className="
                      px-4 py-3 rounded-xl
                      bg-accent-amber-soft border border-accent-amber-border
                    "
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent-amber">
                      What you collect
                    </p>
                    <p className="text-[13px] text-slate-200 leading-relaxed mt-1">
                      {mission.story.collects}
                    </p>
                  </div>
                  <div
                    className="
                      px-4 py-3 rounded-xl
                      bg-accent-amber-soft border border-accent-amber-border
                    "
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent-amber">
                      What it forges
                    </p>
                    <p className="text-[13px] text-slate-200 leading-relaxed mt-1">
                      {mission.story.forges}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  <h3 className="text-[16px] font-bold text-slate-50 font-heading leading-tight">
                    {mission.story.levelTitle}
                  </h3>
                  {mission.story.levelParas.map((para, idx) => (
                    <p key={idx} className="text-[14px] text-slate-300 leading-relaxed">
                      {para}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Privacy reassurance — universal, unchanged from <BasicInfoLayer>. */}
          <div
            className="
              mt-3 px-4 py-3.5 rounded-xl
              bg-emerald-500/[0.06] border border-emerald-400/15
              shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]
            "
          >
            <div className="flex items-start gap-3">
              <span
                className="
                  flex-shrink-0 w-7 h-7 rounded-lg mt-0.5
                  bg-emerald-500/15 border border-emerald-400/25
                  flex items-center justify-center
                "
                aria-hidden="true"
              >
                <ShieldCheck size={14} className="text-emerald-300" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-emerald-100 leading-snug">
                  {PRIVACY_HEADING}
                </p>
                <p className="text-[12px] text-emerald-200/85 leading-relaxed mt-1">
                  {PRIVACY_BODY}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky bottom CTA */}
      <div
        className="
          sticky bottom-0 inset-x-0 z-30
          px-4 pb-6 pt-4
          bg-gradient-to-t from-[#0A0E17] via-[#0A0E17]/95 to-transparent
        "
      >
        <div className="w-full max-w-[420px] mx-auto">
          <button
            type="button"
            onClick={onContinue}
            className="
              w-full py-3.5 rounded-[12px] font-bold text-[15px]
              bg-accent-teal text-[#0A0E17]
              hover:bg-accent-teal-hover active:scale-[0.97]
              transition-all duration-200
              flex items-center justify-center gap-2
              shadow-[0_6px_24px_var(--color-accent-teal-glow)]
            "
          >
            Continue
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
