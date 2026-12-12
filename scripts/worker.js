const assets = new Set([...files, ...samples]);
const fresh = (path) =>
  new Request(path, {
    cache: path.startsWith("/_next/static/") ? "default" : "no-cache",
    redirect: "error",
  });

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(files.map(fresh));
      // A missing preview or limited storage must not break offline navigation.
      await Promise.allSettled(samples.map((path) => cache.add(fresh(path))));
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("fieldnotes-") && key !== version)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Next's RSC requests share the page URL but require a different response.
  if (url.pathname === "/") {
    if (request.mode === "navigate") {
      event.respondWith(
        fetch(request).catch(
          async () =>
            (await caches.match("/", { cacheName: version })) ??
            Response.error(),
        ),
      );
    }
    return;
  }
  if (!assets.has(url.pathname)) return;
  event.respondWith(
    (async () =>
      (await caches.match(url.pathname, { cacheName: version })) ??
      fetch(request))(),
  );
});
