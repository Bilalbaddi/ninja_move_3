'use client';

import dynamic from 'next/dynamic';

/** The preview reads the URL and drives a canvas, so it renders on the client only. */
const KathakPreview = dynamic(() => import('./preview').then((m) => m.KathakPreview), { ssr: false });

export function KathakPreviewClient() {
  return <KathakPreview />;
}
