// The landing takes its header and footer from the ONE shared Dawn chrome (conv-409), and every page has a design-eval entry (E1).
// Why a test: on 2026-12-11 a wave export put the old hand-rolled footer back and deleted dawn-chrome.json; nothing went red.
// Drift against the live component needs the network: .github/workflows/dawn-chrome.yml runs tools/dawn-chrome.mjs check.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './lib/play-src.mjs'
import { openPage, serveDir } from './lib/cdp.mjs'

const read = f => readFileSync(join(root, f), 'utf8'), html = read('index.html')
const outside = s => s.replace(/<!--dawn-chrome:(\w+)-->[\s\S]*?<!--\/dawn-chrome:\1-->/g, '')

test('header, footer and their style are shared regions, and there is no other header or footer', () => {
  assert.deepEqual(JSON.parse(read('dawn-chrome.json')).pages, ['index.html'])
  for (const r of ['style', 'header', 'footer']) assert.equal(html.split(`<!--dawn-chrome:${r}-->`).length, 2, r)
  assert.match(html, /<header [^>]*data-dawn-chrome="header"/); assert.match(html, /<footer [^>]*data-dawn-chrome="footer"/)
  assert.doesNotMatch(outside(html), /<\/?(header|footer)\b/)
  assert.ok(existsSync(join(root, 'tools/dawn-chrome.mjs')) && existsSync(join(root, '.github/workflows/dawn-chrome.yml')), 'the drift check is gone')
})

test('every page has a filled design-eval entry and its primary action is in the page', () => {
  const { surfaces } = JSON.parse(read('dawn-design-eval.json'))
  for (const page of ['index.html', '404.html', 'play/index.html']) {
    const s = surfaces.find(x => x.surface === page)
    assert.ok(s, page + ' has no entry')
    assert.ok(s.primaryAction.label && s.automated.length && s.automated.every(a => a.step && a.by) && s.userEffort.length && /^\d{4}-\d\d-\d\d$/.test(s.evaluated), page)
    const [, kind, name] = s.primaryAction.selector.match(/([#.])([\w-]+)/) || []
    assert.ok(kind === '#' ? read(page).includes(`id="${name}"`) : kind === '.' ? read(page).includes(`class="${name}"`) : read(page).includes('<a href="/"'), page + ': ' + s.primaryAction.selector)
  }
})

test('320px, both themes: one-row header, the switch works, nothing scrolls sideways, play is on the first screen', { timeout: 60000 }, async () => {
  const srv = process.env.NH_URL ? { url: process.env.NH_URL, close () {} } : await serveDir(root)
  let page
  try {
    page = await openPage(srv.url, { width: 320, height: 740 })
    await page.waitFor('document.readyState==="complete" && !!document.querySelector(".dawn-header")', 20000)
    const look = () => page.evaluate(`(() => { const box = s => document.querySelector(s).getBoundingClientRect(), b = box('#themeBtn'), h = box('.dawn-header__brand'), c = box('.hero .cta')
      return { theme: document.documentElement.dataset.theme, wide: document.documentElement.scrollWidth > innerWidth, row: b.top < h.bottom && h.top < b.bottom && h.right <= b.left, tap: b.width >= 44 && b.height >= 44 && b.right <= innerWidth, play: c.top > 0 && c.bottom <= innerHeight } })()`)
    const ok = { wide: false, row: true, tap: true, play: true }
    assert.deepEqual(await look(), { theme: 'dark', ...ok })
    // the switch is wired by a module from dawnstudio.app, which can land after load
    await page.waitFor(`(() => { if (document.documentElement.dataset.theme !== 'light') document.getElementById('themeBtn').click(); return document.documentElement.dataset.theme === 'light' })()`, 30000)
    assert.deepEqual(await look(), { theme: 'light', ...ok })
  } finally { await page?.close(); srv.close() }
})
