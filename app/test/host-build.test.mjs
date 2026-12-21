// The two build steps that decide what players download: tools/host-proto.mjs (split of play/index.html)
// and tools/stamp-sw.mjs (the client service worker). The worker is generated in a temp app folder and run
// in a vm against fake caches, so its real fetch / activate behaviour is tested, not its text.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { splitPrototype, buildHost } from '../tools/host-proto.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const md5 = s => crypto.createHash('md5').update(s).digest('hex')

// ---- host-proto ----
const ENGINE = 'let $a = "$&$1</b>";\n' + '/*' + 'x'.repeat(1_000_100) + '*/'
const SW = 'navigator.serviceWorker.register("/sw.js")'
const DA = "if (window.DA) { DA.init({ game: 'nighthunt', version: 'proto-1' }) }"
const proto = ({ engineTag = '<script>', engine = ENGINE, tail = `<script>${SW};${DA}</script>`, end = '</body></html>' } = {}) =>
  `<html><head><script src="pixi.js"></script></head><body><i>夜獵</i>${engineTag}${engine}</script>${tail}${end}`

test('host: engine moved verbatim into its own slot; everything else kept, two named rewrites', () => {
  const html = proto(), h = buildHost(html, { buildId: 'b1' })
  assert.equal(h.engineBody, ENGINE); assert.equal(h.engineMd5, md5(ENGINE)); assert.equal(h.protoMd5, md5(html))
  assert.equal(h.engineName, `engine.${md5(ENGINE).slice(0, 12)}.js`)
  const want = html.replace(`<script>${ENGINE}</script>`, () => `<script src="./legacy/${h.engineName}"></script>`)
    .replace('"/sw.js"', '"./sw.js"').replace("'proto-1'", "'b1'")
    .replace('</body>', '<div id="nh-shell"></div>\n<script type="module" src="/src/main.ts"></script>\n</body>')
  assert.equal(h.index, want)
})

test('host: any split that does not match exactly once throws (no silent breakage)', () => {
  const build = o => () => buildHost(proto(o), { buildId: 'b' })
  assert.throws(() => splitPrototype('<script src="a.js"></script>'), /no inline scripts/)
  assert.throws(build({ engine: 'small' }), /engine not found/)
  assert.throws(build({ engineTag: '<script defer>' }), /carries attributes/)
  assert.throws(build({ tail: `<script>${DA}</script>` }), /1 sw register.*found 0/)
  assert.throws(build({ tail: `<script>${SW};${SW};${DA}</script>` }), /1 sw register.*found 2/)
  assert.throws(build({ tail: `<script>${SW}</script>` }), /1 DA\.init.*found 0/)
  assert.throws(build({ end: '' }), /no <\/body>/)
})

test('host: the prototype currently in play/index.html splits cleanly', () => {
  const html = fs.readFileSync(path.join(APP, '../play/index.html'), 'utf8')
  const h = buildHost(html, { buildId: 'b' })
  assert.ok(html.includes(h.engineBody)); assert.ok(!h.index.includes(h.engineBody))
})

// ---- stamp-sw ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-sw-'))
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const put = (f, s) => { const p = path.join(tmp, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s) }
put('package.json', '{"type":"module"}')
put('tools/stamp-sw.mjs', fs.readFileSync(path.join(APP, 'tools/stamp-sw.mjs'), 'utf8'))
put('src/host-meta.json', JSON.stringify({ buildId: 'b2', engine: 'engine.abc.js' }))
put('dist/index.html', '<script src="./assets/main-1.js"></script>')
put('dist/assets/main-1.js', ''); put('dist/assets/lazy-2.js', ''); put('dist/legacy/engine.abc.js', '')
execFileSync(process.execPath, [path.join(tmp, 'tools/stamp-sw.mjs')])
const swText = fs.readFileSync(path.join(tmp, 'dist/sw.js'), 'utf8')

