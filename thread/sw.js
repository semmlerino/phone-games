// Built by tools/build.mjs. Keeps the whole game on the phone; a new version is fetched in the background and used next time.
const NAME = 'phone-games-thread-', CACHE = NAME + 'd34188644a09'
const FILES = ["./","./app.webmanifest","./icon.png","./index.html","./install.html"]
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())))
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith(NAME) && k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())))
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)))
})
