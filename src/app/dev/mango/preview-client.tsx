'use client';

import dynamic from 'next/dynamic';

/** The preview reads the URL and drives a canvas, so it renders on the client only. */
const MangoPreview = dynamic(() => import('./preview').then((m) => m.MangoPreview), { ssr: false });

export function MangoPreviewClient() {
  return <MangoPreview />;
}
