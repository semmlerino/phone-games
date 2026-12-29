// Kills Chrome's graphics process in the middle of every game, as a phone short of memory does, and looks which pictures are gone for good.
//   bash ../SteelTalon/tools/headless.sh node tools/lost.mjs [game=/path/to/another/build.html ...]
import http from 'node:http'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { GAMES, screenOf, tapOf } from './games.mjs'
const { chromium } = await import(process.env.PLAYWRIGHT || `${process.env.HOME}/.local/lib/node_modules/playwright/index.mjs`)
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'out'), other = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' }
fs.mkdirSync(out, { recursive: true })
const server = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'
  const id = path.basename(path.dirname(f)); if (f.endsWith('index.html') && other[id]) f = other[id]
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(e ? '' : b) })
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
let bad = 0
const say = (ok, text) => { console.log(ok ? 'ok  ' : 'FAIL', text); if (!ok) bad++ }
const lose = async (g) => {
  const { id } = g
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-gpu-process-crash-limit'] })
  try {
    const viewport = screenOf(g), context = await browser.newContext({ viewport, screen: viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), page = await context.newPage(), errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(() => {
      window.pictures = []; window.gone = new Set(); window.redrawn = new Set() // redrawn: painted since the loss
      const make = document.createElement.bind(document), P = CanvasRenderingContext2D.prototype, watch = (e) => { window.pictures.push(e); e.addEventListener('contextlost', () => window.gone.add(e)) }
      document.createElement = (n, ...q) => { const e = make(n, ...q); if (n === 'canvas') watch(e); return e }
      addEventListener('DOMContentLoaded', () => document.querySelectorAll('canvas').forEach(watch))
      for (const k of ['drawImage', 'fillRect', 'fill', 'stroke', 'putImageData', 'fillText']) { const f = P[k]; P[k] = function (...q) { if (window.gone.has(this.canvas) && !this.isContextLost()) window.redrawn.add(this.canvas); if (k === 'drawImage' && window.gone.size && window.gone.has(q[0]) && !window.redrawn.has(q[0])) (window.blank ||= new Set()).add(q[0]); return f.apply(this, q) } }
    })
    await page.goto(`http://127.0.0.1:${server.address().port}/${id}/`); await page.waitForTimeout(2000)
    if (g.press) await page.locator(g.press).dispatchEvent('click'); else { const [x, y] = tapOf(g); await page.touchscreen.tap(x, y); await page.waitForTimeout(700); await page.touchscreen.tap(x, y + 50) }
    // lost at the title or while something is told, the pictures of the game itself would not have been tried
    const plays = g.plays || g.started; for (let n = 0; g.plays && n < 30 && !(await page.evaluate(plays)); n++) { await page.waitForTimeout(700); await page.touchscreen.tap(...tapOf(g)) }
    await page.waitForTimeout(3000); await page.screenshot({ path: `${out}/${id}-lost-1.png` }); if (plays) say(await page.evaluate(plays), `${id}: is being played when it happens`)
    const gpuSession = await browser.newBrowserCDPSession()
    // Suppress only the deliberate dump. Chrome's replacement GPU keeps its normal limits.
    if (process.platform === 'linux' && fs.existsSync('/usr/bin/prlimit')) {
      const { processInfo } = await gpuSession.send('SystemInfo.getProcessInfo')
      const gpu = processInfo.filter(p => p.type === 'GPU')
      if (gpu.length !== 1 || !(gpu[0].id > 0)) throw new Error('Expected one Chrome GPU process')
      execFileSync('/usr/bin/prlimit', ['--pid', String(gpu[0].id), '--core=0:0'])
    }
    await gpuSession.send('Browser.crashGpuProcess').catch(() => {})
    await page.waitForFunction(() => window.gone.size > 0, null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(2000)
    await page.evaluate(() => { window.blank = null }); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${id}-lost-2.png` }) // the moment itself does not count, only what stays
    const n = await page.evaluate(() => ({ all: window.pictures.length, gone: window.gone.size, blank: window.blank?.size || 0 }))
    say(n.gone > 0, `${id}: the graphics process was killed (${n.gone} of ${n.all} canvases hit)`)
    say(!n.blank, `${id}: draws nothing that was lost and not painted again (${n.blank})`); say(!errors.length, `${id}: no errors ${errors.slice(0, 2)}`)
  } catch (e) { say(false, `${id}: ${e.message.slice(0, 300)}`) } finally { await browser.close() }
}
// Four at a time: every game draws in software here, and with eight at once some had not painted again when they were looked at
const todo = [...GAMES]; await Promise.all([1, 2, 3, 4].map(async () => { while (todo.length) await lose(todo.shift()) }))
server.close(); process.exit(bad ? 1 : 0)
