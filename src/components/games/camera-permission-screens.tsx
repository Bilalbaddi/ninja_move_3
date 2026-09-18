'use client';
// Ported from kriya-v3-main/src/components/games/camera-permission-screens.tsx. Adapted: none.

/**
 * camera-permission-screens.tsx — the two screens the camera actually needs
 * (ADR-178).
 *
 * ── WHAT THESE REPLACE ──
 *
 * `PermissionScreen` (a page of privacy argument) and `CameraConsentLayer`
 * (an AI-training opt-in) both stood in front of calibration on every device,
 * before the browser had asked for anything. Govind: *"Remove the privacy and
 * the camera permission screen. The camera permission screen should come only
 * when browser popups come for camera permission and disappear when allows the
 * permission."*
 *
 * He is right about the timing, and the timing is the whole design. Nobody
 * needs reassuring about a camera they have not been asked for. Everybody needs
 * it the moment they have refused one — which is the only moment either of
 * these screens now appears.
 *
 *   {@link CameraAskingScreen}   on screen ONLY while the browser dialog is
 *                                up. One line, one figure. It goes the instant
 *                                the answer lands.
 *   {@link CameraBlockedScreen}  the refusal. This is where the privacy case
 *                                is made, because this is where it can change
 *                                someone's mind.
 *
 * ── PLAIN, AND SHORT ──
 *
 * *"strictly don't make any pages verbose or wordy."* The old privacy page ran
 * to a headline, three titled cards and a caption — about seventy words to say
 * one thing. The blocked screen says it in three lines and gives a button. No
 * numbered list unless the browser has refused to ask, because until then the
 * list is instructions for a problem the player does not have.
 */

import React, { useEffect, useState } from 'react';

// ────────────────────────────────────────────
// The figure
// ────────────────────────────────────────────

/**
 * A body drawn as joints and lines, assembling itself.
 *
 * It is the honest picture of what the camera produces — the pose, not the
 * person — so it makes the privacy claim by BEING it rather than by asserting
 * it in a paragraph. Reused at both sizes so the two screens read as one idea
 * at two moments.
 */
function PoseFigure({ size = 96 }: { size?: number }): React.ReactElement {
  const joints: Array<[number, number]> = [
    [50, 16], [50, 34], [32, 44], [68, 44], [24, 62], [76, 62],
    [40, 62], [60, 62], [38, 84], [62, 84],
  ];
  const bones: Array<[number, number]> = [
    [0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [1, 6], [1, 7], [6, 8], [7, 9], [6, 7],
  ];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      style={{ overflow: 'visible' }}
    >
      {bones.map(([a, b], i) => (
        <line
          key={`b${i}`}
          x1={joints[a][0]}
          y1={joints[a][1]}
          x2={joints[b][0]}
          y2={joints[b][1]}
          stroke="var(--ice)"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="cps-bone"
          style={{ animationDelay: `${i * 55}ms` }}
        />
      ))}
      {joints.map(([x, y], i) => (
        <circle
          key={`j${i}`}
          cx={x}
          cy={y}
          r="3"
          fill="var(--ice300)"
          className="cps-joint"
          style={{ animationDelay: `${i * 55 + 120}ms` }}
        />
      ))}
    </svg>
  );
}

// ────────────────────────────────────────────
// While the dialog is up
// ────────────────────────────────────────────

/**
 * Shown for exactly as long as the browser's permission dialog is.
 *
 * Its only job is to answer the question the dialog raises and cannot itself
 * answer: *what is this for?* Everything else — how the pose is computed,
 * where it goes, how to revoke it — is an argument for someone who has said
 * no, and putting it here would bury one line under five.
 *
 * No button. There is nothing to press: the dialog owns the decision, and a
 * second call to action beside it would only compete with the one that counts.
 */
export interface CameraAskingScreenProps {
  /**
   * Hold the screen dark for this long before showing it.
   *
   * The shell now holds on every state short of `'granted'` (see its
   * calibration gate), including the instant where the permission query has
   * not resolved yet and the case where the camera is already allowed and the
   * request will resolve with no dialog at all. A short delay means those
   * never flash a screen, while a real dialog — which takes about as long to
   * appear — is still met by this one. Default 0: shown at once.
   */
  revealAfterMs?: number;
}

