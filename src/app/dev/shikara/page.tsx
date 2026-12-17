/**
 * /dev/shikara — a development-only preview of a Shikara on Dal Lake level:
 * the real game layer in demo mode (no camera, a scripted seated performer)
 * inside a phone-shaped box. `?level=1|2|3`, `?wide=1` for landscape,
 * `?demoMiss=<n>` to let stroke n pass, `?demoTip=<n>` to tip the trunk on
 * stroke n; Level 2 `?demoFoot=<n>`; Level 3 `?demoStand=<n>` (stand up on
 * stroke n) and `?demoThighs=<n>` (hands on the thighs on stroke n).
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';
import { ShikaraPreviewClient } from './preview-client';

export const metadata: Metadata = {
  title: 'Shikara on Dal Lake preview · dev',
  robots: { index: false, follow: false },
};

export default function ShikaraPreviewPage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <ShikaraPreviewClient />;
}
