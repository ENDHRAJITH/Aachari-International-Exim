/* FitTrack service worker.
 * - Pages: network first; if offline, show the cached copy of that page or the /offline page.
 * - Static build assets and icons: cache first (they are content-hashed or versioned).
 * - Never caches API calls, server actions (POST) or Supabase requests, so nothing is "saved" while offline.
 */
const VERSION = 'fittrack-v1'
const STATIC_CACHE = `${VERSION}-static`
const PAGE_CACHE = `${VERSION}-pages`
const PRECACHE = ['/offline', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return
  // React Server Component payloads (client navigations) are always fetched live.
  if (req.headers.get('RSC') || url.searchParams.has('_rsc')) return

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(STATIC_CACHE).then((c) => c.put(req, copy)) }
        return res
      })),
    )
    return
  }

  if (req.mode === 'navigate') {
    // Reaching the login page means signed out (or about to sign in): drop cached personal pages.
    if (url.pathname === '/login') event.waitUntil(caches.delete(PAGE_CACHE))
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Keep a copy of successfully loaded pages for offline viewing (read-only).
          if (res.ok && res.type === 'basic' && !res.redirected) { const copy = res.clone(); caches.open(PAGE_CACHE).then((c) => c.put(req, copy)) }
          return res
        })
        .catch(async () => (await caches.match(req, { cacheName: PAGE_CACHE })) || (await caches.match('/offline')) || Response.error()),
    )
  }
})
