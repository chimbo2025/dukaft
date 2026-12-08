/* global self, caches, fetch, Response, URL */
// dukaLedger service worker: lets the app open and move between screens offline.
//
// This is a template. The build (pwa plugin in vite.config.ts) replaces the
// two placeholders below and writes the result to /sw.js. A new build gives a
// new file, so phones pick up each deploy. See docs/02-mobile-pilot.md, task 2.

const VERSION = "__DUKAFT_VERSION__";
const ASSETS = __DUKAFT_ASSETS__; // hashed JS and CSS from this build

const CACHE = `dukaft-app-${VERSION}`;
const FONT_CACHE = "dukaft-fonts";
const PAGES = ["/", "/add", "/records", "/customers", "/closing", "/reports", "/settings"];
const STATIC = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
];
// After this long without a reply, a screen is served from the phone. Slow
// connections are common, so do not wait for the browser's own timeout.
const NETWORK_TIMEOUT_MS = 4000;

/** A copy that browsers accept for navigations even if the original was redirected. */
async function storable(response) {
  if (!response.redirected) return response;
  return new Response(await response.blob(), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

async function cachePage(cache, path) {
  const response = await fetch(path, { cache: "no-store", credentials: "same-origin" });
  if (!response.ok) throw new Error(`Could not cache ${path}: ${response.status}`);
  await cache.put(path, await storable(response));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll([...ASSETS, ...STATIC]);
      await Promise.all(PAGES.map((path) => cachePage(cache, path)));
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("dukaft-app-") && name !== CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Screens: network first, so online users see the latest; the phone's copy otherwise. */
async function handleNavigation(request) {
  const url = new URL(request.url);
  const cache = await caches.open(CACHE);
  const network = fetch(request);
  try {
    const response = await withTimeout(network, NETWORK_TIMEOUT_MS);
    if (response.ok) {
      const copy = await storable(response.clone());
      cache.put(url.pathname, copy);
    }
    return response;
  } catch {
    const cached =
      (await cache.match(url.pathname, { ignoreSearch: true })) ?? (await cache.match("/"));
    if (cached) {
      // Let a slow request finish in the background and refresh the stored copy.
      network
        .then(async (response) => {
          if (response.ok) await cache.put(url.pathname, await storable(response));
        })
        .catch(() => {});
      return cached;
    }
    return network;
  }
}

/** Hashed build files never change, so the stored copy is always right. */
async function handleAsset(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

/** Icons, manifest and fonts: answer from the phone at once, refresh in the background. */
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => undefined);
  return cached ?? (await network) ?? Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === "navigate") event.respondWith(handleNavigation(request));
    else if (url.pathname.startsWith("/assets/")) event.respondWith(handleAsset(request));
    else if (STATIC.includes(url.pathname)) event.respondWith(staleWhileRevalidate(request, CACHE));
    return;
  }

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(staleWhileRevalidate(request, FONT_CACHE));
  }
});
