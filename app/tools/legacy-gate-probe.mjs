// Probe: run the last shipped seeded gate harness (gateSelfCheck, removed from the export in f44f795)
// against the CURRENT prototype bytes, to measure how much of it still applies.
//   node tools/legacy-gate-probe.mjs <gate.js>                      print the result
//   node tools/legacy-gate-probe.mjs <gate.js> --check <baseline>   ratchet gate (exit 1 on drift)
// Ratchet: every row green in the baseline must stay green (a new red = regression, exit 1);
// a baseline red that turns green is reported (warning, not failure): several divergence rows
// are timing-flaky (seen 2026-12-07: freeze.measure, cap.levelGrant pass on some runs), so the
// list shrinks only when a row passes on repeated runs and the baseline is re-recorded on purpose.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { openPage } from './cdp.mjs'
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REPO = path.resolve(APP, '..')
const gateSrc = fs.readFileSync(process.argv[2], 'utf8')
const srv = await new Promise(res => { const s = http.createServer((req, rsp) => {
  let f = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'
  if (!f.startsWith(REPO) || !fs.existsSync(f)) { rsp.writeHead(404); return rsp.end() }
  rsp.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); fs.createReadStream(f).pipe(rsp)
}).listen(0, '127.0.0.1', () => res(s)) })
const page = await openPage(`http://127.0.0.1:${srv.address().port}/play/`)
try {
  await page.waitFor('document.readyState === "complete" && typeof normalizeSave === "function"', 180000)
  const r = await page.evaluate(`(function(){ try { (0,eval)(${JSON.stringify(gateSrc)}); const g = gateSelfCheck();
    const rows=(g.rows||g||[]); return { total: rows.length, passed: rows.filter(x=>x.pass).length,
    red: rows.filter(x=>!x.pass).map(x=>x.id+' | '+String(x.detail||'').slice(0,140)) } } catch(e) { return { error: String(e && e.stack || e).slice(0,500) } } })()`, { timeout: 600000 })
  const ci = process.argv.indexOf('--check')
  if (ci < 0) { console.log(JSON.stringify(r, null, 1)); process.exitCode = r.error ? 1 : 0 }
  else {
    const base = JSON.parse(fs.readFileSync(process.argv[ci + 1], 'utf8'))
    const md5 = b => crypto.createHash('md5').update(b).digest('hex')
    const id = x => x.split(' | ')[0]
    if (r.error) { console.error('gate: harness threw — ' + r.error); process.exitCode = 1 }
    else {
      const was = new Set(base.red.map(id)); const now = new Set(r.red.map(id))
      const regressed = r.red.filter(x => !was.has(id(x)))
      const healed = [...was].filter(x => !now.has(x))
      const rowsChanged = r.total !== base.total
      console.log(JSON.stringify({ protoMd5: md5(fs.readFileSync(path.join(REPO, 'play/index.html'))), harnessMd5: md5(gateSrc),
        total: r.total, passed: r.passed, baselinePassed: base.passed, regressed, healed }, null, 1))
      if (md5(gateSrc) !== base.harnessSourceMd5) { console.error('gate: harness source differs from the baseline'); process.exitCode = 1 }
      if (rowsChanged) { console.error('gate: row count ' + base.total + ' → ' + r.total); process.exitCode = 1 }
      if (regressed.length) { console.error('gate: RED — ' + regressed.length + ' row(s) newly failing'); process.exitCode = 1 }
      if (healed.length) console.warn('gate: note — ' + healed.length + ' baseline red row(s) passed this run (' + healed.join(', ') + '); re-record only if stable across runs')
      if (!process.exitCode) console.log('gate: green — ' + r.passed + '/' + r.total + ' (baseline divergence list unchanged: ' + base.red.length + ')')
    }
  }
} finally { await page.close(); srv.close() }
process.exit(process.exitCode || 0)
