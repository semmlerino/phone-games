// Built by tools/build.mjs. Keeps the whole game on the phone; a new version is fetched in the background and used next time.
const NAME = 'phone-games-moth-', CACHE = NAME + 'b68b4dba3abc'
const FILES = ["./","./app.webmanifest","./assets/cat-idle.webp","./assets/cat-look.webp","./assets/cat-stride-a.webp","./assets/cat-stride-b.webp","./assets/desk.webp","./assets/home.webp","./assets/receiver.webp","./assets/sill.webp","./icon.png","./index.html","./install.html","./src/audio.js","./src/constants.js","./src/game.js","./src/input.js","./src/paint.js","./src/sim.js","./src/story.js","./style.css"]
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())))
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith(NAME) && k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())))
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)))
})
