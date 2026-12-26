// Brings a new version of one game to the phone page, in two steps:
//   node tools/publish.mjs orbit=REF                          builds it in a copy, runs both checks there, shows what would go out. Sends nothing and changes nothing here.
//   node tools/publish.mjs --send orbit=REF "What is new"     after the owner's yes: sends exactly that, waits until it is live, checks it there, moves the tag
// Broken off, the second can be run again: it goes on where it stopped.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
const root = path.resolve(import.meta.dirname, '..'), games = path.resolve(process.env.GAMES || path.join(root, '..'))
const PAGE = process.env.PAGE || 'https://semmlerino.github.io/phone-games/', WAIT = +(process.env.LIVE_WAIT || 300), SHOWN = path.join(root, 'out', 'shown.json')
const stop = (why) => { console.error(`STOPPED: ${why}`); process.exit(1) }
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim()
const argv = process.argv.slice(2), send = argv[0] === '--send' && !!argv.shift(), [id, ...r] = (argv[0] || '').split('='), ref = r.join('='), message = argv[1]
if (!id || !ref || argv.length > 2 || (send && !message)) { console.error('One game at a time, with its version: node tools/publish.mjs orbit=REF, then node tools/publish.mjs --send orbit=REF "What is new"'); process.exit(2) }
const from = fs.readFileSync(path.join(root, 'tools/build.mjs'), 'utf8').match(new RegExp(`id: '${id}'.*?from: '(\\w+)'`))?.[1]; if (!from) stop(`tools/build.mjs has no game ${id}`)
const game = path.join(games, from), rev = git(game, 'rev-parse', '--verify', `${ref}^{commit}`), short = rev.slice(0, 7), MINE = [id, 'versions.json', 'index.html']
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-publish-')); process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }))
const at = send ? root : path.join(tmp, 'PhoneGames') // where it is built: building empties the game's folder first
const node = (...a) => spawnSync(process.execPath, a, { cwd: at, stdio: 'inherit', env: { ...process.env, GAMES: games } }).status === 0
const quiet = (name, ...a) => { // a browser check, without a window; what it said is in out/
  const q = spawnSync(path.join(root, '../tools/quiet.sh'), [process.execPath, ...a], { cwd: at, encoding: 'utf8', maxBuffer: 1e9, env: { GPU_LOCK_WAIT: '900', ...process.env } }), said = q.stdout + q.stderr
  fs.writeFileSync(path.join(root, 'out', `${name}.txt`), said); console.log(`${q.status === 0 ? 'pass' : 'FAIL'}  ${name}: ${(said.match(/^ok /gm) || []).length} ok`)
  if (q.status !== 0) console.log(said.split('\n').filter((l) => !l.startsWith('ok ')).slice(0, 12).join('\n')); return q.status === 0
}
fs.mkdirSync(path.join(root, 'out'), { recursive: true })
if (git(root, 'branch', '--show-current') !== 'main') stop('this folder is not on main')
git(root, 'fetch', '-q', 'origin'); if (git(root, 'rev-list', 'HEAD..origin/main')) stop('origin/main has commits that are not here')
const other = git(root, 'status', '--porcelain', '-uall', '--', '.', ...MINE.map((f) => `:!${f}`)); if (other) stop(`there are other changes here:\n${other}`)
// The game's files as they lie in a folder, and a fingerprint of them
const print = (dir) => {
  const files = [...git(dir, 'ls-files', '-co', '--exclude-standard', '--', id).split('\n').filter((f) => fs.existsSync(path.join(dir, f))), 'index.html', 'versions.json']
  return { files, key: createHash('sha256').update(files.map((f) => `${f} ${createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')}`).join('\n')).digest('hex') }
}
const shown = fs.existsSync(SHOWN) ? JSON.parse(fs.readFileSync(SHOWN, 'utf8')) : {}, lies = git(root, 'status', '--porcelain', '-uall', '--', ...MINE)
if (lies && print(root).key !== shown.key) stop(`there is work here that is in no commit, and sending would build over it:\n${lies}`) // the same as shown: a sending that broke off
if (send && shown.rev !== rev) stop(`this is not what was checked and shown last. First: node tools/publish.mjs ${id}=${short}`)
if (!send) execFileSync('git', ['clone', '-q', root, at])
if (!node('tools/build.mjs', `${id}=${rev}`)) process.exit(1)
const { files, key } = print(at)
const waiting = () => git(root, 'log', '--format=%h %an: %s', 'origin/main..HEAD')

