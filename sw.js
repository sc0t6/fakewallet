const version = 'wallet-sandbox-5';
const assets = ['./', './wallet.css', './pay.css', './cards.js', './wallet.js', './pay.js', './manifest.webmanifest',
  './icon-180.png', './icon-192.png', './icon-512.png', './fuji.png', './views.css', './views.js', './engraved.png',
  './icons.svg', './chevron.svg', './transactions.js'];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  await Promise.all(assets.map(async path => {
    const response = await fetch(path, { cache: 'reload', redirect: 'error' });
    if (!response.ok || (path !== './' && response.headers.get('content-type')?.includes('text/html')))
      throw Error('Could not cache ' + path);
    await cache.put(path, response);
  }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('wallet-sandbox-') && key !== version) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.search || !assets.some(path => new URL(path, self.registration.scope).href === url.href)) return;
  event.respondWith(caches.open(version).then(async cache => (await cache.match(event.request)) || fetch(event.request)));
});
