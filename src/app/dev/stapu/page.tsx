import { notFound } from 'next/navigation';
import { StapuPreviewClient } from './preview-client';

/**
 * Dev-only Stapu preview: the real Level 1 engine and HUD, fed by the scripted
 * demo body instead of a camera, over a stand-in room. Used to check the game
 * screen in a browser. 404 in a production build.
 */
export default function StapuPreviewPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <StapuPreviewClient />;
}
