/**
 * /dev/mango — a development-only preview of a Mango Season level: the real
 * game layer in demo mode (no camera, a scripted performer) inside a
 * phone-shaped box. `?level=1` (the default), `?wide=1` for landscape.
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';
import { MangoPreviewClient } from './preview-client';

export const metadata: Metadata = {
  title: 'Mango Season preview · dev',
  robots: { index: false, follow: false },
};

export default function MangoPreviewPage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <MangoPreviewClient />;
}
