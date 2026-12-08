/* ElecWork Plan — installation et notifications push. */
const shellCache = "ew-shell-offline-__EW_BUILD__";
const release = "__EW_BUILD__";
const localAssets = [
  "./",
  "./index.html",
  "./app.js",
  "./offline.js",
  "./updates.js",
  "./push.js",
  "./pdf-editor.js",
  "./symbol-library.js",
  "./style.css",
  "./pdf-editor.css",
  "./redesign.css",
  "./ui-v3.css",
  "./config.js",
  "./icon.svg",
  "./icon-192.png",
  "./manifest.webmanifest",
  "./supabase.min.js",
  "./pdf.min.js",
  "./pdf.worker.min.js",
  "./qrcode.min.js",
  "./pdf-lib.min.js",
  "./jsQR.js",
];
const localPaths = new Set(
  localAssets.map((asset) => new URL(asset, self.registration.scope).pathname),
);
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(shellCache);
      await cache.addAll([
        ...localAssets.map((asset) => {
          const url = new URL(asset, self.registration.scope);
          url.searchParams.set("ew-release", "__EW_BUILD__");
          return url.href;
        }),
      ]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("ew-shell-offline-") && name !== shellCache)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const navigation =
    event.request.mode === "navigate" &&
    url.href.startsWith(self.registration.scope);
  // An update probe from an already open app must use the network, even if its script predates ew-release.
  const updateBuild = url.searchParams.get("ew-update");
  if (url.href.startsWith(self.registration.scope) && !navigation && /^[a-f0-9]{40}$/.test(updateBuild || "")) return;
  const local =
    url.origin === self.location.origin && localPaths.has(url.pathname);
  const requestedRelease = url.searchParams.get("v") || url.searchParams.get("ew-release");
  // An older worker must not replace a new build's script with its own cached copy.
  if (local && !navigation && requestedRelease && requestedRelease !== release) return;
  if (!navigation && !local) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(shellCache);
      const key = navigation
        ? new URL("index.html", self.registration.scope).href
        : url.origin + url.pathname;
      if (!navigation) {
        const cached = await cache.match(key, { ignoreSearch: true });
        if (cached) return cached;
      }
      try {
        const response = await fetch(event.request, {
          signal: AbortSignal.timeout(6000),
        });
        if (!response.ok) throw Error("Ressource indisponible");
        if (!navigation) await cache.put(key, response.clone()).catch(() => {});
        return response;
      } catch (err) {
        const cached = await cache.match(key, { ignoreSearch: true });
        if (cached) return cached;
        throw err;
      }
    })(),
  );
});
function destination(value) {
  const root = new URL("./", self.registration.scope);
  if (
    typeof value === "string" &&
    /^\?(correction|document|message)=[0-9a-f-]{36}$/i.test(value)
  )
    root.search = value;
  return root.href;
}
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data?.json() || {};
  } catch (_) {}
  event.waitUntil(
    self.registration.showNotification("ElecWork Plan", {
      body:
        typeof payload.body === "string"
          ? payload.body
          : "Une nouvelle notification t’attend.",
      icon: new URL("icon-192.png", self.registration.scope).href,
      badge: new URL("icon-192.png", self.registration.scope).href,
      tag: payload.tag || "elecworkshop",
      data: { url: destination(payload.url) },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || self.registration.scope;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const window = windows.find((client) =>
        client.url.startsWith(self.registration.scope),
      );
      if (window) {
        const peer = /^\?message=([0-9a-f-]{36})$/i.exec(new URL(url).search)?.[1];
        if (peer) window.postMessage({ type: "ew-open-chat", peer });
        else await window.navigate(url);
        await window.focus();
      } else await self.clients.openWindow(url);
    })(),
  );
});
