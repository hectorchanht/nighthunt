// Live-verify a deployed client:  node tools/live-verify.mjs https://svelte-mvp.nighthunt.pages.dev/next/ [shot.png]
// Fails (exit 1) unless: build.json engine = engine in local play/index.html; the served engine bytes hash to it;
// sw.js carries the build's cache name; in headless Chrome the page boots the Svelte shell over the engine
// (window.__nhClient.shell, normalizeSave defined, native settlement hooked), the Pixi v8 probe draws, the client worker registers in
// its own scope, and no uncaught page error fires.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { openPage } from './cdp.mjs'
import { splitPrototype } from './host-proto.mjs'
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const base = new URL(process.argv[2])
const md5 = b => crypto.createHash('md5').update(b).digest('hex')
const fail = []
const want = md5(splitPrototype(fs.readFileSync(path.join(APP, '../play/index.html'), 'utf8')).engine.body)
const get = async p => { const r = await fetch(new URL(p, base), { cache: 'no-store' }); if (!r.ok) throw new Error(p + ' → HTTP ' + r.status); return r }
const build = await (await get('build.json')).json()
if (build.engineMd5 !== want) fail.push('build.json engine ' + build.engineMd5 + ' ≠ local ' + want)
const eng = Buffer.from(await (await get('legacy/' + build.engine)).arrayBuffer())
if (md5(eng) !== build.engineMd5) fail.push('served engine bytes md5 ' + md5(eng) + ' ≠ ' + build.engineMd5)
const sw = await (await get('sw.js')).text()
if (!sw.includes('nighthunt-client-' + build.buildId)) fail.push('sw.js cache name is not this build')
const page = await openPage(new URL('?nhdebug=1', base).href)
let c = null
try {
  await page.waitFor('window.__nhClient && window.__nhClient.world && typeof normalizeSave === "function"', 120000)
  c = JSON.parse(await page.evaluate('JSON.stringify(window.__nhClient)'))
  await page.waitFor('navigator.serviceWorker && navigator.serviceWorker.controller !== undefined', 5000)
  const scope = await page.evaluate('navigator.serviceWorker.getRegistration().then(r => r ? r.scope : null)', { awaitPromise: true })
  if (c.shell !== 'svelte') fail.push('no Svelte shell')
  if (c.build !== build.buildId) fail.push('page build ' + c.build + ' ≠ build.json ' + build.buildId)
  if (!c.world || c.world.kind === 'none') fail.push('Pixi v8 probe drew nothing')
  if (!c.settlement || !c.settlement.native) fail.push('native settlement not hooked: ' + (c.settlement && c.settlement.reason))
  if (!scope || !scope.startsWith(base.href)) fail.push('client worker scope ' + scope + ' (want ' + base.href + ')')
  if (page.errors.length) fail.push('page errors: ' + page.errors.slice(0, 3).join(' | '))
  if (process.argv[3]) await page.screenshot(process.argv[3])
  console.log(JSON.stringify({ url: base.href, build: build.buildId, engineMd5: build.engineMd5, engineRenderer: c.engineRenderer, world: c.world?.kind, settlement: c.settlement?.native ? 'native' : 'engine', swScope: scope, pageErrors: page.errors.length }, null, 1))
} catch (e) { fail.push(String(e.message || e)) } finally { await page.close() }
if (fail.length) { console.error('live-verify: RED\n- ' + fail.join('\n- ')); process.exit(1) }
console.log('live-verify: green')
process.exit(0)
