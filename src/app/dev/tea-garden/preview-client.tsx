'use client';

import dynamic from 'next/dynamic';

/** The preview reads the URL and drives a canvas, so it renders on the client only. */
const TeaPreview = dynamic(() => import('./preview').then((m) => m.TeaPreview), { ssr: false });

export function TeaPreviewClient() {
  return <TeaPreview />;
}
