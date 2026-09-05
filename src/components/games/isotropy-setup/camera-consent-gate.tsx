'use client';

/**
 * CameraConsentGate — Screen 5 of the isotropy-styled pre-game reskin.
 *
 * Renders BEFORE the game's own `GameLayer` mounts. Per Hard Rule 5, this
 * component never touches camera/pose logic — it owns no `getUserMedia`
 * call. `GameLayer.init()` (which does call `getUserMedia`) only mounts
 * after the user taps the primary CTA here, so the browser's native camera
 * permission prompt is deferred until after this consent tap, without a
 * single line of `init()` being edited.
 *
 * Pattern traced from REFERENCE `src/components/isotropy/screens/permission.tsx`
 * (chip, animated skeleton, headline, three feature rows, primary + secondary
 * CTA). Fresh implementation — no code or copy carried over.
 */

import React, { useState } from 'react';
import { Smartphone, Eye, Power } from 'lucide-react';
import type { GamePalette } from '@/config/games/palette';

export interface CameraConsentGateProps {
  gameName: string;
  palette: GamePalette;
  /** User tapped "Turn on camera" — mount the game's own GameLayer. */
  onGranted: () => void;
}

const FEATURE_ROWS = [
  { Icon: Smartphone, title: 'Runs on your phone', body: 'Pose detection happens on-device, in real time.' },
  { Icon: Eye, title: 'Read, then gone', body: 'Frames are read for joint positions and never stored.' },
  { Icon: Power, title: 'You hold the switch', body: 'Camera access ends the moment you leave this screen.' },
] as const;

/** Screen 5 of the isotropy-styled reskin: the camera-consent gate. */
export function CameraConsentGate({ gameName, palette, onGranted }: CameraConsentGateProps) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0E17]">
      <div className="px-5 pt-6 pb-2 flex items-center justify-between">
        <p className="text-[11px] font-bold tracking-[0.14em] text-slate-100">ISOTROPY</p>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-8">
        <div className="w-full max-w-[420px] mx-auto space-y-6 pt-4">
          <div
            className="rounded-2xl border p-6 flex flex-col items-center gap-4"
            style={{ borderColor: 'rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}
          >
            <span
              className="px-3 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-[0.14em]"
              style={{ background: palette.accentSoft, color: palette.accent }}
            >
              33 points · read on-device
            </span>

            <svg viewBox="0 0 120 160" width="120" height="160" aria-hidden="true">
              <g style={{ animation: 'nagada-skeleton-pulse 2.4s ease-in-out infinite' }}>
                <circle cx="60" cy="24" r="10" fill="none" stroke={palette.accent} strokeWidth="2" />
                <line x1="60" y1="34" x2="60" y2="90" stroke={palette.accent} strokeWidth="2" />
                <line x1="60" y1="46" x2="30" y2="70" stroke={palette.accent} strokeWidth="2" />
                <line x1="60" y1="46" x2="90" y2="70" stroke={palette.accent} strokeWidth="2" />
                <line x1="60" y1="90" x2="38" y2="140" stroke={palette.accent} strokeWidth="2" />
                <line x1="60" y1="90" x2="82" y2="140" stroke={palette.accent} strokeWidth="2" />
              </g>
            </svg>
            <style>{`
              @keyframes nagada-skeleton-pulse {
                0%, 100% { opacity: 0.55; }
                50% { opacity: 1; }
              }
            `}</style>

            <p className="text-[11.5px] text-slate-500 text-center leading-relaxed">
              This is all Isotropy ever sees — lines, not video.
            </p>
          </div>

          <h1 className="text-[22px] font-bold text-slate-50 font-heading leading-tight">
            Your camera measures.
            <br />
            It never <span style={{ color: palette.accent }}>records.</span>
          </h1>

          <div className="space-y-3">
            {FEATURE_ROWS.map(({ Icon, title, body }) => (
              <div
                key={title}
                className="flex items-start gap-3 rounded-xl border p-3.5"
                style={{ borderColor: 'rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}
              >
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: palette.accentSoft }}
                >
                  <Icon size={15} style={{ color: palette.accent }} />
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-slate-100">{title}</p>
                  <p className="text-[12px] text-slate-500 leading-relaxed mt-0.5">{body}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onGranted}
              className="w-full py-3.5 rounded-full font-bold text-[14.5px] transition-all duration-200 active:scale-[0.97]"
              style={{ background: palette.ctaTint, color: '#0B0E11' }}
            >
              Turn on camera · takes 5 seconds
            </button>
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              className="w-full py-2.5 text-[12.5px] font-medium text-slate-400 hover:text-slate-200 transition-colors"
            >
              Where&apos;s the setting?
            </button>
            {showHelp && (
              <p className="text-[11.5px] text-slate-500 text-center leading-relaxed px-4">
                Your browser will ask for camera access after you tap the button above. Choose
                &quot;Allow&quot; for {gameName} to see your movement.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
