/**
 * /dev/tea-garden — a development-only preview of a Tea Garden of Darjeeling
 * level: the real game layer in demo mode (no camera, a scripted standing
 * performer) inside a phone-shaped box. `?level=1`, `2` or `3`, `?wide=1` for landscape,
 * `?demoSlip=<n>` to slide a foot out on pluck n, `?demoMiss=<n>` to leave
 * pluck n out of reach, `?demoNoTurn=<n>` to skip the turn after pluck n,
 * `?demoHop=<n>` to hop during the turn of pluck n; on one leg (Levels 2
 * and 3) `?demoTouch=<n>` puts the lifted foot down too soon on pluck n and
 * `?demoNoLift=<n>` never lifts it on pluck n; on the Ridge (Level 3)
 * `?demoDownTurn=<n>` puts it down mid-turn on pluck n; `?debugPluck=1`
 * prints the live readings.
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';
import { TeaPreviewClient } from './preview-client';

export const metadata: Metadata = {
  title: 'Tea Garden of Darjeeling preview · dev',
  robots: { index: false, follow: false },
};

export default function TeaPreviewPage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <TeaPreviewClient />;
}
