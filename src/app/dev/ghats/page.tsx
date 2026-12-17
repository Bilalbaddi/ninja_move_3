/**
 * /dev/ghats — a development-only preview of a Walk Speed level: the real
 * game layer in demo mode (no camera, a scripted walker who stands still in the
 * middle of the picture, walks back to the start and walks the path), full-screen,
 * landscape. `?level=2` for The Lamp Lighter's Walk, `?level=3` for Before the Bells Ring. `?demoPace=<m/s>` sets the
 * pace, `?demoPaces=1.05,1.2` one per walk, `?demoStop=<ms>` stops half
 * way, `?debugPose=1` draws the skeleton.
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';
import { GhatsPreviewClient } from './preview-client';

export const metadata: Metadata = {
  title: 'Walk Speed preview · dev',
  robots: { index: false, follow: false },
};

export default function GhatsPreviewPage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <GhatsPreviewClient />;
}