export function CameraAskingScreen({
  revealAfterMs = 0,
}: CameraAskingScreenProps = {}): React.ReactElement {
  const [shown, setShown] = useState(revealAfterMs <= 0);
  useEffect(() => {
    if (revealAfterMs <= 0) return;
    const t = window.setTimeout(() => setShown(true), revealAfterMs);
    return () => window.clearTimeout(t);
  }, [revealAfterMs]);

  return (
    <div className="cps-wrap" role="status" aria-live="polite">
      <div
        className="cps-center"
        // Remounted when revealed, so the figure's draw-in and the copy's
        // fade play on the frame the reader actually sees them.
        key={shown ? 'shown' : 'held'}
        style={{ visibility: shown ? 'visible' : 'hidden' }}
      >
        <div className="cps-glow" aria-hidden="true" />
        <PoseFigure size={104} />
        <h2 className="cps-title">Allow the camera</h2>
        <p className="cps-sub">
          It reads how you move. The video never leaves your phone.
        </p>
        <div className="cps-dots" aria-hidden="true">
          <span /><span /><span />
        </div>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────
// After a refusal
// ────────────────────────────────────────────

type Platform = 'ios' | 'android' | 'desktop';

/** Which set of settings steps applies. Read once, on the client. */
function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

/**
 * The settings path, per platform.
 *
 * The desktop wording is wrong on an iPhone, where the control lives in the
 * Settings app rather than in Safari's own UI, and this is a phone-first
 * product. Shown only after the browser has refused to ask again — before
 * that, they are instructions for a problem the player does not have.
 */
const STEPS: Record<Platform, readonly string[]> = {
  ios: ['Settings', 'Safari', 'Camera', 'Allow'],
  android: ['Tap the icon left of the address bar', 'Permissions', 'Camera', 'Allow'],
  desktop: ['Click the icon left of the address bar', 'Camera', 'Allow'],
};

export interface CameraBlockedScreenProps {
  /** Ask the browser again. Resolves false when it refused to even ask. */
  onAllow: () => Promise<boolean> | void;
  /** Leave the assessment. */
  onExit?: () => void;
}

/**
 * The refusal screen — and the only place the privacy case is made.
 *
 * Three lines, because three is what it takes and a fourth is what makes
 * people stop reading:
 *
 *   · it runs on the phone — so there is no upload to worry about;
 *   · the frame is measured and dropped — so there is no recording;
 *   · the switch stays theirs — so allowing it is not a one-way door.
 *
 * The button asks the browser again. Where a refusal is already on record the
 * browser will not show the dialog and `onAllow` resolves false, and only THEN
 * do the settings steps appear — one tap having proved they are needed, rather
 * than a list shown to everyone on the chance that they are.
 */
export function CameraBlockedScreen({
  onAllow,
  onExit,
}: CameraBlockedScreenProps): React.ReactElement {
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [asking, setAsking] = useState(false);
  const [refusedToAsk, setRefusedToAsk] = useState(false);

  useEffect(() => setPlatform(detectPlatform()), []);

  const allow = async () => {
    setAsking(true);
    const granted = await onAllow();
    setAsking(false);
    if (granted === false) setRefusedToAsk(true);
  };

  return (
    <div className="cps-wrap">
      <div className="cps-center cps-blocked">
        <div className="cps-glow" aria-hidden="true" />
        <PoseFigure size={84} />
        <h2 className="cps-title">The camera is switched off</h2>
        <p className="cps-sub">Without it there is nothing to measure.</p>

        <ul className="cps-facts">
          <li>It runs on your phone. Nothing is uploaded.</li>
          <li>Each frame is measured, then dropped.</li>
          <li>You can switch it off again whenever you like.</li>
        </ul>

        <button
          type="button"
          className={`cps-btn${asking ? ' cps-btn-busy' : ''}`}
          onClick={() => void allow()}
          disabled={asking}
        >
          Allow camera
        </button>

        {refusedToAsk && platform ? (
          <div className="cps-steps" role="note">
            <p className="cps-steps-lead">Your browser won&rsquo;t ask twice. Turn it on here:</p>
            <p className="cps-steps-path">{STEPS[platform].join('  ›  ')}</p>
          </div>
        ) : null}

        {onExit ? (
          <button type="button" className="cps-leave" onClick={onExit}>
            Not now
          </button>
        ) : null}
      </div>
    </div>
  );
}