if (!send) {
  const name = execFileSync('git', ['config', '--global', 'user.name']).toString().trim().split(' ')[0], secret = [os.homedir(), '.ts.net', name].filter(Boolean)
  for (const f of files) for (const s of secret) if (fs.readFileSync(path.join(at, f), 'latin1').toLowerCase().includes(s.toLowerCase())) stop(`${f} holds something private (${s === name ? 'a name' : s})`)
  const good = [quiet('check', 'tools/check.mjs'), quiet('lost', 'tools/lost.mjs')].every(Boolean); if (!good) stop('a check failed, nothing was sent')
  fs.writeFileSync(SHOWN, JSON.stringify({ id, rev, key, waiting: waiting() }))
  const before = git(game, 'tag', '-l', 'on-phone')
  console.log(before ? `\nNew in ${from} since the version on the phone:\n${git(game, 'log', '--format=  %h %s', `on-phone..${rev}`) || '  nothing'}` : `\n${from} goes on the phone for the first time`)
  console.log(`Goes out: the ${id} folder built from ${short}${waiting() ? `, and these commits that wait here already:\n${waiting().replace(/^/gm, '  ')}` : ''}`)
  console.log(`Nothing was sent. After the yes: node tools/publish.mjs --send ${id}=${short} "What is new"`); process.exit(0)
}
if (shown.key !== key) stop(`built again, ${id} is not what was checked and shown. Look at git status here`)
if (git(root, 'status', '--porcelain', '--', ...MINE)) {
  if (waiting() !== shown.waiting) stop(`other commits wait here than were shown:\n${waiting()}`)
  git(root, 'add', '--', ...MINE); git(root, 'commit', '-q', '-m', message, '--', ...MINE); fs.writeFileSync(SHOWN, JSON.stringify({ ...shown, waiting: waiting() }))
} else if (waiting() && waiting() !== shown.waiting) stop(`other commits wait here than were shown:\n${waiting()}`)
if (waiting()) { console.log(`sending:\n${waiting().replace(/^/gm, '  ')}`); git(root, 'push', '-q', 'origin', 'main') }
const same = async (f) => { try { const a = await fetch(`${PAGE}${f}?${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(20000) }); return a.ok && Buffer.from(await a.arrayBuffer()).equals(fs.readFileSync(path.join(root, f))) } catch { return false } }
const t0 = Date.now(); let left = files
while ((left = (await Promise.all(left.map(async (f) => ((await same(f)) ? null : f)))).filter(Boolean)).length) {
  if (Date.now() - t0 > WAIT * 1000) stop(`sent, but after ${WAIT} s the page still has another ${left[0]}. The tag stays. Run the same again later`)
  await new Promise((ok) => setTimeout(ok, 3000))
}
console.log(`live after ${Math.round((Date.now() - t0) / 1000)} s: all ${files.length} files are the checked ones`)
if (!quiet('live', 'tools/check.mjs', PAGE)) stop('it is live, but the check there failed. The tag stays')
if (!node('tools/build.mjs', '--mark', `${id}=${rev}`)) stop('the tag was not moved')
if (git(game, 'remote').split('\n').includes('origin')) { git(game, 'push', '-q', '--force', 'origin', 'on-phone'); console.log(`${from}: the tag is on GitHub too`) } else console.log(`${from} has no copy outside this computer`)
console.log(`PUBLISHED: ${id} ${short}`)
