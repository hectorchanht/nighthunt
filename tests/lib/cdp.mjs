// Minimal headless-Chrome driver over CDP (Node's built-in WebSocket, no deps).
// Copy of app/tools/cdp.mjs on branch svelte-mvp (main has no app/).
// openPage(url) → { evaluate(expr, {awaitPromise}), close() }
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const CHROME = [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p))
const sleep = ms => new Promise(r => setTimeout(r, ms))

// A test player is not a player: the page's analytics hosts never load, or every run adds sessions to production PostHog.
const ANALYTICS = ['*posthog.com*', '*cloudflareinsights.com*']

export async function openPage (url, { width = 430, height = 932, blockedUrls = [], onEvent = null, args = [] } = {}) {
  if (!CHROME) throw new Error('Chrome not found (set CHROME_BIN)')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-cdp-'))
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`,
    '--no-first-run', ...args, ...(process.env.CI ? ['--no-sandbox'] : []), '--no-default-browser-check', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
    `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' })
  let target
  for (let i = 0; i < 180 && !target; i++) { // 45 s: three cold starts at once took over 15 s on a GitHub runner
    await sleep(250)
    // Chrome picks a free port and writes it here. A random one of ours could belong to another test's Chrome, and drive its page.
    try { const port = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page') } catch { /* not up yet */ }
  }
  if (!target) { chrome.kill('SIGKILL'); throw new Error('Chrome did not start') }
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0; const pending = new Map(); const errors = []
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result) }
    if (m.method && onEvent) onEvent(m) // the profiler reads network and trace events
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
  }
  const send = (method, params = {}, timeout = 120000) => new Promise((res, rej) => {
    const n = ++id
    ws.send(JSON.stringify({ id: n, method, params }))
    const timer = setTimeout(() => { if (pending.has(n)) { pending.delete(n); rej(new Error(method + ' timed out')) } }, timeout)
    // clear it: a live timer keeps node running two minutes after the last test
    pending.set(n, { res: v => { clearTimeout(timer); res(v) }, rej: e => { clearTimeout(timer); rej(e) } })
  })
  await send('Runtime.enable'); await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true })
  // blockedUrls: URL patterns the page must fail to load (a seam's "shared lib down" path)
  await send('Network.enable'); await send('Network.setBlockedURLs', { urls: [...ANALYTICS, ...blockedUrls] })
  await send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await send('Page.navigate', { url })
  async function evaluate (expression, { awaitPromise = false, timeout } = {}) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise }, timeout)
    if (r.exceptionDetails) throw new Error('page eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text))
    return r.result.value
  }
  async function waitFor (expression, ms = 60000) {
    const end = Date.now() + ms
    while (Date.now() < end) { try { if (await evaluate(expression)) return true } catch { /* page still loading */ } await sleep(250) }
    throw new Error('timed out waiting for ' + expression)
  }
  async function screenshot (file) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')) }
  async function close () {
    try { ws.close() } catch { /* already closed */ }
    chrome.kill(); await sleep(300); try { chrome.kill('SIGKILL') } catch { /* gone */ }
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }) // Chrome's children may still write to it: ENOTEMPTY turned CI red
  }
  return { evaluate, waitFor, screenshot, close, errors, send }
}

// Static file server for a built client dir (127.0.0.1, random port). → { url, close() }
export async function serveDir (root) {
  const http = await import('node:http')
  const srv = await new Promise(res => { const s = http.createServer((req, rsp) => {
    let f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'
    if (!f.startsWith(root) || !fs.existsSync(f)) { rsp.writeHead(404); return rsp.end() }
    rsp.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : /\.m?js$/.test(f) ? 'text/javascript; charset=utf-8' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream' }); fs.createReadStream(f).pipe(rsp)
  }).listen(0, '127.0.0.1', () => res(s)) })
  srv.unref() // a test file whose Chrome never started must end red, not wait for this server until the job times out
  return { url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() }
}
