// Keeps the screen from sleeping (host phone, presenter laptop) using the
// Screen Wake Lock API. Browsers release the lock when the tab is hidden, so
// it's re-requested when the tab becomes visible again. Silently does nothing
// where unsupported or not allowed (it needs https or localhost).
// Returns a cleanup function — use as the return value of an $effect.
export function keepAwake() {
  let lock = null;
  let active = true;

  async function request() {
    if (!active || document.visibilityState !== 'visible') return;
    try {
      lock = await navigator.wakeLock?.request('screen');
    } catch {
      // Not supported, denied, or low battery mode — fine.
    }
  }

  request();
  document.addEventListener('visibilitychange', request);

  return () => {
    active = false;
    document.removeEventListener('visibilitychange', request);
    lock?.release().catch(() => {});
  };
}
