// Service worker for Romkalender-appen.
// Nettet først, alltid: lærerne skal se ferske bookinger. Mellomlageret brukes
// bare når enheten er uten nett, slik at appen åpner og viser sist hentede uke.
// Innlogging og booking (Supabase) og skjemainnsending går aldri via mellomlageret.
const CACHE = "romkalender-v1";
const SHELL = ["/", "/app.js", "/style.css", "/manifest.webmanifest", "/icons/icon-192.png"];
const CDN = "https://esm.sh/";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !req.url.startsWith(CDN)) return; // Supabase o.l. går rett på nett

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) {
        // Åpningssiden lagres uten innloggingsparametre i adressen.
        const key = sameOrigin && req.mode === "navigate" ? "/" : req;
        cache.put(key, res.clone());
      }
      return res;
    } catch (err) {
      const hit = await cache.match(req.mode === "navigate" ? "/" : req, { ignoreSearch: sameOrigin && !url.pathname.startsWith("/api/") });
      if (hit) return hit;
      throw err;
    }
  })());
});
