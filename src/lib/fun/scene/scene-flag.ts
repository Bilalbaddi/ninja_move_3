/**
 * scene-flag.ts — `?scene=0` turns off only the painted backdrop (sky, ridges,
 * crowd, goal, finale, cosmetics). It is separate from `?fun=0`, which turns off
 * the whole fun layer. Particles, the spotlight and the orbs are unaffected.
 * SSR/test safe: defaults to enabled.
 */
export function isSceneEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return new URLSearchParams(window.location.search).get('scene') !== '0';
  } catch {
    return true;
  }
}
