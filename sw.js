const CACHE_NAME = "geostudio-core-v130";
const CACHE_CDN = "geostudio-cdn-v1";
const ARCHIVOS_BASE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon.svg"
];

function pedirFrescoDesdeRed(urlStr) {
  const u = new URL(urlStr, self.location.origin);
  u.searchParams.set("_sw_v", String(Date.now()));
  return fetch(u.toString(), {
    cache: "no-store",
    headers: { "Cache-Control": "no-cache, no-store, must-revalidate", "Pragma": "no-cache" }
  });
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ARCHIVOS_BASE.map((ruta) =>
          pedirFrescoDesdeRed(ruta)
            .then((res) => (res && res.status === 200 ? cache.put(ruta, res) : null))
            .catch(() => {})
        )
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== CACHE_CDN)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.get("range")) return;
  const url = new URL(req.url);

  if (req.mode === "navigate" || url.origin === self.location.origin) {
    event.respondWith(
      pedirFrescoDesdeRed(req.url)
        .then((res) => {
          if (res && res.status === 200) {
            const copia = res.clone();
            caches.open(CACHE_NAME).then((c) => {
              c.put(req, copia.clone());
              if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("index.html")) {
                c.put("./index.html", copia);
              }
            });
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((c) => c || caches.match("./index.html"))
        )
    );
    return;
  }

  if (url.hostname.includes("jsdelivr.net")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && (res.status === 200 || res.type === "opaque")) {
            const copia = res.clone();
            caches.open(CACHE_CDN).then((c) => c.put(req, copia));
          }
          return res;
        });
      })
    );
  }
});
