// Probe: run the last shipped seeded gate harness (gateSelfCheck, removed from the export in f44f795)
// against the CURRENT prototype bytes, to measure how much of it still applies.
//   node tools/legacy-gate-probe.mjs <gate.js>
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { fileURLToPath } from 'node:url'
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
  console.log(JSON.stringify(r, null, 1))
} finally { await page.close(); srv.close() }
