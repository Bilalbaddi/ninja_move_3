// Ported from kriya-v3-main/src/lib/game/pause-contract.ts conventions. Adapted: none.
/**
 * Screen Wake Lock — keeps the display on for the length of a round so a
 * player mid-rep doesn't lose their camera view to the screen timing out.
 * No-ops on browsers without the API, on permission denial, and when the
 * page is hidden at request time; a game never needs to branch on support.
 */

let sentinel: WakeLockSentinel | null = null;

export async function acquireWakeLock(): Promise<void> {
  try {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    sentinel = await navigator.wakeLock.request('screen');
  } catch {
    // Unsupported, denied, or the tab went hidden mid-request — the activity
    // works fine without it, so there is nothing to surface to the player.
  }
}

export async function releaseWakeLock(): Promise<void> {
  try {
    await sentinel?.release();
  } catch {
    // Already released (e.g. the OS reclaimed it) — nothing to do.
  }
  sentinel = null;
}
