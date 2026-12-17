'use client';

import dynamic from 'next/dynamic';

/** The preview reads the URL and drives a canvas, so it renders on the client only. */
const MonsoonPreview = dynamic(() => import('./preview').then((m) => m.MonsoonPreview), { ssr: false });

export function MonsoonPreviewClient() {
  return <MonsoonPreview />;
}
