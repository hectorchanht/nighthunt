// Data layer + harness baseline extractor (MVP step a/b).
//
//   node tools/extract-proto.mjs          regenerate src/core/proto.gen.js + fixtures from ../play/index.html
//   node tools/extract-proto.mjs --check  regenerate in memory and fail if anything differs (drift gate)
//
// Source of truth = the prototype single file at ../play/index.html (the live deploy bytes on main).
// Nothing is retyped: every data table and the pure save/audit functions are copied VERBATIM as source
// text (acorn statement ranges), trial-evaluated in a browserless VM, and the survivors are emitted as
// one ES module. The oracle is the prototype itself running in headless Chrome: each exported value is
// canonically serialized there and hashed, and the Node-evaluated module must hash identically.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import vm from 'node:vm'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as acorn from 'acorn'
import { canonSerialize, fnv } from '../src/core/canon.js'
import { openPage } from './cdp.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const PROTO = path.join(REPO, 'play/index.html')
const CHECK = process.argv.includes('--check')
const OUT_GEN = path.join(APP, 'src/core/proto.gen.js')
const OUT_DTS = path.join(APP, 'src/core/proto.gen.d.ts')
const FIX = path.join(APP, 'fixtures')

// Pure functions the MVP needs from the prototype (full call-time closure is pulled in with them).
const FN_ROOTS = ['defaultSave', 'normalizeSave', 'num', 'computeAxes', 'clampAxis', 'coreAudit']
// Host/browser names: a statement touching one of these at evaluation time is engine/UI, not data.
const HOST = new Set(['document', 'window', 'localStorage', 'sessionStorage', 'navigator', 'location', 'PIXI', 'performance',
  'requestAnimationFrame', 'cancelAnimationFrame', 'Image', 'AudioContext', 'webkitAudioContext', 'matchMedia', 'devicePixelRatio',
  'innerWidth', 'innerHeight', 'screen', 'history', 'fetch', 'Audio', 'OffscreenCanvas', 'getComputedStyle', 'DA', 'alert', 'confirm', 'prompt'])

const html = fs.readFileSync(PROTO, 'utf8')
const protoMd5 = crypto.createHash('md5').update(fs.readFileSync(PROTO)).digest('hex')
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])
const main = scripts.reduce((a, b) => (b.length > a.length ? b : a), '')
const ast = acorn.parse(main, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true })

