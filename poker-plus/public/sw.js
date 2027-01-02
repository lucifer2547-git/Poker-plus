// 离线外壳：没有信号也能打开并记牌。接口请求永远直连，不缓存。打开页面时先问服务器有没有新版。
const C = "pp-shell-1";
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(C), r = await fetch("/", { cache: "reload" }), html = await r.clone().text(); await c.put("/", r);
  // 第一次打开就把脚本和样式也存下；要去重，同一地址加两次会整体失败
  await c.addAll([...new Set(html.match(/\/assets\/[\w.-]+/g))]).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok && !u.pathname.startsWith("/p/")) { const k = r.clone(); caches.open(C).then((c) => c.put("/", k)); } return r; }).catch(() => caches.match("/")));
    return;
  }
  e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => {
    if (r.ok && u.pathname.startsWith("/assets/")) { const k = r.clone(); caches.open(C).then((c) => c.put(e.request, k)); }
    return r;
  })));
});
