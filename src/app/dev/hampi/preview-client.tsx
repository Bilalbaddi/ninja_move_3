'use client';

import dynamic from 'next/dynamic';

/** The preview reads the URL and drives a canvas, so it renders on the client only. */
const HampiPreview = dynamic(() => import('./preview').then((m) => m.HampiPreview), { ssr: false });

export function HampiPreviewClient() {
  return <HampiPreview />;
}
