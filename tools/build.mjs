// Copies the finished games out of their own folders and makes each one installable: icon, manifest, offline copy.
//   node tools/build.mjs orbit neon    these and no others: every game goes out with its own yes, and its folder may hold newer work
//   node tools/build.mjs all
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const games = path.resolve(process.env.GAMES || path.join(root, '..'))
// at: the branch that holds the version meant for the phone, when the folder itself has newer work he has not approved for it yet.
// needs: words that only the version meant for the phone contains. A build without them is not copied; the published one stays.
const LIST = [
  { id: 'moth', name: 'A Light for Moth', short: 'Moth', from: 'ALightForMoth/dist', page: 'index.html', color: '#101a17', orientation: 'portrait', display: 'standalone', line: 'Send a wet cat home. A five-minute story, held upright.', skip: /provenance\.md$/ },
  { id: 'line', name: 'Draw the Line', short: 'Draw the Line', from: 'DrawTheLine', at: 'pause-button-phone', page: 'DrawTheLine.html', color: '#1b2450', orientation: 'landscape', display: 'fullscreen', line: 'Draw the track with your finger. Held sideways.' },
  { id: 'sunset', name: 'Sunset Shift', short: 'Sunset Shift', from: 'SunsetShift/dist', page: 'SunsetShift.html', color: '#0d0b21', orientation: 'landscape', display: 'fullscreen', line: 'Drift down to the beach road. Held sideways.' },
  { id: 'neon', name: 'Neon Railblade', short: 'Railblade', from: 'NeonRailblade', page: 'NeonRailblade.html', color: '#0d0b26', orientation: 'landscape', display: 'fullscreen', line: 'Run along the train roofs, sword in hand. Held sideways.' },
  { id: 'talon', name: 'Steel Talon', short: 'Steel Talon', from: 'SteelTalon/dist', page: 'SteelTalon.html', color: '#0e6f80', orientation: 'portrait', display: 'fullscreen', line: 'Shoot the planes down and catch the pilots. Held upright.' },
  { id: 'orbit', name: 'Tethered Orbit', short: 'Orbit', from: 'TetheredOrbit-phone', page: 'TetheredOrbit.html', needs: 'CONTROLS 2: TAP', color: '#0b0a14', orientation: 'landscape', display: 'fullscreen', line: 'Swing round the core on a line, and let go to fly. Held sideways.' },
]
const asked = process.argv.slice(2), ids = LIST.map((g) => g.id), wrong = asked.filter((a) => a !== 'all' && !ids.includes(a))
if (!asked.length || wrong.length) { console.error(`${wrong.length ? `unknown: ${wrong.join(', ')}. ` : ''}Name the games to copy: ${ids.join(', ')}, or all`); process.exit(2) }
const once = (text, find, put) => {
  if (text.split(find).length !== 2) throw new Error(`expected exactly one ${find}`)
  return text.replace(find, () => put)
}
const files = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]))
// Installed, a game has the whole screen from the start. Asking for it again changes nothing but brings up Chrome's "Drag from top and swipe…" each time.
const WHOLE = `<script>if (!matchMedia('(display-mode: browser)').matches) Element.prototype.requestFullscreen = () => Promise.resolve()</script>\n`
const head = (g) => `<link rel="manifest" href="./app.webmanifest">\n<link rel="icon" href="./icon.png">\n<meta name="robots" content="noindex">\n<script>navigator.serviceWorker?.register('./sw.js', { updateViaCache: 'none' })</script>\n`
const style = `:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-content:center;gap:20px;padding:24px;background:#14161f;color:#f2eee4;font:18px/1.45 system-ui,sans-serif}a{color:inherit}`

