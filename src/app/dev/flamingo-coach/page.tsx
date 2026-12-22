import { notFound } from 'next/navigation';
import { FlamingoCoachPreview } from './preview-client';

/**
 * Dev-only preview of the Flamingo Shoulder Sunrise form-check panel.
 * A simulated person does both legs' reps, with planned mistakes (torso lean,
 * foot drop, fast lowering, a missed reach, hip tilt), through the REAL form
 * coach and the real in-game layout — no camera needed. 404 in production.
 *
 *   /dev/flamingo-coach            normal speed
 *   /dev/flamingo-coach?speed=3    3× faster
 */
export default function FlamingoCoachPreviewPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <FlamingoCoachPreview />;
}