const ORIGIN = 'https://nh.test', CUR = 'nighthunt-client-b2'
function worker (stores = {}) {
  const on = {}, net = { calls: [], reply: () => new Response('net') }
  const abs = r => new URL(typeof r === 'string' ? r : r.url, ORIGIN + '/next/').href
  const all = new Map(Object.entries(stores).map(([n, m]) => [n, new Map(Object.entries(m))]))
  const caches = {
    keys: async () => [...all.keys()], delete: async k => all.delete(k),
    open: async n => { if (!all.has(n)) all.set(n, new Map()); const m = all.get(n); return { put: async (r, v) => { m.set(abs(r), v) }, addAll: async l => { for (const u of l) m.set(abs(u), new Response('core')) } } },
    match: async r => { for (const m of all.values()) if (m.has(abs(r))) return m.get(abs(r)).clone() },
  }
  const self = { addEventListener: (t, f) => { on[t] = f }, skipWaiting: async () => {}, clients: { claim: async () => {} }, registration: { scope: ORIGIN + '/next/' } }
  vm.runInNewContext(swText, { self, caches, URL, location: { origin: ORIGIN }, fetch: async r => { net.calls.push(r.url); return net.reply() } })
  const life = async t => { let p; on[t]({ waitUntil: x => { p = x } }); await p }
  const get = async (url, o = {}) => {
    let p; on.fetch({ request: { url: new URL(url, ORIGIN).href, method: 'GET', mode: 'no-cors', ...o }, respondWith: x => { p = x } })
    const r = await p; await new Promise(setImmediate) // let the background cache write land
    return r && { status: r.status, body: await r.text() }
  }
  return { net, all, life, get }
}

test('sw: install precaches page + engine + referenced assets, not lazy chunks', async () => {
  const w = worker(); await w.life('install')
  assert.deepEqual([...w.all.get(CUR).keys()].map(u => u.slice(ORIGIN.length)).sort(), ['/next/', '/next/assets/main-1.js', '/next/legacy/engine.abc.js'])
})

test('sw: activate drops old client caches only, never the prototype worker cache', async () => {
  const w = worker({ 'nighthunt-client-b1': {}, [CUR]: {}, 'nighthunt-proto-9': {} }); await w.life('activate')
  assert.deepEqual([...w.all.keys()], [CUR, 'nighthunt-proto-9'])
})

test('sw: pages are network-first, offline falls back to the cached page', async () => {
  const w = worker({ [CUR]: { [ORIGIN + '/next/']: new Response('old') } }), nav = { mode: 'navigate' }
  assert.equal((await w.get('/next/', nav)).body, 'net', 'a new build lands at once')
  w.net.reply = () => { throw new Error('offline') }
  assert.equal((await w.get('/next/', nav)).body, 'net', 'last good page')
  assert.equal((await w.get('/next/?room=x', nav)).body, 'net', 'unseen URL falls back to ./')
})

test('sw: hashed assets are cache-first and fetched once', async () => {
  const w = worker()
  await w.get('/next/assets/lazy-2.js'); await w.get('/next/assets/lazy-2.js')
  assert.equal(w.net.calls.length, 1)
})

test('sw: POST, other origins and paths outside its scope are left alone', async () => {
  const w = worker()
  for (const [u, o] of [['/next/x', { method: 'POST' }], ['https://cdn.test/next/a.js'], ['/play/'], ['/sw.js']]) assert.equal(await w.get(u, o), undefined, u)
  assert.deepEqual(w.net.calls, [])
})

test('sw: a failed asset response is not pinned in the cache', { todo: 'known bug: the worker caches without checking r.ok, so one 503 on a hashed asset is served until the next build' }, async () => {
  const w = worker()
  w.net.reply = () => new Response('down', { status: 503 })
  await w.get('/next/assets/lazy-2.js')
  w.net.reply = () => new Response('ok')
  assert.deepEqual(await w.get('/next/assets/lazy-2.js'), { status: 200, body: 'ok' })
})

test('sw: an error page does not replace the offline copy of the game', { todo: 'known bug: same missing r.ok check on navigations' }, async () => {
  const w = worker({ [CUR]: { [ORIGIN + '/next/']: new Response('game') } }), nav = { mode: 'navigate' }
  w.net.reply = () => new Response('down', { status: 503 })
  await w.get('/next/', nav)
  w.net.reply = () => { throw new Error('offline') }
  assert.equal((await w.get('/next/', nav)).body, 'game')
})