for (const g of LIST.filter((q) => asked.includes('all') || asked.includes(q.id))) {
  const src = path.join(games, g.from), out = path.join(root, g.id)
  let html = g.at ? execFileSync('git', ['-C', src, 'show', `${g.at}:${g.page}`], { encoding: 'utf8', maxBuffer: 1e8 }) : fs.readFileSync(path.join(src, g.page), 'utf8')
  if (g.needs && !html.includes(g.needs)) { console.log(`${g.id} KEPT as published: ${path.join(src, g.page)} is not the phone version (no "${g.needs}" in it)`); continue }
  html = html.replace(/\s*<link rel="icon"[^>]*>/, '')
  html = once(html, '<title>', head(g) + (g.display === 'fullscreen' && html.includes('requestFullscreen') ? WHOLE : '') + '<title>')
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out) // only now: a game that is not there keeps its last copy
  fs.writeFileSync(path.join(out, 'index.html'), html)
  // A single-file game is only its page. Moth also has pictures, a style sheet and modules.
  if (g.id === 'moth') for (const f of files(src)) if (f !== g.page && !g.skip.test(f)) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(src, f), path.join(out, f)) }
  fs.copyFileSync(path.join(root, 'icons', g.id + '.png'), path.join(out, 'icon.png'))
  fs.writeFileSync(path.join(out, 'app.webmanifest'), JSON.stringify({
    id: `/phone-games/${g.id}/`, name: g.name, short_name: g.short, start_url: './', scope: './', display: g.display, orientation: g.orientation,
    background_color: g.color, theme_color: g.color,
    icons: ['any', 'maskable'].map((purpose) => ({ src: './icon.png', sizes: '512x512', type: 'image/png', purpose })),
  }, null, 2) + '\n')
  fs.writeFileSync(path.join(out, 'install.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#14161f">
${head(g)}<title>Install ${g.name}</title>
<style>${style}body{text-align:center;justify-items:center}img{width:144px;border-radius:50%}h1{margin:0;font-size:28px}p{margin:0;max-width:24em}button{font:600 20px system-ui,sans-serif;padding:16px 36px;border:0;border-radius:14px;background:#f1c988;color:#1b1710}[hidden]{display:none}</style>
<img src="./icon.png" alt="">
<h1>${g.name}</h1>
<p>${g.line}</p>
<button id="go" hidden>Install</button>
<p id="how">If no Install button appears, open Chrome's menu and choose “Add to Home screen”.</p>
<p><a href="./">Play in the browser</a> &nbsp;·&nbsp; <a href="../">All games</a></p>
<script>
const go = document.getElementById('go'), how = document.getElementById('how')
let ask
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; go.hidden = false; how.hidden = true })
go.onclick = async () => { ask.prompt(); await ask.userChoice; go.hidden = true; how.hidden = false }
addEventListener('appinstalled', () => { go.hidden = true; how.hidden = false; how.textContent = 'Installed. Look for its icon on the home screen or in the app list.' })
</script>
`)
  const keep = files(out).sort()
  const hash = createHash('sha256')
  for (const f of keep) hash.update(f).update(fs.readFileSync(path.join(out, f)))
  const cache = `phone-games-${g.id}-`, version = hash.digest('hex').slice(0, 12)
  fs.writeFileSync(path.join(out, 'sw.js'), `// Built by tools/build.mjs. Keeps the whole game on the phone; a new version is fetched in the background and used next time.
const NAME = '${cache}', CACHE = NAME + '${version}'
const FILES = ${JSON.stringify(['./', ...keep.map((f) => './' + f)])}
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())))
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith(NAME) && k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())))
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(registration.scope)) return
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)))
})
`)
  console.log(g.id, version, keep.length + ' files', Math.round(keep.reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0) / 1024) + ' KB')
}
fs.writeFileSync(path.join(root, 'index.html'), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#14161f">
<meta name="robots" content="noindex">
<title>Phone games</title>
<style>${style}a{display:grid;grid-template-columns:84px 1fr;gap:18px;align-items:center;max-width:30em;text-decoration:none}img{width:84px;border-radius:50%}b{display:block;font-size:21px}</style>
${LIST.map((g) => `<a href="./${g.id}/install.html"><img src="./${g.id}/icon.png" alt=""><span><b>${g.name}</b>${g.line}</span></a>`).join('\n')}
`)
fs.writeFileSync(path.join(root, '.nojekyll'), '')
