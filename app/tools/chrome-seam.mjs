// Dawn game chrome seam (design lint T21, conv-482): the built client frames the stage with the SHARED chrome lib.
//   node tools/chrome-seam.mjs --root dist [shot-prefix]        built client, served locally
//   node tools/chrome-seam.mjs --url https://…/next/            a deployed client
// Real page, real engine, phone viewport 360×740. Fails (exit 1) unless:
//   • __nhClient.chrome.mounted from the shared lib URL (no vendored / per-game nav)
//   • header along the top (top ≤ 12% of view, ≥ 70% wide, carries text) and ONE row of 5 footer tabs along the
//     bottom (bottom ≥ 88%, every tab ≥ 44px tall, same row), on title, lobby and in a run
//   • the engine's own #menuTabBar is visually hidden while the chrome owns nav (one visible nav, not two)
//   • lobby: each chrome tab drives the engine's own tab (button.on + tab page) and the engine driving itself moves
//     the chrome (one owner: the engine); new-content dots mirror; labels follow the engine's language
//   • run: the engine's #hud sits inside the chrome header and is shown; #gameWrap sits between header and tabs;
//     non-current tabs are aria-disabled and a tap on one never leaves the run (GAME FOCUS LOCK)
//   • shared lib blocked → no chrome, the engine's own tab bar is visible again and a red failure bar shows
//   • no uncaught page error
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openPage, serveDir } from './cdp.mjs'
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] }
const shot = process.argv.slice(2).find(a => a.endsWith('-'))
const srv = arg('--url') ? null : await serveDir(path.resolve(APP, arg('--root') || 'dist'))
const base = arg('--url') || srv.url
const LIB = 'https://dawnstudio.app/lib/dawn-game-chrome/v1/dawn-game-chrome.js'
const W = 360, H = 740
const fail = [], ok = []
const check = (name, cond, detail) => { (cond ? ok : fail).push(name + (cond ? '' : ' — ' + JSON.stringify(detail))) }
const sleep = ms => new Promise(r => setTimeout(r, ms))

// geometry + state snapshot, read in the page
const SNAP = `JSON.stringify((() => {
  const box = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, width: r.width, height: r.height } };
  const hdr = document.getElementById('dgcHeader'), nav = document.getElementById('dgcTabs'), hud = document.getElementById('hud');
  const tabs = nav ? [...nav.querySelectorAll('.dgc-tab')].map(b => ({ key: b.dataset.tab, text: b.textContent.trim(), cur: b.getAttribute('aria-current') === 'page', dis: b.getAttribute('aria-disabled') === 'true', dot: b.hasAttribute('data-dot'), box: box(b) })) : [];
  const eng = document.getElementById('menuTabBar');
  return { mode: G && G.mode, on: [...document.querySelectorAll('.overlay.on')].map(o => o.id), chrome: window.__nhClient.chrome,
    hdr: box(hdr), hdrText: hdr ? hdr.innerText.trim().slice(0, 80) : '', nav: box(nav), tabs,
    hudInHeader: !!(hdr && hud && hdr.contains(hud)), hudShown: !!hud && getComputedStyle(hud).display !== 'none',
    gameWrap: box(document.getElementById('gameWrap')), engineBar: box(eng),
    engineTab: eng && eng.querySelector('button.on') ? eng.querySelector('button.on').dataset.mtab : null,
    enginePage: (document.querySelector('#menuPlaque .tab-page.on') || {}).id || null,
    fail: box(document.getElementById('nhChromeFail')) }
})())`
const frame = (tag, s) => {
  check(`${tag}: header along the top`, s.hdr && s.hdr.top <= H * 0.12 && s.hdr.width >= W * 0.7 && s.hdrText.length > 0, s.hdr)
  check(`${tag}: 5 footer tabs along the bottom`, s.nav && s.nav.bottom >= H * 0.88 && s.tabs.length === 5, { nav: s.nav, n: s.tabs.length })
  check(`${tag}: tabs on one row, ≥44px`, s.tabs.every(t => t.box.height >= 44 && Math.abs(t.box.top - s.tabs[0].box.top) < 1), s.tabs.map(t => t.box))
  check(`${tag}: engine tab bar hidden (one visible nav)`, s.engineBar && s.engineBar.width <= 1 && s.engineBar.height <= 1, s.engineBar)
  check(`${tag}: #gameWrap between header and tabs`, s.gameWrap.top >= s.hdr.bottom - 1 && s.gameWrap.bottom <= s.nav.top + 1, { gw: s.gameWrap, hdr: s.hdr, nav: s.nav })
}

