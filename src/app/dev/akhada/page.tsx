/**
 * /dev/akhada — a development-only preview of a Push-up Test level: the real
 * game layer in demo mode (no camera, a scripted player who stands side-on at
 * a wall for the camera check, then does wall push-ups), full-screen.
 * `?demoReps=10` sets how many push-ups before the rest, `?demoShallow=4`
 * stops every fourth short, `?demoBent=6` bends the hips on every sixth,
 * `?demoFacing=1` turns the player the other way, `?demoStepBack=1` steps
 * back from the wall at the end, `?debugPose=1` draws the skeleton.
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';
import { AkhadaPreviewClient } from './preview-client';

export const metadata: Metadata = {
  title: 'Push-up Test preview · dev',
  robots: { index: false, follow: false },
};

export default function AkhadaPreviewPage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <AkhadaPreviewClient />;
}
