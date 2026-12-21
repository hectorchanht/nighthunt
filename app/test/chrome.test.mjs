// Dawn game chrome seam (Node half): GAME FOCUS LOCK, tab state mirrored from the engine, and the loud
// failure paths. Fake DOM + fake shared lib, no network. The Chrome half is tools/chrome-seam.mjs.
import { test, beforeEach, afterEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import { mountChrome, CHROME_LIB } from '../src/chrome/mount.ts'

const TABS = ['camp', 'hunt', 'hunter', 'codex', 'more']

function el (tag = 'div') {
  const cls = new Set(), attrs = {}
  return {
    tag, attrs, dataset: {}, style: {}, children: [], listeners: {}, textContent: '',
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) },
    setAttribute: (k, v) => { attrs[k] = v }, removeAttribute: k => { delete attrs[k] }, getAttribute: k => attrs[k] ?? null,
    appendChild (c) { this.children.push(c); return c },
    addEventListener (t, f) { this.listeners[t] = f },
    querySelector: () => null,
  }
}

/** The engine page: #stage, #hud, #menuTabBar with its five buttons, #menuOverlay. */
function page ({ missing = [], lib = 'ok' } = {}) {
  const ids = { stage: el(), hud: el(), menuTabBar: el(), menuOverlay: el() }
  const clicks = []
  const btns = TABS.map(k => {
    const b = el('button'), label = el('span'), dot = el('i')
    b.dataset.mtab = k; label.textContent = ` ${k}-label `; dot.style.display = 'none'
    b.dot = dot; b.label = label
    b.querySelector = s => s === '[data-i18n]' ? label : s === '.tab-dot' ? dot : null
    b.click = () => { clicks.push(k); if (!b.stuck) { btns.forEach(x => x.classList.remove('on')); b.classList.add('on') } }
    return b
  })
  btns[1].classList.add('on')
  ids.menuTabBar.querySelectorAll = () => btns
  ids.menuTabBar.querySelector = () => btns.find(b => b.classList.contains('on')) || null
  const head = el('head')
  head.appendChild = s => {
    head.children.push(s)
    if (s.tag === 'script') queueMicrotask(() => { if (lib === 'blocked') return s.onerror(); if (lib !== 'empty') doc.defaultView.DawnGameChrome = fake.lib; s.onload() })
  }
  const nav = Object.fromEntries(TABS.map(k => [k, el('button')]))
  const fake = { cfg: null, active: null, relabels: 0, measured: 0 }
  fake.lib = {
    mount (host, cfg) {
      if (lib === 'throws') throw new Error('no room')
      fake.host = host; fake.cfg = cfg; fake.active = cfg.active
      return {
        nav: { querySelector: s => nav[/data-tab="(\w+)"/.exec(s)[1]] },
        setActive: k => { fake.active = k; return true }, active: () => fake.active,
        relabel: () => { fake.relabels++ }, measure: () => { fake.measured++ },
      }
    },
  }
  const doc = { defaultView: {}, head, documentElement: el('html'), createElement: el, getElementById: id => missing.includes(id) ? null : ids[id] }
  return { doc, ids, btns, nav, fake, clicks, head, btn: k => btns[TABS.indexOf(k)] }
}

let observers, errors
const fire = () => observers.forEach(cb => cb())
const setLobby = (p, open) => { p.ids.menuOverlay.classList[open ? 'add' : 'remove']('on'); fire() }
beforeEach(() => {
  observers = []
  globalThis.MutationObserver = class { constructor (cb) { observers.push(cb) } observe () {} }
  errors = mock.method(console, 'error', () => {})
})
afterEach(() => { mock.restoreAll(); delete globalThis.MutationObserver })

