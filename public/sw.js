// Offline support: cache the game shell, refresh it in the background.
const CACHE = "fanradar-v4";
const SHELL = ["/", "/style.css?v=4", "/teams.js?v=4", "/game.js?v=4", "/app.js?v=4", "/nav.js?v=4", "/ui.js?v=4", "/puzzles.js?v=4", "/legends.js?v=4", "/legend-app.js?v=4", "/trivia-app.js?v=4", "/groups-app.js?v=4", "/legend/", "/trivia/", "/groups/", "/manifest.webmanifest", "/icons/icon.svg", "/icons/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  e.respondWith(caches.match(req, { ignoreSearch: req.mode === "navigate" }).then(hit => {
    const net = fetch(req).then(res => {
      if (res.ok && (new URL(req.url).origin === location.origin || req.url.startsWith("https://fonts."))) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
