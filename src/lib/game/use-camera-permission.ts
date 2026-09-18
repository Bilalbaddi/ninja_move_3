'use client';
// Ported from kriya-v3-main/src/lib/game/use-camera-permission.ts. Adapted: none.

/**
 * use-camera-permission.ts — what the browser will do about the camera, and
 * when (ADR-178).
 *
 * ── WHY THIS EXISTS ──
 *
 * Two screens used to stand between a player and the camera on every device:
 * a page explaining that the camera measures rather than records, and a page
 * asking whether the preview could be used to improve the model. Both ran
 * BEFORE the browser had asked anything, so a stranger met two walls of our
 * text before meeting the one dialog that actually decides whether the
 * assessment can run.
 *
 * The privacy argument is not wrong — it is just being made at the wrong
 * moment. Nobody needs reassuring about a camera they have not been asked for
 * yet, and everybody needs it the instant they have refused one. So the
 * explaining moves to where it can change something, and this hook is what
 * tells the flow which moment it is in.
 *
 * ── THE FOUR STATES, AND WHY 'unknown' IS ONE OF THEM ──
 *
 *   granted   the browser will hand the camera over without a dialog. Show
 *             nothing at all; anything here is a wall in front of an open door.
 *   prompting the dialog is on screen right now. Show the quiet screen that
 *             says what it is for, and clear it the moment the answer lands.
 *   denied    a refusal is on record. Chrome, Safari and Firefox all decline
 *             to prompt again for the same origin, so this is the ONLY state
 *             where a page of reassurance and a settings path earn their place.
 *   unknown   `navigator.permissions` has no camera descriptor — Firefox does
 *             not implement one, nor Safari before 16 — and querying an
 *             unknown descriptor THROWS rather than resolving. Guessing either
 *             way costs something, so the flow asks and finds out.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/** What the browser will do if the camera is requested right now. */
export type CameraPermission = 'checking' | 'granted' | 'prompting' | 'denied' | 'unknown';

/**
 * Read the camera permission, and raise the browser's dialog on demand.
 *
 * @returns The current state, plus `request()` which raises the dialog and
 *   resolves to whether it was allowed.
 */
export function useCameraPermission(): {
  status: CameraPermission;
  request: () => Promise<boolean>;
} {
  const [status, setStatus] = useState<CameraPermission>('checking');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const permissions = typeof navigator !== 'undefined' ? navigator.permissions : undefined;
    if (!permissions?.query) {
      setStatus('unknown');
      return;
    }
    let live = true;
    permissions
      // The camera descriptor is missing from some browsers' enums and the
      // call throws rather than resolving, so this must be caught, not
      // branched on.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .query({ name: 'camera' as any })
      .then((state) => {
        if (!live) return;
        const read = () => {
          if (!live) return;
          setStatus(
            state.state === 'granted'
              ? 'granted'
              : state.state === 'denied'
                ? 'denied'
                : 'unknown',
          );
        };
        read();
        // Someone who fixes the permission in another tab, or in the OS
        // settings while this page is open, should not be left on a dead end.
        state.onchange = read;
      })
      .catch(() => {
        if (live) setStatus('unknown');
      });
    return () => {
      live = false;
    };
  }, []);

  /**
   * Raise the browser's own dialog.
   *
   * `getUserMedia` is the only API that shows it. The track is opened and
   * immediately stopped: leaving it live would hold the camera behind a screen
   * that is about to hand it to the assessment, and on some phones that blocks
   * the real acquisition a moment later.
   */
  const request = useCallback(async (): Promise<boolean> => {
    if (mounted.current) setStatus('prompting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      for (const track of stream.getTracks()) track.stop();
      if (mounted.current) setStatus('granted');
      return true;
    } catch {
      if (mounted.current) setStatus('denied');
      return false;
    }
  }, []);

  return { status, request };
}
