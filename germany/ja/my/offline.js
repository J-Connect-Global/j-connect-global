// Only the public My page shell is cached. Auth responses and user data never enter Cache Storage.
const HOME = new URL(self.registration.scope).pathname;
const english = HOME === '/germany/en/my/';
const CACHE = 'jcr-my-shell-' + (english ? 'en' : 'ja') + '-v9';
const shell = [HOME, '/assets/js/jc-pwa.js', '/assets/css/jc-pwa.css', '/assets/images/brand/pwa-icon-192.png', '/assets/js/jc-reader-tools.js', '/assets/js/my-sync-store.js', '/assets/js/bookmark-paths.js',
  '/assets/js/my-sync.js', '/assets/js/jc-profile.js', '/assets/js/my-sync-auth.js', '/assets/js/vendor/supabase-2.120.0/supabase.js',
  '/assets/data/my-sync.json', '/assets/data/search-index.json',
  '/assets/data/community/posts.json', '/assets/data/jobs/jobs.json', '/assets/js/common.js',
  '/assets/js/cookie-consent.js', '/assets/js/site-identity.js', '/assets/js/main.js',
  '/assets/css/site.css', '/assets/css/jc-reader-tools.css', '/assets/css/ja-header-footer.css',
  '/assets/css/cookie-consent.css', '/assets/css/jconnect-ui.css', '/assets/css/jc-appearance.css',
  '/assets/css/seasonal-wallpapers.css',
  ...['settings','personalization','playful-settings','wallpaper-gallery','seasonal-wallpapers','click-effects','hover-effects','cursor-style','visual-cursor','preset-picker','cursor-art'].map(name=>'/assets/js/appearance/'+name+'.mjs')];
if (english) shell.push('/assets/js/en/jc-reader-tools.js', '/assets/js/en/my-sync.js', '/assets/data/search-index-en.json');
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(shell.map(path => new Request(path, {cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if ((key === 'jcr-my-shell-v1' || key.startsWith('jcr-my-shell-' + (english ? 'en' : 'ja') + '-')) && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !shell.includes(url.pathname)) return;
  if (url.search && !/^\?v=[\w.-]+$/.test(url.search)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const result = await fetch(event.request);
      if (result.ok && !result.redirected) await cache.put(url.pathname, result.clone());
      return result;
    } catch { return (await cache.match(url.pathname)) || Response.error(); }
  })());
});
