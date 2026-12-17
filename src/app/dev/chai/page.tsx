/**
 * /dev/chai — a development-only preview of an Arm Curl level: the real game
 * layer in demo mode (no camera, a scripted player who sits side-on for the
 * camera check, then curls), full-screen. `?demoHalf=4` makes every fourth
 * curl a half lift, `?demoSwing=5` swings every fifth, `?demoFacing=1` turns
 * the player the other way, `?demoLost=8000:5000` hides the arm, `?debugPose=1`
 * draws the skeleton.
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';
import { ChaiPreviewClient } from './preview-client';

export const metadata: Metadata = {
  title: 'Arm Curl preview · dev',
  robots: { index: false, follow: false },
};

export default function ChaiPreviewPage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <ChaiPreviewClient />;
}
