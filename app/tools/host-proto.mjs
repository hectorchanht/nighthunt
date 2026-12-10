// Strangler host (step c–e, decision 2026-12-07): the Svelte + Vite client hosts the prototype
// engine VERBATIM, generated from ../play/index.html on every build, so prototype waves keep
// flowing with one owner per fact (the prototype) and no fork.
//
//   node tools/host-proto.mjs            write index.html + src/host-meta.json + public/legacy/engine.<md5>.js
//   node tools/host-proto.mjs --check    exit 1 if the generated host would differ from what is on disk
//
// Split of play/index.html:
//   head (styles, meta, fonts) + body markup + Pixi v7 CDN tag  → index.html (generated, gitignored), byte-identical
//   the inline engine <script> (the big one)                    → public/legacy/engine.<md5>.js, byte-identical,
//                                                                  loaded as a classic <script src> in the same slot
//                                                                  (same execution order, same global scope)
//   trailing small scripts                                      → kept inline, with two named rewrites:
//       sw register "/sw.js"  → "./sw.js"   (client has its own scope-limited worker, see tools/stamp-sw.mjs)
//       DA.init version       → client build id (preview analytics must not read as the prototype build)
// Then the Svelte shell entry (#nh-shell + /src/main.ts) is appended before </body>.
// Any split that does not find exactly what it expects throws: no silent breakage.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const md5 = b => crypto.createHash('md5').update(b).digest('hex')

export function splitPrototype(html) {
  const scripts = []
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/g
  let m
  while ((m = re.exec(html))) scripts.push({ start: m.index, end: re.lastIndex, attrs: m[1], body: m[2] })
  const inline = scripts.filter(s => !/\bsrc=/.test(s.attrs))
  if (!inline.length) throw new Error('host: no inline scripts in play/index.html')
  const engine = inline.reduce((a, b) => (b.body.length > a.body.length ? b : a))
  if (engine.body.length < 1_000_000) throw new Error('host: largest inline script is ' + engine.body.length + ' bytes — engine not found')
  if (engine.attrs.trim()) throw new Error('host: engine <script> carries attributes (' + engine.attrs + ') — split rules need review')
  return { engine, scripts }
}

export function buildHost(html, { buildId }) {
  const { engine } = splitPrototype(html)
  const engineName = 'engine.' + md5(engine.body).slice(0, 12) + '.js'
  let before = html.slice(0, engine.start)
  let after = html.slice(engine.end)

  const swRe = /navigator\.serviceWorker\.register\("\/sw\.js"\)/g
  const swHits = after.match(swRe) || []
  if (swHits.length !== 1) throw new Error('host: expected 1 sw register("/sw.js") after the engine, found ' + swHits.length)
  after = after.replace(swRe, 'navigator.serviceWorker.register("./sw.js")')

  const daRe = /if \(window\.DA\) \{ DA\.init\(\{ game: 'nighthunt', version: '[^']*' \}\)/g
  const daHits = after.match(daRe) || []
  if (daHits.length !== 1) throw new Error('host: expected 1 DA.init(...) after the engine, found ' + daHits.length)
  after = after.replace(daRe, `if (window.DA) { DA.init({ game: 'nighthunt', version: '${buildId}' })`)

  const bodyClose = after.lastIndexOf('</body>')
  if (bodyClose < 0) throw new Error('host: no </body>')
  const shell = '<div id="nh-shell"></div>\n<script type="module" src="/src/main.ts"></script>\n'
  after = after.slice(0, bodyClose) + shell + after.slice(bodyClose)

  const index = before + `<script src="./legacy/${engineName}"></script>` + after
  return { index, engineName, engineBody: engine.body, engineMd5: md5(engine.body), protoMd5: md5(html) }
}

// Build id = cache version: UTC minute + engine md5 prefix, so every deploy busts the client cache.
export function hostFiles({ buildId = process.env.NH_BUILD_ID } = {}) {
  const html = fs.readFileSync(path.join(REPO, 'play/index.html'), 'utf8')
  if (!buildId) { const e = splitPrototype(html).engine.body; buildId = 'nighthunt-svelte-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12) + '-' + md5(e).slice(0, 8) }
  const h = buildHost(html, { buildId })
  const meta = { buildId, protoMd5: h.protoMd5, engineMd5: h.engineMd5, engine: h.engineName }
  return {
    meta,
    files: {
      'index.html': h.index,
      ['public/legacy/' + h.engineName]: h.engineBody,
      'src/host-meta.json': JSON.stringify(meta, null, 1) + '\n',
    },
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { meta, files } = hostFiles()
  if (process.argv.includes('--check')) {
    const stale = Object.entries(files).filter(([f, b]) => !fs.existsSync(path.join(APP, f)) || fs.readFileSync(path.join(APP, f), 'utf8') !== b)
    if (stale.length) { console.error('host: stale ' + stale.map(([f]) => f).join(', ')); process.exit(1) }
    console.log('host ok — ' + JSON.stringify(meta))
  } else {
    fs.rmSync(path.join(APP, 'public/legacy'), { recursive: true, force: true })
    for (const [f, b] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(APP, f)), { recursive: true }); fs.writeFileSync(path.join(APP, f), b) }
    console.log('host written — ' + JSON.stringify(meta))
  }
}
