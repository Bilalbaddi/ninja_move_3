/**
 * prefetch — warm an activity's demonstrator before its deck mounts.
 *
 * Imported dynamically by the shell on the poster and intake screens, so
 * three.js and the loader stay off the entry route's bundle. A failure here is
 * silent by design: the deck will simply ask again, and a deck whose body never
 * arrives shows its fallback — nothing a reader should hear about.
 */

import { loadBody } from './body-loader';
import { sceneFor } from './settings';

/**
 * Start (or join) the load of this activity's body and skin.
 *
 * @param clipId The route game id.
 */
export function prefetchDemonstration(clipId: string): void {
  void loadBody(sceneFor(clipId).rig).catch(() => undefined);
}