// ---- per-statement facts -------------------------------------------------------------------------
function patternNames (p, out) {
  if (!p) return out
  if (p.type === 'Identifier') out.push(p.name)
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => patternNames(q.type === 'RestElement' ? q.argument : q.value, out))
  else if (p.type === 'ArrayPattern') p.elements.forEach(q => patternNames(q, out))
  else if (p.type === 'AssignmentPattern') patternNames(p.left, out)
  else if (p.type === 'RestElement') patternNames(p.argument, out)
  return out
}
const FN_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'])
// refs(node) → { now: Set (evaluated immediately), later: Set (inside function bodies) }
function refs (root) {
  const now = new Set(); const later = new Set()
  function visit (n, parent, key, inFn) {
    if (!n || typeof n.type !== 'string') return
    if (n.type === 'Identifier') {
      if (parent && parent.type === 'MemberExpression' && key === 'property' && !parent.computed) return
      if (parent && (parent.type === 'Property' || parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') && key === 'key' && !parent.computed) return
      if (parent && (parent.type === 'LabeledStatement' || parent.type === 'BreakStatement' || parent.type === 'ContinueStatement')) return
      ;(inFn ? later : now).add(n.name); return
    }
    const fn = inFn || (FN_TYPES.has(n.type) && n !== root)
    for (const k of Object.keys(n)) {
      if (k === 'type' || k === 'start' || k === 'end') continue
      const c = n[k]
      if (Array.isArray(c)) c.forEach(x => visit(x, n, k, fn))
      else if (c && typeof c.type === 'string') visit(c, n, k, fn)
    }
  }
  if (root.type === 'FunctionDeclaration') { visit(root.body, root, 'body', true); root.params.forEach(p => visit(p, root, 'params', true)) } else visit(root, null, null, false)
  return { now, later }
}
const stmts = ast.body.map((s, i) => {
  let names = []; let kind = 'stmt'
  if (s.type === 'FunctionDeclaration') { names = [s.id.name]; kind = 'function' } else if (s.type === 'ClassDeclaration') { names = [s.id.name]; kind = 'class' } else if (s.type === 'VariableDeclaration') { kind = s.kind; s.declarations.forEach(d => patternNames(d.id, names)) }
  const r = refs(s)
  return { i, s, kind, names, src: main.slice(s.start, s.end), now: r.now, later: r.later }
})
const declOf = new Map()
for (const st of stmts) for (const n of st.names) if (!declOf.has(n)) declOf.set(n, st)

// ---- closure --------------------------------------------------------------------------------------
const include = new Set()
const queue = []
const want = (st, full) => { const key = st.i + (full ? 'F' : 'D'); if (include.has(key)) return; include.add(key); include.add(st.i); queue.push([st, full]) }
for (const st of stmts) if (st.kind === 'const' && st.names.some(n => /^[A-Z][A-Z0-9_]*$/.test(n))) want(st, false)
for (const n of FN_ROOTS) { const st = declOf.get(n); if (!st) throw new Error('prototype lost function ' + n); want(st, true) }
while (queue.length) {
  const [st, full] = queue.shift()
  // eval-time refs are always needed; a function reached from an eval-time ref may be called while
  // loading, so its whole call-time closure comes too. Call-time refs are followed only for FN_ROOTS.
  const deps = new Set(st.now); if (full) st.later.forEach(x => deps.add(x))
  for (const d of deps) { const ds = declOf.get(d); if (ds && ds !== st) want(ds, ds.kind === 'function' ? true : full) }
}
// side-effect statements that only touch included names (e.g. ENEMIES[k].element = … loops)
const includedNames = () => new Set(stmts.filter(st => include.has(st.i)).flatMap(st => st.names))
// Derive passes (WMETA → WEAPONS.cls/element…, MONSTER_CORE.axes/traits/named) call helpers that are not
// data themselves: pull those helpers' full call-time closure in too, so the port runs the same passes.
const drain = () => { while (queue.length) {
  const [st, full] = queue.shift()
  const deps = new Set(st.now); if (full) st.later.forEach(x => deps.add(x))
  for (const d of deps) { const ds = declOf.get(d); if (ds && ds !== st) want(ds, ds.kind === 'function' ? true : full) }
} }
for (let pass = 0; pass < 6; pass++) {
  const have = includedNames(); let added = 0
  for (const st of stmts) {
    if (include.has(st.i) || st.kind !== 'stmt') continue
    const all = [...st.now, ...st.later]
    if (!all.some(n => have.has(n) && /^[A-Z]/.test(n))) continue
    if (all.some(n => HOST.has(n))) continue
    // only data-shaping passes: every top-level write target must be an included UPPERCASE table
    const missing = all.filter(n => !have.has(n) && declOf.has(n))
    if (missing.some(n => !['function', 'const'].includes(declOf.get(n).kind))) continue
    include.add(st.i); added++
    for (const n of missing) want(declOf.get(n), true)
  }
  drain(); if (!added) break
}

// ---- trial evaluation (browserless) --------------------------------------------------------------
const ctx = vm.createContext({ console: { log () {}, warn () {}, error () {} } })
const failed = []; const kept = []
const ordered = stmts.filter(st => include.has(st.i))
const hoisted = ordered.filter(st => st.kind === 'function')
for (const st of hoisted) { try { vm.runInContext(st.src, ctx); kept.push(st) } catch (e) { failed.push({ names: st.names, err: String(e.message || e).slice(0, 160) }) } }
for (const st of ordered) {
  if (st.kind === 'function') continue
  if ([...st.now].some(n => HOST.has(n))) { failed.push({ names: st.names.length ? st.names : ['<stmt@' + st.i + '>'], err: 'touches host API at load: ' + [...st.now].filter(n => HOST.has(n)).join(',') }); continue }
  try { vm.runInContext(st.src, ctx); kept.push(st) } catch (e) { failed.push({ names: st.names.length ? st.names : ['<stmt@' + st.i + '>'], err: String(e.message || e).slice(0, 160) }) }
}
kept.sort((a, b) => a.i - b.i)
const exportNames = [...new Set(kept.flatMap(st => st.names))].sort()

const gen = '// @ts-nocheck\n' +
  '/* GENERATED by tools/extract-proto.mjs — DO NOT EDIT BY HAND.\n' +
  ` * Verbatim statements from play/index.html (md5 ${protoMd5}), the prototype = single source of truth.\n` +
  ' * Values are law (canon): change them in the prototype, then re-run `npm run extract`; the drift gate\n' +
  ' * (`npm test`) fails on any byte of divergence. */\n' +
  kept.map(st => st.src).join('\n') + '\n\nexport {\n  ' + exportNames.join(',\n  ') + '\n}\n'
const dts = '/* GENERATED — see proto.gen.js. Prototype tables are untyped at the source; typed views live in src/core/data.ts. */\n' +
  exportNames.map(n => `export declare const ${n}: any`).join('\n') + '\n'

// ---- oracle: the prototype running in Chrome ------------------------------------------------------
function serve () {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
      let f = path.join(REPO, p.endsWith('/') ? p + 'index.html' : p)
      if (!f.startsWith(REPO) || !fs.existsSync(f)) { rsp.writeHead(404); return rsp.end() }
      if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
      rsp.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' })
      fs.createReadStream(f).pipe(rsp)
    }).listen(0, '127.0.0.1', () => res(srv))
  })
}
const SAVE_CASES = [
  ['null', null], ['garbage-string', 'x'], ['empty', {}],
  ['v0-flat', { bestWave: 7, bestLevel: 12, bestTime: 345, bestCombo: 40, bestKills: 900, bestJade: 120, bank: 55 }],
  ['negatives-nan', { best: { wave: -3, level: 'NaN', time: Infinity }, bank: -1, skyJade: '12' }],
  ['default-roundtrip', '__DEFAULT__'],
  ['written-fields-sentinel', '__SENTINEL__']
]
async function oracle () {
  const srv = await serve()
  const page = await openPage(`http://127.0.0.1:${srv.address().port}/play/?harness=1`)
  try {
    await page.waitFor('document.readyState !== "loading" && typeof normalizeSave === "function"', 90000)
    const snap = await page.evaluate(`(function(){ const S=${canonSerialize.toString()}; const H=${fnv.toString()}; const out={};
      for (const n of ${JSON.stringify(exportNames)}) { try { out[n]=H(S(eval(n))) } catch(e){ out[n]='ERR:'+e.message } } return out })()`)
    // which SAVE fields does the engine write? (lossless-migration oracle)
    const written = [...new Set([...main.matchAll(/\bSAVE\.([A-Za-z_$][\w$]*)\s*(?:=(?!=)|\+=|-=|\|\|=|\?\?=)/g)].map(m => m[1]))].sort()
    // Date.now is pinned while the cases normalize: the engine stamps createdAt/updatedAt with the wall
    // clock, which made the drift gate fail on every re-run (seen 2026-12-07 on WAVE-132)
    const saves = await page.evaluate(`(function(){ const cases=${JSON.stringify(SAVE_CASES)}; const written=${JSON.stringify(written)}; const out=[];
      const realNow=Date.now; Date.now=()=>1767225600000; try {
      for (const [id,inp0] of cases){ let inp=inp0;
        if (inp==='__DEFAULT__') inp=defaultSave();
        if (inp==='__SENTINEL__'){ inp=defaultSave(); for (const k of written) if (!(k in inp)) inp[k]={__sentinel:k}; }
        const res=normalizeSave(JSON.parse(JSON.stringify(inp)));
        out.push({id, input: inp, output: JSON.parse(JSON.stringify(res))}); }
      } finally { Date.now=realNow }
      return out })()`)
    // The in-page seeded gate (gateSelfCheck → window.__gateReport) left the shipped bytes in f44f795
    // (NH-JIT, 2026-12-01). Record its presence honestly instead of waiting for it.
    const hasGate = await page.evaluate('typeof gateSelfCheck === "function"')
    let gate = { error: 'absent: prototype bytes carry no gateSelfCheck (removed in f44f795)' }
    if (hasGate) {
      await page.waitFor('window.__gateReport && (window.__gateReport.rows || window.__gateReport.error)', 240000)
      gate = await page.evaluate(`(function(){ const g=window.__gateReport; if(g.error) return {error:g.error};
      return { passed:g.passed, total:g.total, rows:(g.rows||[]).map(r=>({id:r.id, pass:!!r.pass, detail:String(r.detail||'').slice(0,240)})) } })()`)
    }
    return { snap, saves, gate, written, pageErrors: page.errors.slice(0, 20) }
  } finally { await page.close(); srv.close() }
}

