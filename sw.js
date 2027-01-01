/* QUANT 144 · ORBIT v3.0.1 — Service Worker (설치형 PWA 껍데기 캐시 + 자동 업데이트 알림)
 *
 *  - 이 워커는 Cache Storage(quant144-orbit-*)만 다룬다. localStorage · IndexedDB 는 절대 삭제하지 않는다.
 *
 *  - 같은 출처(앱 껍데기: index.html · manifest.json · 아이콘): 캐시해서 오프라인에서도 앱이 열림
 *  - version.json: 항상 Network-First / no-store (새 버전이 있으면 클라이언트에 postMessage)
 *  - OKX 등 거래소 API(다른 출처): 절대 캐시하지 않고 항상 라이브 네트워크
 */
const SW_VERSION = "3.0.1";
const CACHE_NAME = "quant144-orbit-v" + SW_VERSION;
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png"
];
const SCOPE = self.registration.scope;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, {cache: "reload"}))))
      .catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    /* Cache Storage 중 이 앱 껍데기 캐시(quant144-orbit-*)만 정리한다.
       같은 출처의 다른 앱 캐시, 그리고 localStorage · IndexedDB(모의계좌 상태·설정)는 절대 건드리지 않는다. */
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.indexOf("quant144-orbit-") === 0 && k !== CACHE_NAME).map((k) => caches.delete(k)));
    try { await self.clients.claim(); } catch (e) {}
  })());
});

self.addEventListener("message", (event) => {
  const d = event.data || {};
  if (d.type === "SKIP_WAITING") { self.skipWaiting(); return; }
  if (d.type === "CHECK_VERSION") {
    event.waitUntil(checkVersionAndNotify().catch(() => {}));
  }
});

async function checkVersionAndNotify() {
  const res = await fetch(new URL("version.json", SCOPE).href + "?t=" + Date.now(), {cache: "no-store"});
  if (!res.ok) return;
  const j = await res.json();
  if (j && typeof j.version === "string" && j.version !== SW_VERSION) {
    const all = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    all.forEach((c) => c.postMessage({type: "UPDATE_AVAILABLE", version: j.version}));
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  /* 다른 출처(OKX · 거래소 폴백 · CoinGecko) → 항상 라이브 네트워크, 캐시 없음 */
  if (url.origin !== self.location.origin) return;

  /* version.json → 항상 네트워크(no-store), 오프라인일 때만 현재 SW 버전을 돌려줌 */
  if (url.pathname.endsWith("/version.json") || url.pathname === "/version.json") {
    event.respondWith(
      fetch(new Request(req.url, {cache: "no-store"}))
        .then((res) => {
          try { res.clone().json().then((j) => { if (j && j.version && j.version !== SW_VERSION) checkVersionAndNotify(); }).catch(() => {}); } catch (e) {}
          return res;
        })
        .catch(() => new Response(JSON.stringify({version: SW_VERSION}), {headers: {"Content-Type": "application/json"}}))
    );
    return;
  }

  /* 페이지 이동 / HTML → Network-First, 오프라인일 때 캐시된 앱 껍데기로 폴백 */
  if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html")) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, {cache: "no-store"});
        if (fresh && fresh.ok) {
          const c = await caches.open(CACHE_NAME);
          c.put(req, fresh.clone()).catch(() => {});
          if (req.mode === "navigate") c.put(new Request("./index.html"), fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (e) {
        const c = await caches.open(CACHE_NAME);
        return (await c.match(req)) || (await c.match("./index.html")) || (await c.match("./")) ||
          new Response("오프라인 상태입니다. 인터넷 연결 후 다시 열어 주세요.", {status: 503, headers: {"Content-Type": "text/plain; charset=utf-8"}});
      }
    })());
    return;
  }

  /* 같은 출처 정적 에셋(manifest · 아이콘) → Cache-First, 없으면 네트워크 */
  event.respondWith((async () => {
    const c = await caches.open(CACHE_NAME);
    const hit = await c.match(req);
    if (hit) return hit;
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) c.put(req, fresh.clone()).catch(() => {});
      return fresh;
    } catch (e) {
      return Response.error();
    }
  })());
});
