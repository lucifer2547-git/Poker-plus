// 离线外壳：没有信号也能打开并记牌。接口请求永远直连，不缓存。
const C = "pp-shell-1";
self.addEventListener("install", (e) => e.waitUntil(caches.open(C).then((c) => c.add("/")).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok && !u.pathname.startsWith("/p/")) { const k = r.clone(); caches.open(C).then((c) => c.put("/", k)); } return r; }).catch(() => caches.match("/")));
    return;
  }
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => {
    if (r.ok && u.pathname.startsWith("/assets/")) { const k = r.clone(); caches.open(C).then((c) => c.put(e.request, k)); }
    return r;
  })));
});
