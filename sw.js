const CACHE_NAME = 'vault-shell-v2';
const SHELL_FILES = ['vault.html', 'jsQR.js'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const file of SHELL_FILES) {
      const url = new URL(file, self.registration.scope);
      const response = await fetch(url, { cache: 'reload' });
      if (!response.ok) throw new Error(`Could not cache ${file} (${response.status}).`);
      await cache.put(url, response);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('vault-shell-') && name !== CACHE_NAME).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const requestedUrl = new URL(request.url);
  const appUrl = new URL('vault.html', self.registration.scope);
  const decoderUrl = new URL('jsQR.js', self.registration.scope);
  if (requestedUrl.origin !== appUrl.origin) return;

  if (requestedUrl.pathname === decoderUrl.pathname) {
    event.respondWith((async () => {
      const cached = await caches.match(decoderUrl);
      if (cached) return cached;
      try { return await fetch(request); }
      catch { return new Response('QR decoder is not available offline.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
    })());
    return;
  }
  if (request.mode !== 'navigate' || requestedUrl.pathname !== appUrl.pathname) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(appUrl, response.clone());
      }
      return response;
    } catch {
      const cached = await caches.match(request) || await caches.match(appUrl);
      return cached || new Response('Vault is not available offline yet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
