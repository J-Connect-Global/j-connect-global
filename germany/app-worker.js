/* The portal always uses current network responses. No user data, documents,
   API requests or article content are written to Cache Storage. The existing
   narrower /germany/{locale}/my/ offline workers continue to own their pages. */
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

function offlineHome(locale) {
  const en = locale === "en";
  const base = "/germany/" + locale + "/";
  const title = en ? "You're offline" : "オフラインです";
  const message = en ? "Reconnect to load the latest news and guides." : "ニュースや生活ガイドの最新情報を表示するには、インターネットに接続してください。";
  return new Response(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | J-Connect Germany</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#fff;color:#152239;max-width:28rem;margin:10vh auto;padding:24px}a{display:block;color:#092c91;padding:12px 0}h1{font-size:1.55rem}</style></head><body><main><p>J-Connect Germany</p><h1>${title}</h1><p>${message}</p><a href="${base}">${en ? "Try again" : "再読み込み"}</a><a href="${base}my/">My J-Connect</a><p>${en ? "Previously opened My J-Connect may be available offline." : "以前に開いた My J-Connect は、オフラインでも利用できる場合があります。"}</p></main></body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  // Only top-level public home navigations without parameters get a fallback.
  const match = /^\/germany\/(ja|en)\/$/.exec(url.pathname);
  if (event.request.method !== "GET" || event.request.mode !== "navigate" ||
      url.origin !== self.location.origin || url.search || !match) return;
  event.respondWith(fetch(event.request).catch(() => offlineHome(match[1])));
});
