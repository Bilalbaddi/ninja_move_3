'use client';

import dynamic from 'next/dynamic';

/** The harness reads the URL and canvases, so it renders on the client only (no hydration mismatch). */
const WorldHarness = dynamic(() => import('./harness').then((m) => m.WorldHarness), { ssr: false });

export function HarnessClient() {
  return <WorldHarness />;
}
