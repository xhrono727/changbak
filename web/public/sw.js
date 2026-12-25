// 터널에서도 열리도록 화면과 능선 자료를 받아 둔다. 새로 받을 수 있으면 언제나 새것을 쓴다.
const CACHE = "changbak-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const copy = r.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return r;
      })
      .catch(async () => (await caches.match(e.request)) ?? (e.request.mode === "navigate" ? await caches.match(e.request, { ignoreSearch: true }) : undefined) ?? Response.error()),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((c) => (c[0] ? c[0].focus() : self.clients.openWindow("/"))));
});
