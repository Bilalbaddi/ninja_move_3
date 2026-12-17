/**
 * /dev/hampi — a development-only preview of a Boulders of Hampi level: the
 * real game layer in demo mode (no camera, a scripted performer stepping from
 * rock to rock) inside a phone-shaped box. `?level=1` or `2`, `?wide=1` for
 * landscape, `?demoFootDown=<n>` to put the free foot down in the hold of
 * crossing n, `?demoWobble=<n>` never to go still on crossing n,
 * `?demoMiss=<n>` never to step on crossing n, `?demoHands=<n>` to take a
 * hand off the hip in the hold of crossing n, `?demoPace=<k>` to slow the
 * performer down, `?debugPose=1` for the skeleton.
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';
import { HampiPreviewClient } from './preview-client';

export const metadata: Metadata = {
  title: 'Boulders of Hampi preview · dev',
  robots: { index: false, follow: false },
};

export default function HampiPreviewPage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <HampiPreviewClient />;
}
