/**
 * kill-switch.ts — `?fun=0` turns the fun layer AND Joint Focus off
 * completely (Section 7). Game-agnostic and safe outside the browser
 * (SSR/tests): defaults to enabled when there is no `window`/URL to read.
 */

/** True unless the current page URL has `?fun=0`. Read fresh each call —
 *  callers should not cache this across a route change. */
export function isFunLayerEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('fun') !== '0';
  } catch {
    return true;
  }
}
