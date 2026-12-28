// No hidden-only action (conv-677): what a long-press does, a control you can see does too.
// NH_URL=https://… judges a deployed copy.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { root } from './lib/play-src.mjs'
import { openPage, serveDir } from './lib/cdp.mjs'

let srv, page
const js = body => page.evaluate(`JSON.stringify((()=>{${body}})()??null)`).then(JSON.parse)
const seen = id => `(()=>{const b=document.getElementById("${id}"),r=b.getBoundingClientRect();return r.width>20&&r.height>20&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth})()`
before(async () => {
  srv = process.env.NH_URL ? { url: process.env.NH_URL, close () {} } : await serveDir(root)
  page = await openPage(srv.url.replace(/\/(play\/)?$/, '') + '/play/', { width: 320, height: 640 })
  await page.waitFor('window.__nhReady')
}, { timeout: 90000 })
after(async () => { await page?.close(); srv?.close() })

test('nav: a tap names the page, not only a hold', async () => {
  const r = await js(`return [...document.querySelectorAll('.tab-bar button[data-expr]')].map(b=>{ const x=document.getElementById('nhNavExpr'); if(x) x.textContent=''; b.dispatchEvent(new MouseEvent('click')); const e=document.getElementById('nhNavExpr'); return [b.dataset.expr, e&&e.style.display==='block'&&e.textContent] })`)
  assert.ok(r.length >= 8, 'nav buttons: ' + r.length)
  for (const [want, got] of r) assert.equal(got, want)
})

test('nav: the name stays clear of the start button, also on the first switch to hunt', async () => {
  const fresh = await openPage(srv.url.replace(/\/$/, '') + '/play/', { width: 320, height: 640 })
  try {
    await fresh.waitFor('window.__nhReady')
    await fresh.evaluate(`SAVE.totals.runs=5; SAVE.tut.state='done'; hideAll(); document.getElementById('menuOverlay').classList.add('on'); renderMenu(); document.querySelector('[data-mtab="camp"]').click(); 0`)
    await new Promise(r => setTimeout(r, 100))
    await fresh.evaluate(`document.querySelector('[data-mtab="hunt"]').click(); 0`)
    await new Promise(r => setTimeout(r, 500))
    const [name, start] = JSON.parse(await fresh.evaluate(`JSON.stringify(['nhNavExpr','startBtn'].map(id=>{ const r=document.getElementById(id).getBoundingClientRect(); return [r.top,r.bottom] }))`))
    assert.ok(name[1] > name[0] && start[1] > start[0], 'both are on screen')
    assert.ok(name[1] <= start[0] || name[0] >= start[1], `name ${name} covers start ${start}`)
  } finally { await fresh.close() }
})

test('hunt tab: the 詳情 button shows the hunter and mode descriptions', async () => {
  const r = await js(`hideAll(); document.getElementById('menuOverlay').classList.add('on'); renderMenu(); document.querySelector('[data-mtab="hunt"]').click(); const b=document.getElementById('huntInfoBtn');
    const n=()=>[...document.querySelectorAll('#heroGrid .sd, #modeGrid .sd')].filter(e=>e.getBoundingClientRect().height>0).length
    const all=document.querySelectorAll('#heroGrid .sd, #modeGrid .sd').length, off=n(); b.scrollIntoView(); const box=b.getBoundingClientRect(); b.click(); const on=n(), ex=b.getAttribute('aria-expanded'); b.click(); return { all, off, on, ex, w:box.width, back:n() }`)
  assert.ok(r.all >= 3 && r.w > 20, JSON.stringify(r))
  assert.ok(r.off < r.all, 'some descriptions start folded: ' + JSON.stringify(r))
  assert.deepEqual([r.on, r.ex, r.back], [r.all, 'true', r.off])
})

test('bag: 詳情 opens the item card', async () => {
  const r = await js(`SAVE.totals.runs=5; SAVE.tut.state='done'; SAVE.skills.unlocked=skillChainIds(); newGame(); launchRun(); G.consumables.bloodbig=2; bindBagPanels();
    const b=document.querySelector('#bagPanelDraft [data-bag-info="bloodbig"]'); if(!b) return 'no button'; b.click();
    const on=document.getElementById('detailOverlay').classList.contains('on'), t=document.getElementById('detailTitle').textContent; closeDetail(); return [on, t, consumableDef('bloodbig').name]`)
  assert.equal(r[0], true, String(r)); assert.equal(r[1], r[2])
})

test('battle: 無敵・定 and 玉解形 have a button on screen that does what the hold does', async () => {
  await page.waitFor('G.mode==="play" && G.started')
  await page.evaluate('applySkillChainVisibility(true); G.enemies=[]; G.spawnT=999; G.hordeT=999; G.player.hp=G.player.maxHp; 0')
  assert.equal(await page.evaluate(seen('holdBtn')), true, 'holdBtn is on screen')
  const press = t => page.evaluate(`document.getElementById('holdBtn').dispatchEvent(new PointerEvent('${t}',{bubbles:true,cancelable:true})); 0`)
  await page.evaluate('G.zone=90; 0'); await press('pointerdown')
  await page.waitFor('G.brace===true', 5000)
  await press('pointerup'); assert.equal(await page.evaluate('G.brace'), false)

  assert.equal(await page.evaluate('getComputedStyle(document.getElementById("form2Btn")).display'), 'none', 'hidden while it cannot fire')
  await page.evaluate(`{ const k=Object.keys(MEIKI)[0]; window.meikiRevealed=()=>true; window.meikiTrialDone=()=>true; G.weapons.push({key:k,cd:1,tier:1,mods:{}}); G.zone=100 } 0`)
  await page.waitFor(seen('form2Btn'), 5000) // on screen once the gauge is full
  const rail = await js(`const hud=document.getElementById('hud').getBoundingClientRect().bottom; return [...document.querySelectorAll('#skills>button')].map(b=>[b.id,b.getBoundingClientRect()]).filter(([,r])=>r.width&&(r.top<hud||r.bottom>innerHeight||r.left<0)).map(([id])=>id)`)
  assert.deepEqual(rail, [], 'the full rail stays under the HUD at 320x640')
  await page.evaluate('document.getElementById("form2Btn").click()')
  assert.equal(await page.evaluate('!!(G.form2&&G.form2.t>0)'), true)
})
