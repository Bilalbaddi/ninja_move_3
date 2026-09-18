'use client';
// Ported from kriya-v3-main/src/components/games/calibration-overlay.tsx. Adapted: none.

/**
 * CalibrationOverlay — the ported layers' calibration chrome, on the shared
 * screen (ADR-188).
 *
 * ── WHAT THIS WAS ──
 *
 * Kriya V3-parity chrome: top and bottom gradient scrims, a game-name header,
 * a red pain disclaimer, a green privacy banner, a "Position Check" card with
 * a camera icon and a checklist of gate rows, and a linear blue progress bar.
 * Every ported ninja layer rendered it, and the shell hands ninja games
 * straight past its own `CalibrationLayer` — so for seven of the twelve
 * (`fish-tap-l1/l2/l3`, `great-warrior-l1/l2`, `high-kick`, `peacock-stance`)
 * THIS was the calibration screen, not the shell's.
 *
 * That is why converting the shell's layer alone would have left the phase
 * claiming a shared screen that three of the twelve actually reached. This
 * file is the other three quarters of it.
 *
 * ── WHAT IT IS NOW ──
 *
 * A prop adapter onto `shared/calibration-screen.tsx`. It still contains NO
 * camera, pose or calibration logic; it still only renders the state passed in
 * via props; the owning game-layer still runs its own calibration engine
 * untouched and still feeds it the same `message` / `checklist` / `progress` /
 * `showTimeout` it always did.
 *
 * ── THE CIRCLE IS A HOLE ──
 *
 * The owning layer draws its own full-bleed mirrored `<video>` with the pose
 * canvas over it, and this overlay has always been painted on top. So the
 * shared screen is used WITHOUT a `videoRef`: it cuts a circular window in its
 * own scrim and the feed that was already there shows through it. Nothing here
 * touches a MediaStream, which is what keeps a look change from becoming a
 * rewrite of twenty-seven calibration engines.
 *
 * ── WHAT THE CHECKLIST BECAME ──
 *
 * Nothing, deliberately. `checklist` is still accepted — every caller passes
 * it and removing the prop would mean editing all twenty-seven — but the rows
 * are no longer drawn. They restated as a grid of gate labels what `message`
 * already says as a sentence, and the sentence is the half a player standing
 * three metres from the phone can actually read. The prop is kept rather than
 * deleted because the engines' gate state is genuinely useful and a later
 * phase may want it back in some form; see ADR-188.
 */

import React from 'react';

import CalibrationScreen from '@/components/games/shared/calibration-screen';

export interface CalibrationCheckItem {
  label: string;
  pass: boolean;
}

export interface CalibrationOverlayProps {
  /** Game name. Kept for the callers' sake; the shared screen shows no header. */
  gameName: string;
  /** Dynamic guidance message — the live line the shared screen shows. */
  message: string;
  /**
   * Checklist rows from the game's own calibration engine.
   *
   * Accepted and not drawn. See the docblock above.
   */
  checklist: CalibrationCheckItem[];
  /** Calibration hold progress, 0..1 */
  progress: number;
  /** Whether the calibration timed out */
  showTimeout?: boolean;
  /** Called when the user taps Retry on the timeout */
  onRetry?: () => void;
  /**
   * Replaces the generic timeout copy (ADR-182).
   *
   * A Humanstand rung times out for one reason — the single-leg hold — and
   * "make sure your full body and feet are visible" sends that player looking
   * for a framing problem they do not have. Every other ninja game keeps the
   * default.
   */
  timeoutMessage?: string;
  /**
   * A door out of the activity, shown beside Retry when supplied (ADR-182).
   *
   * Offered where a gate may simply not be available to this body today. It is
   * never an offer to skip the gate and be scored anyway.
   */
  exitHref?: string;
}

/** The default timeout line, for every game that does not override it. */
const DEFAULT_TIMEOUT_MESSAGE =
  'Calibration timed out. Make sure your full body and feet are visible.';

export function CalibrationOverlay({
  message,
  progress,
  showTimeout = false,
  onRetry,
  timeoutMessage,
  exitHref,
}: CalibrationOverlayProps) {
  return (
    <div className="absolute inset-0 z-30">
      <CalibrationScreen
        // Every caller of this overlay is a standing or seated whole-body
        // activity that needs the player back from the phone. The one line
        // under it is the engine's own live guidance on a timeout, and the
        // standing instruction otherwise — the message itself carries the
        // per-activity detail, so nothing is typed per game here.
        title="Stand back"
        guidance="Get yourself in frame, then hold still."
        // No ref: the owning layer's mirrored feed is already behind this, so
        // the circle is cut out of the scrim rather than mounting a second
        // <video> on the same stream.
        progress={progress}
        statusMessage={showTimeout ? (timeoutMessage ?? DEFAULT_TIMEOUT_MESSAGE) : message}
        isTimedOut={showTimeout}
        onRetry={onRetry}
      >
        {showTimeout && exitHref ? (
          <a
            href={exitHref}
            className="block rounded-xl border border-white/15 bg-white/[0.07] px-4 py-3 text-center text-[13px] font-semibold text-slate-100 backdrop-blur-sm"
          >
            Leave this one
          </a>
        ) : null}
      </CalibrationScreen>
    </div>
  );
}
