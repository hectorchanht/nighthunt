// One button source (conv-676): the look of every button lives in the "BUTTONS: the one source" block of
// play/index.html. A second look, an inline-painted <button>, or markup wearing a class the block does not define
// (the game scripts build buttons too) fails here. NH_URL=https://… judges a deployed copy in the rendered half.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { playSrc, root } from './lib/play-src.mjs'
import { openPage, serveDir } from './lib/cdp.mjs'

const html = playSrc('index.html')
const scripts = ['nh-a.js', 'nh-b.js', 'nh-c.js']
const src = { 'index.html': html, ...Object.fromEntries(scripts.map(f => [f, playSrc(f)])) }
const PAINT = /(?:^|;)\s*(?:background(?:-color|-image)?|border(?:-(?:top|right|bottom|left|color))?|box-shadow)\s*:/
const buttonTags = s => s.match(/<button\b[^>]*>/g) || []
const classesOf = tag => ((tag.match(/\bclass="([^"]*)"/) || [])[1] || '').split(/\s+/).filter(Boolean)
const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '')
const FAMILY = /^btn(-[a-z]+)?$/

const inlinePainted = s => buttonTags(s).filter(t => PAINT.test((t.match(/\bstyle="([^"]*)"/) || [])[1] || ''))
test('no <button> in the page is painted by an inline style', () => {
  assert.ok(buttonTags(html).length > 50, 'the page still has its buttons')
  assert.deepEqual(inlinePainted(html).map(t => t.slice(0, 120)), [])
})

// A script builds its buttons from strings: a look may also hide in a ternary or in a variable put into style="".
const SCRIPT_PAINT = /(?:^|[;"'\s])(?:background|border(?!-radius)|box-shadow)[\w-]*\s*:/
const SCRIPT_VAR = /\bstyle="(?:[^"]*;)?'\+\s*[A-Za-z_$][\w$]*\s*\+'/ // style="'+bs+'": the look lives in bs
const scriptPainted = s => buttonTags(s).filter(t => { const at = t.indexOf('style="'); return at >= 0 && (SCRIPT_PAINT.test(t.slice(at + 6)) || SCRIPT_VAR.test(t.replace(/'\+\(/g, "'+").replace(/style="'\+([\w$]+)\+\(/, "style=\"'+$1+'"))) })
test('no <button> a script builds is painted by its style, directly or through a variable', () => {
  for (const t of ['<button style="x:1;background:red">', `<button style="'+(on?'--a:1;border-color:red':'')+'">`, `<button style="'+bs+'">`, `<button style="'+bs+(on?';a':'')+'">`]) assert.equal(scriptPainted(t).length, 1, t)
  for (const t of ['<button style="--btn-bg:#111;margin:0;border-radius:9px">', `<button style="--btn-ink:'+d.col+'">`]) assert.equal(scriptPainted(t).length, 0, t)
  assert.ok(scripts.reduce((k, f) => k + buttonTags(src[f]).length, 0) > 300, 'the scripts still build buttons')
  assert.deepEqual(scripts.flatMap(f => scriptPainted(src[f]).map(t => f + ': ' + t.slice(0, 120))), [])
})

test('only .btn paints; a tone or a size sets --btn-* values', () => {
  const painters = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, sel, body]) => sel.split(',').some(s => /\.(btn|[a-z]+-btn|hdr-gear)(?![\w])|\.btn-[a-z]+/.test(s.trim().split(/\s+/).pop().replace(/:not\([^)]*\)/g, ''))) && PAINT.test(body))
    .map(([, sel]) => sel.trim())
  // .sel-btn, .consum-btn, .icon-btn … are other components with their own rule set
  const own = painters.filter(s => /\.btn\b|\.(big|small|ghost|skill|info)-btn|\.hdr-gear/.test(s.replace(/:not\([^)]*\)/g, '')))
  assert.deepEqual(own, ['.btn'])
  // a button painted through its id is a private look too
  const ids = new Set(buttonTags(html).filter(t => classesOf(t).includes('btn')).map(t => (t.match(/\bid="([^"]*)"/) || [])[1]).filter(Boolean))
  const byId = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel, body]) => PAINT.test(body) && sel.split(',').some(s => ids.has((s.trim().split(/\s+/).pop().match(/^#([\w-]+)$/) || [])[1])))
  assert.deepEqual(byId.map(m => m[1].trim()), [])
})

test('every btn class worn in the page or built by a script is defined in the source', () => {
  const defined = new Set([...css.matchAll(/\.(btn(?:-[a-z]+)?)(?![\w-])/g)].map(m => m[1]))
  for (const c of ['btn', 'btn-primary', 'btn-lg', 'btn-skill']) assert.ok(defined.has(c), c)
  const bad = []
  let worn = 0
  for (const [f, s] of Object.entries(src)) for (const t of buttonTags(s)) {
    const cs = classesOf(t)
    for (const c of cs) if (/^(big|small|ghost|skill|info)-btn$|^hdr-gear$/.test(c) || (FAMILY.test(c) && !defined.has(c))) bad.push(f + ': ' + c)
    if (cs.some(c => FAMILY.test(c))) { worn++; if (!cs.includes('btn')) bad.push(f + ': no .btn on ' + t.slice(0, 80)) }
  }
  assert.ok(worn > 40, 'buttons wear the source: ' + worn)
  assert.deepEqual(bad, [])
})

test('the page and the offline cache load the same script URLs', () => {
  // the scripts are cached for hours: a class rename needs a new ?v= in both places, or old scripts meet the new page
  const sw = readFileSync(join(root, 'sw.js'), 'utf8')
  const urls = [...html.matchAll(/<script src="(\/play\/nh-[abc]\.js[^"]*)"/g)].map(m => m[1])
  assert.equal(urls.length, 3)
  for (const u of urls) assert.ok(sw.includes(`'${u}'`), u + ' is not in the sw.js CORE list')
})

test('320px: every button in the source shows a fill or an edge', { timeout: 60000 }, async () => {
  const srv = process.env.NH_URL ? { url: process.env.NH_URL, close () {} } : await serveDir(root)
  let page
  try {
    page = await openPage(srv.url + 'play/', { width: 320, height: 640 })
    await page.waitFor('window.__nhReady')
    const r = await page.evaluate(`[...document.querySelectorAll('button.btn')].map(b => { const s = getComputedStyle(b); return { id: b.id, line: parseFloat(s.borderTopWidth), style: s.borderTopStyle, edge: s.borderTopColor, fill: s.backgroundColor } })`)
    assert.ok(r.length > 40, 'buttons on the page: ' + r.length)
    assert.deepEqual(r.filter(b => b.line < 2 || b.style !== 'solid' || b.edge === b.fill || /, 0\)$/.test(b.edge)), [])
  } finally { await page?.close(); srv.close() }
})
