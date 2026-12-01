// Minimal headless-Chrome driver over CDP (Node's built-in WebSocket, no deps).
// openPage(url) → { evaluate(expr, {awaitPromise}), close() }
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const CHROME = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const sleep = ms => new Promise(r => setTimeout(r, ms))

export async function openPage (url, { width = 430, height = 932 } = {}) {
  if (!fs.existsSync(CHROME)) throw new Error('Chrome not found at ' + CHROME + ' (set CHROME_BIN)')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-cdp-'))
  const port = 9300 + Math.floor(Math.random() * 500)
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
    '--no-first-run', '--no-default-browser-check', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' })
  let target
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250)
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page') } catch { /* not up yet */ }
  }
  if (!target) { chrome.kill('SIGKILL'); throw new Error('Chrome did not start') }
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0; const pending = new Map(); const errors = []
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result) }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
  }
  const send = (method, params = {}, timeout = 120000) => new Promise((res, rej) => {
    const n = ++id; pending.set(n, { res, rej })
    ws.send(JSON.stringify({ id: n, method, params }))
    setTimeout(() => { if (pending.has(n)) { pending.delete(n); rej(new Error(method + ' timed out')) } }, timeout)
  })
  await send('Runtime.enable'); await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true })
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
    fs.rmSync(dir, { recursive: true, force: true })
  }
  return { evaluate, waitFor, screenshot, close, errors, send }
}
