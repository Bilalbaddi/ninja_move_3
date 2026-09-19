import { notFound } from 'next/navigation';
import { HarnessClient } from './harness-client';

/**
 * Dev-only world harness (used by scripts/worlds to capture contact sheets and to
 * measure frame cost in a real browser). Not linked from anywhere; 404 in a
 * production build unless NEXT_PUBLIC_WORLD_HARNESS=1.
 */
export default function WorldsHarnessPage() {
  if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_WORLD_HARNESS !== '1') notFound();
  return <HarnessClient />;
}
