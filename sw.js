// The pairing URL has a fragment, never a query or a cached credential.
const name = 'chu-offline-' + new URL(self.location.href).searchParams.get('v')
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const html = await fetch('/', { cache: 'reload' })
      if (!html.ok) throw Error('No app shell')
      const src = await html.clone().text()
      const cache = await caches.open(name)
      const assets = await fetch('/offline.json').then((r) => r.json())
      await cache.addAll([
        ...new Set([
          ...assets,
          '/manifest.webmanifest',
          '/chu.svg',
          ...new Set([...src.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])),
        ]),
      ])
      await cache.put('/', html)
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      await self.clients.claim()
      for (const k of await caches.keys()) if (k.startsWith('chu-offline-') && k !== name) await caches.delete(k)
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (
    e.request.method !== 'GET' ||
    u.origin !== location.origin ||
    u.pathname === '/sync' ||
    u.pathname === '/build-info.json'
  )
    return
  e.respondWith(
    (async () => {
      const cache = await caches.open(name)
      const hit = await cache.match(e.request)
      if (hit) return hit
      const r = await fetch(e.request)
      if (r.ok && u.pathname.startsWith('/assets/')) await cache.put(e.request, r.clone())
      return r
    })(),
  )
})
