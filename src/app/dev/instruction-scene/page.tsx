/**
 * /dev/instruction-scene — a flagged, standalone route for reviewing the
 * Nagada Duel's 3D demonstration clip frame-by-frame.
 *
 * Auth: none. NOT in the product flow, not linked from anywhere, and it
 * renders a notice and nothing else in a production build.
 */

import type { Metadata } from 'next';

import InstructionSceneHarness from '@/components/games/shared/instruction-scene/dev-harness';

export const metadata: Metadata = {
  title: 'Instruction scene · dev',
  robots: { index: false, follow: false },
};

export default function InstructionScenePage(): JSX.Element {
  if (process.env.NODE_ENV === 'production') {
    return (
      <main style={{ padding: 40, font: '14px system-ui', background: '#0b0f14', color: '#e6edf3', minHeight: '100vh' }}>
        This page exists only in a development build.
      </main>
    );
  }
  return <InstructionSceneHarness />;
}
