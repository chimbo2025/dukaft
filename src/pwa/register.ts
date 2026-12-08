/**
 * Registers the service worker that lets the app open offline. Only in
 * production builds: the dev server and Lovable's editor preview stay
 * uncached, so changes show up immediately.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
    console.warn("Service worker registration failed", error);
  });
}
