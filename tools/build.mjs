// Makes each game installable: icon, manifest, offline copy. The tag `on-phone` in a game's own repository marks the version that is published.
//   node tools/build.mjs orbit neon      builds these from their tags again, for a change made here
//   node tools/build.mjs orbit=REF       builds another version of a game, a branch or a commit: only once that game's new version is approved
//   node tools/build.mjs --mark orbit=REF    moves the tag there, once exactly that version is on origin/main
//   node tools/build.mjs all
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const games = path.resolve(process.env.GAMES || path.join(root, '..'))
const TAG = 'on-phone'
// Which commit each folder here was built from. A tag can lag behind: not moved after a release, or an old one in another checkout, which a plain fetch does not replace
const RECORD = path.join(root, 'versions.json'), record = fs.existsSync(RECORD) ? JSON.parse(fs.readFileSync(RECORD, 'utf8')) : {}
// make: how the page is built, for a game that does not keep its built page in git
const LIST = [
  { id: 'moth', name: 'A Light for Moth', short: 'Moth', from: 'ALightForMoth', page: 'dist/index.html', make: ['node', 'verify/build.mjs'], color: '#101a17', orientation: 'portrait', display: 'standalone', line: 'Send a wet cat home. A five-minute story, held upright.', skip: /provenance\.md$/ },
  { id: 'line', name: 'Draw the Line', short: 'Draw the Line', from: 'DrawTheLine', page: 'DrawTheLine.html', color: '#1b2450', orientation: 'landscape', display: 'fullscreen', line: 'Draw the track with your finger. Held sideways.' },
  { id: 'sunset', name: 'Sunset Shift', short: 'Sunset Shift', from: 'SunsetShift', page: 'dist/SunsetShift.html', make: ['npm', 'run', 'build'], color: '#0d0b21', orientation: 'landscape', display: 'fullscreen', line: 'Drift down to the beach road. Held sideways.' },
  { id: 'neon', name: 'Neon Railblade', short: 'Railblade', from: 'NeonRailblade', page: 'NeonRailblade.html', color: '#0d0b26', orientation: 'landscape', display: 'fullscreen', line: 'Run along the train roofs, sword in hand. Held sideways.' },
  { id: 'talon', name: 'Steel Talon', short: 'Steel Talon', from: 'SteelTalon', page: 'dist/SteelTalon.html', color: '#0e6f80', orientation: 'portrait', display: 'fullscreen', line: 'Shoot the planes down and catch the pilots. Held upright.' },
  { id: 'orbit', name: 'Tethered Orbit', short: 'Orbit', from: 'TetheredOrbit', page: 'TetheredOrbit.html', color: '#0b0a14', orientation: 'landscape', display: 'fullscreen', line: 'Swing round the core on a line, and let go to fly. Held sideways.' },
  { id: 'friend', name: 'The Load-Bearing Friend', short: 'Load-Bearing', from: 'LoadBearingFriend', page: 'LoadBearingFriend.html', color: '#0c0709', orientation: 'landscape', display: 'fullscreen', line: 'An old ram tells how it was, and every excuse comes true. Held sideways.' },
]
const mark = process.argv[2] === '--mark', asked = process.argv.slice(mark ? 3 : 2).flatMap((a) => (a === 'all' ? LIST.map((g) => g.id) : [a])).map((a) => { const [id, ...ref] = a.split('='); return { id, g: LIST.find((q) => q.id === id), ref: ref.join('=') } })
const wrong = asked.filter((q) => !q.g || (mark && !q.ref)).map((q) => q.id)
if (!asked.length || wrong.length) { console.error(`${wrong.length ? `not understood: ${wrong.join(', ')}. ` : ''}Name the games, as in the first lines of tools/build.mjs: ${LIST.map((g) => g.id).join(', ')}, or all`); process.exit(2) }
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { maxBuffer: 1e9 })
const commit = (dir, ref) => { try { return git(dir, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`).toString().trim() } catch { throw new Error(`${dir} has no ${ref}`) } }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-games-')); process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }))
const unpack = (dir, rev, to, ...only) => { fs.mkdirSync(to, { recursive: true }); execFileSync('tar', ['-x', '-C', to], { input: git(dir, 'archive', rev, ...only) }) }
// The folder with a game's built page, as that commit has it. What lies about uncommitted in the game's own folder is never used
function built(g, rev) {
  const dir = path.join(games, g.from), to = path.join(tmp, `${g.id}-game`)
  if (!g.make) { fs.mkdirSync(path.dirname(path.join(to, g.page)), { recursive: true }); fs.writeFileSync(path.join(to, g.page), git(dir, 'show', `${rev}:${g.page}`)) } else {
    unpack(dir, rev, to)
    if (fs.existsSync(path.join(dir, 'node_modules'))) fs.symlinkSync(path.join(dir, 'node_modules'), path.join(to, 'node_modules'))
    execFileSync(g.make[0], g.make.slice(1), { cwd: to, stdio: ['ignore', 'ignore', 'inherit'] })
  }
  return path.dirname(path.join(to, g.page))
}
const once = (text, find, put) => {
  if (text.split(find).length !== 2) throw new Error(`expected exactly one ${find}`)
  return text.replace(find, () => put)
}
const files = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]))
// Installed, a game has the whole screen from the start. Asking for it again changes nothing but brings up Chrome's "Drag from top and swipe…" each time.
const WHOLE = `<script>if (!matchMedia('(display-mode: browser)').matches) Element.prototype.requestFullscreen = () => Promise.resolve()</script>\n`
const head = (g) => `<link rel="manifest" href="./app.webmanifest">\n<link rel="icon" href="./icon.png">\n<meta name="robots" content="noindex">\n<script>navigator.serviceWorker?.register('./sw.js', { updateViaCache: 'none' })</script>\n`
const style = `:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-content:center;gap:20px;padding:24px;background:#14161f;color:#f2eee4;font:18px/1.45 system-ui,sans-serif}a{color:inherit}`

function make(g, rev, out) {
  const src = built(g, rev), page = path.basename(g.page); let html = fs.readFileSync(path.join(src, page), 'utf8')
  html = html.replace(/\s*<link rel="icon"[^>]*>/, '')
  html = once(html, '<title>', head(g) + (g.display === 'fullscreen' && html.includes('requestFullscreen') ? WHOLE : '') + '<title>')
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out) // only now: when anything above fails, the published copy stays
  fs.writeFileSync(path.join(out, 'index.html'), html)
  // A single-file game is only its page. Moth also has pictures, a style sheet and modules.
  if (g.id === 'moth') for (const f of files(src)) if (f !== page && !g.skip.test(f)) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(src, f), path.join(out, f)) }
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
  return `${version}, ${keep.length} files, ${Math.round(keep.reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0) / 1024)} KB`
}
let failed = 0
for (const { id, g, ref } of asked) {
  const dir = path.join(games, g.from)
  try {
    const rev = commit(dir, ref || TAG), short = rev.slice(0, 7)
    if (!mark) {
      if (!ref && record[id] !== rev) throw new Error(`${TAG} is ${short}, but the copy here was built from ${record[id]?.slice(0, 7) ?? 'an unknown version'}. After a release: --mark ${id}=REF. In another checkout: git -C ${dir} fetch origin --force tag ${TAG}`)
      console.log(`${id} ${short}${ref ? ` (${ref})` : ''}: ${make(g, rev, path.join(root, id))}`)
      record[id] = rev; fs.writeFileSync(RECORD, JSON.stringify(Object.fromEntries(LIST.filter((q) => record[q.id]).map((q) => [q.id, record[q.id]])), null, 2) + '\n'); continue
    }
    // The tag may only say what is true: the copy on origin/main has to be this version, byte for byte
    const mine = path.join(tmp, `${id}-made`), there = path.join(tmp, 'published'); make(g, rev, mine); unpack(root, 'origin/main', there, id)
    const print = (d) => files(d).sort().map((f) => `${f} ${createHash('sha256').update(fs.readFileSync(path.join(d, f))).digest('hex')}`).join('\n')
    if (print(mine) !== print(path.join(there, id))) throw new Error(`the published copy is not ${short}, so the tag stays where it is`)
    git(dir, 'tag', '-f', '-a', TAG, rev, '-m', `The version on the phone, published with PhoneGames ${git(root, 'log', '-1', '--format=%h', 'origin/main', '--', id).toString().trim()}`)
    console.log(`${id}: ${TAG} is ${short}`)
  } catch (e) { failed++; console.error(`${id} NOT ${mark ? 'MARKED' : 'BUILT'}: ${e.message.split('\n')[0]}`) }
}
if (mark) process.exit(failed ? 1 : 0)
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
process.exit(failed ? 1 : 0)
