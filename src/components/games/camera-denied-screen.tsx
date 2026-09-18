'use client';
// Ported from kriya-v3-main/src/components/games/camera-denied-screen.tsx. Adapted: none.

/**
 * CameraDeniedScreen — the refusal screen, for the twenty-odd game layers that
 * already call it by this name.
 *
 * ── WHAT IT IS NOW (ADR-178) ──
 *
 * A thin adapter over {@link CameraBlockedScreen}. The screen itself moved to
 * `camera-permission-screens.tsx`, where it sits beside the screen shown while
 * the browser's dialog is up — the two are one idea at two moments and were
 * drifting apart while they lived in different files.
 *
 * Kept as a named export rather than renamed at every call site because it is
 * imported by more than twenty game layers plus `calibration-layer.tsx`, and a
 * rename touching that many files buys nothing: they all want "the screen for
 * a refused camera", which is what this is.
 *
 * ── WHAT CHANGED FOR THEM ──
 *
 * All of them get the shorter screen and a button that asks the browser again,
 * rather than a numbered list shown to everyone up front. The steps now appear
 * only after one tap has proved the browser will not ask — which is the state
 * they are actually instructions for.
 *
 * `detail` is accepted and deliberately not rendered. It carried strings like
 * *"Camera permission denied. Please allow camera access and try again."* —
 * our own error text restating the headline in worse words. Where the reason
 * is something other than a refusal (no camera on the device, camera held by
 * another app) the surrounding layer already says so.
 */

import React from 'react';

import { CameraBlockedScreen } from './camera-permission-screens';
import { useCameraPermission } from '@/lib/game/use-camera-permission';

export interface CameraDeniedScreenProps {
  /**
   * Try to acquire the camera again, once permission is granted.
   *
   * Defaults to a reload, which is what every call site did before. A caller
   * that can re-request the stream without losing state should pass its own —
   * the runner does, so a run keeps its level, its length and its place in the
   * loop.
   */
  onRetry?: () => void;
  /** Leave the assessment. Rendered only when supplied. */
  onExit?: () => void;
  /** Accepted for source compatibility. Not rendered — see the docblock. */
  detail?: string | null;
}

/**
 * Camera-permission recovery.
 *
 * @param props - See {@link CameraDeniedScreenProps}.
 */
export function CameraDeniedScreen({
  onRetry,
  onExit,
}: CameraDeniedScreenProps): React.ReactElement {
  const { request } = useCameraPermission();

  const allow = async (): Promise<boolean> => {
    const granted = await request();
    if (granted) {
      if (onRetry) onRetry();
      else if (typeof window !== 'undefined') window.location.reload();
    }
    return granted;
  };

  return <CameraBlockedScreen onAllow={allow} onExit={onExit} />;
}
