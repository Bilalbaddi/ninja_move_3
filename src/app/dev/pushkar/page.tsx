/**
 * /dev/pushkar — a development-only preview of a Four-Stage Balance level:
 * the real game layer in demo mode (no camera, a scripted player who stands
 * still for the camera check, then places their feet and holds each stance),
 * full-screen. `?demoStep=sideBySide:6000` steps out 6 s into a hold,
 * `?demoWall=halfForward:4000` reaches for the wall, `?demoSway=0.03` sways,
 * `?debugPose=1` draws the skeleton.
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';
import { PushkarPreviewClient } from './preview-client';

export const metadata: Metadata = {
  title: 'Four-Stage Balance preview · dev',
  robots: { index: false, follow: false },
};

export default function PushkarPreviewPage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <PushkarPreviewClient />;
}