const page = await openPage(base, { width: W, height: H })
try {
  await page.waitFor('document.readyState === "complete" && window.__nhClient && window.__nhClient.chrome && typeof setMenuTab === "function"', 180000)
  await sleep(800)
  const snap = async () => JSON.parse(await page.evaluate(SNAP))

  // title
  let s = await snap()
  check('chrome mounted from the shared lib', s.chrome.mounted === true && s.chrome.lib === LIB, s.chrome)
  check('tabs = engine lobby tabs', JSON.stringify(s.chrome.tabs) === JSON.stringify(['camp', 'hunt', 'hunter', 'codex', 'more']), s.chrome.tabs)
  check('title: on the title plaque', s.on.includes('titleOverlay'), s.on)
  frame('title', s)
  check('title: 出獵 current, others locked', s.tabs.find(t => t.key === 'hunt').cur && s.tabs.filter(t => t.key !== 'hunt').every(t => t.dis), s.tabs)
  await page.evaluate(`document.getElementById('dgcTab-codex').click()`); await sleep(200)
  s = await snap()
  check('title: locked tab tap changes nothing', s.on.includes('titleOverlay') && s.engineTab === 'hunt', { on: s.on, eng: s.engineTab })
  if (shot) await page.screenshot(shot + 'title.png')

  // lobby (the engine's own path from the title: hideAll + menu overlay + renderMenu, as closePause does)
  await page.evaluate(`hideAll(); G && (G.mode = 'menu'); document.getElementById('menuOverlay').classList.add('on'); renderMenu(); 0`); await sleep(400)
  s = await snap()
  frame('lobby', s)
  check('lobby: every tab enabled', s.tabs.every(t => !t.dis), s.tabs)
  for (const k of ['camp', 'hunter', 'codex', 'more', 'hunt']) {
    await page.evaluate(`document.getElementById('dgcTab-${k}').click()`); await sleep(150)
    s = await snap()
    check(`lobby: chrome tab ${k} drives the engine`, s.engineTab === k && s.enginePage === 'tabPage-' + k && s.tabs.find(t => t.key === k).cur, { eng: s.engineTab, page: s.enginePage })
  }
  await page.evaluate(`setMenuTab('codex'); 0`); await sleep(150)
  s = await snap()
  check('lobby: engine-driven tab change moves the chrome', s.tabs.find(t => t.key === 'codex').cur, s.tabs.map(t => [t.key, t.cur]))
  await page.evaluate(`document.getElementById('dotHunter').style.display = ''; 0`); await sleep(150)
  s = await snap()
  check('lobby: engine new-content dot mirrored', s.tabs.find(t => t.key === 'hunter').dot, s.tabs.map(t => [t.key, t.dot]))
  await page.evaluate(`document.getElementById('dotHunter').style.display = 'none'; 0`); await sleep(150)
  s = await snap()
  check('lobby: dot cleared with the engine', !s.tabs.find(t => t.key === 'hunter').dot, s.tabs.map(t => [t.key, t.dot]))
  const zh = s.tabs.map(t => t.text).join('|')
  await page.evaluate(`setLang('en'); 0`); await sleep(300)
  s = await snap()
  const en = s.tabs.map(t => t.text).join('|')
  const engEn = await page.evaluate(`[...document.querySelectorAll('#menuTabBar [data-i18n]')].map(e => e.textContent.trim()).join('|')`)
  check('lobby: labels follow the engine language', en !== zh && en === engEn, { zh, en, engEn })
  await page.evaluate(`setLang('zht'); 0`); await sleep(200)
  if (shot) await page.screenshot(shot + 'lobby.png')

  // run: the engine's own start path
  await page.evaluate(`document.getElementById('dgcTab-hunt').click(); document.getElementById('startBtn').click(); 0`); await sleep(1200)
  await page.evaluate(`(document.getElementById('prepStartBtn') || {}).click && document.getElementById('prepOverlay').classList.contains('on') && document.getElementById('prepStartBtn').click(); 0`)
  await page.waitFor('G && G.mode === "play"', 20000)
  await sleep(1200)
  s = await snap()
  frame('run', s)
  check('run: engine HUD inside the chrome header, shown', s.hudInHeader && s.hudShown, { in: s.hudInHeader, shown: s.hudShown })
  check('run: 出獵 current, others locked', s.tabs.find(t => t.key === 'hunt').cur && s.tabs.filter(t => t.key !== 'hunt').every(t => t.dis), s.tabs)
  await page.evaluate(`document.getElementById('dgcTab-camp').click(); 0`); await sleep(300)
  s = await snap()
  check('run: locked tab tap never leaves the run', s.mode === 'play' && !s.on.includes('menuOverlay') && s.tabs.find(t => t.key === 'hunt').cur, { mode: s.mode, on: s.on })
  if (shot) await page.screenshot(shot + 'run.png')
  check('no uncaught page error', page.errors.length === 0, page.errors.slice(0, 3))
} finally { await page.close() }

// shared lib down → engine nav back + loud failure bar
const down = await openPage(base, { width: W, height: H, blockedUrls: [LIB] })
try {
  await down.waitFor('document.readyState === "complete" && window.__nhClient && window.__nhClient.chrome', 180000)
  const s = JSON.parse(await down.evaluate(SNAP))
  check('lib down: not mounted, reason given', s.chrome.mounted === false && /failed to load/.test(s.chrome.reason || ''), s.chrome)
  check('lib down: no chrome nav, engine tab bar not hidden', !s.nav && !(await down.evaluate(`document.getElementById('menuTabBar').classList.contains('nh-chrome-owned')`)), s.nav)
  check('lib down: red failure bar visible', s.fail && s.fail.height >= 44 && s.fail.bottom >= H * 0.95, s.fail)
} finally { await down.close(); if (srv) srv.close() }

for (const o of ok) console.log('ok   ' + o)
for (const f of fail) console.log('FAIL ' + f)
console.log(`chrome-seam: ${ok.length} ok, ${fail.length} fail (${base})`)
process.exit(fail.length ? 1 : 0)
