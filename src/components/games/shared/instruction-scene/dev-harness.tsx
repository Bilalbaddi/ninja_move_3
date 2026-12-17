'use client';

/**
 * InstructionSceneHarness — a standalone, dev-only surface for reviewing a
 * clip: scrub to any millisecond and look at exactly that pose, the way a
 * clip is actually checked ("show me t = 2100" is the only way to verify an
 * angle against the engine it demonstrates).
 *
 * Not linked from anywhere; the route mounting this folds to a notice in a
 * production build (see `src/app/dev/instruction-scene/page.tsx`).
 */

import React, { useEffect, useState } from 'react';

import InstructionBackdrop from './instruction-backdrop';
import { CLIPS } from './clips/registry';

/** `?clip=<id>` picks which registered clip to review; `?t=<ms>` sets the
 *  scrub position. Both optional, dev-only, for exact-frame checks. Read
 *  only after mount (an effect, not the initial render) so the server-
 *  rendered first paint and the client's first paint agree — the URL's
 *  query string is not part of what the server render is hydrated against. */
function fromQuery(ids: string[]): { clipId: string; scrubMs: number } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const requested = params.get('clip');
  const clipId = requested && ids.includes(requested) ? requested : null;
  const t = Number(params.get('t'));
  if (!clipId && !params.has('t')) return null;
  return { clipId: clipId ?? (ids[0] ?? ''), scrubMs: Number.isFinite(t) && t >= 0 ? t : 0 };
}

export default function InstructionSceneHarness(): React.ReactElement {
  const ids = Object.keys(CLIPS);
  const [clipId, setClipId] = useState(ids[0] ?? '');
  const [scrubMs, setScrubMs] = useState<number | null>(0);
  useEffect(() => {
    const q = fromQuery(ids);
    if (q) { setClipId(q.clipId); setScrubMs(q.scrubMs); }
    // Only ever read once, on mount — this is a one-shot deep link, not a
    // live binding to the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const clip = CLIPS[clipId];

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#080b10',
        color: '#e6edf3',
        font: '13px/1.5 system-ui, sans-serif',
        padding: 16,
      }}
    >
      <h1 style={{ fontSize: 15, fontWeight: 600, margin: '0 0 12px' }}>Instruction scene · dev</h1>

      <div
        data-testid="instruction-scene-box"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 390,
          height: 640,
          borderRadius: 14,
          overflow: 'hidden',
          border: '1px solid #1c2733',
          background: '#0b1017',
        }}
      >
        {clip && (
          <InstructionBackdrop
            gameId={clipId}
            enabled
            freezeAtMs={scrubMs}
            fallback={
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#3d4b5c' }}>
                2D fallback
              </div>
            }
          />
        )}
      </div>

      {clip && (
        <div style={{ maxWidth: 390, marginTop: 14 }}>
          <input
            type="range"
            min={0}
            max={clip.durationMs}
            step={10}
            value={scrubMs ?? 0}
            onChange={(e) => setScrubMs(Number(e.target.value))}
            style={{ width: '100%' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#8b98a5' }}>
            <span>t = {scrubMs} ms</span>
            <span>loop {clip.durationMs} ms</span>
          </div>
          <button
            type="button"
            onClick={() => setScrubMs((v) => (v === null ? 0 : null))}
            style={{ marginTop: 8, padding: '6px 10px', borderRadius: 8, border: '1px solid #24303d', background: '#1b2836', color: '#e6edf3' }}
          >
            {scrubMs === null ? 'scrub' : 'play'}
          </button>
        </div>
      )}
    </main>
  );
}
