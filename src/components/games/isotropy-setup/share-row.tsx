'use client';

import React, { useCallback, useEffect, useState } from 'react';

/**
 * ShareRow — WhatsApp + one "More" control (native share sheet where it
 * exists, otherwise copy-to-clipboard) for the poster screen's link. Minimal
 * by design: no analytics tracking and no shared `share-targets` lib, since
 * neither exists yet in this repo.
 */

export interface ShareRowProps {
  url: string;
  text: string;
}

type CopyState = 'idle' | 'copied' | 'failed';
const CONFIRM_MS = 1800;

function WhatsAppIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.4L3.5 20.4l1.5-4.3A8.5 8.5 0 1 1 20.5 11.6Z" />
      <path d="M9.2 8.9c0 1.4.5 2.6 1.5 3.6s2.2 1.5 3.6 1.5" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2.4" />
      <path d="M5 15.5V6a2 2 0 0 1 2-2h8.5" />
    </svg>
  );
}

function TickIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5.5" r="2.6" />
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="18" cy="18.5" r="2.6" />
      <path d="M8.4 13.3 15.6 17.2M15.6 6.8 8.4 10.7" />
    </svg>
  );
}

/** A row of two share controls: WhatsApp, and a native-share/copy-link fallback. */
export function ShareRow({ url, text }: ShareRowProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [hasNative, setHasNative] = useState(false);

  useEffect(() => {
    setHasNative(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  const onCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    setTimeout(() => setCopyState('idle'), CONFIRM_MS);
  }, [url]);

  const onMore = useCallback(() => {
    if (hasNative) {
      navigator.share({ title: 'Isotropy', text, url }).catch(() => {});
      return;
    }
    void onCopy();
  }, [hasNative, onCopy, text, url]);

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;

  const control: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    padding: '0 13px',
    borderRadius: 9999,
    fontSize: 11.5,
    fontWeight: 600,
    letterSpacing: '.01em',
    color: '#D7DEE6',
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.12)',
    textDecoration: 'none',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  };

  return (
    <div>
      <p className="text-[8.5px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">Share</p>
      <div className="flex items-center gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          style={control}
        >
          <WhatsAppIcon />
          WhatsApp
        </a>

        <button type="button" onClick={onMore} style={control} aria-live="polite">
          {copyState === 'copied' ? <TickIcon /> : hasNative ? <ShareIcon /> : <CopyIcon />}
          {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : hasNative ? 'More' : 'Copy link'}
        </button>
      </div>
    </div>
  );
}