test('mounts the shared lib by URL on #stage, tabs and labels read from the engine buttons', async () => {
  const p = page()
  const st = await mountChrome(p.doc)
  assert.deepEqual(st, { mounted: true, lib: CHROME_LIB, tabs: TABS })
  assert.equal(p.head.children.find(c => c.tag === 'script').src, CHROME_LIB)
  assert.equal(p.fake.host, p.ids.stage); assert.equal(p.fake.cfg.adopt, '#hud')
  assert.deepEqual(p.fake.cfg.tabs.map(t => t.label()), TABS.map(k => k + '-label'))
  p.btn('camp').label.textContent = 'Camp'
  assert.equal(p.fake.cfg.tabs[0].label(), 'Camp', 'label follows an engine language switch')
  assert.ok(p.ids.menuTabBar.classList.contains('nh-chrome-owned'))
  assert.equal(p.ids.menuTabBar.attrs['aria-hidden'], 'true')
  assert.ok(p.btns.every(b => b.attrs.tabindex === '-1'), 'hidden engine tabs leave the tab order')
  assert.equal(p.fake.measured, 1)
})

test('focus lock: outside the lobby a tab tap is refused and never reaches the engine', async () => {
  const p = page()
  await mountChrome(p.doc)
  for (const k of TABS) assert.equal(p.fake.cfg.onTab(k), false, k)
  assert.deepEqual(p.clicks, [])
  assert.equal(p.fake.active, 'hunt')
  for (const k of TABS) assert.equal(p.nav[k].attrs['aria-disabled'], k === 'hunt' ? undefined : 'true', k)
})

test('lobby open: a tap clicks the engine button; unknown or refused tabs return false', async () => {
  const p = page()
  await mountChrome(p.doc)
  setLobby(p, true)
  for (const k of TABS) assert.equal(p.nav[k].attrs['aria-disabled'], undefined, k)
  assert.equal(p.fake.cfg.onTab('codex'), true)
  assert.deepEqual(p.clicks, ['codex'])
  assert.equal(p.fake.cfg.onTab('shop'), false)
  p.btn('camp').stuck = true
  assert.equal(p.fake.cfg.onTab('camp'), false, 'engine kept its tab, so the chrome must not switch')
})

test('state follows the engine: starting a run re-locks on hunt, returning restores the lobby tab', async () => {
  const p = page()
  await mountChrome(p.doc)
  setLobby(p, true)
  p.btn('hunter').click(); fire()
  assert.equal(p.fake.active, 'hunter')
  setLobby(p, false)
  assert.equal(p.fake.active, 'hunt'); assert.equal(p.nav.hunter.attrs['aria-disabled'], 'true')
  setLobby(p, true)
  assert.equal(p.fake.active, 'hunter'); assert.equal(p.nav.hunter.attrs['aria-disabled'], undefined)
})

test('new-content dots are mirrored on and off', async () => {
  const p = page()
  await mountChrome(p.doc)
  assert.equal('data-dot' in p.nav.codex.attrs, false)
  p.btn('codex').dot.style.display = ''; fire()
  assert.equal('data-dot' in p.nav.codex.attrs, true); assert.equal('data-dot' in p.nav.camp.attrs, false)
  p.btn('codex').dot.style.display = 'none'; fire()
  assert.equal('data-dot' in p.nav.codex.attrs, false)
})

for (const [lib, why] of [['blocked', /failed to load/], ['empty', /DawnGameChrome missing/], ['throws', /mount threw: no room/]]) {
  test(`lib ${lib}: red bar shown, the engine tab bar stays usable`, async () => {
    const p = page({ lib })
    const st = await mountChrome(p.doc)
    assert.equal(st.mounted, false); assert.match(st.reason, why)
    assert.equal(p.ids.stage.children.length, 1); assert.equal(p.ids.stage.children[0].id, 'nhChromeFail')
    assert.equal(p.ids.menuTabBar.classList.contains('nh-chrome-owned'), false)
    assert.equal(p.ids.menuTabBar.attrs['aria-hidden'], undefined)
    assert.ok(p.btns.every(b => b.attrs.tabindex === undefined))
    assert.equal(errors.mock.callCount(), 1)
  })
}

test('missing engine markup: reported, nothing injected, lib never requested', async () => {
  for (const id of ['stage', 'hud', 'menuTabBar', 'menuOverlay']) {
    const p = page({ missing: [id] })
    const st = await mountChrome(p.doc)
    assert.equal(st.mounted, false); assert.match(st.reason, /engine markup missing/)
    assert.deepEqual(p.head.children, [], id)
  }
})
