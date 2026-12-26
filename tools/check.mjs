// Opens every game as a Pixel-sized phone, then again with the server gone, and asks Chrome whether it can be installed.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const { chromium } = await import(process.env.PLAYWRIGHT || `${process.env.HOME}/.local/lib/node_modules/playwright/index.mjs`)
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'out')
const LIVE = process.argv[2] // a web address to check instead of this folder
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
fs.mkdirSync(out, { recursive: true })
let update = false // when true, the server hands out a newer Sunset Shift
const newer = (f, b) => (!update || !f.includes('/sunset/') ? b : f.endsWith('index.html') ? String(b).replace('<title>', '<title>NEW ') : f.endsWith('sw.js') ? String(b).replace(/(CACHE = NAME \+ ')/, '$1new') : b)
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/phone-games/, '')); if (f.endsWith('/')) f += 'index.html'
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(e ? '' : newer(f, b)) })
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const url = LIVE || `http://127.0.0.1:${server.address().port}/phone-games/`
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
let bad = 0
const ids = []
const say = (ok, text) => { console.log(ok ? 'ok  ' : 'FAIL', text); if (!ok) bad++ }
const GAMES = ['moth', 'line', 'sunset', 'neon', 'talon', 'orbit', 'friend']
const START = { friend: async (p) => { await p.touchscreen.tap(450, 200); await p.waitForFunction(() => window.__game?.game.mode === 'table') }, orbit: async (p) => { await p.touchscreen.tap(450, 200); await p.waitForFunction(() => window.__game.ui.started && !window.__game.ui.paused) }, talon: async (p) => { await p.touchscreen.tap(206, 330); await p.waitForFunction(() => window.talon.state === 'play') }, neon: async (p) => { await p.touchscreen.tap(450, 200); await p.waitForFunction(() => window.NR.state === 'run') }, moth: async (p) => { await p.locator('#begin').tap(); await p.waitForFunction(() => document.querySelector('#layout').dataset.mode !== 'cover') } }
await Promise.all(GAMES.map(async (id) => {
  const up = id === 'moth' || id === 'talon', context = await browser.newContext({ viewport: up ? { width: 412, height: 915 } : { width: 915, height: 412 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2.625 })
  try {
    const page = await context.newPage(), errors = []
    page.on('pageerror', (e) => errors.push(e.message)); page.on('requestfailed', (r) => errors.push('failed ' + r.url()))
    await page.goto(url + id + '/install.html'); await page.evaluate(() => navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller || new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok))))
    const cdp = await context.newCDPSession(page), manifest = await cdp.send('Page.getAppManifest'), { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
    ids.push((await cdp.send('Page.getAppId')).appId)
    const why = installabilityErrors.map((e) => e.errorId).filter((e) => e !== 'in-incognito') // the test browser is always incognito
    say(!manifest.errors.length && !why.length, `${id}: installable ${why} ${manifest.errors.map((e) => e.message)}`)
    await page.screenshot({ path: `${out}/${id}-install.png` })
    await context.setOffline(true)
    const cached = []; page.on('response', (r) => { if (!r.fromServiceWorker()) cached.push(r.url()) })
    await page.goto(url + id + '/'); await page.waitForTimeout(1500); await START[id]?.(page); await page.waitForTimeout(700)
    await page.screenshot({ path: `${out}/${id}-offline.png` })
    say(!errors.length && !cached.length, `${id}: opens and starts with no internet ${errors.slice(0, 3)} ${cached.slice(0, 3)}`)
  } catch (e) { say(false, `${id}: ${e.message.slice(0, 300)}`) } finally { await context.close() }
}))
// Installed, the bars are gone already: asking for the full screen again would only bring up Chrome's "Drag from top and swipe…" each time. In a tab it is asked for.
await Promise.all(['neon', 'talon', 'orbit', 'friend'].flatMap((id) => [true, false].map(async (installed) => {
  const context = await browser.newContext({ viewport: id === 'talon' ? { width: 412, height: 915 } : { width: 915, height: 412 }, hasTouch: true, isMobile: true }), page = await context.newPage()
  try {
    await page.addInitScript((app) => { // a test browser cannot be the installed app, so it says it is
      window.asked = 0; const ask = Element.prototype.requestFullscreen; Element.prototype.requestFullscreen = function (...q) { window.asked++; return ask.apply(this, q) }
      const media = window.matchMedia.bind(window); if (app) window.matchMedia = (q) => (q.includes('display-mode') ? { matches: q.includes('fullscreen') } : media(q))
    }, installed)
    await page.goto(url + id + '/'); await page.waitForTimeout(1200); await START[id](page); for (let i = 0; i < 4; i++) { await page.touchscreen.tap(200, 300); await page.waitForTimeout(120) }
    const asked = await page.evaluate(() => window.asked); say(installed ? asked === 0 : asked === 1, `${id}: ${installed ? 'installed, never asks for the full screen' : 'in a tab, asks for it once'} (${asked})`)
  } catch (e) { say(false, `${id}: ${e.message.slice(0, 300)}`) } finally { await context.close() }
})))
if (!LIVE) { // a phone that has the old version meets a new one
  const context = await browser.newContext(), page = await context.newPage(), game = url + 'sunset/'
  await page.goto(game); await page.evaluate(() => navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller || new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok))))
  update = true
  const seen = []
  await page.goto(game); seen.push(await page.title())
  const swapped = () => page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('phone-games-sunset-')).every((n) => n.includes('-new')))
  for (let i = 0; i < 40 && !(await swapped()); i++) await page.waitForTimeout(250)
  await context.setOffline(true); await page.goto(game); seen.push(await page.title())
  say(!seen[0].startsWith('NEW') && seen[1].startsWith('NEW'), `an update is fetched on one opening and shown on the next, even offline: ${seen.join(' | ')}`)
  await context.close(); update = false
}
const p = await browser.newPage({ viewport: { width: 412, height: 915 } }); await p.goto(url); await p.waitForLoadState('networkidle'); await p.screenshot({ path: `${out}/index.png` })
say((await p.locator('a img').evaluateAll((a) => a.filter((i) => i.naturalWidth === 512).length)) === GAMES.length, 'front page: every game with its icon')
say(new Set(ids).size === GAMES.length, `each game is an app of its own ${ids}`)
await browser.close(); server.close(); process.exit(bad ? 1 : 0)
