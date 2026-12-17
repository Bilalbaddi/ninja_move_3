'use client';

import dynamic from 'next/dynamic';

/** The preview reads the URL and drives a canvas, so it renders on the client only. */
const ShikaraPreview = dynamic(() => import('./preview').then((m) => m.ShikaraPreview), { ssr: false });

export function ShikaraPreviewClient() {
  return <ShikaraPreview />;
}