const o = await oracle()
// Node side: evaluate the generated module the way the app will (as an ES module), hash the same way.
const tmp = path.join(APP, 'node_modules/.nh-gen-check.mjs'); fs.writeFileSync(tmp, gen)
const mod = await import(tmp + '?t=' + Date.now())
const nodeSnap = {}; for (const n of exportNames) { try { nodeSnap[n] = fnv(canonSerialize(mod[n])) } catch (e) { nodeSnap[n] = 'ERR:' + e.message } }
// live engine state (mutated by the running game, not canon data) — compared nowhere
// Canon data = UPPERCASE const tables. let/var bindings and caches are engine state the live page mutates.
const kindOf = new Map(kept.flatMap(st => st.names.map(n => [n, st.kind])))
const RUNTIME_STATE = new Set(exportNames.filter(n => !(kindOf.get(n) === 'const' && /^[A-Z][A-Z0-9_]*$/.test(n)) || /CACHE|DIRTY/.test(n) || n === 'SPR' /* sprite atlas: canvases built at boot */))
const divergence = exportNames.filter(n => !RUNTIME_STATE.has(n) && nodeSnap[n] !== o.snap[n]).map(n => ({ name: n, node: nodeSnap[n], proto: o.snap[n] }))
const report = {
  proto: { file: 'play/index.html', md5: protoMd5, mainScriptChars: main.length, topLevelStatements: stmts.length },
  exported: exportNames.length, failedToPort: failed, divergence, pageErrors: o.pageErrors,
  gate: o.gate.error ? { error: o.gate.error } : { passed: o.gate.passed, total: o.gate.total, red: o.gate.rows.filter(r => !r.pass).map(r => r.id) }
}
const files = {
  [OUT_GEN]: gen, [OUT_DTS]: dts,
  [path.join(FIX, 'proto-snapshot.json')]: JSON.stringify({ md5: protoMd5, hashes: Object.fromEntries(Object.entries(o.snap).filter(([k]) => !RUNTIME_STATE.has(k))) }, null, 1) + '\n',
  [path.join(FIX, 'proto-gate.json')]: JSON.stringify({ md5: protoMd5, ...o.gate }, null, 1) + '\n',
  [path.join(FIX, 'save-cases.json')]: JSON.stringify({ md5: protoMd5, written: o.written, cases: o.saves }, null, 1) + '\n',
  [path.join(FIX, 'extract-report.json')]: JSON.stringify(report, null, 1) + '\n'
}
if (CHECK) {
  const stale = Object.entries(files).filter(([f, c]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== c).map(([f]) => path.relative(APP, f))
  console.log(JSON.stringify({ divergence: divergence.length, stale }, null, 1))
  if (stale.length || divergence.length) { console.error('drift: prototype and port differ — run `npm run extract`, review the diff, re-run tests'); process.exit(1) }
  console.log('drift ok — port byte-matches prototype ' + protoMd5)
} else {
  fs.mkdirSync(FIX, { recursive: true })
  for (const [f, c] of Object.entries(files)) fs.writeFileSync(f, c)
  console.log(JSON.stringify({ ...report, failedToPort: report.failedToPort.length, gate: { ...report.gate, red: report.gate.red } }, null, 1))
  if (divergence.length) { console.error('DIVERGENCE (' + divergence.length + '): ' + divergence.map(d => d.name).join(', ')); process.exit(1) }
}
